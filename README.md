# BVP School ERP | Campus edition

Read **START-HERE.txt** first. Run only **database/SETUP_DEMO.sql** for setup. The application uses the local database `bvpcampus10` on port 3306. Start the Maven project from its root, including the supplied `demo-local.properties`. The runtime account has data access only. Schema creation is part of installation. The optional automatic updater is disabled.

## 1. Kya kya hai

| Role | Kya kar sakta hai |
|---|---|
| **Visitor** | Website dekhna (notices, news, events, gallery, syllabus aur books, teachers: sab database se), online admission form, contact form, **Admit card / ID card / Fee receipt PDF download** (student ID + date of birth + captcha) |
| **Student** | Apne ID/password se login. Dashboard: attendance, fees, admit card, **graphs** (attendance, marks, fees), contact details edit, password change, PDF download (admit, ID, fee receipt, full record) |
| **Teacher** | Login. Students search (class/name/ID), enquiries aur admission forms ka status, **monthly attendance entry**, **marks entry**, profile edit, password change |
| **Admin** | ERP panel (`/admin-login.html`): dashboard graphs, 10 sample students (search, filter, add, edit, export CSV, PDF), **student/teacher login ID + password banana** (single ya poori class ek saath), fees (payment lena, monthly dues banana), admission forms table (status, CSV, "Make student"), contact messages table (CSV), teachers, logins (on/off, naya password), **notices, announcements, news, events, syllabus aur books, gallery upload**, audit log, apna profile |

Document numbers: har PDF par number chhapta hai (admit card `AC26-000001`, ID card `IDC26-000001`, fee receipt statement `FS26-...`, student record `REC26-...`, har paid month ki receipt `RCPT26-000123`). Number database (`document_log`, `student_fees`) me save hota hai. Admit card aur ID card ka number har student ke liye ek hi rehta hai.

### Student aur teacher ka login kaise banta hai

* Student: Admin > **Students** > View > **Create login**. User ID = student ID (jaise `DEMO26-0001`), password system random banata hai aur **sirf ek baar** dikhata hai (Copy / CSV / Print). Poori class ke liye **Make class logins**.
* Teacher: Admin > **Teachers** > **Create login** (ID `TCH001` jaisa).
* Bhule hue password ke liye: Admin > **Logins** > New password.
* Student sirf usi login se dashboard me ja sakta hai jo admin ne banaya ho.


## What changed

- The white bilingual strip above navigation provides ERP sign-in, language and accessibility controls. Font Awesome Free 6.7.2 loads from the project's existing CDN. The accessibility menu contains zoom and dark theme.
- The gallery uses the school's bundled photos when its API is unavailable or empty. The home page starts with four local images. The admin gallery still controls live records.
- A valid CAPTCHA and invalid credentials consume one of five attempts. MySQL row locking protects the counter for existing users. The fifth failure locks the account for 15 minutes. The status display uses the server response and starts with a policy notice. An independent network limit remains in place.
- The SMS queue is bounded. Two scheduler threads handle background work including expired session cleanup. Do not send actual messages to demo data.
- Student list queries remain paginated. A composite index supports filtering and sorting. Student CSV export caps at 25,000 rows. Test with representative data and concurrent users before sizing a deployment for 20,000 students.
- Keep the SQL installer and demo-local.properties out of public repositories. The original security notes describe the base project and do not certify this build.
- The demo administrator is created by AdminBootstrap on first start. Opening the HTML alone cannot run the ERP.
