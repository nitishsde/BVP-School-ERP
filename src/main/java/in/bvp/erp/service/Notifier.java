package in.bvp.erp.service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/** Builds the SMS (account, admission, password) and WhatsApp (fee, attendance, exam) messages of the school. */
@Service
public class Notifier {
    public static final List<String> SETTINGS = List.of("auto_absent", "auto_fee_receipt", "auto_fee_monthly");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    private final JdbcTemplate jdbc;
    private final SmsService sms;
    private final WhatsAppService wa;
    private final String tFeeDue, tFeeReceipt, tAbsent, tAttMonth, tResult, tSchedule, office;

    public Notifier(JdbcTemplate jdbc, SmsService sms, WhatsAppService wa, @Value("${app.whatsapp.tpl.fee-due:bvp_fee_due}") String tFeeDue,
                    @Value("${app.whatsapp.tpl.fee-receipt:bvp_fee_receipt}") String tFeeReceipt, @Value("${app.whatsapp.tpl.absent:bvp_absent}") String tAbsent,
                    @Value("${app.whatsapp.tpl.attendance-month:bvp_attendance_month}") String tAttMonth, @Value("${app.whatsapp.tpl.exam-result:bvp_exam_result}") String tResult,
                    @Value("${app.whatsapp.tpl.exam-schedule:bvp_exam_schedule}") String tSchedule, @Value("${app.school-phone:9794377052}") String office) {
        this.jdbc = jdbc; this.sms = sms; this.wa = wa; this.tFeeDue = tFeeDue; this.tFeeReceipt = tFeeReceipt; this.tAbsent = tAbsent; this.tAttMonth = tAttMonth;
        this.tResult = tResult; this.tSchedule = tSchedule; this.office = office;
    }

    // ------------------------------------------------------------------ settings
    public boolean on(String key) {
        List<String> r = jdbc.queryForList("SELECT svalue FROM app_settings WHERE skey = ?", String.class, key);
        return !r.isEmpty() && "true".equals(r.get(0));
    }

    public void set(String key, boolean value) {
        if (!SETTINGS.contains(key)) return;
        jdbc.update("INSERT INTO app_settings (skey, svalue) VALUES (?,?) ON DUPLICATE KEY UPDATE svalue = VALUES(svalue)", key, String.valueOf(value));
    }

    public Map<String, Object> settings() {
        Map<String, Object> m = new LinkedHashMap<>();
        for (String k : SETTINGS) m.put(k, on(k));
        return m;
    }

    // ------------------------------------------------------------------ SMS
    /** SMS to the registered mobile when a student or teacher login is created. Returns queued, no-mobile. */
    public String accountCreated(String role, String name, String username, String password, String phone, Long studentId) {
        String pw = sms.sendPassword() ? password : "Ask the school office";
        String text = "BVP: " + name + ", your " + role + " login is ready. ID: " + username + " Password: " + pw + " Please change the password after you log in. - Bal Vidyalaya Prasadpur";
        sms.sendAsync("account", "account", List.of(name, username, pw), text, "Account created (" + role + ") ID " + username, phone, studentId);
        return SmsService.normalize(phone) == null ? "no-mobile" : "queued";
    }

    /** SMS to the parent when an admission form is marked or the student is enrolled. */
    public String admissionUpdate(String ref, String studentName, String phone, String statusText) {
        String text = "BVP: Admission form " + ref + " of " + studentName + " - " + statusText + ". For help call " + office + ". - Bal Vidyalaya Prasadpur";
        sms.sendAsync("admission", "admission", List.of(ref, studentName, statusText), text, "Admission " + ref + ": " + statusText, phone, null);
        return SmsService.normalize(phone) == null ? "no-mobile" : "queued";
    }

    public void resetCode(String phone, String otp, Long studentId) {
        sms.sendAsync("otp", "otp", List.of(otp), "BVP: " + otp + " is your password reset code. It works for 10 minutes. Do not share it with anyone. - Bal Vidyalaya Prasadpur", "Password reset code sent", phone, studentId);
    }

    public void passwordChanged(String phone, Long studentId) {
        sms.sendAsync("changed", "changed", List.of(), "BVP: Your password was changed. If this was not you, call the school office on " + office + ". - Bal Vidyalaya Prasadpur", "Password changed notice", phone, studentId);
    }

