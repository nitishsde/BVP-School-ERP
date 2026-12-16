package in.bvp.erp.service;

import in.bvp.erp.security.PasswordService;
import in.bvp.erp.security.SessionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** On start: removes expired sessions and creates the first admin from .env when no admin exists yet. The password is stored only as a BCrypt hash. */
@Component
public class AdminBootstrap implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    private final JdbcTemplate jdbc;
    private final PasswordService passwords;
    private final SessionService sessions;
    private final String username, password;

    public AdminBootstrap(JdbcTemplate jdbc, PasswordService passwords, SessionService sessions, @Value("${app.admin.username}") String username, @Value("${app.admin.password}") String password) {
        this.jdbc = jdbc; this.passwords = passwords; this.sessions = sessions; this.username = username; this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        sessions.purgeExpired();
        Integer admins = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE role = 'ADMIN'", Integer.class);
        if (admins != null && admins > 0) return;
        if (username == null || username.length() < 3 || password == null || password.length() < 10) {
            log.warn("No admin exists and ADMIN_USERNAME / ADMIN_PASSWORD in .env are missing or too short (password needs 10+ characters).");
            return;
        }
        jdbc.update("INSERT INTO users (username, password_hash, role, display_name, must_change_password) VALUES (?,?, 'ADMIN', 'Administrator', 0)", username, passwords.hash(password));
        log.info("First admin account created for user '{}'.", username);
    }
}
