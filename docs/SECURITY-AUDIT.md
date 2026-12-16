# Security review (full stack)

| Area | What is done | Where |
|---|---|---|
| Secrets | DB password, captcha secret and first admin come from `.env` / environment. Nothing secret in the frontend or in `application.properties`. `.env` is in `.gitignore`. App refuses to start with a captcha secret shorter than 32 characters | `application.properties`, `Captcha` |
| Authentication | Server side sessions: random 256 bit cookie value, only its SHA-256 stored. HttpOnly, SameSite=Strict, Secure (when `COOKIE_SECURE=true`). Logout and password change delete sessions | `SessionService` |
| Passwords | BCrypt cost 12 (cost 10 only for long random passwords the system generates in bulk). Policy for chosen passwords: 10+ chars with upper, lower, digit. Equal timing for unknown user IDs | `PasswordService`, `AuthController` |
| Brute force | Server captcha on login, 5 wrong attempts lock the account 15 minutes, IP limits on login, forms, documents, captcha and chat | `AuthController`, `RateLimiter` |
| Authorization on every request | One filter checks the session and the role for the URL area before any controller. Unknown `/api/**` paths need a login (default deny). Student endpoints take the student id from the session, never from the request | `SecurityFilter` |
| Page protection | `admin.html`, `teacher-dashboard.html`, `student-dashboard.html` are redirected by the server without a valid session of the right role | `SecurityFilter` |
| CSRF | State changing requests need `X-Requested-With: bvp` plus an Origin/Referer that matches the host | `SecurityFilter` |
| Injection | Bound parameters for all SQL. Sort columns and table names come from fixed whitelists. CSV export neutralises formulas | controllers, `Csv` |
| XSS | Server validation of every field, JSON-only responses, CSP `script-src 'self'` with no inline script or style, frontend writes with `textContent` | `Validators`, `SecurityFilter` |
| Headers | CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP, HSTS when HTTPS, `no-store` on API and dashboards | `SecurityFilter` |
| Documents | Public download needs student ID, date of birth, captcha, and is rate limited (also wrong-guess limit). Every document gets a stored number | `PublicController`, `DocService` |
| Uploads | JPG/PNG only by file bytes, decoded as an image, 3 MB and 25 MP limit, random names, path check on read and delete | `ContentController`, `PublicController` |
| Errors | Visitors get short safe messages. Logs hold only exception class names, no personal data, SQL or stack traces | `ApiExceptionHandler` |
| Audit | Login, failed login, password changes, every admin change, exports | `Audit`, `audit_log` |
| Least privilege | App database user has SELECT/INSERT/UPDATE/DELETE only, no DDL | `01_create_database.sql` |

## Known limits (please read)
1. **Rate limits are in memory.** They reset on restart and are per server. Run one instance, or move to a shared store (Redis) if you scale out.
2. **Teachers can see every student** (name, class, phone) and can enter marks and attendance for any student. Class-wise restriction is not implemented.
3. **The README contains the first admin password** because it was requested. Change it after the first login and delete that line.
4. **No two-factor login** for the admin. Use a long password and keep the server on HTTPS.
5. **Bulk login creation** shows passwords once on screen. Treat the downloaded CSV as confidential and delete it after handing out the logins.
6. The chat assistant is rule based (no outside AI service, no data leaves the server).
7. The code was type-checked and its SQL and frontend tested, but the Spring Boot application itself could not be started in the build sandbox (no access to Maven Central). Do a first start and a manual test round before going live.

## v9 additions
* Password reset: 6 digit code, 10 minutes, 5 tries, stored only as a salted SHA-256 hash, 3 codes per hour per user and 6 requests per hour per IP, captcha on the request, the answer never says whether an ID exists, all sessions are signed out after a reset, and an SMS tells the owner that the password changed.
* Profile photo: size limit, magic byte check, decoded and re-encoded as a 480 px JPEG (removes EXIF and location data), random file name, old photo deleted.
* Class teachers can only read or change students of their own class and section (checked on the server for the list, attendance, marks and fees).
* Messages: the message log never contains passwords or codes. Mobile numbers are visible to the admin only.
