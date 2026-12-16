package in.bvp.erp.web;

import in.bvp.erp.security.AuthUser;
import in.bvp.erp.service.Audit;
import in.bvp.erp.service.Notifier;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Teacher area (also open to the admin). Teachers can read students, update enquiry status and enter attendance and marks. */
@RestController
@RequestMapping("/api/teacher")
public class TeacherController {
    private final JdbcTemplate jdbc;
    private final Audit audit;
    private final Notifier notifier;
    private final boolean trustProxy;

    public TeacherController(JdbcTemplate jdbc, Audit audit, Notifier notifier, @Value("${app.trust-proxy}") boolean trustProxy) { this.jdbc = jdbc; this.audit = audit; this.notifier = notifier; this.trustProxy = trustProxy; }

    /** Which students this person may see: the admin sees all, a class teacher only the own class and section, a teacher without a class none. */
    private record Scope(boolean all, String cls, String section) {
        boolean none() { return !all && cls == null; }
        String label() { return all ? "All classes" : cls == null ? "" : cls + " - " + section; }
    }

    private Scope scope(AuthUser u) {
        if (u.is("ADMIN")) return new Scope(true, null, null);
        if (u.teacherId() == null) return new Scope(false, null, null);
        List<Map<String, Object>> r = jdbc.queryForList("SELECT cls, section FROM class_teachers WHERE teacher_id = ?", u.teacherId());
        return r.isEmpty() ? new Scope(false, null, null) : new Scope(false, (String) r.get(0).get("cls"), String.valueOf(r.get(0).get("section")));
    }

    /** SQL part and arguments that limit a query on students (alias s) to what this person may see. */
    private String limit(Scope sc, List<Object> a) {
        if (sc.all()) return "";
        if (sc.none()) return " AND 1 = 0";
        a.add(sc.cls()); a.add(sc.section());
        return " AND s.cls = ? AND s.section = ?";
    }

    @GetMapping("/overview")
    public Map<String, Object> overview(HttpServletRequest req) {
        Scope sc = scope(AuthController.user(req));
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("enquiries", jdbc.queryForObject("SELECT COUNT(*) FROM enquiries", Integer.class));
        o.put("newEnquiries", jdbc.queryForObject("SELECT COUNT(*) FROM enquiries WHERE status = 'NEW'", Integer.class));
        o.put("admissions", jdbc.queryForObject("SELECT COUNT(*) FROM admissions", Integer.class));
        List<Object> la = new ArrayList<>(); String lim = limit(sc, la);
        o.put("students", jdbc.queryForObject("SELECT COUNT(*) FROM students s WHERE s.status = 'ACTIVE'" + lim, Integer.class, la.toArray()));
        o.put("assigned", !sc.none()); o.put("classLabel", sc.label());
        return o;
    }

    @GetMapping("/enquiries")
    public Map<String, Object> enquiries() {
        return Map.of("items", jdbc.queryForList("SELECT ref_no AS id, CAST(created_at AS CHAR) AS createdAt, name, phone, email, enquiry_type AS type, message, class_interest AS classInterest, LOWER(status) AS status FROM enquiries ORDER BY id DESC LIMIT 300"));
    }

    @GetMapping("/admissions")
    public Map<String, Object> admissions() {
        return Map.of("items", jdbc.queryForList("SELECT ref_no AS id, CAST(created_at AS CHAR) AS createdAt, student_name AS studentName, father_name AS fatherName, cls, phone, village, LOWER(status) AS status FROM admissions ORDER BY id DESC LIMIT 300"));
    }

    @GetMapping("/class")
    public Map<String, Object> myClass(HttpServletRequest req) {
        Scope sc = scope(AuthController.user(req));
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("assigned", !sc.none()); o.put("all", sc.all()); o.put("cls", sc.cls()); o.put("section", sc.section()); o.put("label", sc.label());
        return o;
    }

