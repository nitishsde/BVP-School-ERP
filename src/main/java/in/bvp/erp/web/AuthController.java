package in.bvp.erp.web;

import in.bvp.erp.security.AuthUser;
import in.bvp.erp.security.Captcha;
import in.bvp.erp.security.PasswordService;
import in.bvp.erp.security.RateLimiter;
import in.bvp.erp.security.SessionService;
import in.bvp.erp.service.Audit;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Login, logout, who am I, own profile and password change. Passwords are checked only against BCrypt hashes. */
@RestController
public class AuthController {
    private final JdbcTemplate jdbc;
    private final PasswordService passwords;
    private final SessionService sessions;
    private final RateLimiter limiter;
    private final Audit audit;
    private final Captcha captcha;
    private final boolean trustProxy;

    public AuthController(JdbcTemplate jdbc, PasswordService passwords, SessionService sessions, RateLimiter limiter, Audit audit, Captcha captcha, @Value("${app.trust-proxy}") boolean trustProxy) {
        this.captcha = captcha; this.jdbc = jdbc; this.passwords = passwords; this.sessions = sessions; this.limiter = limiter; this.audit = audit; this.trustProxy = trustProxy;
    }

    public static AuthUser user(HttpServletRequest req) {
        Object u = req.getAttribute(AuthUser.ATTR);
        if (!(u instanceof AuthUser)) throw new ApiException(401, "Please log in.");
        return (AuthUser) u;
    }

    // Mirror the login counter for unknown IDs without creating fake user rows.
    private final MissingLoginWindow unknown = new MissingLoginWindow();

    private ApiException failure(int used, long seconds) {
        return new ApiException(used >= 5 ? 429 : 401,
                used >= 5 ? "Five unsuccessful attempts. Please wait before trying again." : "Wrong ID or password.",
                Map.of("attemptsUsed", Integer.toString(used), "attemptsLeft", Integer.toString(5-used),
                       "retrySeconds", Long.toString(seconds)));
    }

