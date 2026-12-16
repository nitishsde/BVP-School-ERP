package in.bvp.erp.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Image captcha made on the server. The answer never goes to the browser: the token only holds an HMAC of it.
 * A token lives 10 minutes and works once. Needs no fonts or AWT, the image is an SVG.
 */
@Component
public class Captcha {
    private static final String CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final long TTL = 10 * 60 * 1000L;
    private static final String[] PALETTE = {"#0a3d73", "#7a1f1f", "#1d5e3a", "#4a2a7a", "#8a4b08", "#13304f"};
    private final SecureRandom rnd = new SecureRandom();
    private final Map<String, Long> used = new ConcurrentHashMap<>();
    private final byte[] secret;

    public Captcha(@Value("${app.captcha-secret}") String secret) {
        if (secret == null || secret.length() < 32) throw new IllegalStateException("CAPTCHA_SECRET must have at least 32 characters");
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
    }

    public Map<String, Object> issue() {
        StringBuilder code = new StringBuilder();
        for (int i = 0; i < 5; i++) code.append(CHARS.charAt(rnd.nextInt(CHARS.length())));
        long exp = System.currentTimeMillis() + TTL;
        String nonce = b64(randomBytes(9));
        String token = exp + "." + nonce + "." + mac(code.toString(), exp, nonce);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("image", "data:image/svg+xml;base64," + Base64.getEncoder().encodeToString(render(code.toString()).getBytes(StandardCharsets.UTF_8)));
        out.put("token", token);
        out.put("expiresIn", TTL / 1000);
        return out;
    }

    public boolean verify(Object token, Object answer) {
        if (!(token instanceof String) || !(answer instanceof String)) return false;
        String[] p = ((String) token).split("\\.");
        if (p.length != 3 || !p[0].matches("\\d{10,16}") || p[1].length() > 40) return false;
        long exp = Long.parseLong(p[0]);
        long now = System.currentTimeMillis();
        if (exp < now) return false;
        used.values().removeIf(t -> t < now);
        if (used.containsKey(p[2])) return false;
        String guess = ((String) answer).trim().toUpperCase(Locale.ROOT);
        if (!guess.matches("[A-Z0-9]{5}")) return false;
        boolean ok = MessageDigest.isEqual(mac(guess, exp, p[1]).getBytes(StandardCharsets.UTF_8), p[2].getBytes(StandardCharsets.UTF_8));
        return ok && used.putIfAbsent(p[2], exp) == null;
    }

    private String mac(String code, long exp, String nonce) {
        try {
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(new SecretKeySpec(secret, "HmacSHA256"));
            return b64(m.doFinal(("captcha|" + code + "|" + exp + "|" + nonce).getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("captcha mac failed");
        }
    }

    private byte[] randomBytes(int n) { byte[] b = new byte[n]; rnd.nextBytes(b); return b; }
    private static String b64(byte[] b) { return Base64.getUrlEncoder().withoutPadding().encodeToString(b); }
    private double r(double a, double b) { return a + rnd.nextInt((int) Math.round((b - a) * 100) + 1) / 100.0; }
    private String pal() { return PALETTE[rnd.nextInt(PALETTE.length)]; }

    private String render(String code) {
        int w = 190, h = 60;
        StringBuilder s = new StringBuilder();
        s.append(String.format(Locale.ROOT, "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"%d\" height=\"%d\" viewBox=\"0 0 %d %d\"><rect width=\"%d\" height=\"%d\" fill=\"#eef2f8\"/>", w, h, w, h, w, h));
        for (int i = 0; i < 7; i++)
            s.append(String.format(Locale.ROOT, "<path d=\"M%.2f %.2f Q %.2f %.2f %.2f %.2f T %.2f %.2f\" stroke=\"%s\" stroke-opacity=\".35\" stroke-width=\"%.2f\" fill=\"none\"/>",
                    r(0, 30), r(5, 55), r(50, 90), r(-10, 70), r(110, 140), r(5, 55), r(170, 190), r(5, 55), pal(), r(.8, 1.8)));
        for (int i = 0; i < 55; i++)
            s.append(String.format(Locale.ROOT, "<circle cx=\"%.2f\" cy=\"%.2f\" r=\"%.2f\" fill=\"%s\" fill-opacity=\".45\"/>", r(0, w), r(0, h), r(.5, 1.6), pal()));
        double step = (w - 30) / (double) code.length();
        for (int i = 0; i < code.length(); i++) {
            double x = 16 + i * step + r(-2, 3), y = 41 + r(-5, 5), rot = r(-24, 24), sk = r(-14, 14);
            long size = Math.round(r(30, 38));
            s.append(String.format(Locale.ROOT, "<text x=\"%.1f\" y=\"%.1f\" font-family=\"Georgia,'Times New Roman',serif\" font-weight=\"700\" font-size=\"%d\" fill=\"%s\" transform=\"rotate(%.1f %.1f %.1f) skewX(%.1f)\">%c</text>",
                    x, y, size, pal(), rot, x, y, sk, code.charAt(i)));
        }
        return s.append("</svg>").toString();
    }
}
