package in.bvp.erp.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Sends SMS to a registered mobile number: new account, admission update, password reset code.
 * Providers (SMS_PROVIDER): FAST2SMS (DLT route), MSG91 (flow), TWILIO, or LOG (nothing is sent, the attempt is only recorded).
 * Indian operators need DLT approved templates: set the template ids in .env (see docs/MESSAGING.md).
 * The message body of a code or password is never written to the database or the log.
 */
@Service
public class SmsService {
    private static final Logger log = LoggerFactory.getLogger(SmsService.class);
    public enum Result { SENT, SKIPPED, FAILED }

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final ExecutorService pool = new ThreadPoolExecutor(
            2, 4, 30, TimeUnit.SECONDS, new ArrayBlockingQueue<>(128),
            new ThreadPoolExecutor.CallerRunsPolicy());

    @jakarta.annotation.PreDestroy
    void shutdownPool() {
        pool.shutdown();
        try {
            if (!pool.awaitTermination(15, TimeUnit.SECONDS)) pool.shutdownNow();
        } catch (InterruptedException e) {
            pool.shutdownNow();
            Thread.currentThread().interrupt();
        }
    }
    private final String provider, apiKey, sender, twilioSid, twilioFrom, devPrint;
    private final boolean sendPassword;
    private final Map<String, String> templates = new LinkedHashMap<>();

    public SmsService(JdbcTemplate jdbc, ObjectMapper mapper,
                      @Value("${app.sms.provider:LOG}") String provider, @Value("${app.sms.api-key:}") String apiKey, @Value("${app.sms.sender:BVPSCH}") String sender,
                      @Value("${app.sms.twilio-sid:}") String twilioSid, @Value("${app.sms.twilio-from:}") String twilioFrom,
                      @Value("${app.sms.send-password:true}") boolean sendPassword, @Value("${app.sms.dev-print:false}") String devPrint,
                      @Value("${app.sms.template.account:}") String tAccount, @Value("${app.sms.template.otp:}") String tOtp,
                      @Value("${app.sms.template.admission:}") String tAdmission, @Value("${app.sms.template.password-changed:}") String tChanged) {
        this.jdbc = jdbc; this.mapper = mapper; this.provider = provider.trim().toUpperCase(Locale.ROOT); this.apiKey = apiKey; this.sender = sender;
        this.twilioSid = twilioSid; this.twilioFrom = twilioFrom; this.sendPassword = sendPassword; this.devPrint = devPrint;
        templates.put("account", tAccount); templates.put("otp", tOtp); templates.put("admission", tAdmission); templates.put("changed", tChanged);
    }

    public boolean sendPassword() { return sendPassword; }
    public String provider() { return provider; }
    public boolean configured() { return !"LOG".equals(provider) && !apiKey.isBlank() && (!"TWILIO".equals(provider) || (!twilioSid.isBlank() && !twilioFrom.isBlank())); }

    /** 10 digit Indian mobile number or null. */
    public static String normalize(String phone) {
        if (phone == null) return null;
        String p = phone.replaceAll("[\\s-]", "").replaceFirst("^(\\+91|91)(?=\\d{10}$)", "");
        return p.matches("[6-9]\\d{9}") ? p : null;
    }

    /** Sends in the background so a slow SMS gateway never slows a request. */
    public void sendAsync(String kind, String template, List<String> vars, String text, String logText, String phone, Long studentId) {
        pool.submit(() -> { try { send(kind, template, vars, text, logText, phone, studentId); } catch (Exception e) { log.error("SMS task failed: {}", e.getClass().getSimpleName()); } });
    }

    public Result send(String kind, String template, List<String> vars, String text, String logText, String phone, Long studentId) {
        String p = normalize(phone);
        if (p == null) { record(kind, phone == null ? "" : phone, studentId, logText, "SKIPPED", "No valid mobile number on record", null); return Result.SKIPPED; }
        if (!configured()) {
            if ("true".equalsIgnoreCase(devPrint)) log.info("SMS dry run: {}", kind);
            record(kind, p, studentId, logText, "SKIPPED", "SMS provider is not configured (dry run)", null);
            return Result.SKIPPED;
        }
        try {
            String ref = switch (provider) {
                case "FAST2SMS" -> fast2sms(p, template, vars);
                case "MSG91" -> msg91(p, template, vars);
                case "TWILIO" -> twilio(p, text);
                default -> throw new IllegalStateException("unknown provider");
            };
            record(kind, p, studentId, logText, "SENT", null, ref);
            return Result.SENT;
        } catch (Exception e) {
            log.error("SMS to ******{} failed: {}", p.substring(6), e.getClass().getSimpleName());
            record(kind, p, studentId, logText, "FAILED", e.getMessage() == null ? "Provider error" : clip(e.getMessage().replaceAll("[\\r\\n]", " "), 190), null);
            return Result.FAILED;
        }
    }

