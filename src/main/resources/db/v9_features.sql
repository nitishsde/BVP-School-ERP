-- Setup by schema owner. Automatic creation is disabled by default.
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
