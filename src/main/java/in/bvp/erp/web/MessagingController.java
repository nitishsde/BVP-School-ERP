package in.bvp.erp.web;

import in.bvp.erp.security.AuthUser;
import in.bvp.erp.service.Audit;
import in.bvp.erp.service.Notifier;
import in.bvp.erp.service.SmsService;
import in.bvp.erp.service.WhatsAppService;
import in.bvp.erp.util.Ip;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Admin only: WhatsApp automation (fee, attendance, exam messages to the student's mobile), automatic switches and the message log. */
@RestController
@RequestMapping("/api/admin/messages")
public class MessagingController {
    private final JdbcTemplate jdbc;
    private final Notifier notifier;
    private final WhatsAppService wa;
    private final SmsService sms;
    private final Audit audit;
    private final boolean trustProxy;

    public MessagingController(JdbcTemplate jdbc, Notifier notifier, WhatsAppService wa, SmsService sms, Audit audit, @Value("${app.trust-proxy}") boolean trustProxy) {
        this.jdbc = jdbc; this.notifier = notifier; this.wa = wa; this.sms = sms; this.audit = audit; this.trustProxy = trustProxy;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("whatsapp", Map.of("mode", wa.mode(), "configured", wa.configured()));
        o.put("sms", Map.of("provider", sms.provider(), "configured", sms.configured()));
        o.put("settings", notifier.settings());
        Map<String, Object> c = new LinkedHashMap<>();
        for (String s : List.of("QUEUED", "SENT", "FAILED", "SKIPPED")) c.put(s.toLowerCase(), jdbc.queryForObject("SELECT COUNT(*) FROM message_log WHERE status = ?", Integer.class, s));
        o.put("counts", c);
        return o;
    }

    @PutMapping("/settings")
    public Map<String, Object> settings(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        for (String k : Notifier.SETTINGS) if (b.get(k) instanceof Boolean v) notifier.set(k, v);
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), "MESSAGE_SETTINGS", null, Ip.of(req, trustProxy));
        return notifier.settings();
    }

    /** kind: fee_due | attendance_month | exam_result | exam_schedule. cls empty means all classes (fee_due and attendance_month only). */
    @PostMapping("/send")
    public Map<String, Object> send(@RequestBody Map<String, Object> b, HttpServletRequest req) {
        String kind = Validators.clean(b.get("kind")), cls = Validators.clean(b.get("cls")), sec = Validators.clean(b.get("section")).toUpperCase();
        String month = Validators.clean(b.get("month")), exam = Validators.clean(b.get("exam"));
        boolean force = Boolean.TRUE.equals(b.get("force"));
        if (!cls.isEmpty() && !Validators.STUDENT_CLASSES.contains(cls)) throw new ApiException(400, "Select a class.", Map.of("cls", "Select a class."));
        if (!sec.isEmpty() && !sec.matches("[A-Z]")) throw new ApiException(400, "Section must be one letter.", Map.of("section", "One letter, for example A."));
        Map<String, Object> r;
        switch (kind) {
            case "fee_due" -> {
                if (!month.isEmpty() && !month.matches("20\\d{2}-(0[1-9]|1[0-2])")) throw new ApiException(400, "Enter the month as YYYY-MM.", Map.of("month", "Use YYYY-MM."));
                r = notifier.feeDue(cls, sec, month.isEmpty() ? null : month);
            }
            case "attendance_month" -> {
                if (!month.matches("20\\d{2}-(0[1-9]|1[0-2])")) throw new ApiException(400, "Enter the month as YYYY-MM.", Map.of("month", "Use YYYY-MM."));
                r = notifier.attendanceMonth(cls, sec, month);
            }
            case "exam_result" -> {
                if (exam.isEmpty() || exam.length() > 60) throw new ApiException(400, "Enter the exam name.", Map.of("exam", "Enter the exam name."));
                if (cls.isEmpty()) throw new ApiException(400, "Select a class.", Map.of("cls", "Select a class."));
                r = notifier.examResult(cls, sec, exam, force);
            }
            case "exam_schedule" -> {
                if (exam.isEmpty() || exam.length() > 60) throw new ApiException(400, "Enter the exam name.", Map.of("exam", "Enter the exam name."));
                if (cls.isEmpty()) throw new ApiException(400, "Select a class.", Map.of("cls", "Select a class."));
                r = notifier.examSchedule(cls, sec, exam);
            }
            default -> throw new ApiException(400, "Choose what to send.");
        }
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), "MESSAGES_QUEUED", kind + " " + cls + " " + sec + " queued " + r.get("queued"), Ip.of(req, trustProxy));
        Map<String, Object> out = new LinkedHashMap<>(r); out.put("mode", wa.mode());
        return out;
    }

    @GetMapping("/log")
    public Map<String, Object> log(@RequestParam(required = false) String status, @RequestParam(required = false) String channel, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "25") int size) {
        int sz = Math.max(1, Math.min(size, 100)), pg = Math.max(1, page);
        StringBuilder w = new StringBuilder(" WHERE 1=1"); List<Object> a = new ArrayList<>();
        if (status != null && List.of("QUEUED", "SENT", "FAILED", "SKIPPED").contains(status)) { w.append(" AND m.status = ?"); a.add(status); }
        if (channel != null && List.of("SMS", "WHATSAPP").contains(channel)) { w.append(" AND m.channel = ?"); a.add(channel); }
        Integer total = jdbc.queryForObject("SELECT COUNT(*) FROM message_log m" + w, Integer.class, a.toArray());
        List<Object> a2 = new ArrayList<>(a); a2.add(sz); a2.add((pg - 1) * sz);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT m.id, m.channel, m.kind, m.to_phone AS phone, s.name AS student, m.body, m.status, m.error, CAST(m.created_at AS CHAR) AS createdAt FROM message_log m LEFT JOIN students s ON s.id = m.student_id" + w + " ORDER BY m.id DESC LIMIT ? OFFSET ?", a2.toArray());
        Map<String, Object> o = new LinkedHashMap<>(); o.put("items", rows); o.put("total", total); o.put("page", pg); o.put("size", sz);
        return o;
    }

    @PostMapping("/retry")
    public Map<String, Object> retry(HttpServletRequest req) {
        int n = jdbc.update("UPDATE message_log SET status = 'QUEUED', attempts = 0, error = NULL WHERE channel = 'WHATSAPP' AND status IN ('FAILED','SKIPPED') AND created_at > DATE_SUB(NOW(), INTERVAL 7 DAY) LIMIT 500");
        AuthUser u = AuthController.user(req);
        audit.log(u.userId(), u.username(), "MESSAGES_RETRY", "n " + n, Ip.of(req, trustProxy));
        return Map.of("ok", true, "requeued", n);
    }
}
