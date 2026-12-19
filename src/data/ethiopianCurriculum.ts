import type { SubjectColor } from '../types/school';

export type CurriculumCategory = 'Core Academic' | 'Supporting & School-Level';

export type PrepStream = 'Common' | 'Natural Science' | 'Social Science';

export interface CurriculumSubject {
  id: string;
  codePrefix: string;
  name: string;
  category: CurriculumCategory;
  department: string;
  grades9to10: string;
  grades11to12Stream: PrepStream;
  streamNote: string;
  defaultTopic: string;
  defaultRoom: string;
  color: SubjectColor;
}

export const ETHIOPIAN_CURRICULUM_SUBJECTS: readonly CurriculumSubject[] = [
  // Core Academic Subjects
  {
    id: 'math',
    codePrefix: 'MATH',
    name: 'Mathematics',
    category: 'Core Academic',
    department: 'Mathematics',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Common',
    streamNote: 'Natural & Social Science streams (distinct focus in Grades 11–12)',
    defaultTopic: 'Functions, Trigonometry & Calculus Foundations',
    defaultRoom: 'High School Block · Room 201',
    color: 'blue',
  },
  {
    id: 'english',
    codePrefix: 'ENG',
    name: 'English',
    category: 'Core Academic',
    department: 'English & Languages',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Common',
    streamNote: 'Required for all Grades 11–12 students',
    defaultTopic: 'Academic Reading, Grammar & Essay Writing',
    defaultRoom: 'Main Block · Room 104',
    color: 'violet',
  },
  {
    id: 'physics',
    codePrefix: 'PHY',
    name: 'Physics',
    category: 'Core Academic',
    department: 'Natural Sciences',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Natural Science',
    streamNote: 'Natural Science stream emphasis in Grades 11–12',
    defaultTopic: 'Mechanics, Electricity & Waves',
    defaultRoom: 'Physics Lab · Room 301',
    color: 'emerald',
  },
  {
    id: 'chemistry',
    codePrefix: 'CHEM',
    name: 'Chemistry',
    category: 'Core Academic',
    department: 'Natural Sciences',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Natural Science',
    streamNote: 'Natural Science stream emphasis in Grades 11–12',
    defaultTopic: 'Atomic Structure, Bonding & Equilibrium',
    defaultRoom: 'Chemistry Lab · Room 303',
    color: 'emerald',
  },
  {
    id: 'biology',
    codePrefix: 'BIO',
    name: 'Biology',
    category: 'Core Academic',
    department: 'Natural Sciences',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Natural Science',
    streamNote: 'Natural Science stream emphasis in Grades 11–12',
    defaultTopic: 'Cell Biology, Genetics & Ecology',
    defaultRoom: 'Biology Lab · Room 302',
    color: 'emerald',
  },
  {
    id: 'geography',
    codePrefix: 'GEO',
    name: 'Geography',
    category: 'Core Academic',
    department: 'Social Sciences',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Social Science',
    streamNote: 'Social Science stream emphasis in Grades 11–12',
    defaultTopic: 'Map Reading, Physical & Human Geography',
    defaultRoom: 'Social Block · Room 205',
    color: 'violet',
  },
  {
    id: 'history',
    codePrefix: 'HIST',
    name: 'History',
    category: 'Core Academic',
    department: 'Social Sciences',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Social Science',
    streamNote: 'Social Science stream emphasis in Grades 11–12',
    defaultTopic: 'Ethiopian, African & World History',
    defaultRoom: 'Social Block · Room 206',
    color: 'violet',
  },
  {
    id: 'economics',
    codePrefix: 'ECON',
    name: 'Economics',
    category: 'Core Academic',
    department: 'Social Sciences',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Social Science',
    streamNote: 'Social Science stream emphasis in Grades 11–12',
    defaultTopic: 'Demand, Supply & National Income',
    defaultRoom: 'Social Block · Room 207',
    color: 'violet',
  },
  {
    id: 'it',
    codePrefix: 'IT',
    name: 'Information Technology (IT)',
    category: 'Core Academic',
    department: 'Information Technology (IT)',
    grades9to10: 'Core (Common)',
    grades11to12Stream: 'Common',
    streamNote: 'Offered across Natural & Social Science streams',
    defaultTopic: 'Computer Systems, Databases & Programming',
    defaultRoom: 'Computer Lab · Room 108',
    color: 'amber',
  },

  // Supporting, Citizenship, Agriculture, Languages & Physical Education
  {
    id: 'citizenship',
    codePrefix: 'CIV',
    name: 'Citizenship / Civics',
    category: 'Supporting & School-Level',
    department: 'Citizenship / Civics',
    grades9to10: 'Supporting (Common)',
    grades11to12Stream: 'Common',
    streamNote: 'Common civic & ethical education across streams',
    defaultTopic: 'Constitutionalism, Ethics & Civic Responsibility',
    defaultRoom: 'Main Block · Room 105',
    color: 'violet',
  },
  {
    id: 'agriculture',
    codePrefix: 'AGRI',
    name: 'Agriculture',
    category: 'Supporting & School-Level',
    department: 'Agriculture',
    grades9to10: 'Supporting (Common)',
    grades11to12Stream: 'Natural Science',
    streamNote: 'Applied Natural Science / school elective in Grades 11–12',
    defaultTopic: 'Crop Production, Soil Management & Sustainability',
    defaultRoom: 'Agriculture Lab · Annex 1',
    color: 'emerald',
  },
  {
    id: 'amharic',
    codePrefix: 'AMH',
    name: 'Amharic',
    category: 'Supporting & School-Level',
    department: 'English & Languages',
    grades9to10: 'School-Level Language',
    grades11to12Stream: 'Common',
    streamNote: 'School-level national language option',
    defaultTopic: 'Literature, Composition & Comprehension',
    defaultRoom: 'Main Block · Room 102',
    color: 'blue',
  },
  {
    id: 'afaan-oromo',
    codePrefix: 'ORO',
    name: 'Afaan Oromo',
    category: 'Supporting & School-Level',
    department: 'English & Languages',
    grades9to10: 'School-Level Language',
    grades11to12Stream: 'Common',
    streamNote: 'School-level language option',
    defaultTopic: 'Grammar, Literature & Oral Expression',
    defaultRoom: 'Main Block · Room 103',
    color: 'blue',
  },
  {
    id: 'hpe',
    codePrefix: 'HPE',
    name: 'Physical Education (HPE)',
    category: 'Supporting & School-Level',
    department: 'Physical Education',
    grades9to10: 'Supporting (Common)',
    grades11to12Stream: 'Common',
    streamNote: 'Health, fitness & athletics across Grades 9–12',
    defaultTopic: 'Team Sports, Fitness & Health Basics',
    defaultRoom: 'School Sports Field / Gym',
    color: 'amber',
  },
] as const;

