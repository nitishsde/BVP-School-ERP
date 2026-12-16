package in.bvp.erp.security;

/** The signed-in person, resolved from the session cookie on every request. */
public record AuthUser(long userId, String username, String role, String name, Long studentId, Long teacherId) {
    public static final String ATTR = "bvp.user";
    public boolean is(String r) { return role.equals(r); }
}
