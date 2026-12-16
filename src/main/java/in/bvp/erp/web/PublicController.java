package in.bvp.erp.web;

import in.bvp.erp.security.Captcha;
import in.bvp.erp.security.RateLimiter;
import in.bvp.erp.service.Audit;
import in.bvp.erp.service.ChatBot;
import in.bvp.erp.service.DocService;
import in.bvp.erp.service.StudentService;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Everything a visitor can reach without logging in: public website data, forms, captcha and document download by ID. */
@RestController
public class PublicController {
    private static final DateTimeFormatter LONG = DateTimeFormatter.ofPattern("MMMM d, yyyy", Locale.ENGLISH), SHORT = DateTimeFormatter.ofPattern("MMM d, yyyy", Locale.ENGLISH);
    private final JdbcTemplate jdbc;
    private final Captcha captcha;
    private final RateLimiter limiter;
    private final DocService docs;
    private final StudentService students;
    private final ChatBot bot;
    private final Audit audit;
    private final boolean trustProxy;
    private final Path uploads;
    private final SecureRandom rnd = new SecureRandom();

    public PublicController(JdbcTemplate jdbc, Captcha captcha, RateLimiter limiter, DocService docs, StudentService students, ChatBot bot, Audit audit,
                            @Value("${app.trust-proxy}") boolean trustProxy, @Value("${app.upload-dir}") String uploadDir) {
        this.jdbc = jdbc; this.captcha = captcha; this.limiter = limiter; this.docs = docs; this.students = students; this.bot = bot; this.audit = audit;
        this.trustProxy = trustProxy; this.uploads = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    private String ip(HttpServletRequest r) { return Ip.of(r, trustProxy); }

    @GetMapping("/api/config")
    public Map<String, Object> config() { return Map.of("demo", false, "ai", false, "googleClientId", ""); }

    @GetMapping("/api/captcha")
    public Map<String, Object> captcha(HttpServletRequest req) {
        if (!limiter.allow("captcha|" + ip(req), 60, 10 * 60_000L)) throw new ApiException(429, "Too many requests. Please wait a few minutes.");
        return captcha.issue();
    }

    // ---------------------------------------------------------------- forms
    private String ref(String prefix) { byte[] b = new byte[5]; rnd.nextBytes(b); return prefix + HexFormat.of().withUpperCase().formatHex(b); }

    private void checkForm(HttpServletRequest req, Map<String, Object> b, Validators.Result v) {
        if (!limiter.allow("form|" + ip(req), 5, 60 * 60_000L)) throw new ApiException(429, "Too many submissions. Try again later.");
        if (!v.ok()) throw new ApiException(400, "Please correct the highlighted fields.", v.errors);
        if (!captcha.verify(b.get("captchaToken"), b.get("captchaAnswer")))
            throw new ApiException(400, "The security code was wrong or expired. Please type the new code.", Map.of("captcha", "Wrong or expired code. Type the new image."));
    }

    @PostMapping("/api/admission")
    public ResponseEntity<Map<String, Object>> admission(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        if (b.get("website") instanceof String w && !w.isEmpty()) return ResponseEntity.ok(Map.of("ok", true, "reference", "ADM-0000000000")); // honeypot field
        Validators.Result v = Validators.admission(b);
        checkForm(req, b, v);
        String ref = ref("ADM-");
        Map<String, Object> x = v.value;
        jdbc.update("INSERT INTO admissions (ref_no, student_name, father_name, mother_name, gender, dob, cls, phone, alt_phone, email, address, village, pincode, prev_school, prev_class, prev_percent, father_occupation, target_year, transport, pickup_point, ip_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                ref, x.get("studentName"), x.get("fatherName"), nul(x.get("motherName")), x.get("gender"), x.get("dob"), x.get("cls"), x.get("phone"), nul(x.get("altPhone")), nul(x.get("email")), x.get("address"), x.get("village"),
                nul(x.get("pincode")), nul(x.get("prevSchool")), nul(x.get("prevClass")), nul(x.get("prevPercent")), nul(x.get("fatherOccupation")), nul(x.get("targetYear")), x.get("transport"), nul(x.get("pickupPoint")), Ip.hash(ip(req)));
        return ResponseEntity.status(201).body(Map.of("ok", true, "reference", ref));
    }

    @PostMapping("/api/enquiry")
    public ResponseEntity<Map<String, Object>> enquiry(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        if (b.get("website") instanceof String w && !w.isEmpty()) return ResponseEntity.ok(Map.of("ok", true, "reference", "ENQ-0000000000"));
        Validators.Result v = Validators.enquiry(b);
        checkForm(req, b, v);
        String ref = ref("ENQ-");
        Map<String, Object> x = v.value;
        jdbc.update("INSERT INTO enquiries (ref_no, name, phone, email, enquiry_type, message, class_interest, call_time, ip_hash) VALUES (?,?,?,?,?,?,?,?,?)",
                ref, x.get("name"), x.get("phone"), nul(x.get("email")), x.get("type"), x.get("message"), nul(x.get("classInterest")), nul(x.get("callTime")), Ip.hash(ip(req)));
        return ResponseEntity.status(201).body(Map.of("ok", true, "reference", ref));
    }

    static Object nul(Object o) { return o instanceof String s && s.isEmpty() ? null : o; }

    @PostMapping("/api/chat")
    public Map<String, Object> chat(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        if (!limiter.allow("chat|" + ip(req), 20, 10 * 60_000L)) throw new ApiException(429, "Please wait a few minutes before asking more questions.");
        if (!(b.get("messages") instanceof List<?> list) || list.isEmpty() || list.size() > 8) throw new ApiException(400, "Invalid message.");
        String last = null; String role = null;
        for (Object o : list) {
            if (!(o instanceof Map<?, ?> m) || !(m.get("role") instanceof String r) || !(m.get("content") instanceof String c)) throw new ApiException(400, "Invalid message.");
            String cc = Validators.clean(c);
            if (!(r.equals("user") || r.equals("assistant")) || cc.isEmpty() || cc.length() > 500) throw new ApiException(400, "Invalid message.");
            role = r; last = cc;
        }
        if (!"user".equals(role)) throw new ApiException(400, "Invalid message.");
        return bot.reply(last);
    }

    // ---------------------------------------------------------------- documents by student ID + date of birth
    @PostMapping("/api/documents/{type}")
    public ResponseEntity<byte[]> document(@PathVariable String type, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        if (!List.of("admit", "id", "fee").contains(type)) throw new ApiException(404, "Not found.");
        String ip = ip(req);
        if (!limiter.allow("doc|" + ip, 20, 60 * 60_000L)) throw new ApiException(429, "Too many downloads. Please try again later.");
        if (!captcha.verify(b.get("captchaToken"), b.get("captchaAnswer"))) throw new ApiException(400, "The security code was wrong or expired. Please type the new code.", Map.of("captcha", "Wrong or expired code. Type the new image."));
        String code = Validators.clean(b.get("studentId")).toUpperCase(Locale.ROOT), dob = Validators.clean(b.get("dob"));
        Map<String, String> bad = new LinkedHashMap<>();
        if (!code.matches("[A-Z0-9-]{4,20}")) bad.put("studentId", "Enter the student ID, for example BVP26-0001.");
        if (!dob.matches("\\d{4}-\\d{2}-\\d{2}")) bad.put("dob", "Enter the date of birth.");
        if (!bad.isEmpty()) throw new ApiException(400, "Please correct the highlighted fields.", bad);
        Map<String, Object> s = students.byCode(code);
        if (s == null || !dob.equals(s.get("dob")) || !"ACTIVE".equals(s.get("status"))) {
            if (!limiter.allow("docfail|" + ip, 8, 60 * 60_000L)) throw new ApiException(429, "Too many wrong attempts. Please try again later.");
            audit.log(null, null, "DOC_LOOKUP_FAILED", "type " + type, ip);
            throw new ApiException(404, "No matching record found. Check the student ID and date of birth.");
        }
        DocService.Doc d = docs.make(type, ((Number) s.get("id")).longValue(), "public", Ip.hash(ip));
        return pdf(d);
    }

    static ResponseEntity<byte[]> pdf(DocService.Doc d) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + d.filename() + "\"")
                .header("X-Doc-No", d.number()).header("Cache-Control", "no-store").body(d.pdf());
    }

    // ---------------------------------------------------------------- public website data (same JSON shape the pages always used)
    private ResponseEntity<Map<String, Object>> json(Map<String, Object> m) {
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(m);
    }

    @GetMapping("/data/news.json")
    public ResponseEntity<Map<String, Object>> news() {
        List<Map<String, Object>> news = jdbc.query("SELECT id, category, title, body, href, news_date FROM news WHERE active = 1 ORDER BY news_date DESC, id DESC LIMIT 60", (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", "n" + rs.getLong("id")); m.put("cat", rs.getString("category")); m.put("title", rs.getString("title")); m.put("text", rs.getString("body"));
            m.put("date", rs.getDate("news_date").toLocalDate().format(SHORT));
            if (rs.getString("href") != null) m.put("href", rs.getString("href"));
            return m;
        });
        List<Map<String, Object>> notices = jdbc.query("SELECT title, href, notice_date FROM notices WHERE active = 1 ORDER BY pinned DESC, notice_date DESC, id DESC LIMIT 40", (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", rs.getDate("notice_date").toLocalDate().format(LONG)); m.put("title", rs.getString("title"));
            if (rs.getString("href") != null) m.put("href", rs.getString("href"));
            return m;
        });
        Map<String, Object> o = new LinkedHashMap<>(); o.put("news", news); o.put("notices", notices);
        return json(o);
    }

    @GetMapping("/data/gallery.json")
    public ResponseEntity<Map<String, Object>> gallery() {
        List<Map<String, Object>> items = jdbc.query("SELECT title, category, image, width, height FROM gallery WHERE active = 1 ORDER BY sort_order, id DESC", (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("src", rs.getString("image")); m.put("title", rs.getString("title")); m.put("cat", rs.getString("category")); m.put("w", rs.getInt("width")); m.put("h", rs.getInt("height"));
            return m;
        });
        return json(new LinkedHashMap<>(Map.of("items", items)));
    }

    @GetMapping("/data/events.json")
    public ResponseEntity<Map<String, Object>> events() {
        List<Map<String, Object>> ev = jdbc.query("SELECT title, CAST(event_date AS CHAR) AS d, time_text, place, category, body, href FROM events WHERE active = 1 ORDER BY event_date, id", (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("title", rs.getString("title")); m.put("date", rs.getString("d")); m.put("time", rs.getString("time_text")); m.put("place", rs.getString("place"));
            m.put("cat", rs.getString("category")); m.put("text", rs.getString("body")); if (rs.getString("href") != null) m.put("href", rs.getString("href"));
            return m;
        });
        return json(new LinkedHashMap<>(Map.of("events", ev)));
    }

    /** Syllabus and books: { "Class group": [[title, publisher, colour], ...] } */
    @GetMapping("/data/syllabus.json")
    public ResponseEntity<Map<String, Object>> syllabus() {
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT class_group, title, publisher, color, sort_order FROM syllabus_books WHERE active = 1 ORDER BY id");
        Map<String, List<Map<String, Object>>> g = new LinkedHashMap<>();
        for (Map<String, Object> r : rows) g.computeIfAbsent((String) r.get("class_group"), k -> new ArrayList<>()).add(r);
        Map<String, Object> out = new LinkedHashMap<>();
        g.forEach((k, v) -> {
            v.sort(Comparator.comparingInt(x -> ((Number) x.get("sort_order")).intValue()));
            List<List<String>> books = new ArrayList<>();
            for (Map<String, Object> b : v) books.add(List.of((String) b.get("title"), (String) b.get("publisher"), (String) b.get("color")));
            out.put(k, books);
        });
        return json(out);
    }

    @GetMapping("/data/faculty.json")
    public ResponseEntity<Map<String, Object>> faculty() {
        List<Map<String, Object>> t = jdbc.query("SELECT name, role_title, subject, qualification, bio, photo, classes_assigned FROM teachers WHERE active = 1 ORDER BY sort_order, id", (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            String name = rs.getString("name");
            StringBuilder ini = new StringBuilder();
            for (String w : name.replaceAll("^(Mr|Mrs|Ms|Dr)\\.?\\s+", "").split("\\s+")) if (!w.isEmpty() && ini.length() < 2) ini.append(Character.toUpperCase(w.charAt(0)));
            m.put("name", name); m.put("role", rs.getString("role_title")); m.put("subject", rs.getString("subject")); m.put("qualification", rs.getString("qualification"));
            m.put("bio", rs.getString("bio")); m.put("photo", rs.getString("photo")); m.put("classes", rs.getString("classes_assigned")); m.put("initials", ini.toString());
            return m;
        });
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("defaults", Map.of("facebook", "https://www.facebook.com/BalVidyalayaPrasadpur", "instagram", "https://www.instagram.com/bal_vidyalaya_prasadpur1993/", "whatsapp", "919794377052"));
        o.put("teachers", t);
        return json(o);
    }

    // ---------------------------------------------------------------- uploaded gallery images
    @GetMapping("/uploads/{name:.+}")
    public ResponseEntity<byte[]> upload(@PathVariable String name) throws java.io.IOException {
        if (!name.matches("[a-f0-9]{32}\\.(jpg|png)")) throw new ApiException(404, "Not found.");
        Path f = uploads.resolve(name).normalize();
        if (!f.startsWith(uploads) || !Files.isRegularFile(f)) throw new ApiException(404, "Not found.");
        return ResponseEntity.ok().contentType(name.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.maxAge(7, java.util.concurrent.TimeUnit.DAYS).cachePublic()).body(Files.readAllBytes(f));
    }
}
