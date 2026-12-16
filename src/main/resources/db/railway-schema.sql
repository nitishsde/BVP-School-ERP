SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS students (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  student_code VARCHAR(20) NOT NULL UNIQUE,          -- login/ID number printed on every document, e.g. BVP26-0001
  name VARCHAR(100) NOT NULL,
  father_name VARCHAR(100) NOT NULL,
  mother_name VARCHAR(100) NULL,
  gender ENUM('Male','Female','Other') NOT NULL,
  dob DATE NOT NULL,
  cls VARCHAR(30) NOT NULL,
  section CHAR(1) NOT NULL DEFAULT 'A',
  roll_no INT NOT NULL,
  phone VARCHAR(15) NOT NULL,
  alt_phone VARCHAR(15) NULL,
  email VARCHAR(120) NULL,
  address VARCHAR(250) NOT NULL,
  village VARCHAR(80) NOT NULL,
  pincode CHAR(6) NULL,
  blood_group VARCHAR(4) NULL,
  category VARCHAR(10) NULL,
  prev_school VARCHAR(100) NULL,
  admission_date DATE NOT NULL,
  transport TINYINT(1) NOT NULL DEFAULT 0,
  pickup_point VARCHAR(100) NULL,
  status ENUM('ACTIVE','LEFT','PASSED') NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_students_class (cls, section, roll_no),
  INDEX idx_status_class_roll (status, cls, section, roll_no, id),
  INDEX idx_students_name (name),
  INDEX idx_students_phone (phone),
  INDEX idx_students_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS teachers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  role_title VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NULL,
  qualification VARCHAR(120) NULL,
  phone VARCHAR(15) NULL,
  email VARCHAR(120) NULL,
  classes_assigned VARCHAR(120) NULL,
  bio VARCHAR(300) NULL,
  photo VARCHAR(200) NULL,
  sort_order INT NOT NULL DEFAULT 100,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,                -- BCrypt only, never plain text
  role ENUM('ADMIN','TEACHER','STUDENT') NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NULL,
  phone VARCHAR(15) NULL,
  student_id BIGINT NULL UNIQUE,
  teacher_id BIGINT NULL UNIQUE,
  active TINYINT(1) NOT NULL DEFAULT 1,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  last_login DATETIME NULL,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_users_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,                    -- SHA-256 of the cookie value; the raw token is never stored
  user_id BIGINT NOT NULL,
  created_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(160) NULL,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user (user_id),
  INDEX idx_sessions_exp (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_fees (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  student_id BIGINT NOT NULL,
  fee_month CHAR(7) NOT NULL,                         -- YYYY-MM
  amount DECIMAL(10,2) NOT NULL,
  status ENUM('PAID','DUE') NOT NULL DEFAULT 'DUE',
  paid_on DATE NULL,
  receipt_no VARCHAR(30) NULL UNIQUE,
  pay_mode VARCHAR(20) NULL,
  UNIQUE KEY uq_fee (student_id, fee_month),
  CONSTRAINT fk_fee_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  INDEX idx_fee_status (status, fee_month)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attendance_monthly (
  student_id BIGINT NOT NULL,
  ym CHAR(7) NOT NULL,
  working_days SMALLINT NOT NULL,
  present_days SMALLINT NOT NULL,
  PRIMARY KEY (student_id, ym),
  CONSTRAINT fk_att_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exam_marks (
  student_id BIGINT NOT NULL,
  exam_name VARCHAR(60) NOT NULL,
  subject VARCHAR(40) NOT NULL,
  max_marks SMALLINT NOT NULL DEFAULT 100,
  marks DECIMAL(5,1) NOT NULL,
  PRIMARY KEY (student_id, exam_name, subject),
  CONSTRAINT fk_marks_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exam_schedule (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  cls VARCHAR(30) NOT NULL,
  exam_name VARCHAR(60) NOT NULL,
  subject VARCHAR(40) NOT NULL,
  exam_date DATE NOT NULL,
  time_slot VARCHAR(30) NOT NULL DEFAULT '9:00 AM - 12:00 PM',
  INDEX idx_sched (cls, exam_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notices (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  kind ENUM('NOTICE','ANNOUNCEMENT') NOT NULL DEFAULT 'NOTICE',
  title VARCHAR(200) NOT NULL,
  href VARCHAR(200) NULL,
  notice_date DATE NOT NULL,
  pinned TINYINT(1) NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS news (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  image VARCHAR(200) NULL,
  href VARCHAR(200) NULL,
  news_date DATE NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  event_date DATE NOT NULL,
  time_text VARCHAR(40) NULL,
  place VARCHAR(80) NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'General',
  body VARCHAR(400) NULL,
  href VARCHAR(200) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gallery (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(40) NOT NULL,
  image VARCHAR(200) NOT NULL,
  width INT NOT NULL DEFAULT 960,
  height INT NOT NULL DEFAULT 640,
  sort_order INT NOT NULL DEFAULT 100,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS syllabus_books (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  class_group VARCHAR(40) NOT NULL,
  title VARCHAR(100) NOT NULL,
  publisher VARCHAR(60) NOT NULL,
  color CHAR(7) NOT NULL DEFAULT '#1d4ed8',
  sort_order INT NOT NULL DEFAULT 100,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admissions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ref_no VARCHAR(20) NOT NULL UNIQUE,
  student_name VARCHAR(100) NOT NULL,
  father_name VARCHAR(100) NOT NULL,
  mother_name VARCHAR(100) NULL,
  gender VARCHAR(10) NOT NULL,
  dob DATE NOT NULL,
  cls VARCHAR(40) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  alt_phone VARCHAR(15) NULL,
  email VARCHAR(120) NULL,
  address VARCHAR(250) NOT NULL,
  village VARCHAR(80) NOT NULL,
  pincode CHAR(6) NULL,
  prev_school VARCHAR(100) NULL,
  prev_class VARCHAR(40) NULL,
  prev_percent VARCHAR(8) NULL,
  father_occupation VARCHAR(60) NULL,
  target_year VARCHAR(4) NULL,
  transport VARCHAR(3) NOT NULL DEFAULT 'no',
  pickup_point VARCHAR(100) NULL,
  status ENUM('NEW','CONTACTED','CLOSED') NOT NULL DEFAULT 'NEW',
  ip_hash CHAR(16) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_adm_status (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS enquiries (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ref_no VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  email VARCHAR(120) NULL,
  enquiry_type VARCHAR(30) NOT NULL,
  message TEXT NOT NULL,
  class_interest VARCHAR(40) NULL,
  call_time VARCHAR(20) NULL,
  status ENUM('NEW','CONTACTED','CLOSED') NOT NULL DEFAULT 'NEW',
  ip_hash CHAR(16) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_enq_status (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS document_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,               -- the number part of every generated document number
  student_id BIGINT NOT NULL,
  doc_type ENUM('ADMIT_CARD','ID_CARD','FEE_RECEIPT','RECORD') NOT NULL,
  doc_no VARCHAR(30) NOT NULL UNIQUE,
  requested_by VARCHAR(60) NOT NULL,
  ip_hash CHAR(16) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  INDEX idx_doc_student (student_id, doc_type)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NULL,
  username VARCHAR(60) NULL,
  action VARCHAR(60) NOT NULL,
  detail VARCHAR(300) NULL,
  ip VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_time (created_at),
  INDEX idx_audit_user (username)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS class_teachers (
  cls VARCHAR(30) NOT NULL,
  section CHAR(1) NOT NULL DEFAULT 'A',
  teacher_id BIGINT NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (cls, section),
  UNIQUE KEY uq_class_teacher (teacher_id),
  CONSTRAINT fk_ct_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id BIGINT NOT NULL PRIMARY KEY,
  photo VARCHAR(200) NULL,
  about VARCHAR(500) NULL,
  address VARCHAR(250) NULL,
  alt_phone VARCHAR(15) NULL,
  emergency_contact VARCHAR(15) NULL,
  blood_group VARCHAR(4) NULL,
  qualification VARCHAR(120) NULL,
  experience VARCHAR(60) NULL,
  other_info VARCHAR(500) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_up_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS attendance_daily (
  student_id BIGINT NOT NULL,
  att_date DATE NOT NULL,
  status ENUM('P','A','L') NOT NULL,
  marked_by BIGINT NULL,
  marked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id, att_date),
  INDEX idx_attd_date (att_date),
  CONSTRAINT fk_attd_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS password_resets (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  otp_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT NOT NULL DEFAULT 0,
  used TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pr_user (user_id, used),
  CONSTRAINT fk_pr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS message_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  channel ENUM('SMS','WHATSAPP') NOT NULL,
  kind VARCHAR(30) NOT NULL,
  to_phone VARCHAR(15) NOT NULL,
  student_id BIGINT NULL,
  ref_key VARCHAR(90) NULL,
  template VARCHAR(60) NULL,
  params VARCHAR(1200) NULL,
  body VARCHAR(700) NULL,
  status ENUM('QUEUED','SENT','FAILED','SKIPPED') NOT NULL DEFAULT 'QUEUED',
  attempts TINYINT NOT NULL DEFAULT 0,
  provider_ref VARCHAR(80) NULL,
  error VARCHAR(200) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  UNIQUE KEY uq_msg_ref (ref_key),
  INDEX idx_msg_status (channel, status, id),
  INDEX idx_msg_student (student_id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS app_settings (
  skey VARCHAR(40) NOT NULL PRIMARY KEY,
  svalue VARCHAR(200) NOT NULL
) ENGINE=InnoDB;
INSERT IGNORE INTO app_settings (skey, svalue) VALUES ('auto_absent','true'), ('auto_fee_receipt','true'), ('auto_fee_monthly','false');
