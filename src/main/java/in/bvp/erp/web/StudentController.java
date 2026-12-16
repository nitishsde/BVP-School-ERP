package in.bvp.erp.web;

import in.bvp.erp.security.AuthUser;
import in.bvp.erp.service.Audit;
import in.bvp.erp.service.DocService;
import in.bvp.erp.service.StudentService;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** A student only ever sees their own record. The student id comes from the session, never from the URL or the request body. */
@RestController
@RequestMapping("/api/student")
public class StudentController {
    private final JdbcTemplate jdbc;
    private final StudentService students;
    private final DocService docs;
    private final Audit audit;
    private final boolean trustProxy;

    public StudentController(JdbcTemplate jdbc, StudentService students, DocService docs, Audit audit, @Value("${app.trust-proxy}") boolean trustProxy) {
        this.jdbc = jdbc; this.students = students; this.docs = docs; this.audit = audit; this.trustProxy = trustProxy;
    }

    private static long sid(HttpServletRequest req) {
        AuthUser u = AuthController.user(req);
        if (u.studentId() == null) throw new ApiException(403, "You do not have access to this.");
        return u.studentId();
    }

    @GetMapping("/me")
    public Map<String, Object> me(HttpServletRequest req) {
        Map<String, Object> d = students.dashboard(sid(req));
        if (d == null) throw new ApiException(404, "No record found.");
        return d;
    }

    @PutMapping("/profile")
    public Map<String, Object> profile(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        long id = sid(req);
        Validators.Result v = Validators.studentSelf(b);
        if (!v.ok()) throw new ApiException(400, "Please correct the highlighted fields.", v.errors);
        jdbc.update("UPDATE students SET phone = ?, alt_phone = ?, email = ?, address = ? WHERE id = ?", v.value.get("phone"), PublicController.nul(v.value.get("altPhone")), PublicController.nul(v.value.get("email")), v.value.get("address"), id);
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), "STUDENT_PROFILE_UPDATE", null, Ip.of(req, trustProxy));
        return Map.of("ok", true);
    }

    /** Data for the dashboard graphs. */
    @GetMapping("/summary")
    public Map<String, Object> summary(HttpServletRequest req) {
        long id = sid(req);
        List<Map<String, Object>> att = new ArrayList<>();
        for (Map<String, Object> a : students.attendance(id)) {
            int w = ((Number) a.get("working")).intValue(), p = ((Number) a.get("present")).intValue();
            Map<String, Object> o = new LinkedHashMap<>(); o.put("label", a.get("month")); o.put("value", w == 0 ? 0 : Math.round(p * 100.0 / w)); att.add(o);
        }
        Map<String, Object> fee = jdbc.queryForMap("SELECT COALESCE(SUM(CASE WHEN status='PAID' THEN amount END),0) AS paid, COALESCE(SUM(CASE WHEN status='DUE' THEN amount END),0) AS due FROM student_fees WHERE student_id = ?", id);
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("attendance", att); o.put("marks", students.marks(id)); o.put("fees", fee);
        return o;
    }

    @GetMapping("/documents/{type}")
    public ResponseEntity<byte[]> document(@PathVariable String type, HttpServletRequest req) {
        AuthUser u = AuthController.user(req);
        DocService.Doc d = docs.make(type, sid(req), "student:" + u.username(), Ip.hash(Ip.of(req, trustProxy)));
        return PublicController.pdf(d);
    }

    /** Kept for the older dashboard button. */
    @GetMapping("/admit-card")
    public ResponseEntity<byte[]> admit(HttpServletRequest req) { return document("admit", req); }
}
