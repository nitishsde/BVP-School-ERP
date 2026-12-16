package in.bvp.erp.web;

import in.bvp.erp.security.AuthUser;
import in.bvp.erp.service.Audit;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Website content that the admin manages: notices, announcements, news, events, syllabus and books, gallery. Field names are whitelisted per section. */
@RestController
public class ContentController {
    private record F(String key, String col, String type, boolean req, int max) {}
    private record Spec(String table, String fixedCol, String fixedVal, List<F> fields) {}

    private static final Map<String, Spec> SPECS = Map.of(
            "notices", new Spec("notices", "kind", "NOTICE", List.of(new F("title", "title", "text", true, 200), new F("href", "href", "url", false, 200), new F("date", "notice_date", "date", true, 10), new F("pinned", "pinned", "bool", false, 1), new F("active", "active", "bool", false, 1))),
            "announcements", new Spec("notices", "kind", "ANNOUNCEMENT", List.of(new F("title", "title", "text", true, 200), new F("href", "href", "url", false, 200), new F("date", "notice_date", "date", true, 10), new F("pinned", "pinned", "bool", false, 1), new F("active", "active", "bool", false, 1))),
            "news", new Spec("news", null, null, List.of(new F("category", "category", "text", true, 40), new F("title", "title", "text", true, 200), new F("body", "body", "text", true, 4000), new F("href", "href", "url", false, 200), new F("date", "news_date", "date", true, 10), new F("active", "active", "bool", false, 1))),
            "events", new Spec("events", null, null, List.of(new F("title", "title", "text", true, 200), new F("date", "event_date", "date", true, 10), new F("time", "time_text", "text", false, 40), new F("place", "place", "text", false, 80), new F("category", "category", "text", true, 40), new F("body", "body", "text", false, 400), new F("href", "href", "url", false, 200), new F("active", "active", "bool", false, 1))),
            "syllabus", new Spec("syllabus_books", null, null, List.of(new F("group", "class_group", "text", true, 40), new F("title", "title", "text", true, 100), new F("publisher", "publisher", "text", true, 60), new F("color", "color", "color", true, 7), new F("order", "sort_order", "int", false, 9999), new F("active", "active", "bool", false, 1))),
            "gallery", new Spec("gallery", null, null, List.of(new F("title", "title", "text", true, 160), new F("category", "category", "text", true, 40), new F("order", "sort_order", "int", false, 9999), new F("active", "active", "bool", false, 1))));

    private final JdbcTemplate jdbc;
    private final Audit audit;
    private final boolean trustProxy;
    private final Path uploads;
    private final SecureRandom rnd = new SecureRandom();

    public ContentController(JdbcTemplate jdbc, Audit audit, @Value("${app.trust-proxy}") boolean trustProxy, @Value("${app.upload-dir}") String dir) {
        this.jdbc = jdbc; this.audit = audit; this.trustProxy = trustProxy; this.uploads = Path.of(dir).toAbsolutePath().normalize();
    }

    private static Spec spec(String kind) {
        Spec s = SPECS.get(kind);
        if (s == null) throw new ApiException(404, "Not found.");
        return s;
    }

