package in.bvp.erp.util;

import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

public final class Ip {
    private Ip() {}

    /** The address of the visitor. X-Forwarded-For is trusted only when TRUST_PROXY=true (one proxy you control: the last entry is the one it added). */
    public static String of(HttpServletRequest req, boolean trustProxy) {
        if (trustProxy) {
            String x = req.getHeader("X-Forwarded-For");
            if (x != null && !x.isBlank()) {
                String[] p = x.split(",");
                String last = p[p.length - 1].trim();
                if (last.length() <= 45 && last.matches("[0-9a-fA-F:.]+")) return last;
            }
        }
        return req.getRemoteAddr();
    }

    /** Short one way hash so forms can be traced to abuse without storing the address itself. */
    public static String hash(String ip) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(("bvp|" + ip).getBytes(StandardCharsets.UTF_8))).substring(0, 16); }
        catch (Exception e) { return "0000000000000000"; }
    }
}
