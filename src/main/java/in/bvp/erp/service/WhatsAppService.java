package in.bvp.erp.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * WhatsApp school automation through the official WhatsApp Business Cloud API (Meta).
 * Messages are first written to message_log as QUEUED; a background job sends them one by one, so a class of 60 students never blocks the admin.
 * Business started messages must use templates approved in Meta Business Manager (see docs/MESSAGING.md).
 * WHATSAPP_MODE=LOG (default) sends nothing: messages stay visible in the admin log as SKIPPED (dry run).
 */
@Service
public class WhatsAppService {
    private static final Logger log = LoggerFactory.getLogger(WhatsAppService.class);
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final String mode, token, phoneId, version, lang;

    public WhatsAppService(JdbcTemplate jdbc, ObjectMapper mapper, @Value("${app.whatsapp.mode:LOG}") String mode, @Value("${app.whatsapp.token:}") String token,
                           @Value("${app.whatsapp.phone-number-id:}") String phoneId, @Value("${app.whatsapp.api-version:v20.0}") String version, @Value("${app.whatsapp.language:en}") String lang) {
        this.jdbc = jdbc; this.mapper = mapper; this.mode = mode.trim().toUpperCase(Locale.ROOT); this.token = token; this.phoneId = phoneId; this.version = version; this.lang = lang;
    }

    public boolean configured() { return "CLOUD".equals(mode) && !token.isBlank() && !phoneId.isBlank(); }
    public String mode() { return configured() ? "CLOUD" : "DRY_RUN"; }

    /** Cleans one template variable: WhatsApp does not allow new lines, tabs or more than 4 spaces in a row. */
    static String param(String s) {
        String x = s == null ? "" : s.replaceAll("[\\r\\n\\t]+", " ").replaceAll(" {4,}", "   ").trim();
        if (x.isEmpty()) x = "-";
        return x.length() > 300 ? x.substring(0, 300) : x;
    }

    /** Adds one message to the queue. refKey makes a message unique (no double sending); pass null to always send. Returns true when queued. */
    public boolean enqueue(String kind, String phone10, Long studentId, String refKey, String template, List<String> params, String preview) {
        String p = SmsService.normalize(phone10);
        if (p == null) return false;
        List<String> clean = new ArrayList<>();
        for (String x : params) clean.add(param(x));
        try {
            String json = mapper.writeValueAsString(clean);
            return jdbc.update("INSERT IGNORE INTO message_log (channel, kind, to_phone, student_id, ref_key, template, params, body, status) VALUES ('WHATSAPP',?,?,?,?,?,?,?, 'QUEUED')",
                    SmsService.clip(kind, 30), p, studentId, refKey == null ? null : SmsService.clip(refKey, 90), SmsService.clip(template, 60), SmsService.clip(json, 1190), SmsService.clip(preview, 690)) > 0;
        } catch (Exception e) { log.error("queue write failed: {}", e.getClass().getSimpleName()); return false; }
    }

    /** Sends up to 15 queued messages every few seconds. */
    @Scheduled(fixedDelay = 8000, initialDelay = 20000)
    public void drain() {
        List<Map<String, Object>> rows;
        try { rows = jdbc.queryForList("SELECT id, to_phone, template, params, attempts FROM message_log WHERE channel = 'WHATSAPP' AND status = 'QUEUED' ORDER BY id LIMIT 15"); }
        catch (Exception e) { return; }
        for (Map<String, Object> r : rows) {
            long id = ((Number) r.get("id")).longValue();
            if (!configured()) { jdbc.update("UPDATE message_log SET status = 'SKIPPED', error = 'WhatsApp is not configured (dry run)' WHERE id = ?", id); continue; }
            try { deliver(id, (String) r.get("to_phone"), (String) r.get("template"), (String) r.get("params"), ((Number) r.get("attempts")).intValue()); Thread.sleep(200); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
            catch (Exception e) { fail(id, ((Number) r.get("attempts")).intValue(), "Network error", true); }
        }
    }

    private void deliver(long id, String phone, String template, String paramsJson, int attempts) throws Exception {
        List<?> ps = mapper.readValue(paramsJson == null ? "[]" : paramsJson, List.class);
        List<Map<String, Object>> parameters = new ArrayList<>();
        for (Object o : ps) { Map<String, Object> m = new LinkedHashMap<>(); m.put("type", "text"); m.put("text", String.valueOf(o)); parameters.add(m); }
        Map<String, Object> comp = new LinkedHashMap<>(); comp.put("type", "body"); comp.put("parameters", parameters);
        Map<String, Object> lg = Map.of("code", lang), tp = new LinkedHashMap<>(); tp.put("name", template); tp.put("language", lg); if (!parameters.isEmpty()) tp.put("components", List.of(comp));
        Map<String, Object> b = new LinkedHashMap<>(); b.put("messaging_product", "whatsapp"); b.put("to", "91" + phone); b.put("type", "template"); b.put("template", tp);
        HttpRequest rq = HttpRequest.newBuilder(URI.create("https://graph.facebook.com/" + version + "/" + phoneId + "/messages")).timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(b))).build();
        HttpResponse<String> res = http.send(rq, HttpResponse.BodyHandlers.ofString());
        var j = mapper.readTree(res.body());
        if (res.statusCode() / 100 == 2) {
            jdbc.update("UPDATE message_log SET status = 'SENT', attempts = attempts + 1, provider_ref = ?, error = NULL, sent_at = NOW() WHERE id = ?", SmsService.clip(j.path("messages").path(0).path("id").asText(""), 78), id);
        } else {
            String why = SmsService.clip("WhatsApp: " + j.path("error").path("message").asText("HTTP " + res.statusCode()), 190);
            fail(id, attempts, why, res.statusCode() >= 500 || res.statusCode() == 429);
        }
    }

    private void fail(long id, int attempts, String why, boolean retry) {
        boolean again = retry && attempts + 1 < 3;
        jdbc.update("UPDATE message_log SET status = ?, attempts = attempts + 1, error = ? WHERE id = ?", again ? "QUEUED" : "FAILED", SmsService.clip(why, 190), id);
    }
}
