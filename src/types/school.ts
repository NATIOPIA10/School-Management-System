export type NavSection =
  | 'overview'
  | 'calendar'
  | 'schedule'
  | 'courses'
  | 'students'
  | 'teachers'
  | 'attendance'
  | 'grades'
  | 'announcements'
  | 'fees'
  | 'accounts'
  | 'profiles';

export type ActorRole =
  | 'super_admin'
  | 'director'
  | 'secretary'
  | 'teacher'
  | 'student'
  | 'parent';

export const ALL_ROLES: ActorRole[] = [
  'super_admin',
  'director',
  'secretary',
  'teacher',
  'student',
  'parent',
];

export const SECRETARY_CREATABLE_ROLES: ActorRole[] = ['student', 'parent'];

export interface UserAccount {
  id: string;
  email: string;
  fullName: string;
  role: ActorRole;
  phone: string;
  title: string;
  office: string;
  bio: string;
  avatarUrl: string;
  linkedEntityId: string | null;
  isActive: boolean;
  hasPassword: boolean;
  authProvider: 'password' | 'google' | 'both';
  createdByAccountId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveActorSession {
  role: ActorRole;
  actorId: string;
}

export type StudentStatus = 'Active' | 'On Leave' | 'Graduated';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';
export type FeeStatus = 'Paid' | 'Pending' | 'Overdue';
export type FeeScheduleStatus = 'Pending Approval' | 'Approved' | 'Rejected';
export type FeePaymentPlan = 'Full Semester' | 'Monthly';
export type SubjectColor = 'blue' | 'emerald' | 'violet' | 'amber';

export interface DirectorProfile {
  id: string;
  staffCode: string;
  fullName: string;
  title: string;
  email: string;
  phone: string;
  office: string;
  bio: string;
  avatarUrl?: string;
}

export interface ParentProfile {
  id: string;
  parentCode: string;
  fullName: string;
  relationship: string;
  email: string;
  phone: string;
  address: string;
  studentIds: string[];
  notes?: string;
  avatarUrl?: string;
}

export type StudentStream = '' | 'Natural Science' | 'Social Science';

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  gradeLevel: string;
  section: string;
  stream?: StudentStream;
  guardianName: string;
  guardianPhone: string;
  enrollmentDate: string;
  gpa: number;
  attendanceRate: number;
  status: StudentStatus;
  bio?: string;
  avatarUrl?: string;
}

export interface Teacher {
  id: string;
  facultyCode: string;
  fullName: string;
  email: string;
  department: string;
  assignedClasses: string[];
  phone: string;
  hireDate: string;
  status: 'Active' | 'Sabbatical';
  office?: string;
  bio?: string;
  avatarUrl?: string;
}

export interface SchoolClass {
  id: string;
  code: string;
  name: string;
  topic: string;
  gradeLevel: string;
  room: string;
  schedule: string;
  timeSlot: string;
  teacherId: string;
  capacity: number;
  enrolledCount: number;
  progress: number;
  color: SubjectColor;
}

export type ScheduleDay =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday';

export interface ClassScheduleSlot {
  id: string;
  classId: string;
  teacherId: string;
  dayOfWeek: ScheduleDay;
  periodNumber: number;
  startTime: string;
  endTime: string;
  room: string;
  academicYearId?: string;
  createdByAccountId: string;
  createdByName: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classCode: string;
  date: string;
  status: AttendanceStatus;
  note?: string;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  subject: string;
  term: string;
  midterm: number;
  finalExam: number;
  coursework: number;
}

export interface AcademicYearSchedule {
  id: string;
  academicYear: string;
  yearStartDate: string;
  yearEndDate: string;
  sem1StartDate: string;
  sem1EndDate: string;
  sem1Months: number;
  sem2StartDate: string;
  sem2EndDate: string;
  sem2Months: number;
  isActive: boolean;
  notes: string;
  createdByAccountId: string;
  createdByName: string;
  updatedAt: string;
}

export interface FeeSchedule {
  id: string;
  academicYearId?: string;
  gradeLevel: string;
  academicYear: string;
  semester: string;
  semesterAmount: number;
  monthsCount: number;
  monthlyAmount: number;
  startDate?: string;
  endDate?: string;
  status: FeeScheduleStatus;
  setByAccountId: string;
  setByName: string;
  approvedByAccountId?: string;
  approvedByName?: string;
  approvedAt?: string;
  directorNote: string;
  updatedAt: string;
}

export interface FeeInvoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  scheduleId?: string;
  gradeLevel: string;
  academicYear: string;
  term: string;
  paymentPlan: FeePaymentPlan;
  installmentNumber?: number;
  installmentLabel: string;
  amount: number;
  dueDate: string;
  paidDate?: string;
  status: FeeStatus;
}

export interface AcademicEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  category: string;
  location: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  date: string;
  audience: string;
  author: string;
}

export type HolidayCategory = 'National' | 'Religious';
export type HolidayTradition = 'National' | 'Orthodox Christian' | 'Islamic';

export interface EthiopianHoliday {
  id: string;
  name: string;
  localName: string;
  date: string;
  ethiopianDate: string;
  category: HolidayCategory;
  tradition: HolidayTradition;
  isLunarEstimated?: boolean;
  schoolClosed: boolean;
  enabled: boolean;
  restDaysBefore?: number;
  restDaysAfter?: number;
  description: string;
}

export interface HolidaySyncState {
  enabled: boolean;
  autoMarkExcused: boolean;
  lastSyncedAt: string;
  holidays: EthiopianHoliday[];
}

export interface SchoolDatabase {
  director: DirectorProfile | null;
  parents: ParentProfile[];
  students: Student[];
  teachers: Teacher[];
  classes: SchoolClass[];
  classSchedules: ClassScheduleSlot[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  academicYears: AcademicYearSchedule[];
  feeSchedules: FeeSchedule[];
  fees: FeeInvoice[];
  events: AcademicEvent[];
  announcements: Announcement[];
  holidaySync: HolidaySyncState;
}