    private String tpl(String key) {
        String t = templates.get(key);
        if (t == null || t.isBlank()) throw new IllegalStateException("DLT template id for '" + key + "' is not set");
        return t.trim();
    }

    private String fast2sms(String phone, String template, List<String> vars) throws Exception {
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("route", "dlt"); b.put("sender_id", sender); b.put("message", tpl(template)); b.put("variables_values", String.join("|", vars)); b.put("numbers", phone);
        HttpRequest r = HttpRequest.newBuilder(URI.create("https://www.fast2sms.com/dev/bulkV2")).timeout(Duration.ofSeconds(15)).header("authorization", apiKey).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(b))).build();
        HttpResponse<String> res = http.send(r, HttpResponse.BodyHandlers.ofString());
        var j = mapper.readTree(res.body());
        if (res.statusCode() / 100 != 2 || !j.path("return").asBoolean(false)) throw new IllegalStateException("Fast2SMS: " + clip(j.path("message").asText("HTTP " + res.statusCode()), 150));
        return clip(j.path("request_id").asText(""), 70);
    }

    private String msg91(String phone, String template, List<String> vars) throws Exception {
        Map<String, Object> rec = new LinkedHashMap<>(); rec.put("mobiles", "91" + phone);
        for (int i = 0; i < vars.size(); i++) rec.put("VAR" + (i + 1), vars.get(i));
        Map<String, Object> b = new LinkedHashMap<>(); b.put("template_id", tpl(template)); b.put("short_url", "0"); b.put("recipients", List.of(rec));
        HttpRequest r = HttpRequest.newBuilder(URI.create("https://control.msg91.com/api/v5/flow/")).timeout(Duration.ofSeconds(15)).header("authkey", apiKey).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(b))).build();
        HttpResponse<String> res = http.send(r, HttpResponse.BodyHandlers.ofString());
        var j = mapper.readTree(res.body());
        if (res.statusCode() / 100 != 2 || !"success".equalsIgnoreCase(j.path("type").asText(""))) throw new IllegalStateException("MSG91: " + clip(j.path("message").asText("HTTP " + res.statusCode()), 150));
        return clip(j.path("message").asText(""), 70);
    }

    private String twilio(String phone, String text) throws Exception {
        String body = "To=" + URLEncoder.encode("+91" + phone, StandardCharsets.UTF_8) + "&From=" + URLEncoder.encode(twilioFrom, StandardCharsets.UTF_8) + "&Body=" + URLEncoder.encode(text, StandardCharsets.UTF_8);
        String auth = Base64.getEncoder().encodeToString((twilioSid + ":" + apiKey).getBytes(StandardCharsets.UTF_8));
        HttpRequest r = HttpRequest.newBuilder(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + twilioSid + "/Messages.json")).timeout(Duration.ofSeconds(15))
                .header("Authorization", "Basic " + auth).header("Content-Type", "application/x-www-form-urlencoded").POST(HttpRequest.BodyPublishers.ofString(body)).build();
        HttpResponse<String> res = http.send(r, HttpResponse.BodyHandlers.ofString());
        var j = mapper.readTree(res.body());
        if (res.statusCode() / 100 != 2) throw new IllegalStateException("Twilio: " + clip(j.path("message").asText("HTTP " + res.statusCode()), 150));
        return clip(j.path("sid").asText(""), 70);
    }

    private void record(String kind, String phone, Long studentId, String logText, String status, String error, String ref) {
        try {
            jdbc.update("INSERT INTO message_log (channel, kind, to_phone, student_id, body, status, attempts, provider_ref, error, sent_at) VALUES ('SMS',?,?,?,?,?,1,?,?, CASE WHEN ? = 'SENT' THEN NOW() ELSE NULL END)",
                    clip(kind, 30), clip(phone, 15), studentId, clip(logText, 690), status, ref, error, status);
        } catch (Exception e) { log.error("message log write failed: {}", e.getClass().getSimpleName()); }
    }

    static String clip(String s, int n) { return s == null ? null : s.length() <= n ? s : s.substring(0, n); }
}
