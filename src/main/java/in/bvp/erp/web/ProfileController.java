package in.bvp.erp.web;

import in.bvp.erp.security.AuthUser;
import in.bvp.erp.service.Audit;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Profile card for every role (admin, teacher, student): photo upload and additional information. */
@RestController
public class ProfileController {
    private final JdbcTemplate jdbc;
    private final Audit audit;
    private final boolean trustProxy;
    private final Path uploads;
    private final SecureRandom rnd = new SecureRandom();

    public ProfileController(JdbcTemplate jdbc, Audit audit, @Value("${app.trust-proxy}") boolean trustProxy, @Value("${app.upload-dir}") String dir) {
        this.jdbc = jdbc; this.audit = audit; this.trustProxy = trustProxy; this.uploads = Path.of(dir).toAbsolutePath().normalize();
    }

    @GetMapping("/api/profile/card")
    public Map<String, Object> card(HttpServletRequest req) {
        AuthUser u = AuthController.user(req);
        Map<String, Object> base = jdbc.queryForMap("SELECT username, LOWER(role) AS role, display_name AS name, email, phone FROM users WHERE id = ?", u.userId());
        Map<String, Object> o = new LinkedHashMap<>(base);
        List<Map<String, Object>> p = jdbc.queryForList("SELECT photo, about, address, alt_phone AS altPhone, emergency_contact AS emergencyContact, blood_group AS bloodGroup, qualification, experience, other_info AS otherInfo FROM user_profiles WHERE user_id = ?", u.userId());
        Map<String, Object> x = p.isEmpty() ? new LinkedHashMap<>() : new LinkedHashMap<>(p.get(0));
        for (String k : List.of("photo", "about", "address", "altPhone", "emergencyContact", "bloodGroup", "qualification", "experience", "otherInfo")) o.put(k, x.get(k) == null ? "" : x.get(k));
        List<List<String>> facts = new ArrayList<>();
        if (u.is("STUDENT") && u.studentId() != null) {
            List<Map<String, Object>> s = jdbc.queryForList("SELECT student_code, cls, section, roll_no, father_name, CAST(dob AS CHAR) AS dob, phone FROM students WHERE id = ?", u.studentId());
            if (!s.isEmpty()) { Map<String, Object> r = s.get(0); o.put("phone", r.get("phone")); facts.add(List.of("Student ID", String.valueOf(r.get("student_code")))); facts.add(List.of("Class", r.get("cls") + " " + r.get("section") + " | Roll " + r.get("roll_no"))); facts.add(List.of("Father", String.valueOf(r.get("father_name")))); facts.add(List.of("Date of birth", String.valueOf(r.get("dob")))); }
        } else if (u.is("TEACHER") && u.teacherId() != null) {
            List<Map<String, Object>> t = jdbc.queryForList("SELECT t.role_title, t.subject, ct.cls, ct.section FROM teachers t LEFT JOIN class_teachers ct ON ct.teacher_id = t.id WHERE t.id = ?", u.teacherId());
            if (!t.isEmpty()) { Map<String, Object> r = t.get(0); facts.add(List.of("Designation", String.valueOf(r.get("role_title")))); if (r.get("subject") != null) facts.add(List.of("Subject", String.valueOf(r.get("subject")))); facts.add(List.of("Class teacher of", r.get("cls") == null ? "Not assigned yet" : r.get("cls") + " " + r.get("section"))); }
        }
        o.put("facts", facts);
        return o;
    }

    private static String text(Object v, int max, String field, Map<String, String> errs) {
        String s = Validators.clean(v);
        if (s.length() > max) { errs.put(field, "Use up to " + max + " characters."); return ""; }
        if (s.matches(".*[<>].*")) { errs.put(field, "Do not use < or > characters."); return ""; }
        return s;
    }

