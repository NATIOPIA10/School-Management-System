export type NavSection =
  | 'overview'
  | 'courses'
  | 'students'
  | 'teachers'
  | 'attendance'
  | 'grades'
  | 'announcements'
  | 'fees'
  | 'laragon';

export type StudentStatus = 'Active' | 'On Leave' | 'Graduated';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';
export type FeeStatus = 'Paid' | 'Pending' | 'Overdue';
export type SubjectColor = 'blue' | 'emerald' | 'violet' | 'amber';

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  gradeLevel: string;
  section: string;
  guardianName: string;
  guardianPhone: string;
  enrollmentDate: string;
  gpa: number;
  attendanceRate: number;
  status: StudentStatus;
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

export interface FeeInvoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  term: string;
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

export interface SchoolDatabase {
  students: Student[];
  teachers: Teacher[];
  classes: SchoolClass[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  fees: FeeInvoice[];
  events: AcademicEvent[];
  announcements: Announcement[];
}
