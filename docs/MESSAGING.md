# SMS and WhatsApp setup (v9)

Nothing is sent until you add the keys to `.env`. Until then both channels run in **dry run**: the admin page *WhatsApp and SMS* shows what would have been sent (status "Not sent").

## 1. SMS (login created, admission update, forgot password code)
SMS is sent to the mobile number saved with the student (Admin > Students) or teacher (Admin > Teachers). The password reset code goes to the **same number**. Admin accounts do not use SMS reset.

In India every transactional SMS needs a **DLT registered sender id and template**. Register these four templates with your SMS provider, then put the template ids in `.env`:

| .env key | Template text (variables are the {#var#} parts) |
|---|---|
| `SMS_TPL_ACCOUNT` | `BVP: {#var#}, your login is ready. ID: {#var#} Password: {#var#} Please change the password after you log in. - Bal Vidyalaya Prasadpur` |
| `SMS_TPL_OTP` | `BVP: {#var#} is your password reset code. It works for 10 minutes. Do not share it with anyone. - Bal Vidyalaya Prasadpur` |
| `SMS_TPL_ADMISSION` | `BVP: Admission form {#var#} of {#var#} - {#var#}. For help call 9794377052. - Bal Vidyalaya Prasadpur` |
| `SMS_TPL_PASSWORD_CHANGED` | `BVP: Your password was changed. If this was not you, call the school office on 9794377052. - Bal Vidyalaya Prasadpur` |

Providers (`SMS_PROVIDER`): `FAST2SMS` (DLT route), `MSG91` (flow template, variables VAR1, VAR2, ...), `TWILIO`, or `LOG` (nothing sent). Set `SMS_API_KEY` and `SMS_SENDER_ID`.
`SMS_SEND_PASSWORD=false` makes the account SMS say "Ask the school office" instead of the password.
The SMS text of a password or code is never stored in the database or the log.

## 2. WhatsApp (fee, attendance, exam)
Uses the official **WhatsApp Business Cloud API**. Steps: create a Meta Business account, add the school number, create a permanent access token, then set `WHATSAPP_MODE=CLOUD`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` and restart.
Messages that start a chat must use **templates approved by WhatsApp** (category *Utility*, language `en`). Create exactly these names, or change the names with the `WA_TPL_*` keys:

| Template name | Body |
|---|---|
| `bvp_fee_due` | `Dear parent, fee of Rs {{2}} for {{1}} is due for {{3}}. Please pay at the school office. - Bal Vidyalaya Prasadpur` |
| `bvp_fee_receipt` | `Fee received for {{1}}: Rs {{2}} for {{3}}. Receipt {{4}}. Thank you. - Bal Vidyalaya Prasadpur` |
| `bvp_absent` | `Dear parent, {{1}} was absent from school on {{2}}. Please contact the class teacher if needed. - Bal Vidyalaya Prasadpur` |
| `bvp_attendance_month` | `Attendance of {{1}} for {{2}}: {{3}} of {{4}} days present ({{5}}). - Bal Vidyalaya Prasadpur` |
| `bvp_exam_result` | `Result of {{1}} in {{2}}: {{3}} marks ({{4}}). - Bal Vidyalaya Prasadpur` |
| `bvp_exam_schedule` | `Exam timetable of {{1}} for {{2}}: {{3}}. - Bal Vidyalaya Prasadpur` |

How it works: messages are written to the log as *Waiting* and a background job sends about 15 every 8 seconds. A message that is already queued or sent for the same student and day is not sent twice. Network errors are retried up to 3 times.

Automatic switches (Admin > WhatsApp and SMS):
* **Absent alert**: when the class teacher saves a student as Absent.
* **Fee receipt**: when the office marks a fee as paid.
* **Monthly fee reminder**: 5th of every month, 10:00 India time, for all unpaid fees up to the current month.
Exam results, timetables and monthly attendance reports are sent by the admin with one click for a class.

## 3. Good practice
Tell parents at admission that fee, attendance and result messages are sent on WhatsApp and SMS, and keep the school number saved as a business contact. Do not use `SMS_PROVIDER=LOG` with `SMS_DEV_PRINT=true` on the live server.
