package in.bvp.erp.service;

import in.bvp.erp.web.ApiException;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Issues documents with a stored number. Admit card and ID card keep one number per student, a fee statement or record gets a new number each time. */
@Service
public class DocService {
    public record Doc(String filename, byte[] pdf, String number) {}
    private final JdbcTemplate jdbc;
    private final StudentService students;
    private final PdfService pdf;

    public DocService(JdbcTemplate jdbc, StudentService students, PdfService pdf) { this.jdbc = jdbc; this.students = students; this.pdf = pdf; }

    public static String dbType(String t) {
        return switch (t) { case "admit" -> "ADMIT_CARD"; case "id" -> "ID_CARD"; case "fee" -> "FEE_RECEIPT"; case "record" -> "RECORD"; default -> throw new ApiException(404, "Not found."); };
    }

    private static String prefix(String dbType) {
        return switch (dbType) { case "ADMIT_CARD" -> "AC26-"; case "ID_CARD" -> "IDC26-"; case "FEE_RECEIPT" -> "FS26-"; default -> "REC26-"; };
    }

    /** Returns the stable or fresh document number for this student and type. */
    String number(long studentId, String dbType, String by, String ipHash) {
        boolean stable = dbType.equals("ADMIT_CARD") || dbType.equals("ID_CARD");
        if (stable) {
            List<String> ex = jdbc.queryForList("SELECT doc_no FROM document_log WHERE student_id = ? AND doc_type = ? ORDER BY id LIMIT 1", String.class, studentId, dbType);
            if (!ex.isEmpty()) return ex.get(0);
        }
        String tmp = "TMP-" + java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        jdbc.update("INSERT INTO document_log (student_id, doc_type, doc_no, requested_by, ip_hash) VALUES (?,?,?,?,?)", studentId, dbType, tmp, by, ipHash);
        Long id = jdbc.queryForObject("SELECT id FROM document_log WHERE doc_no = ?", Long.class, tmp);
        String no = prefix(dbType) + String.format("%06d", id);
        jdbc.update("UPDATE document_log SET doc_no = ? WHERE id = ?", no, id);
        return no;
    }

    public Doc make(String type, long studentId, String by, String ipHash) {
        String t = dbType(type);
        Map<String, Object> s = students.byId(studentId);
        if (s == null) throw new ApiException(404, "No record found.");
        String no = number(studentId, t, by, ipHash);
        String code = (String) s.get("code");
        byte[] bytes = switch (t) {
            case "ADMIT_CARD" -> pdf.admitCard(s, students.exam((String) s.get("cls")), no);
            case "ID_CARD" -> pdf.idCard(s, no);
            case "FEE_RECEIPT" -> pdf.feeStatement(s, students.fees(studentId), no);
            default -> pdf.record(s, students.attendance(studentId), students.fees(studentId), students.marks(studentId), no);
        };
        String name = switch (t) { case "ADMIT_CARD" -> "AdmitCard-"; case "ID_CARD" -> "IDCard-"; case "FEE_RECEIPT" -> "FeeReceipt-"; default -> "StudentRecord-"; };
        return new Doc(name + code + ".pdf", bytes, no);
    }
}
