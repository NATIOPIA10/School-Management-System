import { count, desc, eq, inArray } from 'drizzle-orm';
import { ETHIOPIAN_HOLIDAYS_2019_EC, SCHOOL_TODAY_ISO } from '../data/ethiopianHolidays.ts';
import {
  buildTeacherScope,
  doesStudentBelongToClass,
  normalizeSubjectBase,
} from '../lib/teacherScope.ts';
import type {
  AcademicYearSchedule,
  ActorRole,
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  ClassScheduleSlot,
  DirectorProfile,
  FeeInvoice,
  FeePaymentPlan,
  FeeSchedule,
  FeeScheduleStatus,
  FeeStatus,
  GradeRecord,
  ParentProfile,
  ScheduleDay,
  SchoolClass,
  SchoolDatabase,
  Student,
  StudentStatus,
  SubjectColor,
  Teacher,
  UserAccount,
} from '../types/school.ts';
import { db } from './index.ts';
import {
  academicYears,
  announcements,
  attendanceRecords,
  classSchedules,
  directors,
  ethiopianHolidays,
  feeInvoices,
  feeSchedules,
  gradeRecords,
  holidaySyncSettings,
  parents,
  schoolClasses,
  students,
  teachers,
  userAccounts,
} from './schema.ts';

function safeDbError(context: string, error: unknown): Error {
  console.error(`[DB] ${context}:`, error);
  return new Error('Database operation failed. Please try again.', { cause: error });
}

