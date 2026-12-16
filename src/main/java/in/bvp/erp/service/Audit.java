package in.bvp.erp.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Security and admin audit trail. Never put passwords or personal data in the detail text. */
@Service
public class Audit {
    private final JdbcTemplate jdbc;
    public Audit(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void log(Long userId, String username, String action, String detail, String ip) {
        try {
            jdbc.update("INSERT INTO audit_log (user_id, username, action, detail, ip) VALUES (?,?,?,?,?)", userId, username, action,
                    detail == null ? null : detail.substring(0, Math.min(300, detail.length())), ip);
        } catch (Exception e) { /* the audit trail must never break a request */ }
    }
}
