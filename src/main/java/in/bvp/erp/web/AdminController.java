package in.bvp.erp.web;

import in.bvp.erp.security.AuthUser;
import in.bvp.erp.security.PasswordService;
import in.bvp.erp.security.SessionService;
import in.bvp.erp.service.Audit;
import in.bvp.erp.service.DocService;
import in.bvp.erp.service.Notifier;
import in.bvp.erp.util.Csv;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Administrator area. Every route is reached only after the security filter has confirmed an ADMIN session. All SQL uses bound parameters. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final JdbcTemplate jdbc;
    private final PasswordService passwords;
    private final SessionService sessions;
    private final Audit audit;
    private final DocService docs;
    private final Notifier notifier;
    private final boolean trustProxy;

    public AdminController(JdbcTemplate jdbc, PasswordService passwords, SessionService sessions, Audit audit, DocService docs, Notifier notifier, @Value("${app.trust-proxy}") boolean trustProxy) {
        this.notifier = notifier;
        this.jdbc = jdbc; this.passwords = passwords; this.sessions = sessions; this.audit = audit; this.docs = docs; this.trustProxy = trustProxy;
    }

    private void log(HttpServletRequest req, String action, String detail) {
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), action, detail, Ip.of(req, trustProxy));
    }

    private static Map<String, Object> page(List<Map<String, Object>> items, Integer total, int page, int size) {
        Map<String, Object> o = new LinkedHashMap<>(); o.put("items", items); o.put("total", total); o.put("page", page); o.put("size", size); return o;
    }

    private static String like(String q) { return "%" + q.trim().replace("\\", "").replace("%", "").replace("_", "") + "%"; }

    private static ResponseEntity<byte[]> csv(String name, String text) {
        return ResponseEntity.ok().contentType(new MediaType("text", "csv", StandardCharsets.UTF_8)).header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + name + "\"")
                .header("Cache-Control", "no-store").body(text.getBytes(StandardCharsets.UTF_8));
    }

    // ---------------------------------------------------------------- dashboard
    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {
        Map<String, Object> k = new LinkedHashMap<>();
        k.put("students", jdbc.queryForObject("SELECT COUNT(*) FROM students WHERE status = 'ACTIVE'", Integer.class));
        k.put("teachers", jdbc.queryForObject("SELECT COUNT(*) FROM teachers WHERE active = 1", Integer.class));
        k.put("studentLogins", jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE role = 'STUDENT'", Integer.class));
        k.put("newAdmissions", jdbc.queryForObject("SELECT COUNT(*) FROM admissions WHERE status = 'NEW'", Integer.class));
        k.put("newEnquiries", jdbc.queryForObject("SELECT COUNT(*) FROM enquiries WHERE status = 'NEW'", Integer.class));
        k.put("feeCollected", jdbc.queryForObject("SELECT COALESCE(SUM(amount),0) FROM student_fees WHERE status = 'PAID'", Double.class));
        k.put("feeDue", jdbc.queryForObject("SELECT COALESCE(SUM(amount),0) FROM student_fees WHERE status = 'DUE'", Double.class));
        k.put("attendance", jdbc.queryForObject("SELECT COALESCE(ROUND(100 * SUM(present_days) / NULLIF(SUM(working_days),0), 1), 0) FROM attendance_monthly", Double.class));
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("byClass", jdbc.queryForList("SELECT cls AS label, COUNT(*) AS value FROM students WHERE status = 'ACTIVE' GROUP BY cls ORDER BY MIN(id)"));
        c.put("gender", jdbc.queryForList("SELECT gender AS label, COUNT(*) AS value FROM students WHERE status = 'ACTIVE' GROUP BY gender"));
        c.put("collection", jdbc.queryForList("SELECT fee_month AS label, SUM(amount) AS value FROM student_fees WHERE status = 'PAID' GROUP BY fee_month ORDER BY fee_month"));
        c.put("attendance", jdbc.queryForList("SELECT ym AS label, ROUND(100 * SUM(present_days) / SUM(working_days), 1) AS value FROM attendance_monthly GROUP BY ym ORDER BY ym"));
        c.put("feeStatus", jdbc.queryForList("SELECT status AS label, COUNT(*) AS value FROM student_fees GROUP BY status"));
        c.put("enquiries", jdbc.queryForList("SELECT enquiry_type AS label, COUNT(*) AS value FROM enquiries GROUP BY enquiry_type"));
        Map<String, Object> o = new LinkedHashMap<>(); o.put("kpi", k); o.put("charts", c);
        o.put("recent", jdbc.queryForList("SELECT ref_no AS ref, student_name AS name, cls, CAST(created_at AS CHAR) AS at, LOWER(status) AS status FROM admissions ORDER BY id DESC LIMIT 6"));
        return o;
    }

    // ---------------------------------------------------------------- students
    private static final Map<String, String> SORT = Map.of("name", "s.name", "code", "s.student_code", "class", "s.cls, s.section, s.roll_no", "roll", "s.roll_no", "village", "s.village");

    private record Q(String where, List<Object> args) {}

    private Q studentFilter(String q, String cls, String section, String status, String login) {
        StringBuilder w = new StringBuilder(" WHERE 1=1");
        List<Object> a = new ArrayList<>();
        if (q != null && !q.isBlank()) { w.append(" AND (s.name LIKE ? OR s.student_code LIKE ? OR s.father_name LIKE ? OR s.phone LIKE ?)"); String l = like(q); a.add(l); a.add(l); a.add(l); a.add(l); }
        if (cls != null && !cls.isBlank()) { w.append(" AND s.cls = ?"); a.add(cls); }
        if (section != null && !section.isBlank()) { w.append(" AND s.section = ?"); a.add(section); }
        w.append(" AND s.status = ?"); a.add(status == null || status.isBlank() ? "ACTIVE" : status);
        if ("yes".equals(login)) w.append(" AND u.id IS NOT NULL"); else if ("no".equals(login)) w.append(" AND u.id IS NULL");
        return new Q(w.toString(), a);
    }

    @GetMapping("/students")
    public Map<String, Object> students(@RequestParam(required = false) String q, @RequestParam(required = false) String cls, @RequestParam(required = false) String section,
                                        @RequestParam(required = false) String status, @RequestParam(required = false) String login, @RequestParam(defaultValue = "class") String sort,
                                        @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "25") int size) {
        int sz = Math.max(1, Math.min(size, 100)), pg = Math.max(1, page);
        Q f = studentFilter(q, cls, section, status, login);
        String from = " FROM students s LEFT JOIN users u ON u.student_id = s.id" + f.where;
        Integer total = jdbc.queryForObject("SELECT COUNT(*)" + from, Integer.class, f.args.toArray());
        List<Object> a = new ArrayList<>(f.args); a.add(sz); a.add((pg - 1) * sz);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.id, s.student_code AS code, s.name, s.father_name AS fatherName, s.cls, s.section, s.roll_no AS rollNo, s.phone, s.village, s.status, (u.id IS NOT NULL) AS hasLogin"
                + from + " ORDER BY " + SORT.getOrDefault(sort, SORT.get("class")) + " LIMIT ? OFFSET ?", a.toArray());
        return page(rows, total, pg, sz);
    }

    @GetMapping("/students/export")
    public ResponseEntity<byte[]> exportStudents(@RequestParam(required = false) String q, @RequestParam(required = false) String cls, @RequestParam(required = false) String section,
                                                 @RequestParam(required = false) String status, HttpServletRequest req) {
        Q f = studentFilter(q, cls, section, status, null);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.student_code AS code, s.name, s.father_name AS fatherName, s.mother_name AS motherName, s.gender, CAST(s.dob AS CHAR) AS dob, s.cls, s.section, s.roll_no AS rollNo, s.phone, s.alt_phone AS altPhone, s.email, s.address, s.village, s.pincode, s.blood_group AS bloodGroup, s.category, CAST(s.admission_date AS CHAR) AS admissionDate, s.status FROM students s LEFT JOIN users u ON u.student_id = s.id"
                + f.where + " ORDER BY s.cls, s.section, s.roll_no, s.id LIMIT 25000", f.args.toArray());
        log(req, "EXPORT_STUDENTS", rows.size() + " rows");
        List<String> keys = List.of("code", "name", "fatherName", "motherName", "gender", "dob", "cls", "section", "rollNo", "phone", "altPhone", "email", "address", "village", "pincode", "bloodGroup", "category", "admissionDate", "status");
        return csv("students.csv", Csv.of(List.of("Student ID", "Name", "Father", "Mother", "Gender", "DOB", "Class", "Section", "Roll", "Phone", "Alt phone", "Email", "Address", "Village", "PIN", "Blood group", "Category", "Admission date", "Status"), rows, keys));
    }

    @GetMapping("/students/{id}")
    public Map<String, Object> student(@PathVariable long id) {
        List<Map<String, Object>> r = jdbc.queryForList("SELECT s.id, s.student_code AS code, s.name, s.father_name AS fatherName, s.mother_name AS motherName, s.gender, CAST(s.dob AS CHAR) AS dob, s.cls, s.section, s.roll_no AS rollNo, s.phone, s.alt_phone AS altPhone, s.email, s.address, s.village, s.pincode, s.blood_group AS bloodGroup, s.category, s.prev_school AS prevSchool, CAST(s.admission_date AS CHAR) AS admissionDate, s.transport, s.pickup_point AS pickupPoint, s.status, (u.id IS NOT NULL) AS hasLogin, CAST(u.last_login AS CHAR) AS lastLogin FROM students s LEFT JOIN users u ON u.student_id = s.id WHERE s.id = ?", id);
        if (r.isEmpty()) throw new ApiException(404, "Student not found.");
        Map<String, Object> o = new LinkedHashMap<>(r.get(0));
        o.put("feeDue", jdbc.queryForObject("SELECT COALESCE(SUM(amount),0) FROM student_fees WHERE student_id = ? AND status = 'DUE'", Double.class, id));
        o.put("attendance", jdbc.queryForObject("SELECT COALESCE(ROUND(100 * SUM(present_days) / NULLIF(SUM(working_days),0), 1), 0) FROM attendance_monthly WHERE student_id = ?", Double.class, id));
        return o;
    }

    private static Object[] studentArgs(Validators.Result v) {
        Map<String, Object> x = v.value;
        return new Object[]{x.get("name"), x.get("fatherName"), PublicController.nul(x.get("motherName")), x.get("gender"), x.get("dob"), x.get("cls"), x.get("section"), Integer.parseInt((String) x.get("rollNo")), x.get("phone"),
                PublicController.nul(x.get("altPhone")), PublicController.nul(x.get("email")), x.get("address"), x.get("village"), PublicController.nul(x.get("pincode")), PublicController.nul(x.get("bloodGroup")),
                PublicController.nul(x.get("category")), PublicController.nul(x.get("prevSchool")), x.get("admissionDate"), x.get("transport"), PublicController.nul(x.get("pickupPoint")), x.get("status")};
    }

    private static final String STUDENT_COLS = "name = ?, father_name = ?, mother_name = ?, gender = ?, dob = ?, cls = ?, section = ?, roll_no = ?, phone = ?, alt_phone = ?, email = ?, address = ?, village = ?, pincode = ?, blood_group = ?, category = ?, prev_school = ?, admission_date = ?, transport = ?, pickup_point = ?, status = ?";

    /** Creates the row and gives it the printed ID number BVP + year + sequence (for example BVP26-1561). */
    private String insertStudent(Validators.Result v) {
        Object[] a = studentArgs(v);
        String tmp = "TMP" + java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 14);
        Object[] all = new Object[a.length + 1]; all[0] = tmp; System.arraycopy(a, 0, all, 1, a.length);
        jdbc.update("INSERT INTO students (student_code, name, father_name, mother_name, gender, dob, cls, section, roll_no, phone, alt_phone, email, address, village, pincode, blood_group, category, prev_school, admission_date, transport, pickup_point, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", all);
        Long id = jdbc.queryForObject("SELECT id FROM students WHERE student_code = ?", Long.class, tmp);
        String code = String.format("BVP%02d-%04d", LocalDate.now().getYear() % 100, id);
        jdbc.update("UPDATE students SET student_code = ? WHERE id = ?", code, id);
        return code;
    }

    @PostMapping("/students")
    public ResponseEntity<Map<String, Object>> addStudent(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        Validators.Result v = Validators.student(b);
        if (!v.ok()) throw new ApiException(400, "Please correct the highlighted fields.", v.errors);
        String code = insertStudent(v);
        log(req, "STUDENT_ADDED", code);
        return ResponseEntity.status(201).body(Map.of("ok", true, "code", code));
    }

    @PutMapping("/students/{id}")
    public Map<String, Object> updateStudent(@PathVariable long id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        Validators.Result v = Validators.student(b);
        if (!v.ok()) throw new ApiException(400, "Please correct the highlighted fields.", v.errors);
        Object[] a = studentArgs(v); Object[] all = new Object[a.length + 1]; System.arraycopy(a, 0, all, 0, a.length); all[a.length] = id;
        if (jdbc.update("UPDATE students SET " + STUDENT_COLS + " WHERE id = ?", all) == 0) throw new ApiException(404, "Student not found.");
        if (!"ACTIVE".equals(v.s("status"))) { jdbc.update("UPDATE users SET active = 0 WHERE student_id = ?", id); jdbc.update("DELETE s FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.student_id = ?", id); }
        else jdbc.update("UPDATE users SET active = 1 WHERE student_id = ?", id);
        jdbc.update("UPDATE users SET display_name = ? WHERE student_id = ?", v.s("name"), id);
        log(req, "STUDENT_UPDATED", "id " + id);
        return Map.of("ok", true);
    }

    /** Students are never hard deleted: they are marked LEFT and their login is switched off, so fee and attendance history stays. */
    @DeleteMapping("/students/{id}")
    public Map<String, Object> removeStudent(@PathVariable long id, HttpServletRequest req) {
        if (jdbc.update("UPDATE students SET status = 'LEFT' WHERE id = ?", id) == 0) throw new ApiException(404, "Student not found.");
        jdbc.update("UPDATE users SET active = 0 WHERE student_id = ?", id);
        jdbc.update("DELETE s FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.student_id = ?", id);
        log(req, "STUDENT_REMOVED", "id " + id);
        return Map.of("ok", true);
    }

    @GetMapping("/students/{id}/documents/{type}")
    public ResponseEntity<byte[]> studentDocument(@PathVariable long id, @PathVariable String type, HttpServletRequest req) {
        AuthUser u = AuthController.user(req);
        DocService.Doc d = docs.make(type, id, "admin:" + u.username(), Ip.hash(Ip.of(req, trustProxy)));
        return PublicController.pdf(d);
    }

    // ---------------------------------------------------------------- logins (user ID + password made by the admin)
    private Map<String, Object> issueStudentLogin(long studentId) {
        Map<String, Object> s = jdbc.queryForMap("SELECT student_code, name, phone FROM students WHERE id = ?", studentId);
        String code = (String) s.get("student_code"), pw = passwords.generate(10), hash = passwords.hashGenerated(pw);
        List<Long> ex = jdbc.queryForList("SELECT id FROM users WHERE student_id = ?", Long.class, studentId);
        if (ex.isEmpty()) jdbc.update("INSERT INTO users (username, password_hash, role, display_name, student_id, must_change_password) VALUES (?,?, 'STUDENT', ?, ?, 0)", code, hash, s.get("name"), studentId);
        else { jdbc.update("UPDATE users SET password_hash = ?, active = 1, failed_attempts = 0, locked_until = NULL WHERE id = ?", hash, ex.get(0)); sessions.revokeAllForUser(ex.get(0)); }
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("username", code); o.put("password", pw); o.put("name", s.get("name"));
        o.put("sms", notifier.accountCreated("student", (String) s.get("name"), code, pw, (String) s.get("phone"), studentId));
        return o;
    }

    @PostMapping("/students/{id}/credentials")
    public Map<String, Object> studentCredentials(@PathVariable long id, HttpServletRequest req) {
        if (jdbc.queryForObject("SELECT COUNT(*) FROM students WHERE id = ? AND status = 'ACTIVE'", Integer.class, id) == 0) throw new ApiException(404, "Student not found or not active.");
        Map<String, Object> o = issueStudentLogin(id);
        log(req, "CREDENTIALS_ISSUED", (String) o.get("username"));
        return o;
    }

    @PostMapping("/credentials/bulk")
    public Map<String, Object> bulk(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        String cls = Validators.clean(b.get("cls")), sec = Validators.clean(b.get("section"));
        if (!Validators.STUDENT_CLASSES.contains(cls)) throw new ApiException(400, "Select a class.");
        List<Object> a = new ArrayList<>(); a.add(cls);
        String w = "";
        if (!sec.isEmpty()) { w = " AND s.section = ?"; a.add(sec); }
        List<Map<String, Object>> list = jdbc.queryForList("SELECT s.id, s.student_code AS code, s.cls, s.section, s.roll_no AS rollNo FROM students s LEFT JOIN users u ON u.student_id = s.id WHERE u.id IS NULL AND s.status = 'ACTIVE' AND s.cls = ?" + w + " ORDER BY s.section, s.roll_no LIMIT 100", a.toArray());
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> s : list) {
            Map<String, Object> c = issueStudentLogin(((Number) s.get("id")).longValue());
            c.put("cls", s.get("cls")); c.put("section", s.get("section")); c.put("rollNo", s.get("rollNo"));
            out.add(c);
        }
        log(req, "CREDENTIALS_BULK", cls + " " + sec + " " + out.size());
        return Map.of("created", out.size(), "items", out, "more", list.size() == 100);
    }

    @GetMapping("/users")
    public Map<String, Object> users(@RequestParam(required = false) String role, @RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "25") int size) {
        int sz = Math.max(1, Math.min(size, 100)), pg = Math.max(1, page);
        StringBuilder w = new StringBuilder(" WHERE 1=1"); List<Object> a = new ArrayList<>();
        if (role != null && List.of("ADMIN", "TEACHER", "STUDENT").contains(role)) { w.append(" AND role = ?"); a.add(role); }
        if (q != null && !q.isBlank()) { w.append(" AND (username LIKE ? OR display_name LIKE ?)"); a.add(like(q)); a.add(like(q)); }
        Integer total = jdbc.queryForObject("SELECT COUNT(*) FROM users" + w, Integer.class, a.toArray());
        List<Object> a2 = new ArrayList<>(a); a2.add(sz); a2.add((pg - 1) * sz);
        return page(jdbc.queryForList("SELECT id, username, role, display_name AS name, active, (locked_until IS NOT NULL AND locked_until > NOW()) AS locked, CAST(last_login AS CHAR) AS lastLogin FROM users" + w + " ORDER BY id DESC LIMIT ? OFFSET ?", a2.toArray()), total, pg, sz);
    }

    @PatchMapping("/users/{id}")
    public Map<String, Object> userState(@PathVariable long id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        AuthUser me = AuthController.user(req);
        boolean active = Boolean.TRUE.equals(b.get("active"));
        if (id == me.userId() && !active) throw new ApiException(400, "You cannot switch off your own account.");
        if (jdbc.update("UPDATE users SET active = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?", active ? 1 : 0, id) == 0) throw new ApiException(404, "User not found.");
        if (!active) sessions.revokeAllForUser(id);
        log(req, active ? "USER_ENABLED" : "USER_DISABLED", "user " + id);
        return Map.of("ok", true);
    }

    @PostMapping("/users/{id}/reset")
    public Map<String, Object> reset(@PathVariable long id, HttpServletRequest req) {
        List<Map<String, Object>> r = jdbc.queryForList("SELECT username, role FROM users WHERE id = ?", id);
        if (r.isEmpty()) throw new ApiException(404, "User not found.");
        if ("ADMIN".equals(r.get(0).get("role"))) throw new ApiException(400, "Admin passwords are changed from the profile page.");
        String pw = passwords.generate(10);
        jdbc.update("UPDATE users SET password_hash = ?, failed_attempts = 0, locked_until = NULL, active = 1 WHERE id = ?", passwords.hashGenerated(pw), id);
        sessions.revokeAllForUser(id);
        log(req, "PASSWORD_RESET", (String) r.get(0).get("username"));
        return Map.of("username", r.get(0).get("username"), "password", pw);
    }

    // ---------------------------------------------------------------- teachers
    @GetMapping("/teachers")
    public Map<String, Object> teachers() {
        return Map.of("items", jdbc.queryForList("SELECT t.id, t.name, t.role_title AS roleTitle, t.subject, t.qualification, t.phone, t.email, t.classes_assigned AS classesAssigned, t.bio, t.active, u.username, ct.cls AS classTeacherCls, ct.section AS classTeacherSection, (SELECT COUNT(*) FROM students s WHERE s.cls = ct.cls AND s.section = ct.section AND s.status = 'ACTIVE') AS classStudents FROM teachers t LEFT JOIN users u ON u.teacher_id = t.id LEFT JOIN class_teachers ct ON ct.teacher_id = t.id ORDER BY t.sort_order, t.id"));
    }

    @PostMapping("/teachers")
    public ResponseEntity<Map<String, Object>> addTeacher(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        Validators.Result v = Validators.teacher(b);
        if (!v.ok()) throw new ApiException(400, "Please correct the highlighted fields.", v.errors);
        Map<String, Object> x = v.value;
        jdbc.update("INSERT INTO teachers (name, role_title, subject, qualification, classes_assigned, bio, phone, email, sort_order) VALUES (?,?,?,?,?,?,?,?, 500)", x.get("name"), x.get("roleTitle"), PublicController.nul(x.get("subject")), PublicController.nul(x.get("qualification")),
                PublicController.nul(x.get("classesAssigned")), PublicController.nul(x.get("bio")), PublicController.nul(x.get("phone")), PublicController.nul(x.get("email")));
        log(req, "TEACHER_ADDED", (String) x.get("name"));
        return ResponseEntity.status(201).body(Map.of("ok", true));
    }

    @PutMapping("/teachers/{id}")
    public Map<String, Object> editTeacher(@PathVariable long id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        Validators.Result v = Validators.teacher(b);
        if (!v.ok()) throw new ApiException(400, "Please correct the highlighted fields.", v.errors);
        Map<String, Object> x = v.value;
        boolean active = !Boolean.FALSE.equals(b.get("active"));
        if (jdbc.update("UPDATE teachers SET name = ?, role_title = ?, subject = ?, qualification = ?, classes_assigned = ?, bio = ?, phone = ?, email = ?, active = ? WHERE id = ?", x.get("name"), x.get("roleTitle"), PublicController.nul(x.get("subject")),
                PublicController.nul(x.get("qualification")), PublicController.nul(x.get("classesAssigned")), PublicController.nul(x.get("bio")), PublicController.nul(x.get("phone")), PublicController.nul(x.get("email")), active ? 1 : 0, id) == 0)
            throw new ApiException(404, "Teacher not found.");
        jdbc.update("UPDATE users SET display_name = ?, active = ? WHERE teacher_id = ?", x.get("name"), active ? 1 : 0, id);
        log(req, "TEACHER_UPDATED", "id " + id);
        return Map.of("ok", true);
    }

    @PostMapping("/teachers/{id}/credentials")
    public Map<String, Object> teacherCredentials(@PathVariable long id, HttpServletRequest req) {
        List<Map<String, Object>> t = jdbc.queryForList("SELECT name, phone FROM teachers WHERE id = ?", id);
        if (t.isEmpty()) throw new ApiException(404, "Teacher not found.");
        String pw = passwords.generate(10), hash = passwords.hashGenerated(pw), username = String.format("TCH%03d", id);
        List<Long> ex = jdbc.queryForList("SELECT id FROM users WHERE teacher_id = ?", Long.class, id);
        if (ex.isEmpty()) jdbc.update("INSERT INTO users (username, password_hash, role, display_name, teacher_id) VALUES (?,?, 'TEACHER', ?, ?)", username, hash, t.get(0).get("name"), id);
        else { jdbc.update("UPDATE users SET password_hash = ?, active = 1, failed_attempts = 0, locked_until = NULL WHERE id = ?", hash, ex.get(0)); sessions.revokeAllForUser(ex.get(0)); username = jdbc.queryForObject("SELECT username FROM users WHERE id = ?", String.class, ex.get(0)); }
        log(req, "CREDENTIALS_ISSUED", username);
        String sms = notifier.accountCreated("teacher", (String) t.get(0).get("name"), username, pw, (String) t.get(0).get("phone"), null);
        return Map.of("username", username, "password", pw, "name", t.get(0).get("name"), "sms", sms);
    }

    /** The admin chooses which teacher is the class teacher of a class and section. Only that teacher sees the students of that class. cls empty = remove the assignment. */
    @PutMapping("/teachers/{id}/class")
    public Map<String, Object> assignClass(@PathVariable long id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        if (jdbc.queryForObject("SELECT COUNT(*) FROM teachers WHERE id = ?", Integer.class, id) == 0) throw new ApiException(404, "Teacher not found.");
        String cls = Validators.clean(b.get("cls")), sec = Validators.clean(b.get("section")).toUpperCase();
        if (cls.isEmpty()) {
            jdbc.update("DELETE FROM class_teachers WHERE teacher_id = ?", id);
            log(req, "CLASS_UNASSIGNED", "teacher " + id);
            return Map.of("ok", true);
        }
        if (!Validators.STUDENT_CLASSES.contains(cls)) throw new ApiException(400, "Select a class.", Map.of("cls", "Select a class."));
        if (!sec.matches("[A-Z]")) sec = "A";
        List<Map<String, Object>> taken = jdbc.queryForList("SELECT t.name FROM class_teachers ct JOIN teachers t ON t.id = ct.teacher_id WHERE ct.cls = ? AND ct.section = ? AND ct.teacher_id <> ?", cls, sec, id);
        if (!taken.isEmpty()) throw new ApiException(409, cls + " " + sec + " already has a class teacher (" + taken.get(0).get("name") + "). Remove that assignment first.", Map.of("cls", "Already assigned."));
        jdbc.update("DELETE FROM class_teachers WHERE teacher_id = ?", id);
        jdbc.update("INSERT INTO class_teachers (cls, section, teacher_id) VALUES (?,?,?)", cls, sec, id);
        log(req, "CLASS_ASSIGNED", "teacher " + id + " -> " + cls + " " + sec);
        return Map.of("ok", true, "cls", cls, "section", sec);
    }

    // ---------------------------------------------------------------- fees
    @GetMapping("/fees")
    public Map<String, Object> fees(@RequestParam(required = false) String status, @RequestParam(required = false) String cls, @RequestParam(required = false) String q, @RequestParam(required = false) String month,
                                    @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "25") int size) {
        int sz = Math.max(1, Math.min(size, 100)), pg = Math.max(1, page);
        StringBuilder w = new StringBuilder(" WHERE 1=1"); List<Object> a = new ArrayList<>();
        if (status != null && List.of("PAID", "DUE").contains(status)) { w.append(" AND f.status = ?"); a.add(status); }
        if (cls != null && !cls.isBlank()) { w.append(" AND s.cls = ?"); a.add(cls); }
        if (month != null && month.matches("\\d{4}-\\d{2}")) { w.append(" AND f.fee_month = ?"); a.add(month); }
        if (q != null && !q.isBlank()) { w.append(" AND (s.name LIKE ? OR s.student_code LIKE ?)"); a.add(like(q)); a.add(like(q)); }
        String from = " FROM student_fees f JOIN students s ON s.id = f.student_id" + w;
        Integer total = jdbc.queryForObject("SELECT COUNT(*)" + from, Integer.class, a.toArray());
        List<Object> a2 = new ArrayList<>(a); a2.add(sz); a2.add((pg - 1) * sz);
        Map<String, Object> o = page(jdbc.queryForList("SELECT f.id, s.student_code AS code, s.name, s.cls, s.section, f.fee_month AS month, f.amount, f.status, CAST(f.paid_on AS CHAR) AS paidOn, f.receipt_no AS receiptNo" + from + " ORDER BY f.fee_month DESC, s.cls, s.roll_no LIMIT ? OFFSET ?", a2.toArray()), total, pg, sz);
        o.put("sumDue", jdbc.queryForObject("SELECT COALESCE(SUM(f.amount),0)" + from + " AND f.status = 'DUE'", Double.class, a.toArray()));
        return o;
    }

    @PostMapping("/fees/{id}/pay")
    public Map<String, Object> pay(@PathVariable long id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        String mode = Validators.clean(b.get("mode"));
        if (!List.of("Cash", "UPI", "Cheque", "Card").contains(mode)) throw new ApiException(400, "Select how the fee was paid.");
        String receipt = String.format("RCPT%02d-%06d", LocalDate.now().getYear() % 100, id);
        if (jdbc.update("UPDATE student_fees SET status = 'PAID', paid_on = CURDATE(), pay_mode = ?, receipt_no = COALESCE(receipt_no, ?) WHERE id = ? AND status = 'DUE'", mode, receipt, id) == 0) throw new ApiException(404, "This fee is not due or was not found.");
        log(req, "FEE_PAID", "fee " + id + " " + mode);
        if (notifier.on("auto_fee_receipt")) notifier.feeReceipt(id);
        return Map.of("ok", true, "receiptNo", jdbc.queryForObject("SELECT receipt_no FROM student_fees WHERE id = ?", String.class, id));
    }

    @PostMapping("/fees/generate")
    public Map<String, Object> generate(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        String ym = Validators.clean(b.get("month"));
        if (!ym.matches("20\\d{2}-(0[1-9]|1[0-2])")) throw new ApiException(400, "Enter the month as YYYY-MM.");
        int n = jdbc.update("INSERT IGNORE INTO student_fees (student_id, fee_month, amount, status) SELECT s.id, ?, (SELECT f.amount FROM student_fees f WHERE f.student_id = s.id ORDER BY f.fee_month DESC LIMIT 1), 'DUE' FROM students s WHERE s.status = 'ACTIVE' AND EXISTS (SELECT 1 FROM student_fees f2 WHERE f2.student_id = s.id)", ym);
        log(req, "FEES_GENERATED", ym + " " + n);
        return Map.of("ok", true, "created", n);
    }

    // ---------------------------------------------------------------- admission forms and enquiries (data tables)
    private static final String ADM = "ref_no AS ref, student_name AS studentName, father_name AS fatherName, mother_name AS motherName, gender, CAST(dob AS CHAR) AS dob, cls, phone, alt_phone AS altPhone, email, address, village, pincode, prev_school AS prevSchool, prev_class AS prevClass, prev_percent AS prevPercent, father_occupation AS fatherOccupation, target_year AS targetYear, transport, pickup_point AS pickupPoint, LOWER(status) AS status, CAST(created_at AS CHAR) AS createdAt";

    private Q simpleFilter(String status, String q, String... cols) {
        StringBuilder w = new StringBuilder(" WHERE 1=1"); List<Object> a = new ArrayList<>();
        if (status != null && List.of("new", "contacted", "closed").contains(status)) { w.append(" AND status = ?"); a.add(status.toUpperCase()); }
        if (q != null && !q.isBlank()) { w.append(" AND ("); for (int i = 0; i < cols.length; i++) { if (i > 0) w.append(" OR "); w.append(cols[i]).append(" LIKE ?"); a.add(like(q)); } w.append(")"); }
        return new Q(w.toString(), a);
    }

    @GetMapping("/admissions")
    public Map<String, Object> admissions(@RequestParam(required = false) String status, @RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "25") int size) {
        int sz = Math.max(1, Math.min(size, 100)), pg = Math.max(1, page);
        Q f = simpleFilter(status, q, "student_name", "father_name", "phone", "ref_no");
        Integer total = jdbc.queryForObject("SELECT COUNT(*) FROM admissions" + f.where, Integer.class, f.args.toArray());
        List<Object> a = new ArrayList<>(f.args); a.add(sz); a.add((pg - 1) * sz);
        return page(jdbc.queryForList("SELECT " + ADM + " FROM admissions" + f.where + " ORDER BY id DESC LIMIT ? OFFSET ?", a.toArray()), total, pg, sz);
    }

    @GetMapping("/admissions/export")
    public ResponseEntity<byte[]> exportAdmissions(@RequestParam(required = false) String status, HttpServletRequest req) {
        Q f = simpleFilter(status, null);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT " + ADM + " FROM admissions" + f.where + " ORDER BY id DESC LIMIT 5000", f.args.toArray());
        log(req, "EXPORT_ADMISSIONS", rows.size() + " rows");
        return csv("admissions.csv", Csv.of(List.of("Reference", "Student", "Father", "Mother", "Gender", "DOB", "Class", "Phone", "Alt phone", "Email", "Address", "Village", "PIN", "Previous school", "Previous class", "Percent", "Target year", "Transport", "Pickup", "Status", "Received"),
                rows, List.of("ref", "studentName", "fatherName", "motherName", "gender", "dob", "cls", "phone", "altPhone", "email", "address", "village", "pincode", "prevSchool", "prevClass", "prevPercent", "targetYear", "transport", "pickupPoint", "status", "createdAt")));
    }

    /** Turns an admission form into a student record (section A, next roll number) and closes the form. */
    @PostMapping("/admissions/{ref}/enroll")
    public Map<String, Object> enroll(@PathVariable String ref, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        if (!ref.matches("ADM-[0-9A-F]{10}")) throw new ApiException(404, "Not found.");
        List<Map<String, Object>> r = jdbc.queryForList("SELECT student_name, father_name, mother_name, gender, CAST(dob AS CHAR) AS dob, cls, phone, alt_phone, email, address, village, pincode, prev_school, transport, pickup_point FROM admissions WHERE ref_no = ?", ref);
        if (r.isEmpty()) throw new ApiException(404, "Not found.");
        Map<String, Object> m = r.get(0);
        String sec = Validators.clean(b.get("section")).toUpperCase(); if (sec.isEmpty()) sec = "A";
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("name", m.get("student_name")); in.put("fatherName", m.get("father_name")); in.put("motherName", m.get("mother_name")); in.put("gender", m.get("gender")); in.put("dob", m.get("dob")); in.put("cls", m.get("cls")); in.put("section", sec);
        Integer roll = jdbc.queryForObject("SELECT COALESCE(MAX(roll_no),0) + 1 FROM students WHERE cls = ? AND section = ?", Integer.class, m.get("cls"), sec);
        in.put("rollNo", String.valueOf(roll)); in.put("phone", m.get("phone")); in.put("altPhone", m.get("alt_phone")); in.put("email", m.get("email")); in.put("address", m.get("address")); in.put("village", m.get("village"));
        in.put("pincode", m.get("pincode")); in.put("prevSchool", m.get("prev_school")); in.put("transport", m.get("transport")); in.put("pickupPoint", m.get("pickup_point"));
        Validators.Result v = Validators.student(in);
        if (!v.ok()) throw new ApiException(400, "This form cannot be turned into a student record: " + v.errors.values().iterator().next(), v.errors);
        String code = insertStudent(v);
        jdbc.update("UPDATE admissions SET status = 'CLOSED' WHERE ref_no = ?", ref);
        log(req, "ADMISSION_ENROLLED", ref + " -> " + code);
        String sms = notifier.admissionUpdate(ref, (String) m.get("student_name"), (String) m.get("phone"), "approved and the student is enrolled. Student ID " + code);
        return Map.of("ok", true, "code", code, "sms", sms);
    }

    @GetMapping("/enquiries")
    public Map<String, Object> enquiries(@RequestParam(required = false) String status, @RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "25") int size) {
        int sz = Math.max(1, Math.min(size, 100)), pg = Math.max(1, page);
        Q f = simpleFilter(status, q, "name", "phone", "message", "ref_no");
        Integer total = jdbc.queryForObject("SELECT COUNT(*) FROM enquiries" + f.where, Integer.class, f.args.toArray());
        List<Object> a = new ArrayList<>(f.args); a.add(sz); a.add((pg - 1) * sz);
        return page(jdbc.queryForList("SELECT ref_no AS ref, name, phone, email, enquiry_type AS type, message, class_interest AS classInterest, call_time AS callTime, LOWER(status) AS status, CAST(created_at AS CHAR) AS createdAt FROM enquiries" + f.where + " ORDER BY id DESC LIMIT ? OFFSET ?", a.toArray()), total, pg, sz);
    }

    @GetMapping("/enquiries/export")
    public ResponseEntity<byte[]> exportEnquiries(HttpServletRequest req) {
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT ref_no AS ref, name, phone, email, enquiry_type AS type, message, class_interest AS classInterest, call_time AS callTime, LOWER(status) AS status, CAST(created_at AS CHAR) AS createdAt FROM enquiries ORDER BY id DESC LIMIT 5000");
        log(req, "EXPORT_ENQUIRIES", rows.size() + " rows");
        return csv("enquiries.csv", Csv.of(List.of("Reference", "Name", "Phone", "Email", "Type", "Message", "Class", "Call time", "Status", "Received"), rows, List.of("ref", "name", "phone", "email", "type", "message", "classInterest", "callTime", "status", "createdAt")));
    }

    // ---------------------------------------------------------------- audit trail
    @GetMapping("/audit")
    public Map<String, Object> auditLog(@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "30") int size) {
        int sz = Math.max(1, Math.min(size, 100)), pg = Math.max(1, page);
        String w = ""; List<Object> a = new ArrayList<>();
        if (q != null && !q.isBlank()) { w = " WHERE username LIKE ? OR action LIKE ? OR detail LIKE ?"; a.add(like(q)); a.add(like(q)); a.add(like(q)); }
        Integer total = jdbc.queryForObject("SELECT COUNT(*) FROM audit_log" + w, Integer.class, a.toArray());
        List<Object> a2 = new ArrayList<>(a); a2.add(sz); a2.add((pg - 1) * sz);
        return page(jdbc.queryForList("SELECT id, username, action, detail, ip, CAST(created_at AS CHAR) AS at FROM audit_log" + w + " ORDER BY id DESC LIMIT ? OFFSET ?", a2.toArray()), total, pg, sz);
    }
}
