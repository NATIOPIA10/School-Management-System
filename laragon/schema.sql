-- Don Bosco High School & Preparatory — Laragon (MySQL 8 / MariaDB) Schema
-- Import via Laragon -> Database (HeidiSQL) or phpMyAdmin

CREATE DATABASE IF NOT EXISTS `don_bosco_school`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `don_bosco_school`;

-- Role-Based User Accounts (Super Admin creates all roles; Secretary creates student & parent only)
CREATE TABLE IF NOT EXISTS `user_accounts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `role` ENUM('super_admin', 'director', 'secretary', 'teacher', 'student', 'parent') NOT NULL,
  `phone` VARCHAR(40) DEFAULT '',
  `title` VARCHAR(120) DEFAULT '',
  `office` VARCHAR(120) DEFAULT '',
  `bio` TEXT DEFAULT NULL,
  `avatar_url` MEDIUMTEXT DEFAULT NULL,
  `linked_entity_id` INT UNSIGNED DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by_account_id` INT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_accounts_role` (`role`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `teachers` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `faculty_code` VARCHAR(24) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `department` VARCHAR(80) NOT NULL,
  `phone` VARCHAR(40) DEFAULT NULL,
  `office` VARCHAR(100) DEFAULT '',
  `hire_date` DATE NOT NULL,
  `status` ENUM('Active', 'Sabbatical') NOT NULL DEFAULT 'Active',
  `bio` TEXT DEFAULT NULL,
  `avatar_url` MEDIUMTEXT DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `students` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_code` VARCHAR(24) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `grade_level` VARCHAR(32) NOT NULL,
  `section` VARCHAR(24) NOT NULL,
  `guardian_name` VARCHAR(120) NOT NULL,
  `guardian_phone` VARCHAR(40) NOT NULL,
  `enrollment_date` DATE NOT NULL,
  `gpa` DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  `attendance_rate` DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  `status` ENUM('Active', 'On Leave', 'Graduated') NOT NULL DEFAULT 'Active',
  `bio` TEXT DEFAULT NULL,
  `avatar_url` MEDIUMTEXT DEFAULT NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_students_grade` (`grade_level`, `section`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `parents` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `parent_code` VARCHAR(24) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `relationship` VARCHAR(40) NOT NULL DEFAULT 'Guardian',
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `phone` VARCHAR(40) NOT NULL,
  `address` VARCHAR(160) NOT NULL,
  `notes` TEXT DEFAULT NULL,
  `avatar_url` MEDIUMTEXT DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `parent_student` (
  `parent_id` INT UNSIGNED NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`parent_id`, `student_id`),
  CONSTRAINT `fk_ps_parent` FOREIGN KEY (`parent_id`) REFERENCES `parents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ps_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `school_classes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(24) NOT NULL UNIQUE,
  `name` VARCHAR(140) NOT NULL,
  `topic` VARCHAR(160) NOT NULL,
  `grade_level` VARCHAR(80) NOT NULL,
  `room` VARCHAR(80) NOT NULL,
  `schedule` VARCHAR(80) NOT NULL,
  `time_slot` VARCHAR(80) NOT NULL,
  `teacher_id` INT UNSIGNED NOT NULL,
  `capacity` SMALLINT UNSIGNED NOT NULL DEFAULT 35,
  `enrolled_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `progress` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_classes_teacher` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `class_schedules` (
  `id` VARCHAR(64) NOT NULL,
  `class_id` INT UNSIGNED NOT NULL,
  `teacher_id` INT UNSIGNED NOT NULL,
  `day_of_week` ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday') NOT NULL,
  `period_number` TINYINT UNSIGNED NOT NULL,
  `start_time` VARCHAR(8) NOT NULL,
  `end_time` VARCHAR(8) NOT NULL,
  `room` VARCHAR(80) NOT NULL DEFAULT '',
  `academic_year_id` VARCHAR(64) DEFAULT NULL,
  `created_by_account_id` VARCHAR(64) NOT NULL,
  `created_by_name` VARCHAR(120) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sched_teacher_day_period` (`teacher_id`, `day_of_week`, `period_number`),
  UNIQUE KEY `uq_sched_class_day_period` (`class_id`, `day_of_week`, `period_number`),
  CONSTRAINT `fk_csched_class` FOREIGN KEY (`class_id`) REFERENCES `school_classes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `attendance_records` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` INT UNSIGNED NOT NULL,
  `class_code` VARCHAR(24) NOT NULL,
  `attendance_date` DATE NOT NULL,
  `status` ENUM('Present', 'Absent', 'Late', 'Excused') NOT NULL DEFAULT 'Present',
  `note` VARCHAR(255) DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_attendance_student_date` (`student_id`, `attendance_date`),
  CONSTRAINT `fk_att_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `grade_records` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` INT UNSIGNED NOT NULL,
  `subject` VARCHAR(120) NOT NULL,
  `term` VARCHAR(40) NOT NULL,
  `midterm` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `final_exam` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `coursework` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_grades_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `academic_years` (
  `id` VARCHAR(64) NOT NULL,
  `academic_year` VARCHAR(32) NOT NULL UNIQUE,
  `year_start_date` DATE NOT NULL,
  `year_end_date` DATE NOT NULL,
  `sem1_start_date` DATE NOT NULL,
  `sem1_end_date` DATE NOT NULL,
  `sem1_months` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `sem2_start_date` DATE NOT NULL,
  `sem2_end_date` DATE NOT NULL,
  `sem2_months` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `is_active` TINYINT(1) NOT NULL DEFAULT 0,
  `notes` VARCHAR(255) NOT NULL DEFAULT '',
  `created_by_account_id` VARCHAR(64) NOT NULL,
  `created_by_name` VARCHAR(120) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `fee_schedules` (
  `id` VARCHAR(64) NOT NULL,
  `academic_year_id` VARCHAR(64) DEFAULT NULL,
  `grade_level` VARCHAR(32) NOT NULL,
  `academic_year` VARCHAR(32) NOT NULL,
  `semester` VARCHAR(32) NOT NULL,
  `semester_amount` DECIMAL(10,2) NOT NULL,
  `months_count` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `monthly_amount` DECIMAL(10,2) NOT NULL,
  `start_date` DATE DEFAULT NULL,
  `end_date` DATE DEFAULT NULL,
  `status` ENUM('Pending Approval', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending Approval',
  `set_by_account_id` VARCHAR(64) NOT NULL,
  `set_by_name` VARCHAR(120) NOT NULL,
  `approved_by_account_id` VARCHAR(64) DEFAULT NULL,
  `approved_by_name` VARCHAR(120) DEFAULT NULL,
  `approved_at` DATE DEFAULT NULL,
  `director_note` VARCHAR(255) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_fee_schedule_grade_year_sem` (`grade_level`, `academic_year`, `semester`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `fee_invoices` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `invoice_number` VARCHAR(32) NOT NULL UNIQUE,
  `student_id` INT UNSIGNED NOT NULL,
  `schedule_id` VARCHAR(64) DEFAULT NULL,
  `grade_level` VARCHAR(32) NOT NULL DEFAULT '',
  `academic_year` VARCHAR(32) NOT NULL DEFAULT '2019 E.C.',
  `term` VARCHAR(40) NOT NULL,
  `payment_plan` ENUM('Full Semester', 'Monthly') NOT NULL DEFAULT 'Full Semester',
  `installment_number` TINYINT UNSIGNED DEFAULT NULL,
  `installment_label` VARCHAR(64) NOT NULL DEFAULT 'Full Semester',
  `amount_etb` DECIMAL(10,2) NOT NULL,
  `due_date` DATE NOT NULL,
  `paid_date` DATE DEFAULT NULL,
  `status` ENUM('Paid', 'Pending', 'Overdue') NOT NULL DEFAULT 'Pending',
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_fees_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fees_schedule` FOREIGN KEY (`schedule_id`) REFERENCES `fee_schedules` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `announcements` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL,
  `message` TEXT NOT NULL,
  `audience` VARCHAR(80) NOT NULL,
  `author` VARCHAR(120) NOT NULL,
  `published_date` DATE NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `ethiopian_holidays` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(140) NOT NULL,
  `local_name` VARCHAR(140) NOT NULL,
  `holiday_date` DATE NOT NULL,
  `ethiopian_date` VARCHAR(80) NOT NULL,
  `category` ENUM('National', 'Religious') NOT NULL,
  `tradition` ENUM('National', 'Orthodox Christian', 'Islamic') NOT NULL,
  `is_lunar_estimated` TINYINT(1) NOT NULL DEFAULT 0,
  `school_closed` TINYINT(1) NOT NULL DEFAULT 1,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `description` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

-- Seed Ethiopian 2019 E.C. (2026-2027) Holidays
INSERT IGNORE INTO `ethiopian_holidays` (`id`, `name`, `local_name`, `holiday_date`, `ethiopian_date`, `category`, `tradition`, `is_lunar_estimated`, `school_closed`, `enabled`, `description`) VALUES
('hol-enkutatash-2019', 'Enkutatash (Ethiopian New Year)', 'እንቁጣጣሽ', '2026-09-11', 'Meskerem 1, 2019 E.C.', 'National', 'National', 0, 1, 1, 'First day of the Ethiopian year 2019 E.C.'),
('hol-meskel-2019', 'Meskel (Finding of the True Cross)', 'መስቀል', '2026-09-27', 'Meskerem 17, 2019 E.C.', 'Religious', 'Orthodox Christian', 0, 1, 1, 'Annual Meskel celebration across Ethiopia.'),
('hol-genna-2019', 'Genna (Ethiopian Christmas)', 'ገና (ልደት)', '2027-01-07', 'Tahsas 29, 2019 E.C.', 'Religious', 'Orthodox Christian', 0, 1, 1, 'Ethiopian Christmas observance.'),
('hol-timket-2019', 'Timket (Ethiopian Epiphany)', 'ጥምቀት', '2027-01-19', 'Tir 11, 2019 E.C.', 'Religious', 'Orthodox Christian', 0, 1, 1, 'Epiphany celebration across Ethiopia.'),
('hol-adwa-2019', 'Adwa Victory Day', 'የአድዋ ድል በዓል', '2027-03-02', 'Yekatit 23, 2019 E.C.', 'National', 'National', 0, 1, 1, 'Commemoration of the 1896 Victory of Adwa.'),
('hol-eid-fitr-2019', 'Eid al-Fitr (End of Ramadan)', 'ኢድ አል-ፈጥር', '2027-03-10', 'Megabit 1, 2019 E.C.', 'Religious', 'Islamic', 1, 1, 1, 'End of Ramadan (lunar-estimated).'),
('hol-siklet-2019', 'Siklet (Ethiopian Good Friday)', 'ስቅለት', '2027-04-30', 'Miyazya 22, 2019 E.C.', 'Religious', 'Orthodox Christian', 0, 1, 1, 'Ethiopian Good Friday.'),
('hol-labour-2019', 'International Labour Day', 'የሠራተኞች ቀን', '2027-05-01', 'Miyazya 23, 2019 E.C.', 'National', 'National', 0, 1, 1, 'Public holiday recognizing workers.'),
('hol-fasika-2019', 'Fasika (Ethiopian Easter)', 'ፋሲካ (ትንሣኤ)', '2027-05-02', 'Miyazya 24, 2019 E.C.', 'Religious', 'Orthodox Christian', 0, 1, 1, 'Ethiopian Easter Sunday.'),
('hol-patriots-2019', 'Patriots Victory Day', 'የአርበኞች ቀን', '2027-05-05', 'Miyazya 27, 2019 E.C.', 'National', 'National', 0, 1, 1, 'Honors Ethiopian patriots.'),
('hol-eid-adha-2019', 'Eid al-Adha (Arafa)', 'ኢድ አል-አድሐ (አረፋ)', '2027-05-17', 'Ginbot 9, 2019 E.C.', 'Religious', 'Islamic', 1, 1, 1, 'Feast of the Sacrifice (lunar-estimated).'),
('hol-ginbot20-2019', 'Downfall of the Derg (Ginbot 20)', 'ግንቦት 20', '2027-05-28', 'Ginbot 20, 2019 E.C.', 'National', 'National', 0, 1, 1, 'National public holiday.'),
('hol-mawlid-2019', 'Mawlid (Prophet Birthday)', 'መውሊድ', '2027-08-15', 'Nehase 9, 2019 E.C.', 'Religious', 'Islamic', 1, 1, 1, 'Birthday of Prophet Muhammad (lunar-estimated).');
