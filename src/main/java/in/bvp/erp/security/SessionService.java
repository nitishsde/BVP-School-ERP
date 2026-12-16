package in.bvp.erp.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Server side sessions. The cookie holds a random 256 bit value, the database keeps only its SHA-256, so a database leak cannot be replayed. */
@Service
public class SessionService {
    public static final String COOKIE = "bvp_sid";
    private final JdbcTemplate jdbc;
    private final SecureRandom rnd = new SecureRandom();
    private final int hours;
    private final boolean secure;

    public SessionService(JdbcTemplate jdbc, @Value("${app.session-hours}") int hours, @Value("${app.cookie-secure}") boolean secure) {
        this.jdbc = jdbc; this.hours = Math.max(1, Math.min(hours, 24)); this.secure = secure;
    }

    static String sha256(String s) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }

    /** Creates a session and returns the raw token for the cookie. */
    public String create(long userId, String ip, String ua) {
        byte[] b = new byte[32]; rnd.nextBytes(b);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
        jdbc.update("INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip, user_agent) VALUES (?,?,NOW(),DATE_ADD(NOW(), INTERVAL ? HOUR),?,?)",
                sha256(token), userId, hours, ip, ua == null ? null : ua.substring(0, Math.min(160, ua.length())));
        return token;
    }

    public AuthUser resolve(HttpServletRequest req) {
        String token = tokenOf(req);
        if (token == null || token.length() < 40 || token.length() > 64) return null;
        List<Map<String, Object>> r = jdbc.queryForList(
                "SELECT u.id, u.username, u.role, u.display_name, u.student_id, u.teacher_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > NOW() AND u.active = 1",
                sha256(token));
        if (r.isEmpty()) return null;
        Map<String, Object> m = r.get(0);
        return new AuthUser(((Number) m.get("id")).longValue(), (String) m.get("username"), (String) m.get("role"), (String) m.get("display_name"),
                m.get("student_id") == null ? null : ((Number) m.get("student_id")).longValue(), m.get("teacher_id") == null ? null : ((Number) m.get("teacher_id")).longValue());
    }

    public void revoke(HttpServletRequest req) {
        String t = tokenOf(req);
        if (t != null) jdbc.update("DELETE FROM sessions WHERE token_hash = ?", sha256(t));
    }

    public void revokeAllForUser(long userId) { jdbc.update("DELETE FROM sessions WHERE user_id = ?", userId); }
    @org.springframework.scheduling.annotation.Scheduled(initialDelay = 900000, fixedDelay = 900000)
    public void purgeExpired() { jdbc.update("DELETE FROM sessions WHERE expires_at < NOW()"); }

    public String cookieHeader(String token, boolean clear) {
        return COOKIE + "=" + (clear ? "" : token) + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + (clear ? 0 : hours * 3600) + (secure ? "; Secure" : "");
    }

    private static String tokenOf(HttpServletRequest req) {
        Cookie[] cs = req.getCookies();
        if (cs == null) return null;
        for (Cookie c : cs) if (COOKIE.equals(c.getName())) return c.getValue();
        return null;
    }
}