    @org.springframework.transaction.annotation.Transactional(noRollbackFor = ApiException.class)
    @PostMapping("/api/login")
    public Map<String, Object> login(@RequestBody Map<String, Object> b, HttpServletRequest req, HttpServletResponse res) {
        String ip = Ip.of(req, trustProxy);
        if (!limiter.allow("login-ip|" + ip, 30, 15 * 60_000L)) throw new ApiException(429, "Too many attempts. Try again later.");
        Validators.Result v = Validators.login(b);
        if (!v.ok()) throw new ApiException(400, "Enter your ID and password.");
        if (!captcha.verify(b.get("captchaToken"), b.get("captchaAnswer"))) throw new ApiException(400, "The security code was wrong or expired. Type the new code.", Map.of("captcha", "Wrong or expired code. Type the new image."));
        String role = v.s("role"), id = v.s("id"), pw = v.s("password");
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id,password_hash,display_name,failed_attempts,active," +
                " GREATEST(0,COALESCE(TIMESTAMPDIFF(SECOND,NOW(),locked_until),0)) AS seconds_left" +
                " FROM users WHERE username=? AND role=? FOR UPDATE", id, role);
        if (rows.isEmpty()) {
            passwords.matches(pw, null);
            var count = unknown.record(role + "|" + id.toLowerCase(Locale.ROOT), System.currentTimeMillis());
            audit.log(null,id,"LOGIN_FAILED","role " + role.toLowerCase(Locale.ROOT),ip);
            throw failure(count.used(),count.seconds());
        }
        var u = rows.get(0);
        long left = ((Number)u.get("seconds_left")).longValue();
        if (left > 0) throw failure(5,left);
        boolean good = passwords.matches(pw, (String)u.get("password_hash")) && ((Number)u.get("active")).intValue()==1;
        if (!good) {
            int n = Math.min(5, ((Number)u.get("failed_attempts")).intValue()+1);
            if (n == 5)
                jdbc.update("UPDATE users SET failed_attempts=0, locked_until=DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id=?",u.get("id"));
            else jdbc.update("UPDATE users SET failed_attempts=?, locked_until=NULL WHERE id=?",n,u.get("id"));
            audit.log(null,id,"LOGIN_FAILED","role " + role.toLowerCase(Locale.ROOT),ip);
            throw failure(n,n == 5 ? 900 : 0);
        }
        long uid = ((Number) u.get("id")).longValue();
        jdbc.update("UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login = NOW() WHERE id = ?", uid);
        String token = sessions.create(uid, ip, req.getHeader("User-Agent"));
        res.addHeader("Set-Cookie", sessions.cookieHeader(token, false));
        // Session expiry is maintained by SessionService and startup cleanup.
        audit.log(uid, id, "LOGIN", role.toLowerCase(Locale.ROOT), ip);
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("ok", true); o.put("role", role.toLowerCase(Locale.ROOT)); o.put("name", u.get("display_name"));
        return o;
    }

    @PostMapping("/api/logout")
    public Map<String, Object> logout(HttpServletRequest req, HttpServletResponse res) {
        sessions.revoke(req);
        res.addHeader("Set-Cookie", sessions.cookieHeader("", true));
        return Map.of("ok", true);
    }

    @GetMapping("/api/me")
    public Map<String, Object> me(HttpServletRequest req) {
        AuthUser u = user(req);
        return Map.of("id", u.username(), "role", u.role().toLowerCase(Locale.ROOT), "name", u.name());
    }

    @GetMapping("/api/profile")
    public Map<String, Object> profile(HttpServletRequest req) {
        AuthUser u = user(req);
        return jdbc.queryForMap("SELECT username, LOWER(role) AS role, display_name AS name, email, phone, CAST(last_login AS CHAR) AS lastLogin, CAST(created_at AS CHAR) AS createdAt FROM users WHERE id = ?", u.userId());
    }

    @PutMapping("/api/profile")
    public Map<String, Object> saveProfile(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        AuthUser u = user(req);
        Validators.Result v = Validators.profile(b);
        if (!v.ok()) throw new ApiException(400, "Please correct the highlighted fields.", v.errors);
        String name = u.is("STUDENT") ? u.name() : v.s("name"); // a student's name comes from the school record
        jdbc.update("UPDATE users SET display_name = ?, email = ?, phone = ? WHERE id = ?", name, PublicController.nul(v.value.get("email")), PublicController.nul(v.value.get("phone")), u.userId());
        if (u.is("TEACHER") && u.teacherId() != null) jdbc.update("UPDATE teachers SET name = ?, email = ?, phone = ? WHERE id = ?", name, PublicController.nul(v.value.get("email")), PublicController.nul(v.value.get("phone")), u.teacherId());
        audit.log(u.userId(), u.username(), "PROFILE_UPDATE", null, Ip.of(req, trustProxy));
        return Map.of("ok", true);
    }

    @PutMapping("/api/password")
    public Map<String, Object> changePassword(@RequestBody Map<String, Object> b, HttpServletRequest req, HttpServletResponse res) {
        AuthUser u = user(req);
        String ip = Ip.of(req, trustProxy);
        if (!limiter.allow("pw|" + u.userId(), 8, 15 * 60_000L)) throw new ApiException(429, "Too many attempts. Try again later.");
        String cur = b.get("current") instanceof String s ? s : "", next = b.get("next") instanceof String s2 ? s2 : "";
        String hash = jdbc.queryForObject("SELECT password_hash FROM users WHERE id = ?", String.class, u.userId());
        if (!passwords.matches(cur, hash)) throw new ApiException(400, "The current password is wrong.", Map.of("current", "The current password is wrong."));
        String err = PasswordService.policyError(next);
        if (err != null) throw new ApiException(400, err, Map.of("next", err));
        if (next.equals(cur)) throw new ApiException(400, "Choose a different password.", Map.of("next", "Choose a different password."));
        jdbc.update("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?", passwords.hash(next), u.userId());
        sessions.revokeAllForUser(u.userId());
        res.addHeader("Set-Cookie", sessions.cookieHeader(sessions.create(u.userId(), ip, req.getHeader("User-Agent")), false));
        audit.log(u.userId(), u.username(), "PASSWORD_CHANGED", null, ip);
        return Map.of("ok", true);
    }
}
