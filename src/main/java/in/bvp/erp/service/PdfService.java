package in.bvp.erp.service;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Builds the PDF documents. Only standard PDF fonts are used, so no font files are needed on the server. */
@Service
public class PdfService {
    private static final Color NAVY = new Color(0x12, 0x34, 0x66), GREY = new Color(0x55, 0x55, 0x55), LINE = new Color(0xBB, 0xC3, 0xD0), PALE = new Color(0xEE, 0xF2, 0xF8);
    private static final Font H1 = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 15, NAVY), H2 = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, NAVY),
            B = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9.5f, Color.BLACK), N = FontFactory.getFont(FontFactory.HELVETICA, 9.5f, Color.BLACK),
            SM = FontFactory.getFont(FontFactory.HELVETICA, 8, GREY), TH = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.WHITE);
    private static final String SCHOOL = "BAL VIDYALAYA PRASADPUR SENIOR SECONDARY SCHOOL";
    private static final String ADDRESS = "Prasadpur, Dhanghata, Sant Kabir Nagar, Uttar Pradesh | Phone: 9794377052";
    private byte[] logo;

    private static String t(Object o) {
        if (o == null) return "-";
        String s = String.valueOf(o).trim();
        if (s.isEmpty()) return "-";
        StringBuilder sb = new StringBuilder();
        for (char c : s.toCharArray()) sb.append(c < 256 ? c : '?');
        return sb.toString();
    }

    private Image logoImage() {
        try {
            if (logo == null) try (InputStream in = getClass().getResourceAsStream("/static/images/logo-sm.png")) { logo = in == null ? new byte[0] : in.readAllBytes(); }
            return logo.length == 0 ? null : Image.getInstance(logo);
        } catch (Exception e) { return null; }
    }

    private interface Body { void write(Document d, PdfWriter w) throws Exception; }

    private byte[] build(Rectangle page, float margin, Body body) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document d = new Document(page, margin, margin, margin, margin);
            PdfWriter w = PdfWriter.getInstance(d, out);
            d.addTitle("BVP document"); d.addCreator("BVP School ERP");
            d.open();
            body.write(d, w);
            d.close();
            return out.toByteArray();
        } catch (Exception e) { throw new IllegalStateException("pdf failed"); }
    }

    private static PdfPCell cell(String s, Font f, Color bg, int align, boolean border) {
        PdfPCell c = new PdfPCell(new Phrase(t(s), f));
        c.setPadding(5); c.setHorizontalAlignment(align);
        if (bg != null) c.setBackgroundColor(bg);
        c.setBorderColor(LINE); if (!border) c.setBorder(Rectangle.NO_BORDER);
        return c;
    }

    private void header(Document d, String title, String no) throws Exception {
        PdfPTable h = new PdfPTable(new float[]{1.1f, 6f});
        h.setWidthPercentage(100);
        Image im = logoImage();
        PdfPCell a = im == null ? cell("", N, null, Element.ALIGN_LEFT, false) : new PdfPCell(im, true);
        if (im != null) { a.setBorder(Rectangle.NO_BORDER); a.setPadding(2); }
        h.addCell(a);
        PdfPCell b = new PdfPCell();
        b.setBorder(Rectangle.NO_BORDER);
        b.addElement(new Paragraph(SCHOOL, H1)); b.addElement(new Paragraph(ADDRESS, SM));
        h.addCell(b);
        d.add(h);
        PdfPTable bar = new PdfPTable(new float[]{3, 2});
        bar.setWidthPercentage(100); bar.setSpacingBefore(6);
        bar.addCell(cell(title, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, Color.WHITE), NAVY, Element.ALIGN_LEFT, true));
        bar.addCell(cell("No: " + no, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Color.WHITE), NAVY, Element.ALIGN_RIGHT, true));
        d.add(bar);
    }

    private static PdfPTable pairs(Object[][] rows) {
        PdfPTable p = new PdfPTable(new float[]{1.3f, 2.2f, 1.3f, 2.2f});
        p.setWidthPercentage(100); p.setSpacingBefore(8);
        for (int i = 0; i < rows.length; i += 2) {
            p.addCell(cell((String) rows[i][0], B, PALE, Element.ALIGN_LEFT, true)); p.addCell(cell(t(rows[i][1]), N, null, Element.ALIGN_LEFT, true));
            if (i + 1 < rows.length) { p.addCell(cell((String) rows[i + 1][0], B, PALE, Element.ALIGN_LEFT, true)); p.addCell(cell(t(rows[i + 1][1]), N, null, Element.ALIGN_LEFT, true)); }
            else { p.addCell(cell("", N, null, Element.ALIGN_LEFT, true)); p.addCell(cell("", N, null, Element.ALIGN_LEFT, true)); }
        }
        return p;
    }

    private static PdfPTable table(float[] widths, String[] head, List<String[]> rows) {
        PdfPTable p = new PdfPTable(widths);
        p.setWidthPercentage(100); p.setSpacingBefore(6); p.setHeaderRows(1);
        for (String h : head) p.addCell(cell(h, TH, NAVY, Element.ALIGN_LEFT, true));
        for (String[] r : rows) for (String c : r) p.addCell(cell(c, N, null, Element.ALIGN_LEFT, true));
        return p;
    }

    private static void footer(Document d, String extra) throws Exception {
        Paragraph p = new Paragraph("Computer generated document. " + extra + " Generated on " + LocalDate.now() + ".", SM);
        p.setSpacingBefore(14); d.add(p);
    }

    private static String cls(Map<String, Object> s) { return t(s.get("cls")) + " / Sec " + t(s.get("section")) + " / Roll " + t(s.get("rollNo")); }

    public byte[] admitCard(Map<String, Object> s, Map<String, Object> exam, String no) {
        return build(PageSize.A4, 36, (d, w) -> {
            header(d, "ADMIT CARD - " + exam.get("name"), no);
            d.add(pairs(new Object[][]{{"Student ID", s.get("code")}, {"Admit card no.", no}, {"Name", s.get("name")}, {"Father's name", s.get("fatherName")},
                    {"Date of birth", s.get("dob")}, {"Class / Section / Roll", cls(s)}, {"Exam centre", exam.get("centre")}, {"Reporting time", exam.get("reporting")}}));
            Paragraph h = new Paragraph("Examination schedule", H2); h.setSpacingBefore(12); d.add(h);
            @SuppressWarnings("unchecked") List<List<String>> papers = (List<List<String>>) exam.get("papers");
            List<String[]> rows = new java.util.ArrayList<>();
            for (List<String> p : papers) rows.add(new String[]{p.get(0), p.get(1), p.get(2)});
            if (rows.isEmpty()) rows.add(new String[]{"Schedule not published yet", "-", "-"});
            d.add(table(new float[]{3, 2, 3}, new String[]{"Subject", "Date", "Time"}, rows));
            Paragraph i = new Paragraph("Instructions", H2); i.setSpacingBefore(12); d.add(i);
            for (String line : new String[]{"1. Bring this admit card to every paper. Entry is not allowed without it.", "2. Reach the centre at the reporting time shown above.",
                    "3. Mobile phones and electronic devices are not allowed in the examination hall.", "4. Carry your own pen, pencil and geometry box."}) d.add(new Paragraph(line, N));
            PdfPTable sig = new PdfPTable(2); sig.setWidthPercentage(100); sig.setSpacingBefore(40);
            sig.addCell(cell("Class teacher", SM, null, Element.ALIGN_LEFT, false)); sig.addCell(cell("Principal", SM, null, Element.ALIGN_RIGHT, false));
            d.add(sig);
            footer(d, "Keep the admit card number for school records.");
        });
    }

    public byte[] idCard(Map<String, Object> s, String no) {
        Rectangle card = new Rectangle(243, 153);
        return build(card, 0, (d, w) -> {
            PdfContentByte cb = w.getDirectContent();
            w.setPageEmpty(false);
            cb.setColorFill(NAVY); cb.rectangle(0, 123, 243, 30); cb.fill();
            ColumnText.showTextAligned(cb, Element.ALIGN_CENTER, new Phrase("BAL VIDYALAYA PRASADPUR", FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Color.WHITE)), 121, 140, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_CENTER, new Phrase("Senior Secondary School, Dhanghata", FontFactory.getFont(FontFactory.HELVETICA, 6.5f, Color.WHITE)), 121, 129, 0);
            cb.setColorStroke(LINE); cb.rectangle(10, 30, 55, 70); cb.stroke();
            ColumnText.showTextAligned(cb, Element.ALIGN_CENTER, new Phrase("PHOTO", SM), 37, 62, 0);
            Font lb = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 7.5f, Color.BLACK), nf = FontFactory.getFont(FontFactory.HELVETICA, 7.5f, Color.BLACK);
            String[][] rows = {{"Name", t(s.get("name"))}, {"ID", t(s.get("code"))}, {"Class", t(s.get("cls")) + " " + t(s.get("section")) + " / Roll " + t(s.get("rollNo"))}, {"DOB", t(s.get("dob"))},
                    {"Father", t(s.get("fatherName"))}, {"Blood", t(s.get("bloodGroup"))}};
            float y = 104;
            for (String[] r : rows) { ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase(r[0] + ":", lb), 74, y, 0); ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase(r[1].length() > 28 ? r[1].substring(0, 28) : r[1], nf), 106, y, 0); y -= 12; }
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("Card no: " + no, SM), 10, 10, 0);
            w.setPageEmpty(false); d.newPage(); w.setPageEmpty(false);
            cb.setColorFill(NAVY); cb.rectangle(0, 0, 243, 14); cb.fill();
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("Address", lb), 12, 128, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase(t(s.get("address")).length() > 60 ? t(s.get("address")).substring(0, 60) : t(s.get("address")), nf), 12, 117, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("Village: " + t(s.get("village")), nf), 12, 106, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("Parent phone: " + t(s.get("phone")), nf), 12, 92, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("School office: 9794377052", nf), 12, 80, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("If found, please return this card to the school office.", SM), 12, 56, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_RIGHT, new Phrase("Principal", SM), 231, 24, 0);
        });
    }

    public byte[] feeStatement(Map<String, Object> s, Map<String, Object> fees, String no) {
        return build(PageSize.A4, 36, (d, w) -> {
            header(d, "FEE RECEIPT AND STATEMENT 2026-27", no);
            d.add(pairs(new Object[][]{{"Student ID", s.get("code")}, {"Name", s.get("name")}, {"Father's name", s.get("fatherName")}, {"Class / Section / Roll", cls(s)}}));
            @SuppressWarnings("unchecked") List<Map<String, Object>> rows = (List<Map<String, Object>>) fees.get("rows");
            double paid = 0, due = 0;
            List<String[]> tr = new java.util.ArrayList<>();
            for (Map<String, Object> r : rows) {
                double a = ((Number) r.get("amount")).doubleValue();
                if ("Paid".equals(r.get("status"))) paid += a; else due += a;
                tr.add(new String[]{t(r.get("month")), String.format("Rs. %.2f", a), t(r.get("status")), t(r.get("paidOn")), t(r.get("receiptNo"))});
            }
            d.add(table(new float[]{2, 2, 1.5f, 2, 2.5f}, new String[]{"Month", "Amount", "Status", "Paid on", "Receipt no."}, tr));
            PdfPTable sum = new PdfPTable(new float[]{3, 2}); sum.setWidthPercentage(45); sum.setHorizontalAlignment(Element.ALIGN_RIGHT); sum.setSpacingBefore(10);
            sum.addCell(cell("Total paid", B, PALE, Element.ALIGN_LEFT, true)); sum.addCell(cell(String.format("Rs. %.2f", paid), N, null, Element.ALIGN_RIGHT, true));
            sum.addCell(cell("Total due", B, PALE, Element.ALIGN_LEFT, true)); sum.addCell(cell(String.format("Rs. %.2f", due), N, null, Element.ALIGN_RIGHT, true));
            d.add(sum);
            footer(d, "Each paid month has its own receipt number. Fees are paid at the school office.");
        });
    }

    public byte[] record(Map<String, Object> s, List<Map<String, Object>> att, Map<String, Object> fees, List<Map<String, Object>> marks, String no) {
        return build(PageSize.A4, 36, (d, w) -> {
            header(d, "STUDENT RECORD", no);
            d.add(pairs(new Object[][]{{"Student ID", s.get("code")}, {"Status", s.get("status")}, {"Name", s.get("name")}, {"Gender", s.get("gender")}, {"Father's name", s.get("fatherName")}, {"Mother's name", s.get("motherName")},
                    {"Date of birth", s.get("dob")}, {"Blood group", s.get("bloodGroup")}, {"Class / Section / Roll", cls(s)}, {"Category", s.get("category")}, {"Phone", s.get("phone")}, {"Alternate phone", s.get("altPhone")},
                    {"Email", s.get("email")}, {"Admission date", s.get("admissionDate")}, {"Address", s.get("address")}, {"Village / PIN", t(s.get("village")) + " / " + t(s.get("pincode"))},
                    {"Previous school", s.get("prevSchool")}, {"Transport", Boolean.TRUE.equals(s.get("transport")) || "1".equals(String.valueOf(s.get("transport"))) ? "Yes - " + t(s.get("pickupPoint")) : "No"}}));
            Paragraph a = new Paragraph("Attendance", H2); a.setSpacingBefore(12); d.add(a);
            List<String[]> ar = new java.util.ArrayList<>(); int tw = 0, tp = 0;
            for (Map<String, Object> m : att) { int wk = ((Number) m.get("working")).intValue(), pr = ((Number) m.get("present")).intValue(); tw += wk; tp += pr; ar.add(new String[]{t(m.get("month")), String.valueOf(wk), String.valueOf(pr), (wk == 0 ? 0 : Math.round(pr * 100.0 / wk)) + "%"}); }
            ar.add(new String[]{"Total", String.valueOf(tw), String.valueOf(tp), (tw == 0 ? 0 : Math.round(tp * 100.0 / tw)) + "%"});
            d.add(table(new float[]{3, 2, 2, 2}, new String[]{"Month", "Working days", "Present", "Percent"}, ar));
            Paragraph f = new Paragraph("Fees", H2); f.setSpacingBefore(12); d.add(f);
            @SuppressWarnings("unchecked") List<Map<String, Object>> fr = (List<Map<String, Object>>) fees.get("rows");
            List<String[]> frows = new java.util.ArrayList<>();
            for (Map<String, Object> r : fr) frows.add(new String[]{t(r.get("month")), String.format("Rs. %.2f", ((Number) r.get("amount")).doubleValue()), t(r.get("status")), t(r.get("receiptNo"))});
            d.add(table(new float[]{2, 2, 1.5f, 3}, new String[]{"Month", "Amount", "Status", "Receipt no."}, frows));
            Paragraph m = new Paragraph("Marks", H2); m.setSpacingBefore(12); d.add(m);
            List<String[]> mr = new java.util.ArrayList<>();
            for (Map<String, Object> r : marks) mr.add(new String[]{t(r.get("exam")), t(r.get("subject")), t(r.get("marks")) + " / " + t(r.get("max"))});
            if (mr.isEmpty()) mr.add(new String[]{"No marks entered yet", "-", "-"});
            d.add(table(new float[]{4, 3, 2}, new String[]{"Examination", "Subject", "Marks"}, mr));
            footer(d, "Confidential student record, for school and parent use.");
        });
    }
}
