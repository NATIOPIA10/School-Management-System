import type {
  ClassScheduleSlot,
  SchoolClass,
  Student,
  Teacher,
  UserAccount,
} from '../types/school.ts';

export interface TeacherScope {
  teacherId: string | null;
  assignedClasses: SchoolClass[];
  assignedClassIds: Set<string>;
  assignedClassCodes: Set<string>;
  assignedSubjectNames: Set<string>;
  assignedStudents: Student[];
  assignedStudentIds: Set<string>;
  canAccessClass: (classIdOrCode: string) => boolean;
  canAccessStudent: (studentId: string) => boolean;
  canAccessSubject: (subjectName: string) => boolean;
}

export function extractGradeKey(raw: string): string {
  const m = /\b(9|10|11|12)\b/.exec(raw);
  if (m) return `grade-${m[1]}`;
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function extractSectionKey(raw: string): string {
  const trimmed = raw.trim();
  const secMatch = /\bsec(?:tion)?\.?\s*([a-z])\b/i.exec(trimmed);
  if (secMatch) return secMatch[1].toUpperCase();
  const gradeSecMatch = /\b(?:9|10|11|12)\s*[-–/]\s*([a-z])\b/i.exec(trimmed);
  if (gradeSecMatch) return gradeSecMatch[1].toUpperCase();
  const compactGradeSecMatch = /\b(?:9|10|11|12)([a-z])\b/i.exec(trimmed);
  if (compactGradeSecMatch) return compactGradeSecMatch[1].toUpperCase();
  const parenSingleMatch = /\(\s*([a-z])\s*\)/i.exec(trimmed);
  if (parenSingleMatch) return parenSingleMatch[1].toUpperCase();
  const singleMatch = /^([a-z])$/i.exec(trimmed);
  if (singleMatch) return singleMatch[1].toUpperCase();
  return '';
}

export function normalizeSubjectBase(raw: string): string {
  // Strip parenthetical grade/stream suffix like "Biology (Grade 11 · Natural Science)" -> "biology"
  return raw
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function isPreparatoryGrade(gradeLevel: string): boolean {
  const key = extractGradeKey(gradeLevel);
  return key === 'grade-11' || key === 'grade-12';
}

export function normalizeStudentStream(
  raw?: string | null
): '' | 'Natural Science' | 'Social Science' {
  const lower = (raw ?? '').trim().toLowerCase();
  if (!lower) return '';
  if (lower.includes('natural')) return 'Natural Science';
  if (lower.includes('social')) return 'Social Science';
  return '';
}

export function extractClassStream(
  classGradeLevel: string,
  classCode?: string
): '' | 'Natural Science' | 'Social Science' {
  const lower = classGradeLevel.toLowerCase();
  if (lower.includes('natural')) return 'Natural Science';
  if (lower.includes('social')) return 'Social Science';
  if (classCode) {
    const upper = classCode.trim().toUpperCase();
    if (/[-_](?:11|12)N[A-Z]?$/.test(upper)) return 'Natural Science';
    if (/[-_](?:11|12)S[A-Z]?$/.test(upper)) return 'Social Science';
  }
  return '';
}

/**
 * Checks whether a student belongs to a given school class based on grade level,
 * section (when specified), and Natural/Social Science stream for Grades 11 & 12.
 * Common Grade 11–12 classes match both streams; stream-specific classes match only
 * students assigned to that stream.
 */
export function doesStudentBelongToClass(
  student: Pick<Student, 'gradeLevel' | 'section' | 'stream'>,
  cls: Pick<SchoolClass, 'gradeLevel'> & { code?: string }
): boolean {
  const studentGrade = extractGradeKey(student.gradeLevel);
  const classGrade = extractGradeKey(cls.gradeLevel);
  if (!studentGrade || !classGrade || studentGrade !== classGrade) {
    return false;
  }

  const classSection = extractSectionKey(cls.gradeLevel);
  if (classSection) {
    const studentSection =
      extractSectionKey(student.section) || student.section.trim().toUpperCase();
    if (studentSection !== classSection) {
      return false;
    }
  }

  if (studentGrade === 'grade-11' || studentGrade === 'grade-12') {
    const classStream = extractClassStream(cls.gradeLevel, cls.code);
    if (classStream) {
      const studentStream = normalizeStudentStream(student.stream);
      return studentStream === classStream;
    }
  }

  return true;
}

export function resolveTeacherIdForActor(
  actor: Pick<UserAccount, 'linkedEntityId' | 'email'>,
  teachers: Array<Pick<Teacher, 'id' | 'email'>>
): string | null {
  if (actor.linkedEntityId) {
    const byLink = teachers.find((t) => t.id === actor.linkedEntityId);
    if (byLink) return byLink.id;
  }
  const emailLower = actor.email.trim().toLowerCase();
  if (emailLower) {
    const byEmail = teachers.find((t) => t.email.trim().toLowerCase() === emailLower);
    if (byEmail) return byEmail.id;
  }
  return null;
}

export function buildTeacherScope(
  actor: Pick<UserAccount, 'linkedEntityId' | 'email'>,
  teachers: Array<Pick<Teacher, 'id' | 'email'>>,
  classes: SchoolClass[],
  classSchedules: Array<Pick<ClassScheduleSlot, 'classId' | 'teacherId'>>,
  students: Student[]
): TeacherScope {
  const teacherId = resolveTeacherIdForActor(actor, teachers);

  if (!teacherId) {
    return {
      teacherId: null,
      assignedClasses: [],
      assignedClassIds: new Set(),
      assignedClassCodes: new Set(),
      assignedSubjectNames: new Set(),
      assignedStudents: [],
      assignedStudentIds: new Set(),
      canAccessClass: () => false,
      canAccessStudent: () => false,
      canAccessSubject: () => false,
    };
  }

  const scheduledClassIds = new Set(
    classSchedules.filter((s) => s.teacherId === teacherId).map((s) => s.classId)
  );

  const assignedClasses = classes.filter(
    (c) => c.teacherId === teacherId || scheduledClassIds.has(c.id)
  );

  const assignedClassIds = new Set(assignedClasses.map((c) => c.id));
  const assignedClassCodes = new Set(assignedClasses.map((c) => c.code.toUpperCase()));

  const assignedSubjectNames = new Set<string>();
  for (const cls of assignedClasses) {
    assignedSubjectNames.add(cls.name.trim().toLowerCase());
    assignedSubjectNames.add(cls.code.trim().toLowerCase());
    const base = normalizeSubjectBase(cls.name);
    if (base) assignedSubjectNames.add(base);
  }

  const assignedStudents = students.filter((stu) =>
    assignedClasses.some((cls) => doesStudentBelongToClass(stu, cls))
  );
  const assignedStudentIds = new Set(assignedStudents.map((s) => s.id));

  const canAccessClass = (classIdOrCode: string) => {
    const raw = classIdOrCode.trim();
    return (
      assignedClassIds.has(raw) || assignedClassCodes.has(raw.toUpperCase())
    );
  };

  const canAccessStudent = (studentId: string) => assignedStudentIds.has(studentId);

  const canAccessSubject = (subjectName: string) => {
    const lower = subjectName.trim().toLowerCase();
    const base = normalizeSubjectBase(subjectName);
    return (
      assignedSubjectNames.has(lower) || (Boolean(base) && assignedSubjectNames.has(base))
    );
  };

  return {
    teacherId,
    assignedClasses,
    assignedClassIds,
    assignedClassCodes,
    assignedSubjectNames,
    assignedStudents,
    assignedStudentIds,
    canAccessClass,
    canAccessStudent,
    canAccessSubject,
  };
}