export function toPublicUserAccount(row: typeof userAccounts.$inferSelect): UserAccount {
  const hasPassword = Boolean(row.passwordHash);
  const hasGoogle = Boolean(row.firebaseUid);
  const authProvider =
    hasPassword && hasGoogle ? 'both' : hasGoogle ? 'google' : 'password';

  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    role: row.role as ActorRole,
    phone: row.phone,
    title: row.title,
    office: row.office,
    bio: row.bio,
    avatarUrl: row.avatarUrl ?? '',
    linkedEntityId: row.linkedEntityId,
    isActive: row.isActive,
    hasPassword,
    authProvider,
    createdByAccountId: row.createdByAccountId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

let holidaySeedPromise: Promise<void> | null = null;

/**
 * Ensures only the official Ethiopian 2019 E.C. holiday reference calendar
 * and default sync settings exist in the database. No sample school records
 * (students, teachers, parents, classes, grades, fees, or notices) are seeded.
 */
export async function ensureSchoolSeeded(): Promise<void> {
  if (!holidaySeedPromise) {
    holidaySeedPromise = ensureHolidayCalendar().catch((err) => {
      holidaySeedPromise = null;
      throw err;
    });
  }
  await holidaySeedPromise;
}

async function ensureHolidayCalendar(): Promise<void> {
  try {
    const [holidayCountRow] = await db.select({ total: count() }).from(ethiopianHolidays);
    if ((holidayCountRow?.total ?? 0) === 0) {
      await db
        .insert(ethiopianHolidays)
        .values(
          ETHIOPIAN_HOLIDAYS_2019_EC.map((h) => ({
            id: h.id,
            name: h.name,
            localName: h.localName,
            date: h.date,
            ethiopianDate: h.ethiopianDate,
            category: h.category,
            tradition: h.tradition,
            isLunarEstimated: Boolean(h.isLunarEstimated),
            schoolClosed: h.schoolClosed,
            enabled: h.enabled,
            restDaysBefore: h.restDaysBefore ?? 0,
            restDaysAfter: h.restDaysAfter ?? 0,
            description: h.description,
          }))
        )
        .onConflictDoNothing();
    }

    const [syncRow] = await db
      .select({ id: holidaySyncSettings.id })
      .from(holidaySyncSettings)
      .where(eq(holidaySyncSettings.id, 'default'))
      .limit(1);

    if (!syncRow) {
      await db
        .insert(holidaySyncSettings)
        .values({
          id: 'default',
          enabled: true,
          autoMarkExcused: true,
          lastSyncedAt: `${SCHOOL_TODAY_ISO} 08:30`,
        })
        .onConflictDoNothing();
    }
  } catch (error) {
    throw safeDbError('ensureHolidayCalendar', error);
  }
}

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function loadSchoolSnapshotForActor(actor: UserAccount): Promise<SchoolDatabase> {
  try {
    await ensureSchoolSeeded();

    const [
      directorRows,
      parentRows,
      studentRows,
      teacherRows,
      classRows,
      classScheduleRows,
      attendanceRows,
      gradeRows,
      academicYearRows,
      feeScheduleRows,
      feeRows,
      announcementRows,
      holidayRows,
      syncRows,
    ] = await Promise.all([
      db.select().from(directors),
      db.select().from(parents),
      db.select().from(students),
      db.select().from(teachers),
      db.select().from(schoolClasses),
      db.select().from(classSchedules),
      db.select().from(attendanceRecords),
      db.select().from(gradeRecords),
      db.select().from(academicYears).orderBy(desc(academicYears.isActive), desc(academicYears.updatedAt)),
      db.select().from(feeSchedules).orderBy(desc(feeSchedules.updatedAt)),
      db.select().from(feeInvoices),
      db.select().from(announcements).orderBy(desc(announcements.createdAt)),
      db.select().from(ethiopianHolidays),
      db.select().from(holidaySyncSettings).where(eq(holidaySyncSettings.id, 'default')),
    ]);

    const mappedDirector: DirectorProfile | null = directorRows[0]
      ? {
          ...directorRows[0],
          avatarUrl: directorRows[0].avatarUrl || undefined,
        }
      : null;

    const mappedParents: ParentProfile[] = parentRows.map((p) => ({
      id: p.id,
      parentCode: p.parentCode,
      fullName: p.fullName,
      relationship: p.relationship,
      email: p.email,
      phone: p.phone,
      address: p.address,
      studentIds: parseJsonStringArray(p.studentIdsJson),
      notes: p.notes || undefined,
      avatarUrl: p.avatarUrl || undefined,
    }));

    const mappedStudents: Student[] = studentRows.map((s) => ({
      id: s.id,
      studentCode: s.studentCode,
      fullName: s.fullName,
      email: s.email,
      gradeLevel: s.gradeLevel,
      section: s.section,
      stream:
        s.stream === 'Natural Science' || s.stream === 'Social Science'
          ? s.stream
          : '',
      guardianName: s.guardianName,
      guardianPhone: s.guardianPhone,
      enrollmentDate: s.enrollmentDate,
      gpa: s.gpa,
      attendanceRate: s.attendanceRate,
      status: s.status as StudentStatus,
      bio: s.bio || undefined,
      avatarUrl: s.avatarUrl || undefined,
    }));

    const mappedTeachers: Teacher[] = teacherRows.map((t) => ({
      id: t.id,
      facultyCode: t.facultyCode,
      fullName: t.fullName,
      email: t.email,
      department: t.department,
      assignedClasses: parseJsonStringArray(t.assignedClassesJson),
      phone: t.phone,
      hireDate: t.hireDate,
      status: t.status as 'Active' | 'Sabbatical',
      office: t.office || undefined,
      bio: t.bio || undefined,
      avatarUrl: t.avatarUrl || undefined,
    }));

    const mappedClasses: SchoolClass[] = classRows.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      topic: c.topic,
      gradeLevel: c.gradeLevel,
      room: c.room,
      schedule: c.schedule,
      timeSlot: c.timeSlot,
      teacherId: c.teacherId,
      capacity: c.capacity,
      enrolledCount: c.enrolledCount,
      progress: c.progress,
      color: c.color as SubjectColor,
    }));

    const mappedClassSchedules: ClassScheduleSlot[] = classScheduleRows.map((cs) => ({
      id: cs.id,
      classId: cs.classId,
      teacherId: cs.teacherId,
      dayOfWeek: cs.dayOfWeek as ScheduleDay,
      periodNumber: cs.periodNumber,
      startTime: cs.startTime,
      endTime: cs.endTime,
      room: cs.room,
      academicYearId: cs.academicYearId ?? undefined,
      createdByAccountId: cs.createdByAccountId,
      createdByName: cs.createdByName,
      updatedAt: cs.updatedAt.toISOString(),
    }));

    const mappedAttendance: AttendanceRecord[] = attendanceRows.map((a) => ({
      id: a.id,
      studentId: a.studentId,
      classCode: a.classCode,
      date: a.date,
      status: a.status as AttendanceStatus,
      note: a.note || undefined,
    }));

    const mappedGrades: GradeRecord[] = gradeRows.map((g) => ({
      id: g.id,
      studentId: g.studentId,
      subject: g.subject,
      term: g.term,
      midterm: g.midterm,
      finalExam: g.finalExam,
      coursework: g.coursework,
    }));

    const mappedAcademicYears: AcademicYearSchedule[] = academicYearRows.map((ay) => ({
      id: ay.id,
      academicYear: ay.academicYear,
      yearStartDate: ay.yearStartDate,
      yearEndDate: ay.yearEndDate,
      sem1StartDate: ay.sem1StartDate,
      sem1EndDate: ay.sem1EndDate,
      sem1Months: ay.sem1Months,
      sem2StartDate: ay.sem2StartDate,
      sem2EndDate: ay.sem2EndDate,
      sem2Months: ay.sem2Months,
      isActive: ay.isActive,
      notes: ay.notes,
      createdByAccountId: ay.createdByAccountId,
      createdByName: ay.createdByName,
      updatedAt: ay.updatedAt.toISOString(),
    }));

    const mappedFeeSchedules: FeeSchedule[] = feeScheduleRows.map((fs) => ({
      id: fs.id,
      academicYearId: fs.academicYearId ?? undefined,
      gradeLevel: fs.gradeLevel,
      academicYear: fs.academicYear,
      semester: fs.semester,
      semesterAmount: fs.semesterAmount,
      monthsCount: fs.monthsCount,
      monthlyAmount: fs.monthlyAmount,
      startDate: fs.startDate || undefined,
      endDate: fs.endDate || undefined,
      status: fs.status as FeeScheduleStatus,
      setByAccountId: fs.setByAccountId,
      setByName: fs.setByName,
      approvedByAccountId: fs.approvedByAccountId ?? undefined,
      approvedByName: fs.approvedByName ?? undefined,
      approvedAt: fs.approvedAt ?? undefined,
      directorNote: fs.directorNote,
      updatedAt: fs.updatedAt.toISOString(),
    }));

    const mappedFees: FeeInvoice[] = feeRows.map((f) => ({
      id: f.id,
      invoiceNumber: f.invoiceNumber,
      studentId: f.studentId,
      scheduleId: f.scheduleId ?? undefined,
      gradeLevel: f.gradeLevel,
      academicYear: f.academicYear,
      term: f.term,
      paymentPlan: (f.paymentPlan === 'Monthly' ? 'Monthly' : 'Full Semester') as FeePaymentPlan,
      installmentNumber: f.installmentNumber ?? undefined,
      installmentLabel: f.installmentLabel || 'Full Semester',
      amount: f.amount,
      dueDate: f.dueDate,
      paidDate: f.paidDate ?? undefined,
      status: f.status as FeeStatus,
    }));

    const mappedAnnouncements: Announcement[] = announcementRows.map((a) => ({
      id: a.id,
      title: a.title,
      message: a.message,
      date: a.date,
      audience: a.audience,
      author: a.author,
    }));

    const syncSetting = syncRows[0] ?? {
      enabled: true,
      autoMarkExcused: true,
      lastSyncedAt: `${SCHOOL_TODAY_ISO} 08:30`,
    };

    const fullHolidaySync = {
      enabled: syncSetting.enabled,
      autoMarkExcused: syncSetting.autoMarkExcused,
      lastSyncedAt: syncSetting.lastSyncedAt,
      holidays: holidayRows.map((h) => ({
        id: h.id,
        name: h.name,
        localName: h.localName,
        date: h.date,
        ethiopianDate: h.ethiopianDate,
        category: h.category as 'National' | 'Religious',
        tradition: h.tradition as 'National' | 'Orthodox Christian' | 'Islamic',
        isLunarEstimated: h.isLunarEstimated,
        schoolClosed: h.schoolClosed,
        enabled: h.enabled,
        restDaysBefore: h.restDaysBefore ?? 0,
        restDaysAfter: h.restDaysAfter ?? 0,
        description: h.description,
      })),
    };

    // Row-level scoping for student & parent privacy
    if (actor.role === 'student') {
      const ownStudent = mappedStudents.filter(
        (s) =>
          (actor.linkedEntityId && s.id === actor.linkedEntityId) ||
          s.email.toLowerCase() === actor.email.toLowerCase()
      );
      const allowedIds = new Set(ownStudent.map((s) => s.id));
      const allowedGrades = new Set(ownStudent.map((s) => s.gradeLevel));
      const studentClasses = mappedClasses.filter((cls) =>
        ownStudent.some((stu) => doesStudentBelongToClass(stu, cls))
      );
      const studentClassIds = new Set(studentClasses.map((c) => c.id));
      const studentSchedules = mappedClassSchedules.filter((cs) =>
        studentClassIds.has(cs.classId)
      );
      const studentTeacherIds = new Set(
        [
          ...studentClasses.map((c) => c.teacherId),
          ...studentSchedules.map((cs) => cs.teacherId),
        ].filter(Boolean)
      );
      const studentTeachers = mappedTeachers.filter((t) =>
        studentTeacherIds.has(t.id)
      );
      return {
        director: mappedDirector,
        parents: mappedParents.filter((p) => p.studentIds.some((id) => allowedIds.has(id))),
        students: ownStudent,
        teachers: studentTeachers,
        classes: studentClasses,
        classSchedules: studentSchedules,
        attendance: mappedAttendance.filter((a) => allowedIds.has(a.studentId)),
        grades: mappedGrades.filter((g) => allowedIds.has(g.studentId)),
        academicYears: mappedAcademicYears,
        feeSchedules: mappedFeeSchedules.filter(
          (fs) => fs.status === 'Approved' && allowedGrades.has(fs.gradeLevel)
        ),
        fees: mappedFees.filter((f) => allowedIds.has(f.studentId)),
        events: [],
        announcements: mappedAnnouncements,
        holidaySync: fullHolidaySync,
      };
    }

    if (actor.role === 'parent') {
      const ownParents = mappedParents.filter(
        (p) =>
          (actor.linkedEntityId && p.id === actor.linkedEntityId) ||
          p.email.toLowerCase() === actor.email.toLowerCase()
      );
      const linkedStudents = mappedStudents.filter((s) =>
        new Set(ownParents.flatMap((p) => p.studentIds)).has(s.id)
      );
      const linkedStudentIds = new Set(linkedStudents.map((s) => s.id));
      const linkedGrades = new Set(linkedStudents.map((s) => s.gradeLevel));
      return {
        director: mappedDirector,
        parents: ownParents,
        students: linkedStudents,
        teachers: mappedTeachers,
        classes: mappedClasses,
        classSchedules: mappedClassSchedules,
        attendance: mappedAttendance.filter((a) => linkedStudentIds.has(a.studentId)),
        grades: mappedGrades.filter((g) => linkedStudentIds.has(g.studentId)),
        academicYears: mappedAcademicYears,
        feeSchedules: mappedFeeSchedules.filter(
          (fs) => fs.status === 'Approved' && linkedGrades.has(fs.gradeLevel)
        ),
        fees: mappedFees.filter((f) => linkedStudentIds.has(f.studentId)),
        events: [],
        announcements: mappedAnnouncements,
        holidaySync: fullHolidaySync,
      };
    }

    if (actor.role === 'teacher') {
      const scope = buildTeacherScope(
        actor,
        mappedTeachers,
        mappedClasses,
        mappedClassSchedules,
        mappedStudents
      );

      const matchesTeacherSubjectAndStudent = (stuId: string, subject: string) => {
        const stu = scope.assignedStudents.find((s) => s.id === stuId);
        if (!stu) return false;
        const lower = subject.trim().toLowerCase();
        const base = normalizeSubjectBase(subject);
        return scope.assignedClasses.some((cls) => {
          const clsLower = cls.name.trim().toLowerCase();
          const clsCode = cls.code.trim().toLowerCase();
          const clsBase = normalizeSubjectBase(cls.name);
          const subjectMatch =
            lower === clsLower ||
            lower === clsCode ||
            (Boolean(base) && base === clsBase);
          return subjectMatch && doesStudentBelongToClass(stu, cls);
        });
      };

      return {
        director: mappedDirector,
        parents: [],
        students: scope.assignedStudents,
        teachers: scope.teacherId
          ? mappedTeachers.filter((t) => t.id === scope.teacherId)
          : [],
        classes: scope.assignedClasses,
        classSchedules: scope.teacherId
          ? mappedClassSchedules.filter((cs) => cs.teacherId === scope.teacherId)
          : [],
        attendance: mappedAttendance.filter(
          (a) =>
            scope.assignedStudentIds.has(a.studentId) &&
            scope.canAccessClass(a.classCode)
        ),
        grades: mappedGrades.filter((g) =>
          matchesTeacherSubjectAndStudent(g.studentId, g.subject)
        ),
        academicYears: mappedAcademicYears,
        feeSchedules: [],
        fees: [],
        events: [],
        announcements: mappedAnnouncements,
        holidaySync: fullHolidaySync,
      };
    }

    return {
      director: mappedDirector,
      parents: mappedParents,
      students: mappedStudents,
      teachers: mappedTeachers,
      classes: mappedClasses,
      classSchedules: mappedClassSchedules,
      attendance: mappedAttendance,
      grades: mappedGrades,
      academicYears: mappedAcademicYears,
      feeSchedules: mappedFeeSchedules,
      fees: mappedFees,
      events: [],
      announcements: mappedAnnouncements,
      holidaySync: fullHolidaySync,
    };
  } catch (error) {
    throw safeDbError('loadSchoolSnapshotForActor', error);
  }
}

export async function getSuperAdminCount(): Promise<number> {
  try {
    const [row] = await db
      .select({ total: count() })
      .from(userAccounts)
      .where(eq(userAccounts.role, 'super_admin'));
    return row?.total ?? 0;
  } catch (error) {
    throw safeDbError('getSuperAdminCount', error);
  }
}

export async function listAccountsForActor(actor: UserAccount): Promise<UserAccount[]> {
  try {
    if (actor.role === 'super_admin') {
      const rows = await db
        .select()
        .from(userAccounts)
        .orderBy(desc(userAccounts.createdAt));
      return rows.map(toPublicUserAccount);
    }
    if (actor.role === 'secretary') {
      const rows = await db
        .select()
        .from(userAccounts)
        .where(inArray(userAccounts.role, ['student', 'parent']))
        .orderBy(desc(userAccounts.createdAt));
      return rows.map(toPublicUserAccount);
    }
    return [];
  } catch (error) {
    throw safeDbError('listAccountsForActor', error);
  }
}

export { safeDbError };
