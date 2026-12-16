package in.bvp.erp.util;

import java.util.List;
import java.util.Map;

/** CSV text for Excel. Cells that start with = + - @ get a leading apostrophe so a spreadsheet never runs them as a formula. */
public final class Csv {
    private Csv() {}

    public static String cell(Object o) {
        String s = o == null ? "" : String.valueOf(o);
        if (!s.isEmpty() && "=+-@\t\r".indexOf(s.charAt(0)) >= 0) s = "'" + s;
        return "\"" + s.replace("\"", "\"\"").replace("\r", " ").replace("\n", " ") + "\"";
    }

    public static String of(List<String> headers, List<Map<String, Object>> rows, List<String> keys) {
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append(String.join(",", headers.stream().map(Csv::cell).toList())).append("\r\n");
        for (Map<String, Object> r : rows) {
            for (int i = 0; i < keys.size(); i++) { if (i > 0) sb.append(','); sb.append(cell(r.get(keys.get(i)))); }
            sb.append("\r\n");
        }
        return sb.toString();
    }
}
