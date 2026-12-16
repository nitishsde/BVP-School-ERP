-- Read-only checks after setup and first Spring Boot start.
USE bvpcampus10;
SELECT COUNT(*) AS students FROM students;
SELECT username,role,active FROM users WHERE role='ADMIN';
SELECT COUNT(*) AS active_photos FROM gallery WHERE active=1;
SELECT COUNT(*) AS v9_tables FROM information_schema.tables
WHERE table_schema='bvpcampus10' AND table_name IN
('class_teachers','user_profiles','attendance_daily','password_resets','message_log','app_settings');
