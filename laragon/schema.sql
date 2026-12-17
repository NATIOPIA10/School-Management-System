-- Acadex School Management System — Laragon (MySQL 8 / MariaDB) Schema
-- Import this file via Laragon -> Database (HeidiSQL) or phpMyAdmin

CREATE DATABASE IF NOT EXISTS `acadex_school`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `acadex_school`;

CREATE TABLE IF NOT EXISTS `teachers` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `faculty_code` VARCHAR(24) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `department` VARCHAR(80) NOT NULL,
  `phone` VARCHAR(40) DEFAULT NULL,
  `hire_date` DATE NOT NULL,
  `status` ENUM('Active', 'Sabbatical') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `students` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_code` VARCHAR(24) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `grade_level` VARCHAR(32) NOT NULL,
  `section` VARCHAR(16) NOT NULL,
  `guardian_name` VARCHAR(120) NOT NULL,
  `guardian_phone` VARCHAR(40) NOT NULL,
  `enrollment_date` DATE NOT NULL,
  `gpa` DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  `attendance_rate` DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  `status` ENUM('Active', 'On Leave', 'Graduated') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_students_grade` (`grade_level`, `section`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `classes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(24) NOT NULL UNIQUE,
  `name` VARCHAR(120) NOT NULL,
  `grade_level` VARCHAR(32) NOT NULL,
  `room` VARCHAR(64) NOT NULL,
  `schedule` VARCHAR(80) NOT NULL,
  `teacher_id` INT UNSIGNED NOT NULL,
  `capacity` SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_classes_teacher`
    FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `attendance` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` INT UNSIGNED NOT NULL,
  `class_id` INT UNSIGNED NOT NULL,
  `attendance_date` DATE NOT NULL,
  `status` ENUM('Present', 'Absent', 'Late', 'Excused') NOT NULL DEFAULT 'Present',
  `note` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_student_class_date` (`student_id`, `class_id`, `attendance_date`),
  CONSTRAINT `fk_attendance_student`
    FOREIGN KEY (`student_id`) REFERENCES `students` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_attendance_class`
    FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `grades` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` INT UNSIGNED NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `term` VARCHAR(40) NOT NULL,
  `midterm` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `final_exam` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `coursework` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_grades_student`
    FOREIGN KEY (`student_id`) REFERENCES `students` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `fee_invoices` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `invoice_number` VARCHAR(32) NOT NULL UNIQUE,
  `student_id` INT UNSIGNED NOT NULL,
  `term` VARCHAR(40) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `due_date` DATE NOT NULL,
  `paid_date` DATE DEFAULT NULL,
  `status` ENUM('Paid', 'Pending', 'Overdue') NOT NULL DEFAULT 'Pending',
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_fees_student`
    FOREIGN KEY (`student_id`) REFERENCES `students` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Seed sample records
INSERT INTO `teachers` (`faculty_code`, `full_name`, `email`, `department`, `phone`, `hire_date`, `status`) VALUES
('FAC-101', 'Dr. Samuel Mensah', 's.mensah@acadex.edu', 'Mathematics', '+1 (555) 204-8812', '2019-08-15', 'Active'),
('FAC-102', 'Clara Vance', 'c.vance@acadex.edu', 'Sciences', '+1 (555) 204-8840', '2021-08-20', 'Active'),
('FAC-103', 'Prof. Tariq Al-Mansoor', 't.almansoor@acadex.edu', 'Computer Science', '+1 (555) 204-8911', '2020-01-10', 'Active');

INSERT INTO `students` (`student_code`, `full_name`, `email`, `grade_level`, `section`, `guardian_name`, `guardian_phone`, `enrollment_date`, `gpa`, `attendance_rate`, `status`) VALUES
('STU-2026-0101', 'Amara Okafor', 'amara.okafor@acadex.edu', 'Grade 11', '11-A', 'Chidi Okafor', '+1 (555) 234-8891', '2024-09-02', 3.92, 98.40, 'Active'),
('STU-2026-0102', 'Lucas Lindqvist', 'lucas.lindqvist@acadex.edu', 'Grade 10', '10-B', 'Astrid Lindqvist', '+1 (555) 391-4420', '2025-09-01', 3.64, 94.20, 'Active'),
('STU-2026-0103', 'Mei-Ling Zhou', 'meiling.zhou@acadex.edu', 'Grade 12', '12-A', 'Wei Zhou', '+1 (555) 612-7745', '2023-09-04', 3.98, 99.10, 'Active');