    private void log(HttpServletRequest req, String action, String detail) {
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), action, detail, Ip.of(req, trustProxy));
    }

    private static String select(Spec s) {
        StringBuilder sb = new StringBuilder("id");
        for (F f : s.fields) sb.append(", ").append(f.type.equals("date") ? "CAST(" + f.col + " AS CHAR)" : f.col).append(" AS `").append(f.key).append("`");
        if (s.table.equals("gallery")) sb.append(", image");
        return sb.toString();
    }

    private static final java.util.regex.Pattern URL = java.util.regex.Pattern.compile("^(https?://[^\\s<>\"'`]{3,190}|[A-Za-z0-9_./#?=&%-]{1,190})$");

    /** Checks every field of the section against its rule and returns column -> value. */
    private static Map<String, Object> read(Spec s, Map<String, Object> b) {
        Map<String, String> err = new LinkedHashMap<>(); Map<String, Object> out = new LinkedHashMap<>();
        for (F f : s.fields) {
            Object raw = b.get(f.key);
            switch (f.type) {
                case "bool" -> out.put(f.col, Boolean.FALSE.equals(raw) || "0".equals(String.valueOf(raw)) || "false".equals(String.valueOf(raw)) ? 0 : (raw == null && !f.key.equals("active") ? 0 : 1));
                case "int" -> { try { int n = raw == null || String.valueOf(raw).isBlank() ? 100 : Integer.parseInt(String.valueOf(raw).trim()); if (n < 0 || n > f.max) throw new NumberFormatException(); out.put(f.col, n); } catch (NumberFormatException e) { err.put(f.key, "Enter a number from 0 to " + f.max + "."); } }
                case "date" -> { String v = Validators.clean(raw); if (Validators.date(v) == null) err.put(f.key, "Enter a valid date."); else out.put(f.col, v); }
                case "color" -> { String v = Validators.clean(raw); if (!v.matches("#[0-9a-fA-F]{6}")) err.put(f.key, "Use a colour like #1d4ed8."); else out.put(f.col, v); }
                case "url" -> { String v = Validators.clean(raw); if (!v.isEmpty() && !URL.matcher(v).matches()) err.put(f.key, "Enter a web address (https://...) or a page name like admissions.html."); else out.put(f.col, v.isEmpty() ? null : v); }
                default -> { String v = Validators.clean(raw); if ((f.req && v.isEmpty()) || v.length() > f.max) err.put(f.key, f.req && v.isEmpty() ? "This field is required." : "Maximum " + f.max + " characters."); else out.put(f.col, v.isEmpty() ? null : v); }
            }
        }
        if (!err.isEmpty()) throw new ApiException(400, "Please correct the highlighted fields.", err);
        return out;
    }

    @GetMapping("/api/admin/content/{kind}")
    public Map<String, Object> list(@PathVariable String kind) {
        Spec s = spec(kind);
        String where = s.fixedCol == null ? "" : " WHERE " + s.fixedCol + " = '" + s.fixedVal + "'";
        return Map.of("items", jdbc.queryForList("SELECT " + select(s) + " FROM " + s.table + where + " ORDER BY id DESC LIMIT 500"));
    }

    @PostMapping("/api/admin/content/{kind}")
    public ResponseEntity<Map<String, Object>> create(@PathVariable String kind, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        Spec s = spec(kind);
        if (kind.equals("gallery")) throw new ApiException(400, "Use the upload button to add pictures.");
        Map<String, Object> v = read(s, b);
        List<String> cols = new ArrayList<>(v.keySet()); List<Object> args = new ArrayList<>(v.values());
        if (s.fixedCol != null) { cols.add(s.fixedCol); args.add(s.fixedVal); }
        jdbc.update("INSERT INTO " + s.table + " (" + String.join(", ", cols) + ") VALUES (" + "?, ".repeat(cols.size() - 1) + "?)", args.toArray());
        log(req, "CONTENT_ADDED", kind);
        return ResponseEntity.status(201).body(Map.of("ok", true));
    }

    @PutMapping("/api/admin/content/{kind}/{id}")
    public Map<String, Object> update(@PathVariable String kind, @PathVariable long id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        Spec s = spec(kind);
        Map<String, Object> v = read(s, b);
        List<String> sets = new ArrayList<>(); for (String c : v.keySet()) sets.add(c + " = ?");
        List<Object> args = new ArrayList<>(v.values()); args.add(id);
        String where = s.fixedCol == null ? "" : " AND " + s.fixedCol + " = '" + s.fixedVal + "'";
        if (jdbc.update("UPDATE " + s.table + " SET " + String.join(", ", sets) + " WHERE id = ?" + where, args.toArray()) == 0) throw new ApiException(404, "Not found.");
        log(req, "CONTENT_UPDATED", kind + " " + id);
        return Map.of("ok", true);
    }

    @PatchMapping("/api/admin/content/{kind}/{id}/toggle")
    public Map<String, Object> toggle(@PathVariable String kind, @PathVariable long id, HttpServletRequest req) {
        Spec s = spec(kind);
        String where = s.fixedCol == null ? "" : " AND " + s.fixedCol + " = '" + s.fixedVal + "'";
        if (jdbc.update("UPDATE " + s.table + " SET active = 1 - active WHERE id = ?" + where, id) == 0) throw new ApiException(404, "Not found.");
        log(req, "CONTENT_TOGGLED", kind + " " + id);
        return Map.of("ok", true);
    }

    @DeleteMapping("/api/admin/content/{kind}/{id}")
    public Map<String, Object> delete(@PathVariable String kind, @PathVariable long id, HttpServletRequest req) throws IOException {
        Spec s = spec(kind);
        if (kind.equals("gallery")) {
            List<String> img = jdbc.queryForList("SELECT image FROM gallery WHERE id = ?", String.class, id);
            if (!img.isEmpty() && img.get(0).matches("uploads/[a-f0-9]{32}\\.(jpg|png)")) Files.deleteIfExists(uploads.resolve(img.get(0).substring(8)).normalize());
        }
        String where = s.fixedCol == null ? "" : " AND " + s.fixedCol + " = '" + s.fixedVal + "'";
        if (jdbc.update("DELETE FROM " + s.table + " WHERE id = ?" + where, id) == 0) throw new ApiException(404, "Not found.");
        log(req, "CONTENT_DELETED", kind + " " + id);
        return Map.of("ok", true);
    }

    /** Gallery upload: JPG or PNG only, up to 3 MB. The file type is checked from the file bytes, the picture is decoded to make sure it is a real image, and it is saved under a random name. */
    @PostMapping("/api/admin/gallery")
    public ResponseEntity<Map<String, Object>> upload(@RequestParam("file") MultipartFile file, @RequestParam String title, @RequestParam String category, HttpServletRequest req) throws IOException {
        String t = Validators.clean(title), c = Validators.clean(category);
        Map<String, String> err = new LinkedHashMap<>();
        if (t.isEmpty() || t.length() > 160) err.put("title", "Enter a title (up to 160 characters).");
        if (c.isEmpty() || c.length() > 40) err.put("category", "Enter a category (up to 40 characters).");
        if (file == null || file.isEmpty() || file.getSize() > 3 * 1024 * 1024) err.put("file", "Choose a JPG or PNG picture up to 3 MB.");
        if (!err.isEmpty()) throw new ApiException(400, "Please correct the highlighted fields.", err);
        byte[] data = file.getBytes();
        boolean jpg = data.length > 4 && (data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF;
        boolean png = data.length > 8 && (data[0] & 0xFF) == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G';
        if (!jpg && !png) throw new ApiException(400, "Only JPG and PNG pictures are allowed.", Map.of("file", "Only JPG and PNG pictures are allowed."));
        BufferedImage img;
        try { img = ImageIO.read(new ByteArrayInputStream(data)); } catch (Exception e) { img = null; }
        if (img == null || img.getWidth() < 100 || img.getHeight() < 100 || (long) img.getWidth() * img.getHeight() > 25_000_000L) throw new ApiException(400, "This file is not a usable picture.", Map.of("file", "This file is not a usable picture."));
        byte[] r = new byte[16]; rnd.nextBytes(r);
        String name = HexFormat.of().formatHex(r) + (png ? ".png" : ".jpg");
        Files.createDirectories(uploads);
        Files.write(uploads.resolve(name), data);
        jdbc.update("INSERT INTO gallery (title, category, image, width, height, sort_order) VALUES (?,?,?,?,?,5)", t, c, "uploads/" + name, img.getWidth(), img.getHeight());
        log(req, "GALLERY_UPLOAD", t);
        return ResponseEntity.status(201).body(Map.of("ok", true));
    }
}
