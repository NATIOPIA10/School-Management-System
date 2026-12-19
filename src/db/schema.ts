import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const userAccounts = pgTable('user_accounts', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  firebaseUid: text('firebase_uid').unique(),
  passwordHash: text('password_hash'),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(), // super_admin | director | secretary | teacher | student | parent
  phone: text('phone').notNull().default(''),
  title: text('title').notNull().default(''),
  office: text('office').notNull().default(''),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  linkedEntityId: text('linked_entity_id'),
  isActive: boolean('is_active').notNull().default(true),
  createdByAccountId: text('created_by_account_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const directors = pgTable('directors', {
  id: text('id').primaryKey(),
  staffCode: text('staff_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  title: text('title').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  office: text('office').notNull(),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
});

export const parents = pgTable('parents', {
  id: text('id').primaryKey(),
  parentCode: text('parent_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  relationship: text('relationship').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  studentIdsJson: text('student_ids_json').notNull().default('[]'),
  notes: text('notes').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
});

export const students = pgTable('students', {
  id: text('id').primaryKey(),
  studentCode: text('student_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  gradeLevel: text('grade_level').notNull(),
  section: text('section').notNull(),
  stream: text('stream').notNull().default(''),
  guardianName: text('guardian_name').notNull(),
  guardianPhone: text('guardian_phone').notNull(),
  enrollmentDate: text('enrollment_date').notNull(),
  gpa: doublePrecision('gpa').notNull().default(0),
  attendanceRate: doublePrecision('attendance_rate').notNull().default(100),
  status: text('status').notNull().default('Active'),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
});

export const teachers = pgTable('teachers', {
  id: text('id').primaryKey(),
  facultyCode: text('faculty_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  department: text('department').notNull(),
  assignedClassesJson: text('assigned_classes_json').notNull().default('[]'),
  phone: text('phone').notNull(),
  hireDate: text('hire_date').notNull(),
  status: text('status').notNull().default('Active'),
  office: text('office').notNull().default(''),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
});

export const schoolClasses = pgTable('school_classes', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  topic: text('topic').notNull(),
  gradeLevel: text('grade_level').notNull(),
  room: text('room').notNull(),
  schedule: text('schedule').notNull(),
  timeSlot: text('time_slot').notNull(),
  teacherId: text('teacher_id').notNull(),
  capacity: integer('capacity').notNull().default(35),
  enrolledCount: integer('enrolled_count').notNull().default(0),
  progress: integer('progress').notNull().default(0),
  color: text('color').notNull().default('emerald'),
});

export const classSchedules = pgTable(
  'class_schedules',
  {
    id: text('id').primaryKey(),
    classId: text('class_id')
      .references(() => schoolClasses.id, { onDelete: 'cascade' })
      .notNull(),
    teacherId: text('teacher_id').notNull(),
    dayOfWeek: text('day_of_week').notNull(), // Monday..Friday
    periodNumber: integer('period_number').notNull(), // 1..8
    startTime: text('start_time').notNull(), // HH:MM
    endTime: text('end_time').notNull(), // HH:MM
    room: text('room').notNull().default(''),
    academicYearId: text('academic_year_id').references(() => academicYears.id, {
      onDelete: 'set null',
    }),
    createdByAccountId: text('created_by_account_id').notNull(),
    createdByName: text('created_by_name').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_sched_teacher_day_period').on(
      table.teacherId,
      table.dayOfWeek,
      table.periodNumber
    ),
    uniqueIndex('uq_sched_class_day_period').on(
      table.classId,
      table.dayOfWeek,
      table.periodNumber
    ),
  ]
);

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    classCode: text('class_code').notNull(),
    date: text('date').notNull(),
    status: text('status').notNull().default('Present'),
    note: text('note').notNull().default(''),
  },
  (table) => [uniqueIndex('uq_attendance_student_date').on(table.studentId, table.date)]
);

export const gradeRecords = pgTable('grade_records', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  term: text('term').notNull(),
  midterm: doublePrecision('midterm').notNull().default(0),
  finalExam: doublePrecision('final_exam').notNull().default(0),
  coursework: doublePrecision('coursework').notNull().default(0),
});