export const TEACHER_DEPARTMENTS: readonly string[] = [
  'Mathematics',
  'Natural Sciences',
  'Social Sciences',
  'English & Languages',
  'Information Technology (IT)',
  'Citizenship / Civics',
  'Agriculture',
  'Physical Education',
] as const;

export const GRADE_LEVEL_OPTIONS = [
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

export const SECTION_OPTIONS = ['A', 'B', 'C'] as const;

export function formatGradeSectionLabel(
  grade: string,
  section: string,
  stream?: PrepStream
): string {
  const num = Number(/\d+/.exec(grade)?.[0] ?? 10);
  if (num >= 11) {
    const streamPart =
      stream === 'Natural Science'
        ? ' · Natural Science'
        : stream === 'Social Science'
        ? ' · Social Science'
        : ' · Common';
    return `Preparatory · ${grade}${streamPart} (Sec ${section})`;
  }
  return `High School · ${grade} (Sec ${section})`;
}

export function buildSuggestedClassCode(
  codePrefix: string,
  grade: string,
  section: string,
  stream?: PrepStream
): string {
  const num = /\d+/.exec(grade)?.[0] ?? '10';
  const streamTag =
    Number(num) >= 11 && stream === 'Natural Science'
      ? 'N'
      : Number(num) >= 11 && stream === 'Social Science'
      ? 'S'
      : '';
  return `${codePrefix}-${num}${streamTag}${section}`.toUpperCase();
}

export function matchCurriculumSubject(
  code: string,
  name: string
): CurriculumSubject | undefined {
  const codeUpper = code.trim().toUpperCase();
  const nameLower = name.trim().toLowerCase();
  return ETHIOPIAN_CURRICULUM_SUBJECTS.find((sub) => {
    const prefixMatch =
      codeUpper === sub.codePrefix ||
      codeUpper.startsWith(`${sub.codePrefix}-`) ||
      codeUpper.startsWith(`${sub.codePrefix}_`);
    const nameMatch =
      nameLower.includes(sub.name.toLowerCase()) ||
      (sub.id === 'it' && (nameLower.includes('information tech') || nameLower.includes('ict') || /\bit\b/.test(nameLower))) ||
      (sub.id === 'citizenship' && (nameLower.includes('civic') || nameLower.includes('citizenship'))) ||
      (sub.id === 'hpe' && (nameLower.includes('physical edu') || /\bhpe\b/.test(nameLower) || /\bpe\b/.test(nameLower))) ||
      (sub.id === 'math' && nameLower.includes('math'));
    return prefixMatch || nameMatch;
  });
}

export function getClassStreamLabel(
  code: string,
  name: string,
  gradeLevel: string
): {
  category: CurriculumCategory;
  stream: PrepStream | 'General Secondary';
  label: string;
} {
  const sub = matchCurriculumSubject(code, name);
  const gradeLower = gradeLevel.toLowerCase();
  const isPrep =
    gradeLower.includes('prep') ||
    gradeLower.includes('11') ||
    gradeLower.includes('12');

  const explicitNatural = gradeLower.includes('natural');
  const explicitSocial = gradeLower.includes('social');

  if (!isPrep) {
    return {
      category: sub?.category ?? 'Core Academic',
      stream: 'General Secondary',
      label: 'General Secondary (9–10)',
    };
  }

  if (explicitNatural) {
    return {
      category: sub?.category ?? 'Core Academic',
      stream: 'Natural Science',
      label: 'Natural Science Stream',
    };
  }

  if (explicitSocial) {
    return {
      category: sub?.category ?? 'Core Academic',
      stream: 'Social Science',
      label: 'Social Science Stream',
    };
  }

  const inferredStream = sub?.grades11to12Stream ?? 'Common';
  return {
    category: sub?.category ?? 'Core Academic',
    stream: inferredStream,
    label:
      inferredStream === 'Natural Science'
        ? 'Natural Science Stream'
        : inferredStream === 'Social Science'
        ? 'Social Science Stream'
        : 'Common (All Streams)',
  };
}

export function normalizeDepartment(raw: string): string {
  const cleaned = raw.trim();
  const lower = cleaned.toLowerCase();
  if (!lower) return '';
  if (lower.includes('math')) return 'Mathematics';
  if (
    lower.includes('english') ||
    lower.includes('language') ||
    lower.includes('amharic') ||
    lower.includes('oromo')
  ) {
    return 'English & Languages';
  }
  if (
    lower.includes('natural science') ||
    lower.includes('physics') ||
    lower.includes('chemistry') ||
    lower.includes('biology') ||
    lower === 'science' ||
    lower === 'sciences'
  ) {
    return 'Natural Sciences';
  }
  if (
    lower.includes('social science') ||
    lower.includes('social studies') ||
    lower.includes('geography') ||
    lower.includes('history') ||
    lower.includes('economics')
  ) {
    return 'Social Sciences';
  }
  if (
    lower.includes('information tech') ||
    lower.includes('computing') ||
    lower.includes('computer') ||
    /\bict\b/.test(lower) ||
    /\bit\b/.test(lower)
  ) {
    return 'Information Technology (IT)';
  }
  if (lower.includes('civic') || lower.includes('citizenship')) {
    return 'Citizenship / Civics';
  }
  if (lower.includes('agri')) {
    return 'Agriculture';
  }
  if (
    lower.includes('physical edu') ||
    lower.includes('sport') ||
    /\bhpe\b/.test(lower) ||
    /\bpe\b/.test(lower)
  ) {
    return 'Physical Education';
  }
  return cleaned;
}

export function getDepartmentForSubject(code: string, name: string): string | null {
  const matched = matchCurriculumSubject(code, name);
  return matched ? matched.department : null;
}

export function isTeacherEligibleForSubject(
  teacherDepartment: string,
  classCode: string,
  className: string
): boolean {
  const targetDept = getDepartmentForSubject(classCode, className);
  if (!targetDept) return true;
  const teacherDept = normalizeDepartment(teacherDepartment);
  if (!teacherDept) return false;
  return teacherDept === targetDept;
}

export interface TeacherAssignmentValidationResult {
  ok: boolean;
  requiredDepartment: string | null;
  reason?: string;
}

export function validateTeacherAssignmentForClass(
  teacher: { id: string; fullName: string; department: string },
  targetClass: { code: string; name: string },
  existingClasses: ReadonlyArray<{
    id: string;
    code: string;
    name: string;
    teacherId: string;
  }>,
  excludeClassId?: string
): TeacherAssignmentValidationResult {
  const targetDept = getDepartmentForSubject(targetClass.code, targetClass.name);
  const teacherDept = normalizeDepartment(teacher.department);
  const targetLabel = targetClass.name.trim() || targetClass.code.trim() || 'this subject';

  if (targetDept) {
    if (!teacherDept) {
      return {
        ok: false,
        requiredDepartment: targetDept,
        reason: `${teacher.fullName} does not have a department set. Set their department to ${targetDept} before assigning them to ${targetLabel}.`,
      };
    }
    if (teacherDept !== targetDept) {
      return {
        ok: false,
        requiredDepartment: targetDept,
        reason: `${teacher.fullName} belongs to the ${teacherDept} department and cannot be assigned to ${targetLabel} (${targetDept}). Assign only ${targetDept} teachers to this subject.`,
      };
    }
  }

  if (targetDept) {
    for (const cls of existingClasses) {
      if (cls.id === excludeClassId || cls.teacherId !== teacher.id) continue;
      const existingDept = getDepartmentForSubject(cls.code, cls.name);
      if (existingDept && existingDept !== targetDept) {
        return {
          ok: false,
          requiredDepartment: targetDept,
          reason: `${teacher.fullName} is already assigned to ${cls.name} (${existingDept}) and cannot also be assigned to ${targetLabel} (${targetDept}). A teacher can handle multiple subjects only within the same department.`,
        };
      }
    }
  }

  return {
    ok: true,
    requiredDepartment: targetDept ?? (teacherDept || null),
  };
}

