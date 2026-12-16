package in.bvp.erp.web;

import in.bvp.erp.security.Captcha;
import in.bvp.erp.security.PasswordService;
import in.bvp.erp.security.RateLimiter;
import in.bvp.erp.security.SessionService;
import in.bvp.erp.service.Audit;
import in.bvp.erp.service.Notifier;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Forgot password for students and teachers. A 6 digit code is sent by SMS to the mobile number saved with the school
 * (student record or teacher record). The code works for 10 minutes and 5 tries. The answer never tells whether an ID exists.
 */
@RestController
public class PasswordResetController {
    private static final String GENERIC = "If this ID is registered, a 6 digit code has been sent by SMS to the mobile number saved with the school.";
    private final JdbcTemplate jdbc;
    private final PasswordService passwords;
    private final SessionService sessions;
    private final RateLimiter limiter;
    private final Audit audit;
    private final Captcha captcha;
    private final Notifier notifier;
    private final boolean trustProxy;
    private final String pepper;
    private final SecureRandom rnd = new SecureRandom();

    public PasswordResetController(JdbcTemplate jdbc, PasswordService passwords, SessionService sessions, RateLimiter limiter, Audit audit, Captcha captcha, Notifier notifier,
                                   @Value("${app.trust-proxy}") boolean trustProxy, @Value("${app.captcha-secret}") String pepper) {
        this.jdbc = jdbc; this.passwords = passwords; this.sessions = sessions; this.limiter = limiter; this.audit = audit; this.captcha = captcha; this.notifier = notifier; this.trustProxy = trustProxy; this.pepper = pepper;
    }

    private String hash(String otp, long userId) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest((otp + ":" + userId + ":" + pepper).getBytes(StandardCharsets.UTF_8))); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }

    private static String role(Object r) {
        String x = Validators.clean(r).toUpperCase(Locale.ROOT);
        if (!x.equals("STUDENT") && !x.equals("TEACHER")) throw new ApiException(400, "Choose student or teacher.");
        return x;
    }

    private List<Map<String, Object>> find(String role, String id) {
        return jdbc.queryForList("SELECT u.id, u.active, u.student_id AS sid, COALESCE(s.phone, t.phone, u.phone) AS phone FROM users u LEFT JOIN students s ON s.id = u.student_id LEFT JOIN teachers t ON t.id = u.teacher_id WHERE u.username = ? AND u.role = ?", id, role);
    }

    @PostMapping("/api/password/forgot")
    public Map<String, Object> forgot(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        String ip = Ip.of(req, trustProxy), role = role(b.get("role")), id = Validators.clean(b.get("id"));
        if (!limiter.allow("forgot-ip|" + ip, 6, 60 * 60_000L)) throw new ApiException(429, "Too many requests. Please try again after an hour.");
        if (!Validators.ID.matcher(id).matches()) throw new ApiException(400, "Enter your ID.", Map.of("id", "Enter your login ID."));
        if (!captcha.verify(b.get("captchaToken"), b.get("captchaAnswer"))) throw new ApiException(400, "The security code was wrong or expired. Type the new code.", Map.of("captcha", "Wrong or expired code. Type the new image."));
        List<Map<String, Object>> r = find(role, id);
        if (!r.isEmpty()) {
            Map<String, Object> u = r.get(0); long uid = ((Number) u.get("id")).longValue();
            String phone = (String) u.get("phone");
            if (((Number) u.get("active")).intValue() == 1 && in.bvp.erp.service.SmsService.normalize(phone) != null && limiter.allow("otp|" + uid, 3, 60 * 60_000L)) {
                String otp = String.format("%06d", rnd.nextInt(1_000_000));
                jdbc.update("UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0", uid);
                jdbc.update("INSERT INTO password_resets (user_id, otp_hash, expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))", uid, hash(otp, uid));
                notifier.resetCode(phone, otp, u.get("sid") == null ? null : ((Number) u.get("sid")).longValue());
                audit.log(uid, id, "PASSWORD_RESET_REQUESTED", role.toLowerCase(Locale.ROOT), ip);
            } else audit.log(null, id, "PASSWORD_RESET_NOT_SENT", role.toLowerCase(Locale.ROOT), ip);
        } else audit.log(null, id, "PASSWORD_RESET_UNKNOWN_ID", role.toLowerCase(Locale.ROOT), ip);
        return Map.of("ok", true, "message", GENERIC);
    }

    @PostMapping("/api/password/reset")
    public Map<String, Object> reset(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        String ip = Ip.of(req, trustProxy), role = role(b.get("role")), id = Validators.clean(b.get("id")), otp = Validators.clean(b.get("otp")), next = b.get("next") instanceof String s ? s : "";
        if (!limiter.allow("reset-ip|" + ip, 15, 60 * 60_000L)) throw new ApiException(429, "Too many attempts. Please try again after an hour.");
        String bad = "The code is wrong or has expired. Ask for a new code.";
        if (!Validators.ID.matcher(id).matches() || !otp.matches("\\d{6}")) throw new ApiException(400, bad, Map.of("otp", "Enter the 6 digit code."));
        String err = PasswordService.policyError(next);
        if (err != null) throw new ApiException(400, err, Map.of("next", err));
        List<Map<String, Object>> r = find(role, id);
        if (r.isEmpty()) throw new ApiException(400, bad, Map.of("otp", "Wrong or expired code."));
        long uid = ((Number) r.get(0).get("id")).longValue();
        List<Map<String, Object>> pr = jdbc.queryForList("SELECT id, otp_hash, attempts FROM password_resets WHERE user_id = ? AND used = 0 AND expires_at > NOW() ORDER BY id DESC LIMIT 1", uid);
        if (pr.isEmpty()) throw new ApiException(400, bad, Map.of("otp", "Wrong or expired code."));
        long rid = ((Number) pr.get(0).get("id")).longValue();
        if (((Number) pr.get(0).get("attempts")).intValue() >= 5) { jdbc.update("UPDATE password_resets SET used = 1 WHERE id = ?", rid); throw new ApiException(400, bad, Map.of("otp", "Too many wrong tries. Ask for a new code.")); }
        boolean ok = MessageDigest.isEqual(hash(otp, uid).getBytes(StandardCharsets.UTF_8), ((String) pr.get(0).get("otp_hash")).getBytes(StandardCharsets.UTF_8));
        if (!ok) { jdbc.update("UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?", rid); audit.log(uid, id, "PASSWORD_RESET_WRONG_CODE", null, ip); throw new ApiException(400, bad, Map.of("otp", "Wrong or expired code.")); }
        jdbc.update("UPDATE users SET password_hash = ?, must_change_password = 0, failed_attempts = 0, locked_until = NULL WHERE id = ?", passwords.hash(next), uid);
        jdbc.update("UPDATE password_resets SET used = 1 WHERE user_id = ?", uid);
        sessions.revokeAllForUser(uid);
        audit.log(uid, id, "PASSWORD_RESET_DONE", role.toLowerCase(Locale.ROOT), ip);
        String phone = (String) r.get(0).get("phone");
        notifier.passwordChanged(phone, r.get(0).get("sid") == null ? null : ((Number) r.get(0).get("sid")).longValue());
        return Map.of("ok", true, "message", "Password changed. You can log in now.");
    }
}