    @GetMapping("/students")
    public Map<String, Object> students(@RequestParam(required = false) String q, @RequestParam(required = false) String cls, @RequestParam(required = false) String section,
                                        @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "50") int size, HttpServletRequest req) {
        Scope sc = scope(AuthController.user(req));
        int sz = Math.max(1, Math.min(size, 100)), off = (Math.max(1, page) - 1) * sz;
        List<Object> a = new ArrayList<>();
        StringBuilder w = new StringBuilder(" WHERE s.status = 'ACTIVE'" + limit(sc, a));
        if (q != null && !q.isBlank()) { w.append(" AND (s.name LIKE ? OR s.student_code LIKE ? OR s.father_name LIKE ?)"); String l = "%" + q.trim().replace("%", "").replace("_", "") + "%"; a.add(l); a.add(l); a.add(l); }
        if (sc.all() && cls != null && !cls.isBlank()) { w.append(" AND s.cls = ?"); a.add(cls); }
        if (sc.all() && section != null && !section.isBlank()) { w.append(" AND s.section = ?"); a.add(section); }
        Integer total = jdbc.queryForObject("SELECT COUNT(*) FROM students s" + w, Integer.class, a.toArray());
        List<Object> a2 = new ArrayList<>(a); a2.add(sz); a2.add(off);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.student_code AS id, s.name, s.father_name AS fatherName, s.cls, s.section, s.roll_no AS roll, s.phone, "
                + "(SELECT COUNT(*) FROM student_fees f WHERE f.student_id = s.id AND f.status = 'DUE') AS dueMonths, "
                + "(SELECT COALESCE(SUM(f.amount), 0) FROM student_fees f WHERE f.student_id = s.id AND f.status = 'DUE') AS dueAmount FROM students s" + w + " ORDER BY s.cls, s.section, s.roll_no LIMIT ? OFFSET ?", a2.toArray());
        Map<String, Object> o = new LinkedHashMap<>(); o.put("items", rows); o.put("total", total); o.put("page", Math.max(1, page)); o.put("size", sz); o.put("assigned", !sc.none()); o.put("label", sc.label());
        return o;
    }

    /** Read only fee status of the students of the own class (payments are taken by the school office in the admin panel). */
    @GetMapping("/fees")
    public Map<String, Object> fees(@RequestParam(required = false) String month, HttpServletRequest req) {
        Scope sc = scope(AuthController.user(req));
        List<Object> a = new ArrayList<>(); String lim = limit(sc, a); String m = "";
        if (month != null && month.matches("\\d{4}-\\d{2}")) { m = " AND f.fee_month = ?"; a.add(month); }
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.student_code AS id, s.name, s.roll_no AS roll, f.fee_month AS month, f.amount, f.status, CAST(f.paid_on AS CHAR) AS paidOn FROM student_fees f JOIN students s ON s.id = f.student_id WHERE s.status = 'ACTIVE'" + lim + m + " ORDER BY f.fee_month DESC, s.roll_no LIMIT 600", a.toArray());
        return Map.of("items", rows, "assigned", !sc.none(), "label", sc.label());
    }

    @PatchMapping("/{kind}/{ref}")
    public Map<String, Object> setStatus(@PathVariable String kind, @PathVariable String ref, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        String table = switch (kind) { case "enquiries" -> "enquiries"; case "admissions" -> "admissions"; default -> throw new ApiException(404, "Not found."); };
        String st = Validators.clean(b.get("status")).toUpperCase();
        if (!List.of("NEW", "CONTACTED", "CLOSED").contains(st)) throw new ApiException(400, "Invalid status.");
        if (!ref.matches("[A-Z]{3}-[0-9A-F]{10}")) throw new ApiException(404, "Not found.");
        List<Map<String, Object>> before = table.equals("admissions") ? jdbc.queryForList("SELECT student_name, phone, status FROM admissions WHERE ref_no = ?", ref) : List.of();
        int n = jdbc.update("UPDATE " + table + " SET status = ? WHERE ref_no = ?", st, ref);
        if (n == 0) throw new ApiException(404, "Not found.");
        if (!before.isEmpty() && !st.equals(String.valueOf(before.get(0).get("status"))) && !st.equals("NEW"))
            notifier.admissionUpdate(ref, (String) before.get(0).get("student_name"), (String) before.get(0).get("phone"), st.equals("CONTACTED") ? "reviewed and our office has contacted you" : "marked closed");
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), "STATUS_" + table.toUpperCase(), ref + " " + st, Ip.of(req, trustProxy));
        return Map.of("ok", true, "status", st.toLowerCase());
    }

    private long idOf(Object code, Scope sc) {
        List<Object> a = new ArrayList<>(); a.add(Validators.clean(code));
        List<Long> r = jdbc.queryForList("SELECT s.id FROM students s WHERE s.student_code = ?" + limit(sc, a), Long.class, a.toArray());
        if (r.isEmpty()) throw new ApiException(404, "Student not found in your class.");
        return r.get(0);
    }

    private static int num(Object o, int min, int max, String field) {
        try {
            int v = o instanceof Number n ? n.intValue() : Integer.parseInt(Validators.clean(o));
            if (v < min || v > max) throw new NumberFormatException();
            return v;
        } catch (NumberFormatException e) { throw new ApiException(400, "Check the value of " + field + ".", Map.of(field, "Enter a number between " + min + " and " + max + ".")); }
    }

    /** Monthly attendance for one student. */
    @PutMapping("/attendance")
    public Map<String, Object> attendance(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        long id = idOf(b.get("studentCode"), scope(AuthController.user(req)));
        String ym = Validators.clean(b.get("ym"));
        if (!ym.matches("20\\d{2}-(0[1-9]|1[0-2])")) throw new ApiException(400, "Enter the month as YYYY-MM.", Map.of("ym", "Enter the month as YYYY-MM."));
        int working = num(b.get("working"), 1, 31, "working"), present = num(b.get("present"), 0, 31, "present");
        if (present > working) throw new ApiException(400, "Present days cannot be more than working days.", Map.of("present", "Cannot be more than working days."));
        jdbc.update("INSERT INTO attendance_monthly (student_id, ym, working_days, present_days) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE working_days = VALUES(working_days), present_days = VALUES(present_days)", id, ym, working, present);
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), "ATTENDANCE_SAVED", Validators.clean(b.get("studentCode")) + " " + ym, Ip.of(req, trustProxy));
        return Map.of("ok", true);
    }

    /** Marks for one subject of one exam. */
    @PutMapping("/marks")
    public Map<String, Object> marks(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        long id = idOf(b.get("studentCode"), scope(AuthController.user(req)));
        String exam = Validators.clean(b.get("exam")), subject = Validators.clean(b.get("subject"));
        if (exam.isEmpty() || exam.length() > 60) throw new ApiException(400, "Enter the exam name.", Map.of("exam", "Enter the exam name (up to 60 characters)."));
        if (subject.isEmpty() || subject.length() > 40) throw new ApiException(400, "Enter the subject.", Map.of("subject", "Enter the subject (up to 40 characters)."));
        int max = num(b.get("max"), 1, 500, "max"), m = num(b.get("marks"), 0, 500, "marks");
        if (m > max) throw new ApiException(400, "Marks cannot be more than the maximum.", Map.of("marks", "Cannot be more than the maximum."));
        jdbc.update("INSERT INTO exam_marks (student_id, exam_name, subject, max_marks, marks) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE max_marks = VALUES(max_marks), marks = VALUES(marks)", id, exam, subject, max, m);
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), "MARKS_SAVED", Validators.clean(b.get("studentCode")) + " " + exam + " " + subject, Ip.of(req, trustProxy));
        return Map.of("ok", true);
    }

    // ---------------------------------------------------------------- daily attendance of the class
    @GetMapping("/attendance/day")
    public Map<String, Object> dayList(@RequestParam String date, HttpServletRequest req) {
        Scope sc = scope(AuthController.user(req));
        LocalDate d = day(date);
        List<Object> a = new ArrayList<>(); a.add(d); String lim = limit(sc, a);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.student_code AS id, s.name, s.roll_no AS roll, d.status AS status FROM students s LEFT JOIN attendance_daily d ON d.student_id = s.id AND d.att_date = ? WHERE s.status = 'ACTIVE'" + lim + " ORDER BY s.cls, s.section, s.roll_no LIMIT 200", a.toArray());
        Map<String, Object> o = new LinkedHashMap<>(); o.put("items", rows); o.put("assigned", !sc.none()); o.put("label", sc.label()); o.put("date", d.toString());
        return o;
    }

    private static LocalDate day(String s) {
        LocalDate d;
        try { d = LocalDate.parse(Validators.clean(s)); } catch (Exception e) { throw new ApiException(400, "Choose a valid date.", Map.of("date", "Choose a valid date.")); }
        if (d.isAfter(LocalDate.now())) throw new ApiException(400, "You cannot mark attendance for a future date.", Map.of("date", "Future date."));
        if (d.isBefore(LocalDate.now().minusDays(31))) throw new ApiException(400, "Attendance older than 31 days can only be changed by the office.", Map.of("date", "Too old."));
        return d;
    }

    /** Marks a whole class for one day. Each record: { code, status } with status P (present), A (absent) or L (late). Absent parents get a WhatsApp message when auto alerts are on. */
    @PutMapping("/attendance/day")
    @SuppressWarnings("unchecked")
    public Map<String, Object> saveDay(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        AuthUser u = AuthController.user(req); Scope sc = scope(u);
        if (sc.none()) throw new ApiException(403, "No class is assigned to you yet. Ask the school office.");
        LocalDate d = day(String.valueOf(b.get("date")));
        if (!(b.get("records") instanceof List<?> list) || list.isEmpty() || list.size() > 200) throw new ApiException(400, "Mark at least one student.");
        boolean alerts = notifier.on("auto_absent"); int saved = 0, absent = 0, queued = 0; java.util.Set<Long> ids = new java.util.LinkedHashSet<>();
        for (Object o : list) {
            if (!(o instanceof Map<?, ?> m)) continue;
            String code = Validators.clean(m.get("code")), st = Validators.clean(m.get("status")).toUpperCase(Locale.ROOT);
            if (!List.of("P", "A", "L").contains(st)) continue;
            long id;
            try { id = idOf(code, sc); } catch (ApiException e) { continue; }
            jdbc.update("INSERT INTO attendance_daily (student_id, att_date, status, marked_by) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE status = VALUES(status), marked_by = VALUES(marked_by)", id, d, st, u.userId());
            saved++; ids.add(id);
            if (st.equals("A")) { absent++; if (alerts && notifier.absent(id, d)) queued++; }
        }
        String ym = YearMonth.from(d).toString();
        for (long id : ids) jdbc.update("INSERT INTO attendance_monthly (student_id, ym, working_days, present_days) SELECT student_id, ?, COUNT(*), SUM(status IN ('P','L')) FROM attendance_daily WHERE student_id = ? AND att_date BETWEEN ? AND ? GROUP BY student_id ON DUPLICATE KEY UPDATE working_days = VALUES(working_days), present_days = VALUES(present_days)", ym, id, YearMonth.from(d).atDay(1), YearMonth.from(d).atEndOfMonth());
        audit.log(u.userId(), u.username(), "ATTENDANCE_DAY", sc.label() + " " + d + " saved " + saved, Ip.of(req, trustProxy));
        return Map.of("ok", true, "saved", saved, "absent", absent, "alertsQueued", queued);
    }
}
