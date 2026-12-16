package in.bvp.erp.security;

import java.security.SecureRandom;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

/** BCrypt hashing (cost 12). Plain passwords are never stored or logged. */
@Component
public class PasswordService {
    private static final String ALPHA = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final BCryptPasswordEncoder enc = new BCryptPasswordEncoder(12);
    /** Cost 10 is used only for long random passwords made by the system (about 57 bits), so a bulk run stays quick. */
    private final BCryptPasswordEncoder fast = new BCryptPasswordEncoder(10);
    private final SecureRandom rnd = new SecureRandom();
    /** A real hash of a random value, compared against when the user does not exist so timing does not reveal valid IDs. */
    private final String dummy = enc.encode("dummy-" + System.nanoTime());

    public String hash(String plain) { return enc.encode(plain); }

    public String hashGenerated(String plain) { return fast.encode(plain); }

    public boolean matches(String plain, String hash) { return enc.matches(plain, hash == null ? dummy : hash) && hash != null; }

    /** Random password with at least one upper case letter, one lower case letter and one digit. */
    public String generate(int len) {
        while (true) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < len; i++) sb.append(ALPHA.charAt(rnd.nextInt(ALPHA.length())));
            String p = sb.toString();
            if (p.matches(".*[a-z].*") && p.matches(".*[A-Z].*") && p.matches(".*\\d.*")) return p;
        }
    }

    /** Returns an error text, or null when a user chosen password is acceptable. */
    public static String policyError(String p) {
        if (p == null || p.length() < 10) return "Password must have at least 10 characters.";
        if (p.length() > 100) return "Password is too long.";
        if (!p.matches(".*[a-z].*") || !p.matches(".*[A-Z].*") || !p.matches(".*\\d.*")) return "Use upper case, lower case and a number.";
        return null;
    }
}
