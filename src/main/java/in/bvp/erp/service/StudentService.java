package in.bvp.erp.service;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Reads one student's data in the shapes the dashboards and the PDF documents need. */
@Service
public class StudentService {
    static final String COLS = "id, student_code AS code, name, father_name AS fatherName, mother_name AS motherName, gender, CAST(dob AS CHAR) AS dob, cls, section, roll_no AS rollNo, phone, alt_phone AS altPhone, email, address, village, pincode, blood_group AS bloodGroup, category, prev_school AS prevSchool, CAST(admission_date AS CHAR) AS admissionDate, transport, pickup_point AS pickupPoint, status";
    private final JdbcTemplate jdbc;
    private final String centre, reporting;
    private static final DateTimeFormatter MON = DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH);

    public StudentService(JdbcTemplate jdbc, @Value("${app.exam-centre}") String centre, @Value("${app.exam-reporting}") String reporting) {
        this.jdbc = jdbc; this.centre = centre; this.reporting = reporting;
    }

    public Map<String, Object> byId(long id) {
        List<Map<String, Object>> r = jdbc.queryForList("SELECT " + COLS + " FROM students WHERE id = ?", id);
        return r.isEmpty() ? null : r.get(0);
    }

    public Map<String, Object> byCode(String code) {
        List<Map<String, Object>> r = jdbc.queryForList("SELECT " + COLS + " FROM students WHERE student_code = ?", code);
        return r.isEmpty() ? null : r.get(0);
    }

    static String monthLabel(String ym) { return YearMonth.parse(ym).format(MON); }

    public List<Map<String, Object>> attendance(long id) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> m : jdbc.queryForList("SELECT ym, working_days, present_days FROM attendance_monthly WHERE student_id = ? ORDER BY ym", id)) {
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("month", monthLabel((String) m.get("ym"))); o.put("ym", m.get("ym")); o.put("working", m.get("working_days")); o.put("present", m.get("present_days"));
            out.add(o);
        }
        return out;
    }

    public Map<String, Object> fees(long id) {
        List<Map<String, Object>> rows = new ArrayList<>();
        double monthly = 0;
        for (Map<String, Object> m : jdbc.queryForList("SELECT fee_month, amount, status, CAST(paid_on AS CHAR) AS paid_on, receipt_no FROM student_fees WHERE student_id = ? ORDER BY fee_month", id)) {
            double amt = ((Number) m.get("amount")).doubleValue(); monthly = Math.max(monthly, amt);
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("month", monthLabel((String) m.get("fee_month"))); o.put("amount", amt); o.put("status", "PAID".equals(m.get("status")) ? "Paid" : "Due");
            o.put("paidOn", m.get("paid_on")); o.put("receiptNo", m.get("receipt_no"));
            rows.add(o);
        }
        Map<String, Object> f = new LinkedHashMap<>();
        f.put("monthly", monthly); f.put("rows", rows);
        return f;
    }

    public List<Map<String, Object>> marks(long id) {
        return jdbc.queryForList("SELECT exam_name AS exam, subject, max_marks AS max, marks FROM exam_marks WHERE student_id = ? ORDER BY exam_name, subject", id);
    }

    public Map<String, Object> exam(String cls) {
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT exam_name, subject, CAST(exam_date AS CHAR) AS d, time_slot FROM exam_schedule WHERE cls = ? ORDER BY exam_date, id", cls);
        Map<String, Object> e = new LinkedHashMap<>();
        List<List<String>> papers = new ArrayList<>();
        for (Map<String, Object> r : rows) papers.add(List.of((String) r.get("subject"), (String) r.get("d"), (String) r.get("time_slot")));
        e.put("name", rows.isEmpty() ? "Examination" : rows.get(0).get("exam_name"));
        e.put("centre", centre); e.put("reporting", reporting); e.put("papers", papers);
        return e;
    }

    /** Shape used by the existing student dashboard page, plus profile, marks and chart data. */
    public Map<String, Object> dashboard(long id) {
        Map<String, Object> s = byId(id);
        if (s == null) return null;
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("id", s.get("code")); o.put("name", s.get("name")); o.put("fatherName", s.get("fatherName")); o.put("cls", s.get("cls"));
        o.put("section", s.get("section")); o.put("roll", s.get("rollNo")); o.put("dob", s.get("dob"));
        o.put("attendance", attendance(id)); o.put("fees", fees(id)); o.put("exam", exam((String) s.get("cls")));
        o.put("marks", marks(id)); o.put("profile", s);
        return o;
    }
}
