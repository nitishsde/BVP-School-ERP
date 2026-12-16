package in.bvp.erp.security;

import in.bvp.erp.util.Ip;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * The single gate every request passes before any controller runs:
 * security headers, rate limits, CSRF defence, session check, role check per URL area and protection of the dashboard pages.
 * Everything under /api/ needs a valid session unless it is on the short public list (default deny).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class SecurityFilter extends OncePerRequestFilter {
    private static final Set<String> PUBLIC_API = Set.of("/api/config", "/api/captcha", "/api/login", "/api/logout", "/api/admission", "/api/enquiry", "/api/chat", "/api/password/forgot", "/api/password/reset");
    private static final Map<String, String[]> PAGES = Map.of(
            "/admin.html", new String[]{"ADMIN", "/admin-login.html"},
            "/teacher-dashboard.html", new String[]{"TEACHER", "/teacher-login.html"},
            "/student-dashboard.html", new String[]{"STUDENT", "/student-login.html"});
    private static final String CSP = "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data:; connect-src 'self'; frame-src https://www.google.com/maps; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

    private final SessionService sessions;
    private final RateLimiter limiter;
    private final boolean trustProxy;
    private final boolean secure;
    private final Set<String> allowedOrigins;

    public SecurityFilter(SessionService sessions, RateLimiter limiter, @Value("${app.trust-proxy}") boolean trustProxy,
                          @Value("${app.cookie-secure}") boolean secure, @Value("${app.allowed-origins}") String origins) {
        this.sessions = sessions; this.limiter = limiter; this.trustProxy = trustProxy; this.secure = secure;
        this.allowedOrigins = Set.copyOf(Arrays.stream(origins.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String path = req.getRequestURI();
        String method = req.getMethod();
        headers(res, path);

        if (path.contains("..") || path.contains("\\") || path.contains(";") || path.startsWith("/.") || path.contains("/.")) { fail(res, 404, "Not found."); return; }

        String ip = Ip.of(req, trustProxy);
        if (!limiter.allow("g|" + ip, 900, 60_000)) { fail(res, 429, "Too many requests. Please wait a minute."); return; }

        boolean api = path.startsWith("/api/");
        AuthUser user = null;
        String[] page = PAGES.get(path);
        if (api || page != null) user = sessions.resolve(req);
        req.setAttribute(AuthUser.ATTR, user);

        if (api) {
            if (!limiter.allow("a|" + ip, 240, 60_000)) { fail(res, 429, "Too many requests. Please wait a minute."); return; }
            boolean upload = (path.equals("/api/admin/gallery") || path.equals("/api/profile/photo")) && "POST".equals(method);
            if (req.getContentLengthLong() > (upload ? 4_500_000L : 1_000_000L)) { fail(res, 413, "The request is too large."); return; }
            boolean safe = "GET".equals(method) || "HEAD".equals(method) || "OPTIONS".equals(method);
            if (!safe && !csrfOk(req)) { fail(res, 403, "Request blocked."); return; }
            String need = required(path);
            if (need != null) {
                if (user == null) { fail(res, 401, "Please log in."); return; }
                boolean ok = switch (need) {
                    case "ANY" -> true;
                    case "TEACHER" -> user.is("TEACHER") || user.is("ADMIN");
                    default -> user.is(need);
                };
                if (!ok) { fail(res, 403, "You do not have access to this."); return; }
                if (!limiter.allow("u|" + user.userId(), 600, 60_000)) { fail(res, 429, "Too many requests. Please wait a minute."); return; }
            }
        } else if (page != null) {
            boolean ok = user != null && (user.is(page[0]) || (page[0].equals("TEACHER") && user.is("ADMIN")));
            if (!ok) { res.setHeader("Cache-Control", "no-store"); res.sendRedirect(page[1]); return; }
            res.setHeader("Cache-Control", "no-store");
        }
        chain.doFilter(req, res);
    }

    /** null = public, otherwise the role area the URL belongs to. Unknown /api/ paths need a login (default deny). */
    static String required(String path) {
        if (PUBLIC_API.contains(path) || path.startsWith("/api/documents/")) return null;
        if (path.startsWith("/api/admin/")) return "ADMIN";
        if (path.startsWith("/api/teacher/")) return "TEACHER";
        if (path.startsWith("/api/student/")) return "STUDENT";
        return "ANY";
    }

    private boolean csrfOk(HttpServletRequest req) {
        if (!"bvp".equals(req.getHeader("X-Requested-With"))) return false;
        String origin = req.getHeader("Origin");
        String ref = req.getHeader("Referer");
        String src = origin != null ? origin : ref;
        if (src == null) return false;
        try {
            URI u = URI.create(src);
            String host = req.getHeader("Host");
            if (host != null && host.equalsIgnoreCase(u.getHost() + (u.getPort() > 0 ? ":" + u.getPort() : ""))) return true;
            return allowedOrigins.contains(u.getScheme() + "://" + u.getAuthority());
        } catch (Exception e) { return false; }
    }

    private void headers(HttpServletResponse r, String path) {
        r.setHeader("Content-Security-Policy", CSP);
        r.setHeader("X-Content-Type-Options", "nosniff");
        r.setHeader("X-Frame-Options", "DENY");
        r.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        r.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
        r.setHeader("Cross-Origin-Opener-Policy", "same-origin");
        r.setHeader("Cross-Origin-Resource-Policy", "same-origin");
        if (secure) r.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
        if (path.startsWith("/api/")) r.setHeader("Cache-Control", "no-store");
    }

    private static void fail(HttpServletResponse res, int status, String msg) throws IOException {
        res.setStatus(status);
        res.setContentType("application/json;charset=UTF-8");
        res.setHeader("Cache-Control", "no-store");
        res.getOutputStream().write(("{\"error\":\"" + msg + "\"}").getBytes(StandardCharsets.UTF_8));
    }
}
