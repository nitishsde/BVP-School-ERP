package in.bvp.erp.web;

import java.util.Map;

/** Thrown by controllers. The message is safe to show to visitors. */
public class ApiException extends RuntimeException {
    private final int status;
    private final Map<String, String> fields;

    public ApiException(int status, String message) { this(status, message, null); }
    public ApiException(int status, String message, Map<String, String> fields) { super(message); this.status = status; this.fields = fields; }
    public int status() { return status; }
    public Map<String, String> fields() { return fields; }
}