    @PutMapping("/api/profile/extra")
    public Map<String, Object> saveExtra(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        AuthUser u = AuthController.user(req);
        Map<String, String> errs = new LinkedHashMap<>();
        String about = text(b.get("about"), 500, "about", errs), address = text(b.get("address"), 250, "address", errs), qual = text(b.get("qualification"), 120, "qualification", errs);
        String exp = text(b.get("experience"), 60, "experience", errs), other = text(b.get("otherInfo"), 500, "otherInfo", errs);
        String alt = Validators.phone(b.get("altPhone")), emer = Validators.phone(b.get("emergencyContact")), blood = Validators.clean(b.get("bloodGroup"));
        if (!alt.isEmpty() && !alt.matches("[6-9]\\d{9}")) errs.put("altPhone", "Enter a 10 digit mobile number.");
        if (!emer.isEmpty() && !emer.matches("[6-9]\\d{9}")) errs.put("emergencyContact", "Enter a 10 digit mobile number.");
        if (!Validators.BLOOD.contains(blood)) errs.put("bloodGroup", "Select a blood group.");
        if (!errs.isEmpty()) throw new ApiException(400, "Please correct the highlighted fields.", errs);
        jdbc.update("INSERT INTO user_profiles (user_id, about, address, alt_phone, emergency_contact, blood_group, qualification, experience, other_info) VALUES (?,?,?,?,?,?,?,?,?) "
                + "ON DUPLICATE KEY UPDATE about = VALUES(about), address = VALUES(address), alt_phone = VALUES(alt_phone), emergency_contact = VALUES(emergency_contact), blood_group = VALUES(blood_group), qualification = VALUES(qualification), experience = VALUES(experience), other_info = VALUES(other_info)",
                u.userId(), nul(about), nul(address), nul(alt), nul(emer), nul(blood), nul(qual), nul(exp), nul(other));
        audit.log(u.userId(), u.username(), "PROFILE_EXTRA_UPDATE", null, Ip.of(req, trustProxy));
        return Map.of("ok", true);
    }

    private static Object nul(String s) { return s == null || s.isEmpty() ? null : s; }

    /** Profile photo: JPG or PNG up to 3 MB. The bytes are checked, the picture is decoded, cropped to a square and saved again as a small JPEG (this also removes hidden camera data such as location). */
    @PostMapping("/api/profile/photo")
    public Map<String, Object> photo(@RequestParam("file") MultipartFile file, HttpServletRequest req) throws IOException {
        AuthUser u = AuthController.user(req);
        if (file == null || file.isEmpty()) throw new ApiException(400, "Choose a picture.");
        if (file.getSize() > 3L * 1024 * 1024) throw new ApiException(400, "The picture must be smaller than 3 MB.");
        byte[] data = file.getBytes();
        boolean jpg = data.length > 4 && (data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF;
        boolean png = data.length > 8 && (data[0] & 0xFF) == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G';
        if (!jpg && !png) throw new ApiException(400, "Only JPG or PNG pictures are allowed.");
        BufferedImage img;
        try { img = ImageIO.read(new ByteArrayInputStream(data)); } catch (Exception e) { img = null; }
        if (img == null || img.getWidth() < 80 || img.getHeight() < 80 || img.getWidth() > 8000 || img.getHeight() > 8000) throw new ApiException(400, "This is not a usable picture (at least 80 x 80 pixels).");
        int side = Math.min(img.getWidth(), img.getHeight()), x = (img.getWidth() - side) / 2, y = (img.getHeight() - side) / 2, out = Math.min(480, side);
        BufferedImage sq = new BufferedImage(out, out, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = sq.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setColor(Color.WHITE); g.fillRect(0, 0, out, out);
        g.drawImage(img.getSubimage(x, y, side, side), 0, 0, out, out, null); g.dispose();
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        ImageIO.write(sq, "jpg", bos);
        byte[] raw = new byte[16]; rnd.nextBytes(raw);
        String name = "prof-" + HexFormat.of().formatHex(raw) + ".jpg";
        Files.createDirectories(uploads);
        Files.write(uploads.resolve(name), bos.toByteArray());
        removeOld(u.userId());
        jdbc.update("INSERT INTO user_profiles (user_id, photo) VALUES (?,?) ON DUPLICATE KEY UPDATE photo = VALUES(photo)", u.userId(), "uploads/" + name);
        audit.log(u.userId(), u.username(), "PROFILE_PHOTO", null, Ip.of(req, trustProxy));
        return Map.of("ok", true, "photo", "uploads/" + name);
    }

    @DeleteMapping("/api/profile/photo")
    public Map<String, Object> removePhoto(HttpServletRequest req) throws IOException {
        AuthUser u = AuthController.user(req);
        removeOld(u.userId());
        jdbc.update("UPDATE user_profiles SET photo = NULL WHERE user_id = ?", u.userId());
        return Map.of("ok", true);
    }

    private void removeOld(long userId) throws IOException {
        List<String> old = jdbc.queryForList("SELECT photo FROM user_profiles WHERE user_id = ? AND photo IS NOT NULL", String.class, userId);
        if (!old.isEmpty() && old.get(0).matches("uploads/prof-[a-f0-9]{32}\\.jpg")) Files.deleteIfExists(uploads.resolve(old.get(0).substring(8)).normalize());
    }
}