export const academicYears = pgTable('academic_years', {
  id: text('id').primaryKey(),
  academicYear: text('academic_year').notNull().unique(),
  yearStartDate: text('year_start_date').notNull(),
  yearEndDate: text('year_end_date').notNull(),
  sem1StartDate: text('sem1_start_date').notNull(),
  sem1EndDate: text('sem1_end_date').notNull(),
  sem1Months: integer('sem1_months').notNull().default(5),
  sem2StartDate: text('sem2_start_date').notNull(),
  sem2EndDate: text('sem2_end_date').notNull(),
  sem2Months: integer('sem2_months').notNull().default(5),
  isActive: boolean('is_active').notNull().default(false),
  notes: text('notes').notNull().default(''),
  createdByAccountId: text('created_by_account_id').notNull(),
  createdByName: text('created_by_name').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const feeSchedules = pgTable(
  'fee_schedules',
  {
    id: text('id').primaryKey(),
    academicYearId: text('academic_year_id').references(() => academicYears.id, {
      onDelete: 'set null',
    }),
    gradeLevel: text('grade_level').notNull(),
    academicYear: text('academic_year').notNull(),
    semester: text('semester').notNull(),
    semesterAmount: doublePrecision('semester_amount').notNull(),
    monthsCount: integer('months_count').notNull().default(5),
    monthlyAmount: doublePrecision('monthly_amount').notNull(),
    startDate: text('start_date').notNull().default(''),
    endDate: text('end_date').notNull().default(''),
    status: text('status').notNull().default('Pending Approval'), // Pending Approval | Approved | Rejected
    setByAccountId: text('set_by_account_id').notNull(),
    setByName: text('set_by_name').notNull(),
    approvedByAccountId: text('approved_by_account_id'),
    approvedByName: text('approved_by_name'),
    approvedAt: text('approved_at'),
    directorNote: text('director_note').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_fee_schedule_grade_year_sem').on(
      table.gradeLevel,
      table.academicYear,
      table.semester
    ),
  ]
);

export const feeInvoices = pgTable('fee_invoices', {
  id: text('id').primaryKey(),
  invoiceNumber: text('invoice_number').notNull().unique(),
  studentId: text('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  scheduleId: text('schedule_id').references(() => feeSchedules.id, {
    onDelete: 'set null',
  }),
  gradeLevel: text('grade_level').notNull().default(''),
  academicYear: text('academic_year').notNull().default('2019 E.C.'),
  term: text('term').notNull(),
  paymentPlan: text('payment_plan').notNull().default('Full Semester'), // Full Semester | Monthly
  installmentNumber: integer('installment_number'),
  installmentLabel: text('installment_label').notNull().default('Full Semester'),
  amount: doublePrecision('amount').notNull(),
  dueDate: text('due_date').notNull(),
  paidDate: text('paid_date'),
  status: text('status').notNull().default('Pending'),
});

export const announcements = pgTable('announcements', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  date: text('date').notNull(),
  audience: text('audience').notNull(),
  author: text('author').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const ethiopianHolidays = pgTable('ethiopian_holidays', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  localName: text('local_name').notNull(),
  date: text('date').notNull(),
  ethiopianDate: text('ethiopian_date').notNull(),
  category: text('category').notNull(),
  tradition: text('tradition').notNull(),
  isLunarEstimated: boolean('is_lunar_estimated').notNull().default(false),
  schoolClosed: boolean('school_closed').notNull().default(true),
  enabled: boolean('enabled').notNull().default(true),
  restDaysBefore: integer('rest_days_before').notNull().default(0),
  restDaysAfter: integer('rest_days_after').notNull().default(0),
  description: text('description').notNull(),
});

export const holidaySyncSettings = pgTable('holiday_sync_settings', {
  id: text('id').primaryKey(),
  enabled: boolean('enabled').notNull().default(true),
  autoMarkExcused: boolean('auto_mark_excused').notNull().default(true),
  lastSyncedAt: text('last_synced_at').notNull(),
});