    // ------------------------------------------------------------------ WhatsApp
    private static Map<String, Object> result(int students, int queued, int dup, int noPhone) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("students", students); m.put("queued", queued); m.put("duplicates", dup); m.put("noMobile", noPhone);
        return m;
    }

    static String monthLabel(String ym) {
        try { YearMonth y = YearMonth.parse(ym); return y.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH) + " " + y.getYear(); } catch (Exception e) { return ym; }
    }

    private static String money(Object n) { return String.format(Locale.ENGLISH, "%,.0f", ((Number) n).doubleValue()); }

    private boolean push(int[] c, String kind, String phone, Long sid, String ref, String tpl, List<String> params, String preview) {
        if (SmsService.normalize(phone) == null) { c[2]++; return false; }
        if (wa.enqueue(kind, phone, sid, ref, tpl, params, preview)) { c[0]++; return true; }
        c[1]++; return false;
    }

    /** Receipt message after a fee is paid. */
    public void feeReceipt(long feeId) {
        List<Map<String, Object>> r = jdbc.queryForList("SELECT s.id AS sid, s.name, s.phone, f.amount, f.fee_month AS fm, f.receipt_no AS rc FROM student_fees f JOIN students s ON s.id = f.student_id WHERE f.id = ? AND f.status = 'PAID'", feeId);
        if (r.isEmpty()) return;
        Map<String, Object> x = r.get(0); String name = (String) x.get("name"), amt = money(x.get("amount")), mo = monthLabel((String) x.get("fm")), rc = String.valueOf(x.get("rc"));
        wa.enqueue("fee_receipt", (String) x.get("phone"), ((Number) x.get("sid")).longValue(), "rcpt-" + feeId, tFeeReceipt, List.of(name, amt, mo, rc), "Fee received for " + name + ": Rs " + amt + " (" + mo + "). Receipt " + rc);
    }

    /** Absent alert for one student on one day. */
    public boolean absent(long studentId, LocalDate day) {
        List<Map<String, Object>> r = jdbc.queryForList("SELECT name, phone FROM students WHERE id = ? AND status = 'ACTIVE'", studentId);
        if (r.isEmpty()) return false;
        String name = (String) r.get(0).get("name"), d = DAY.format(day);
        return wa.enqueue("absent", (String) r.get(0).get("phone"), studentId, "abs-" + studentId + "-" + day, tAbsent, List.of(name, d), name + " was absent on " + d);
    }

    private String classWhere(String cls, String section, List<Object> a) {
        StringBuilder w = new StringBuilder();
        if (cls != null && !cls.isBlank()) { w.append(" AND s.cls = ?"); a.add(cls); }
        if (section != null && !section.isBlank()) { w.append(" AND s.section = ?"); a.add(section); }
        return w.toString();
    }

    /** One message per student with all unpaid months. month = last month to include (YYYY-MM) or null for all. */
    public Map<String, Object> feeDue(String cls, String section, String month) {
        List<Object> a = new ArrayList<>(); String w = classWhere(cls, section, a);
        if (month != null && month.matches("\\d{4}-\\d{2}")) { w += " AND f.fee_month <= ?"; a.add(month); }
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.id AS sid, s.name, s.phone, f.amount, f.fee_month AS fm FROM student_fees f JOIN students s ON s.id = f.student_id WHERE f.status = 'DUE' AND s.status = 'ACTIVE'" + w + " ORDER BY s.id, f.fee_month LIMIT 5000", a.toArray());
        Map<Long, List<Map<String, Object>>> by = new LinkedHashMap<>();
        for (Map<String, Object> r : rows) by.computeIfAbsent(((Number) r.get("sid")).longValue(), k -> new ArrayList<>()).add(r);
        int[] c = new int[3]; String today = LocalDate.now().toString();
        for (Map.Entry<Long, List<Map<String, Object>>> e : by.entrySet()) {
            List<Map<String, Object>> l = e.getValue(); double total = 0; List<String> ms = new ArrayList<>();
            for (Map<String, Object> r : l) { total += ((Number) r.get("amount")).doubleValue(); if (ms.size() < 3) ms.add(monthLabel((String) r.get("fm"))); }
            String months = String.join(", ", ms) + (l.size() > 3 ? " and " + (l.size() - 3) + " more" : ""), name = (String) l.get(0).get("name"), amt = money(total);
            push(c, "fee_due", (String) l.get(0).get("phone"), e.getKey(), "due-" + e.getKey() + "-" + today, tFeeDue, List.of(name, amt, months), "Fee due for " + name + ": Rs " + amt + " (" + months + ")");
        }
        return result(by.size(), c[0], c[1], c[2]);
    }

    public Map<String, Object> attendanceMonth(String cls, String section, String ym) {
        List<Object> a = new ArrayList<>(); a.add(ym); String w = classWhere(cls, section, a);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.id AS sid, s.name, s.phone, m.working_days AS wd, m.present_days AS pd FROM students s JOIN attendance_monthly m ON m.student_id = s.id AND m.ym = ? WHERE s.status = 'ACTIVE'" + w + " ORDER BY s.cls, s.section, s.roll_no LIMIT 2000", a.toArray());
        int[] c = new int[3]; String today = LocalDate.now().toString(), mo = monthLabel(ym);
        for (Map<String, Object> r : rows) {
            int wd = ((Number) r.get("wd")).intValue(), pd = ((Number) r.get("pd")).intValue(); String pct = (wd == 0 ? 0 : Math.round(pd * 100f / wd)) + "%", name = (String) r.get("name");
            push(c, "attendance", (String) r.get("phone"), ((Number) r.get("sid")).longValue(), "attm-" + r.get("sid") + "-" + ym + "-" + today, tAttMonth, List.of(name, mo, String.valueOf(pd), String.valueOf(wd), pct), "Attendance of " + name + " for " + mo + ": " + pd + " of " + wd + " days (" + pct + ")");
        }
        return result(rows.size(), c[0], c[1], c[2]);
    }

    public Map<String, Object> examResult(String cls, String section, String exam, boolean force) {
        List<Object> a = new ArrayList<>(); a.add(exam); String w = classWhere(cls, section, a);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.id AS sid, s.name, s.phone, SUM(m.marks) AS got, SUM(m.max_marks) AS mx FROM students s JOIN exam_marks m ON m.student_id = s.id AND m.exam_name = ? WHERE s.status = 'ACTIVE'" + w + " GROUP BY s.id, s.name, s.phone ORDER BY s.id LIMIT 2000", a.toArray());
        int[] c = new int[3];
        for (Map<String, Object> r : rows) {
            double got = ((Number) r.get("got")).doubleValue(), mx = ((Number) r.get("mx")).doubleValue(); String name = (String) r.get("name"), sc = trim(got) + "/" + trim(mx), pct = Math.round(mx == 0 ? 0 : got * 100 / mx) + "%";
            String ref = force ? null : "res-" + r.get("sid") + "-" + Integer.toHexString(exam.hashCode());
            push(c, "exam_result", (String) r.get("phone"), ((Number) r.get("sid")).longValue(), ref, tResult, List.of(name, exam, sc, pct), "Result of " + name + " in " + exam + ": " + sc + " (" + pct + ")");
        }
        return result(rows.size(), c[0], c[1], c[2]);
    }

    private static String trim(double d) { return d == Math.rint(d) ? String.valueOf((long) d) : String.format(Locale.ENGLISH, "%.1f", d); }

    public Map<String, Object> examSchedule(String cls, String section, String exam) {
        List<Map<String, Object>> sch = jdbc.queryForList("SELECT subject, CAST(exam_date AS CHAR) AS d, time_slot AS t FROM exam_schedule WHERE cls = ? AND exam_name = ? ORDER BY exam_date", cls, exam);
        if (sch.isEmpty()) return result(0, 0, 0, 0);
        List<String> parts = new ArrayList<>();
        for (Map<String, Object> s : sch) { String d = String.valueOf(s.get("d")); try { d = DAY.format(LocalDate.parse(d)); } catch (Exception ignore) { /* keep text */ } parts.add(s.get("subject") + " " + d + " " + s.get("t")); }
        String text = String.join(" | ", parts); if (text.length() > 280) text = text.substring(0, 277) + "...";
        List<Object> a = new ArrayList<>(); a.add(cls); String w = classWhere(null, section, a);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT s.id AS sid, s.phone FROM students s WHERE s.status = 'ACTIVE' AND s.cls = ?" + w + " ORDER BY s.id LIMIT 2000", a.toArray());
        int[] c = new int[3]; String today = LocalDate.now().toString();
        for (Map<String, Object> r : rows)
            push(c, "exam_schedule", (String) r.get("phone"), ((Number) r.get("sid")).longValue(), "sch-" + r.get("sid") + "-" + Integer.toHexString((cls + exam).hashCode()) + "-" + today, tSchedule, List.of(cls, exam, text), exam + " timetable of " + cls + ": " + text);
        return result(rows.size(), c[0], c[1], c[2]);
    }

    /** On the 5th of every month at 10:00 (India) sends fee due reminders, when switched on in the admin panel. */
    @Scheduled(cron = "0 0 10 5 * *", zone = "Asia/Kolkata")
    public void monthlyFeeReminder() {
        try { if (on("auto_fee_monthly")) feeDue(null, null, YearMonth.now().toString()); } catch (Exception e) { /* never stop the scheduler */ }
    }
}
