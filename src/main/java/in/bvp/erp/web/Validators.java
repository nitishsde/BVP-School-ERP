package in.bvp.erp.web;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Server side input validation: type, length and format. Unknown fields are ignored. Nothing here trusts the browser. */
public final class Validators {
    private Validators() {}

    public static final List<String> CLASSES = List.of("LKG", "UKG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10",
            "Class 11 Science", "Class 11 Commerce", "Class 11 Arts", "Class 12 Science", "Class 12 Commerce", "Class 12 Arts", "JEE Coaching", "NEET Coaching");
    public static final List<String> STUDENT_CLASSES = CLASSES.subList(0, 18);
    public static final List<String> ENQUIRY_TYPES = List.of("admission", "fees", "classes", "general", "website-request", "feedback", "callback");
    public static final List<String> CALL_TIMES = List.of("", "Morning", "Afternoon", "Evening");
    public static final List<String> BLOOD = List.of("", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-");
    public static final List<String> CATEGORY = List.of("", "General", "OBC", "SC", "ST");

    static final Pattern NAME = Pattern.compile("^[\\p{L}\\p{M}][\\p{L}\\p{M} .'-]{1,79}$");
    static final Pattern PHONE = Pattern.compile("^[6-9]\\d{9}$");
    static final Pattern EMAIL = Pattern.compile("^[^\\s@]{1,64}@[^\\s@]{1,190}\\.[^\\s@]{2,}$");
    static final Pattern PIN = Pattern.compile("^[1-9]\\d{5}$");
    static final Pattern ID = Pattern.compile("^[A-Za-z0-9._@-]{3,60}$");

    public static final class Result {
        public final Map<String, String> errors = new LinkedHashMap<>();
        public final Map<String, Object> value = new LinkedHashMap<>();
        public boolean ok() { return errors.isEmpty(); }
        public String s(String k) { return (String) value.get(k); }
    }

    /** Trimmed text without control characters. Anything that is not text becomes an empty string. */
    public static String clean(Object v) {
        return v instanceof String ? ((String) v).replaceAll("[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f]", "").trim() : "";
    }

    public static String phone(Object v) {
        return clean(v).replaceAll("[\\s-]", "").replaceFirst("^(\\+91|91)(?=\\d{10}$)", "");
    }

    static LocalDate date(String s) {
        try { return s.matches("\\d{4}-\\d{2}-\\d{2}") ? LocalDate.parse(s) : null; } catch (Exception e) { return null; }
    }

    public static Result login(Map<String, Object> b) {
        Result r = new Result();
        String role = clean(b.get("role")).toLowerCase(), id = clean(b.get("id"));
        Object pw = b.get("password");
        String password = pw instanceof String ? (String) pw : "";
        if (!List.of("student", "teacher", "admin").contains(role) || id.length() < 3 || id.length() > 80 || password.isEmpty() || password.length() > 200) r.errors.put("login", "Enter your ID and password.");
        r.value.put("role", role.toUpperCase()); r.value.put("id", id); r.value.put("password", password);
        return r;
    }

    private static void name(Result r, Map<String, Object> b, String k, String msg, boolean required) {
        String v = clean(b.get(k)); r.value.put(k, v);
        if ((required || !v.isEmpty()) && !NAME.matcher(v).matches()) r.errors.put(k, msg);
    }

    private static void text(Result r, Map<String, Object> b, String k, int min, int max, String msg) {
        String v = clean(b.get(k)); r.value.put(k, v);
        if (v.length() < min || v.length() > max) r.errors.put(k, msg);
    }

    public static Result admission(Map<String, Object> b) {
        Result r = new Result();
        name(r, b, "studentName", "Enter the student's full name.", true);
        name(r, b, "fatherName", "Enter the father's or guardian's name.", true);
        name(r, b, "motherName", "Enter a valid name.", false);
        String gender = clean(b.get("gender")); r.value.put("gender", gender);
        if (!List.of("Male", "Female", "Other").contains(gender)) r.errors.put("gender", "Select gender.");
        String dob = clean(b.get("dob")); r.value.put("dob", dob);
        LocalDate d = date(dob);
        if (d == null || d.isAfter(LocalDate.now()) || d.isBefore(LocalDate.now().minusYears(25))) r.errors.put("dob", "Enter a valid date of birth.");
        String cls = clean(b.get("cls")); r.value.put("cls", cls);
        if (!CLASSES.contains(cls)) r.errors.put("cls", "Select a class.");
        String ph = phone(b.get("phone")); r.value.put("phone", ph);
        if (!PHONE.matcher(ph).matches()) r.errors.put("phone", "Enter a 10 digit mobile number.");
        String em = clean(b.get("email")); r.value.put("email", em);
        if (!em.isEmpty() && !EMAIL.matcher(em).matches()) r.errors.put("email", "Enter a valid email.");
        text(r, b, "address", 5, 250, "Address must be 5 to 250 characters.");
        text(r, b, "prevSchool", 0, 100, "Maximum 100 characters.");
        text(r, b, "fatherOccupation", 0, 60, "Maximum 60 characters.");
        String alt = phone(b.get("altPhone")); r.value.put("altPhone", alt);
        if (!alt.isEmpty() && !PHONE.matcher(alt).matches()) r.errors.put("altPhone", "Enter a 10 digit mobile number.");
        text(r, b, "village", 2, 80, "Enter your village or town.");
        String pin = clean(b.get("pincode")); r.value.put("pincode", pin);
        if (!pin.isEmpty() && !PIN.matcher(pin).matches()) r.errors.put("pincode", "Enter a 6 digit PIN code.");
        String pc = clean(b.get("prevClass")); r.value.put("prevClass", pc);
        if (!r.s("prevSchool").isEmpty() && pc.isEmpty()) r.errors.put("prevClass", "Tell us the last class studied.");
        if (pc.length() > 40) r.errors.put("prevClass", "Maximum 40 characters.");
        String pp = clean(b.get("prevPercent")); r.value.put("prevPercent", pp);
        boolean needsMarks = cls.matches("^(Class 1[12] |JEE|NEET).*");
        if (!pp.isEmpty()) { if (!pp.matches("\\d{1,3}(\\.\\d{1,2})?") || Double.parseDouble(pp) > 100) r.errors.put("prevPercent", "Enter marks between 0 and 100."); }
        else if (needsMarks) r.errors.put("prevPercent", "Previous class percentage is required for this class.");
        String ty = clean(b.get("targetYear"));
        if (cls.matches("^(JEE|NEET).*")) { if (!ty.matches("^20(2[7-9]|3[0-2])$")) r.errors.put("targetYear", "Select your target exam year."); } else ty = "";
        r.value.put("targetYear", ty);
        String tr = clean(b.get("transport")); if (tr.isEmpty()) tr = "no"; r.value.put("transport", tr);
        if (!List.of("yes", "no").contains(tr)) r.errors.put("transport", "Select yes or no.");
        String pk = clean(b.get("pickupPoint"));
        if (tr.equals("yes") && (pk.length() < 2 || pk.length() > 100)) r.errors.put("pickupPoint", "Enter the pick-up village or stop.");
        if (!tr.equals("yes")) pk = "";
        r.value.put("pickupPoint", pk);
        if (!"yes".equals(clean(b.get("declaration")))) r.errors.put("declaration", "Please confirm the declaration.");
        return r;
    }

    public static Result enquiry(Map<String, Object> b) {
        Result r = new Result();
        name(r, b, "name", "Enter your name.", true);
        String ph = phone(b.get("phone")); r.value.put("phone", ph);
        if (!PHONE.matcher(ph).matches()) r.errors.put("phone", "Enter a 10 digit mobile number.");
        String em = clean(b.get("email")); r.value.put("email", em);
        if (!em.isEmpty() && !EMAIL.matcher(em).matches()) r.errors.put("email", "Enter a valid email.");
        String ty = clean(b.get("type")); if (ty.isEmpty()) ty = "general"; r.value.put("type", ty);
        if (!ENQUIRY_TYPES.contains(ty)) r.errors.put("type", "Invalid enquiry type.");
        text(r, b, "message", 10, 1000, "Message must be 10 to 1000 characters.");
        String ci = clean(b.get("classInterest")); r.value.put("classInterest", ci);
        if (!ci.isEmpty() && !CLASSES.contains(ci)) r.errors.put("classInterest", "Select a class from the list.");
        String ct = clean(b.get("callTime")); r.value.put("callTime", ct);
        if (!CALL_TIMES.contains(ct)) r.errors.put("callTime", "Invalid time.");
        return r;
    }

    /** Admin form for a student record. */
    public static Result student(Map<String, Object> b) {
        Result r = new Result();
        name(r, b, "name", "Enter the student's full name.", true);
        name(r, b, "fatherName", "Enter the father's name.", true);
        name(r, b, "motherName", "Enter a valid name.", false);
        String g = clean(b.get("gender")); r.value.put("gender", g);
        if (!List.of("Male", "Female", "Other").contains(g)) r.errors.put("gender", "Select gender.");
        String dob = clean(b.get("dob")); r.value.put("dob", dob);
        LocalDate d = date(dob);
        if (d == null || d.isAfter(LocalDate.now()) || d.isBefore(LocalDate.now().minusYears(30))) r.errors.put("dob", "Enter a valid date of birth.");
        String cls = clean(b.get("cls")); r.value.put("cls", cls);
        if (!STUDENT_CLASSES.contains(cls)) r.errors.put("cls", "Select a class.");
        String sec = clean(b.get("section")).toUpperCase(); if (sec.isEmpty()) sec = "A"; r.value.put("section", sec);
        if (!sec.matches("[A-F]")) r.errors.put("section", "Section must be A to F.");
        String roll = clean(b.get("rollNo") instanceof Number ? String.valueOf(b.get("rollNo")) : b.get("rollNo")); r.value.put("rollNo", roll);
        if (!roll.matches("\\d{1,4}") || Integer.parseInt(roll) < 1) r.errors.put("rollNo", "Roll number must be 1 to 9999.");
        String ph = phone(b.get("phone")); r.value.put("phone", ph);
        if (!PHONE.matcher(ph).matches()) r.errors.put("phone", "Enter a 10 digit mobile number.");
        String alt = phone(b.get("altPhone")); r.value.put("altPhone", alt);
        if (!alt.isEmpty() && !PHONE.matcher(alt).matches()) r.errors.put("altPhone", "Enter a 10 digit mobile number.");
        String em = clean(b.get("email")); r.value.put("email", em);
        if (!em.isEmpty() && !EMAIL.matcher(em).matches()) r.errors.put("email", "Enter a valid email.");
        text(r, b, "address", 5, 250, "Address must be 5 to 250 characters.");
        text(r, b, "village", 2, 80, "Enter the village or town.");
        String pin = clean(b.get("pincode")); r.value.put("pincode", pin);
        if (!pin.isEmpty() && !PIN.matcher(pin).matches()) r.errors.put("pincode", "Enter a 6 digit PIN code.");
        String bg = clean(b.get("bloodGroup")); r.value.put("bloodGroup", bg);
        if (!BLOOD.contains(bg)) r.errors.put("bloodGroup", "Select a blood group.");
        String cat = clean(b.get("category")); r.value.put("category", cat);
        if (!CATEGORY.contains(cat)) r.errors.put("category", "Select a category.");
        text(r, b, "prevSchool", 0, 100, "Maximum 100 characters.");
        String ad = clean(b.get("admissionDate")); if (ad.isEmpty()) ad = LocalDate.now().toString(); r.value.put("admissionDate", ad);
        if (date(ad) == null) r.errors.put("admissionDate", "Enter a valid date.");
        String tr = b.get("transport") instanceof Boolean ? ((Boolean) b.get("transport") ? "yes" : "no") : clean(b.get("transport"));
        r.value.put("transport", tr.equals("yes") || tr.equals("true") || tr.equals("1") ? 1 : 0);
        text(r, b, "pickupPoint", 0, 100, "Maximum 100 characters.");
        String st = clean(b.get("status")); if (st.isEmpty()) st = "ACTIVE"; r.value.put("status", st);
        if (!List.of("ACTIVE", "LEFT", "PASSED").contains(st)) r.errors.put("status", "Invalid status.");
        return r;
    }

    /** Fields a person may change on their own profile. */
    public static Result profile(Map<String, Object> b) {
        Result r = new Result();
        name(r, b, "name", "Enter your name.", true);
        String em = clean(b.get("email")); r.value.put("email", em);
        if (!em.isEmpty() && !EMAIL.matcher(em).matches()) r.errors.put("email", "Enter a valid email.");
        String ph = phone(b.get("phone")); r.value.put("phone", ph);
        if (!ph.isEmpty() && !PHONE.matcher(ph).matches()) r.errors.put("phone", "Enter a 10 digit mobile number.");
        return r;
    }

    /** Fields a student may change about themselves (contact details only). */
    public static Result studentSelf(Map<String, Object> b) {
        Result r = new Result();
        String ph = phone(b.get("phone")); r.value.put("phone", ph);
        if (!PHONE.matcher(ph).matches()) r.errors.put("phone", "Enter a 10 digit mobile number.");
        String alt = phone(b.get("altPhone")); r.value.put("altPhone", alt);
        if (!alt.isEmpty() && !PHONE.matcher(alt).matches()) r.errors.put("altPhone", "Enter a 10 digit mobile number.");
        String em = clean(b.get("email")); r.value.put("email", em);
        if (!em.isEmpty() && !EMAIL.matcher(em).matches()) r.errors.put("email", "Enter a valid email.");
        text(r, b, "address", 5, 250, "Address must be 5 to 250 characters.");
        return r;
    }

    public static Result teacher(Map<String, Object> b) {
        Result r = new Result();
        name(r, b, "name", "Enter the teacher's name.", true);
        text(r, b, "roleTitle", 2, 80, "Enter the designation.");
        text(r, b, "subject", 0, 80, "Maximum 80 characters.");
        text(r, b, "qualification", 0, 120, "Maximum 120 characters.");
        text(r, b, "classesAssigned", 0, 120, "Maximum 120 characters.");
        text(r, b, "bio", 0, 300, "Maximum 300 characters.");
        String ph = phone(b.get("phone")); r.value.put("phone", ph);
        if (!ph.isEmpty() && !PHONE.matcher(ph).matches()) r.errors.put("phone", "Enter a 10 digit mobile number.");
        String em = clean(b.get("email")); r.value.put("email", em);
        if (!em.isEmpty() && !EMAIL.matcher(em).matches()) r.errors.put("email", "Enter a valid email.");
        return r;
    }
}
