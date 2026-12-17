import { SchoolDatabase } from '../types/school';

export const INITIAL_SCHOOL_DATA: SchoolDatabase = {
  students: [
    {
      id: 'stu-1',
      studentCode: 'STU-2026-0101',
      fullName: 'Amara Okafor',
      email: 'amara.okafor@acadex.edu',
      gradeLevel: 'Grade 11',
      section: '11-A',
      guardianName: 'Chidi Okafor',
      guardianPhone: '+1 (555) 234-8891',
      enrollmentDate: '2024-09-02',
      gpa: 3.92,
      attendanceRate: 98.4,
      status: 'Active',
    },
    {
      id: 'stu-2',
      studentCode: 'STU-2026-0102',
      fullName: 'Lucas Lindqvist',
      email: 'lucas.lindqvist@acadex.edu',
      gradeLevel: 'Grade 10',
      section: '10-B',
      guardianName: 'Astrid Lindqvist',
      guardianPhone: '+1 (555) 391-4420',
      enrollmentDate: '2025-09-01',
      gpa: 3.64,
      attendanceRate: 94.2,
      status: 'Active',
    },
    {
      id: 'stu-3',
      studentCode: 'STU-2026-0103',
      fullName: 'Mei-Ling Zhou',
      email: 'meiling.zhou@acadex.edu',
      gradeLevel: 'Grade 12',
      section: '12-A',
      guardianName: 'Wei Zhou',
      guardianPhone: '+1 (555) 612-7745',
      enrollmentDate: '2023-09-04',
      gpa: 3.98,
      attendanceRate: 99.1,
      status: 'Active',
    },
    {
      id: 'stu-4',
      studentCode: 'STU-2026-0104',
      fullName: 'Mateo Rivera',
      email: 'mateo.rivera@acadex.edu',
      gradeLevel: 'Grade 9',
      section: '9-A',
      guardianName: 'Elena Rivera',
      guardianPhone: '+1 (555) 847-1023',
      enrollmentDate: '2026-09-01',
      gpa: 3.45,
      attendanceRate: 91.5,
      status: 'Active',
    },
    {
      id: 'stu-5',
      studentCode: 'STU-2026-0105',
      fullName: 'Sofia Rossi',
      email: 'sofia.rossi@acadex.edu',
      gradeLevel: 'Grade 11',
      section: '11-B',
      guardianName: 'Marco Rossi',
      guardianPhone: '+1 (555) 709-3318',
      enrollmentDate: '2024-09-02',
      gpa: 3.78,
      attendanceRate: 96.0,
      status: 'Active',
    },
    {
      id: 'stu-6',
      studentCode: 'STU-2026-0106',
      fullName: 'Dawit Bekele',
      email: 'dawit.bekele@acadex.edu',
      gradeLevel: 'Grade 12',
      section: '12-B',
      guardianName: 'Hanna Bekele',
      guardianPhone: '+1 (555) 489-9910',
      enrollmentDate: '2023-09-04',
      gpa: 3.85,
      attendanceRate: 95.8,
      status: 'Active',
    },
    {
      id: 'stu-7',
      studentCode: 'STU-2026-0107',
      fullName: 'Hannah Gallagher',
      email: 'hannah.gallagher@acadex.edu',
      gradeLevel: 'Grade 10',
      section: '10-A',
      guardianName: 'Sean Gallagher',
      guardianPhone: '+1 (555) 901-6532',
      enrollmentDate: '2025-09-01',
      gpa: 3.31,
      attendanceRate: 88.0,
      status: 'On Leave',
    },
    {
      id: 'stu-8',
      studentCode: 'STU-2026-0108',
      fullName: 'Kenji Takahashi',
      email: 'kenji.takahashi@acadex.edu',
      gradeLevel: 'Grade 9',
      section: '9-B',
      guardianName: 'Yumi Takahashi',
      guardianPhone: '+1 (555) 552-1844',
      enrollmentDate: '2026-09-01',
      gpa: 3.72,
      attendanceRate: 97.3,
      status: 'Active',
    },
  ],
  teachers: [
    {
      id: 'tch-1',
      facultyCode: 'FAC-101',
      fullName: 'Dr. Samuel Mensah',
      email: 's.mensah@acadex.edu',
      department: 'Mathematics',
      assignedClasses: ['MATH-11A', 'CALC-12A'],
      phone: '+1 (555) 204-8812',
      hireDate: '2019-08-15',
      status: 'Active',
    },
    {
      id: 'tch-2',
      facultyCode: 'FAC-102',
      fullName: 'Clara Vance',
      email: 'c.vance@acadex.edu',
      department: 'Sciences',
      assignedClasses: ['PHYS-11B', 'CHEM-10A'],
      phone: '+1 (555) 204-8840',
      hireDate: '2021-08-20',
      status: 'Active',
    },
    {
      id: 'tch-3',
      facultyCode: 'FAC-103',
      fullName: 'Prof. Tariq Al-Mansoor',
      email: 't.almansoor@acadex.edu',
      department: 'Computer Science',
      assignedClasses: ['CS-10B', 'CS-12B'],
      phone: '+1 (555) 204-8911',
      hireDate: '2020-01-10',
      status: 'Active',
    },
    {
      id: 'tch-4',
      facultyCode: 'FAC-104',
      fullName: 'Eleanor Sterling',
      email: 'e.sterling@acadex.edu',
      department: 'Humanities',
      assignedClasses: ['LIT-9A', 'HIST-10A'],
      phone: '+1 (555) 204-8975',
      hireDate: '2018-09-01',
      status: 'Active',
    },
    {
      id: 'tch-5',
      facultyCode: 'FAC-105',
      fullName: 'Henrik Solberg',
      email: 'h.solberg@acadex.edu',
      department: 'Languages',
      assignedClasses: ['SPAN-9B', 'FREN-11A'],
      phone: '+1 (555) 204-9004',
      hireDate: '2022-08-22',
      status: 'Sabbatical',
    },
  ],
  classes: [
    {
      id: 'cls-1',
      code: 'MATH-11A',
      name: 'Honors Pre-Calculus',
      gradeLevel: 'Grade 11',
      room: 'Hall B · 204',
      schedule: 'Mon / Wed / Fri · 08:30',
      teacherId: 'tch-1',
      capacity: 28,
      enrolledCount: 24,
    },
    {
      id: 'cls-2',
      code: 'CS-10B',
      name: 'Foundations of Programming',
      gradeLevel: 'Grade 10',
      room: 'Lab 3 · 108',
      schedule: 'Tue / Thu · 10:00',
      teacherId: 'tch-3',
      capacity: 24,
      enrolledCount: 22,
    },
    {
      id: 'cls-3',
      code: 'PHYS-11B',
      name: 'Classical Mechanics & Optics',
      gradeLevel: 'Grade 11',
      room: 'Science Wing · 302',
      schedule: 'Mon / Wed · 11:15',
      teacherId: 'tch-2',
      capacity: 26,
      enrolledCount: 25,
    },
    {
      id: 'cls-4',
      code: 'CALC-12A',
      name: 'AP Calculus BC',
      gradeLevel: 'Grade 12',
      room: 'Hall B · 208',
      schedule: 'Daily · 09:45',
      teacherId: 'tch-1',
      capacity: 25,
      enrolledCount: 21,
    },
    {
      id: 'cls-5',
      code: 'LIT-9A',
      name: 'World Literature & Rhetoric',
      gradeLevel: 'Grade 9',
      room: 'Hall A · 112',
      schedule: 'Tue / Thu · 13:30',
      teacherId: 'tch-4',
      capacity: 30,
      enrolledCount: 27,
    },
  ],
  attendance: [
    { id: 'att-1', studentId: 'stu-1', classCode: 'MATH-11A', date: '2026-12-16', status: 'Present' },
    { id: 'att-2', studentId: 'stu-2', classCode: 'CS-10B', date: '2026-12-16', status: 'Present' },
    { id: 'att-3', studentId: 'stu-3', classCode: 'CALC-12A', date: '2026-12-16', status: 'Present' },
    { id: 'att-4', studentId: 'stu-4', classCode: 'LIT-9A', date: '2026-12-16', status: 'Late', note: 'Transit delay' },
    { id: 'att-5', studentId: 'stu-5', classCode: 'PHYS-11B', date: '2026-12-16', status: 'Present' },
    { id: 'att-6', studentId: 'stu-6', classCode: 'CALC-12A', date: '2026-12-16', status: 'Present' },
    { id: 'att-7', studentId: 'stu-7', classCode: 'CS-10B', date: '2026-12-16', status: 'Excused', note: 'Medical leave' },
    { id: 'att-8', studentId: 'stu-8', classCode: 'LIT-9A', date: '2026-12-16', status: 'Present' },
  ],
  grades: [
    { id: 'grd-1', studentId: 'stu-1', subject: 'Honors Pre-Calculus', term: 'Fall 2026', midterm: 94, finalExam: 96, coursework: 95 },
    { id: 'grd-2', studentId: 'stu-2', subject: 'Foundations of Programming', term: 'Fall 2026', midterm: 88, finalExam: 91, coursework: 93 },
    { id: 'grd-3', studentId: 'stu-3', subject: 'AP Calculus BC', term: 'Fall 2026', midterm: 97, finalExam: 98, coursework: 96 },
    { id: 'grd-4', studentId: 'stu-4', subject: 'World Literature', term: 'Fall 2026', midterm: 82, finalExam: 85, coursework: 88 },
    { id: 'grd-5', studentId: 'stu-5', subject: 'Classical Mechanics', term: 'Fall 2026', midterm: 90, finalExam: 92, coursework: 91 },
    { id: 'grd-6', studentId: 'stu-6', subject: 'AP Calculus BC', term: 'Fall 2026', midterm: 91, finalExam: 94, coursework: 90 },
    { id: 'grd-7', studentId: 'stu-7', subject: 'Foundations of Programming', term: 'Fall 2026', midterm: 79, finalExam: 81, coursework: 84 },
    { id: 'grd-8', studentId: 'stu-8', subject: 'World Literature', term: 'Fall 2026', midterm: 89, finalExam: 90, coursework: 92 },
  ],
  fees: [
    { id: 'fee-1', invoiceNumber: 'INV-2026-4401', studentId: 'stu-1', term: 'Fall 2026', amount: 2450, dueDate: '2026-10-15', paidDate: '2026-10-10', status: 'Paid' },
    { id: 'fee-2', invoiceNumber: 'INV-2026-4402', studentId: 'stu-2', term: 'Fall 2026', amount: 2450, dueDate: '2026-10-15', paidDate: '2026-10-14', status: 'Paid' },
    { id: 'fee-3', invoiceNumber: 'INV-2026-4403', studentId: 'stu-3', term: 'Fall 2026', amount: 2650, dueDate: '2026-10-15', paidDate: '2026-10-08', status: 'Paid' },
    { id: 'fee-4', invoiceNumber: 'INV-2026-4404', studentId: 'stu-4', term: 'Fall 2026', amount: 2250, dueDate: '2026-12-20', status: 'Pending' },
    { id: 'fee-5', invoiceNumber: 'INV-2026-4405', studentId: 'stu-5', term: 'Fall 2026', amount: 2450, dueDate: '2026-11-30', status: 'Overdue' },
    { id: 'fee-6', invoiceNumber: 'INV-2026-4406', studentId: 'stu-6', term: 'Fall 2026', amount: 2650, dueDate: '2026-10-15', paidDate: '2026-10-12', status: 'Paid' },
    { id: 'fee-7', invoiceNumber: 'INV-2026-4407', studentId: 'stu-7', term: 'Fall 2026', amount: 2450, dueDate: '2026-12-22', status: 'Pending' },
    { id: 'fee-8', invoiceNumber: 'INV-2026-4408', studentId: 'stu-8', term: 'Fall 2026', amount: 2250, dueDate: '2026-10-15', paidDate: '2026-10-11', status: 'Paid' },
  ],
  events: [
    { id: 'evt-1', title: 'Winter Term Final Examinations', date: '2026-12-18', time: '08:30 – 14:00', category: 'Academic', location: 'Main Examination Hall' },
    { id: 'evt-2', title: 'Parent–Faculty Term Review', date: '2026-12-21', time: '15:00 – 18:30', category: 'Community', location: 'Campus Commons' },
    { id: 'evt-3', title: 'STEM Capstone Exhibition', date: '2026-12-23', time: '10:00 – 16:00', category: 'Showcase', location: 'Science Wing Atrium' },
    { id: 'evt-4', title: 'Spring Semester Registration Opens', date: '2027-01-05', time: '09:00', category: 'Admissions', location: 'Registrar Portal' },
  ],
};

const STORAGE_KEY = 'acadex_school_db_v1';

export function loadSchoolDatabase(): SchoolDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_SCHOOL_DATA;
    const parsed = JSON.parse(raw) as Partial<SchoolDatabase>;
    if (!parsed.students || !parsed.teachers || !parsed.classes) {
      return INITIAL_SCHOOL_DATA;
    }
    return {
      students: parsed.students,
      teachers: parsed.teachers,
      classes: parsed.classes,
      attendance: parsed.attendance ?? INITIAL_SCHOOL_DATA.attendance,
      grades: parsed.grades ?? INITIAL_SCHOOL_DATA.grades,
      fees: parsed.fees ?? INITIAL_SCHOOL_DATA.fees,
      events: parsed.events ?? INITIAL_SCHOOL_DATA.events,
    };
  } catch {
    return INITIAL_SCHOOL_DATA;
  }
}

export function saveSchoolDatabase(db: SchoolDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetSchoolDatabase(): SchoolDatabase {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return INITIAL_SCHOOL_DATA;
}
