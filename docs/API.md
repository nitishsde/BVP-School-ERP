# API reference

All JSON. Base path `/api`. Every POST/PUT/PATCH/DELETE needs the header `X-Requested-With: bvp` (the website adds it in `js/api.js`). Sessions use the `bvp_sid` HttpOnly cookie. Errors: `{ "error": "text", "fields": { "name": "problem" } }`.

## Public (no login)
| Method | Path | Notes |
|---|---|---|
| GET | `/api/config` | feature flags |
| GET | `/api/captcha` | `{ image (svg data url), token, expiresIn }` |
| POST | `/api/login` | `{ role: student/teacher/admin, id, password, captchaToken, captchaAnswer }` |
| POST | `/api/logout` | clears the session |
| POST | `/api/admission` | admission form + captcha, returns `{ reference }` |
| POST | `/api/enquiry` | contact form + captcha |
| POST | `/api/chat` | rule based school assistant |
| POST | `/api/documents/{admit|id|fee}` | `{ studentId, dob, captchaToken, captchaAnswer }` returns a PDF, header `X-Doc-No` |
| GET | `/data/news.json` `/data/gallery.json` `/data/events.json` `/data/syllabus.json` `/data/faculty.json` | website content from the database |
| GET | `/uploads/{file}` | uploaded gallery pictures |

## Any signed-in user
`GET /api/me`, `GET|PUT /api/profile`, `PUT /api/password` (`{ current, next }`).

## Student (`/api/student/**`, STUDENT only, own record only)
`GET /me`, `PUT /profile`, `GET /summary` (graph data), `GET /documents/{admit|id|fee|record}` (PDF).

## Teacher (`/api/teacher/**`, TEACHER or ADMIN)
`GET /overview`, `/enquiries`, `/admissions`, `/students?q=&cls=&section=&page=&size=`, `PATCH /enquiries/{ref}` and `/admissions/{ref}` (`{ status }`), `PUT /attendance` (`{ studentCode, ym, working, present }`), `PUT /marks` (`{ studentCode, exam, subject, max, marks }`).

## Admin (`/api/admin/**`, ADMIN only)
| Area | Endpoints |
|---|---|
| Dashboard | `GET /dashboard` |
| Students | `GET /students` (filters, paging), `GET /students/export` (CSV), `GET|PUT|DELETE /students/{id}`, `POST /students`, `GET /students/{id}/documents/{type}` |
| Logins | `POST /students/{id}/credentials`, `POST /credentials/bulk` `{ cls, section }`, `GET /users`, `PATCH /users/{id}` `{ active }`, `POST /users/{id}/reset` |
| Teachers | `GET|POST /teachers`, `PUT /teachers/{id}`, `POST /teachers/{id}/credentials` |
| Fees | `GET /fees`, `POST /fees/{id}/pay` `{ mode }`, `POST /fees/generate` `{ month }` |
| Admission forms | `GET /admissions`, `GET /admissions/export`, `POST /admissions/{ref}/enroll` |
| Contact messages | `GET /enquiries`, `GET /enquiries/export` |
| Website content | `GET|POST /content/{notices|announcements|news|events|syllabus|gallery}`, `PUT|DELETE /content/{kind}/{id}`, `PATCH /content/{kind}/{id}/toggle`, `POST /gallery` (multipart: `file`, `title`, `category`) |
| Audit | `GET /audit` |

Status codes: 400 validation, 401 not signed in, 403 no access or blocked request, 404 not found, 413 too large, 429 rate limit, 500 server error (no details sent).


## v9 endpoints
| Who | Endpoint | Use |
|---|---|---|
| public | `POST /api/password/forgot` `{role,id,captchaToken,captchaAnswer}` | sends a 6 digit code by SMS to the registered mobile (same answer for every ID) |
| public | `POST /api/password/reset` `{role,id,otp,next}` | sets a new password, signs out all sessions |
| any login | `GET /api/profile/card`, `PUT /api/profile/extra`, `POST /api/profile/photo` (multipart `file`, JPG/PNG, 3 MB), `DELETE /api/profile/photo` | profile card |
| teacher | `GET /api/teacher/class`, `GET /api/teacher/fees` | own class, read only fee status |
| teacher | `GET|PUT /api/teacher/attendance/day` (`date`, `records:[{code,status P/A/L}]`) | daily attendance of the own class |
| teacher | `GET /api/teacher/students`, `PUT /api/teacher/attendance`, `PUT /api/teacher/marks` | now limited to the own class and section |
| admin | `PUT /api/admin/teachers/{id}/class` `{cls,section}` (empty cls removes) | assign the class teacher |
| admin | `GET /api/admin/messages/status`, `PUT /api/admin/messages/settings`, `POST /api/admin/messages/send`, `GET /api/admin/messages/log`, `POST /api/admin/messages/retry` | WhatsApp and SMS automation |

Login failures with a valid CAPTCHA include fields.attemptsUsed, fields.attemptsLeft and fields.retrySeconds as decimal strings. HTTP 429 at the fifth failed credential check locks the account for 900 seconds. Other request limits can also return 429 without these fields.
