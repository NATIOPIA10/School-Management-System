import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  Clock,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AcademicCalendarView } from './components/AcademicCalendarView';
import { AccountsView, type UpdateAccountPayload } from './components/AccountsView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { AttendanceView } from './components/AttendanceView';
import { Avatar } from './components/Avatar';
import { CoursesView } from './components/CoursesView';
import { FeesView } from './components/FeesView';
import { GradesView } from './components/GradesView';
import { LoginView } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import { ProfilesView } from './components/ProfilesView';
import { StudentsView } from './components/StudentsView';
import { TeachersView } from './components/TeachersView';
import { WeeklyScheduleView } from './components/WeeklyScheduleView';
import { SCHOOL_TODAY_ISO } from './data/ethiopianHolidays';
import { apiFetch, setSessionToken } from './lib/api';
import { useCalendar } from './lib/calendarContext';
import { formatEthiopianDate, getTodayIso } from './lib/ethiopianCalendar';
import { logOutFirebase } from './lib/firebase';
import { ROLE_PERMISSIONS } from './lib/permissions';
import type {
  ActorRole,
  Announcement,
  AttendanceStatus,
  FeePaymentPlan,
  NavSection,
  ScheduleDay,
  SchoolClass,
  SchoolDatabase,
  Student,
  StudentStatus,
  Teacher,
  UserAccount,
} from './types/school';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Home Overview', icon: LayoutDashboard },
  { id: 'calendar', label: 'Academic Calendar', icon: Calendar },
  { id: 'schedule', label: 'Weekly Schedule', icon: Clock },
  { id: 'accounts', label: 'User Accounts', icon: ShieldCheck },
  { id: 'courses', label: 'Subjects & Classes', icon: Layers },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'teachers', label: 'Teachers', icon: GraduationCap },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'grades', label: 'Marks & Grades', icon: BookOpen },
  { id: 'announcements', label: 'School Notices', icon: Megaphone },
  { id: 'fees', label: 'School Fees', icon: CreditCard },
  { id: 'profiles', label: 'My Profile', icon: UserCheck },
];

export default function App() {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [db, setDb] = useState<SchoolDatabase | null>(null);
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [selectedProfileTarget, setSelectedProfileTarget] = useState<{
    role: ActorRole;
    id: string;
  } | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [attendanceDate, setAttendanceDate] = useState(SCHOOL_TODAY_ISO);
  const { mode: calendarMode, toggleMode: toggleCalendarMode } = useCalendar();
  const todayIso = getTodayIso();
  const [toastError, setToastError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const showError = useCallback((err: unknown) => {
    const message = err instanceof Error ? err.message : 'Operation failed.';
    setToastError(message);
    window.setTimeout(() => setToastError(null), 4000);
  }, []);

  const checkBootstrapStatus = useCallback(async () => {
    try {
      const data = await apiFetch<{ needsBootstrap: boolean }>('/api/auth/status');
      setNeedsBootstrap(Boolean(data.needsBootstrap));
    } catch {
      setNeedsBootstrap(false);
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void checkBootstrapStatus();
  }, [checkBootstrapStatus]);

  const refreshSchoolData = useCallback(
    async (user: UserAccount) => {
      const schoolRes = await apiFetch<{ school: SchoolDatabase }>('/api/school');
      setDb(schoolRes.school);

      if (user.role === 'super_admin' || user.role === 'secretary') {
        const accRes = await apiFetch<{ accounts: UserAccount[] }>('/api/accounts');
        setAccounts(accRes.accounts);
      } else {
        setAccounts([]);
      }
    },
    []
  );

  const handleAuthenticated = async (user: UserAccount) => {
    setCurrentUser(user);
    setNeedsBootstrap(false);
    setActiveSection('overview');
    setSelectedProfileTarget(null);
    try {
      await refreshSchoolData(user);
    } catch (err) {
      showError(err);
    }
  };

  const handleSignOut = async () => {
    setSessionToken(null);
    setCurrentUser(null);
    setDb(null);
    setAccounts([]);
    setSelectedProfileTarget(null);
    setNotificationsOpen(false);
    setMobileMenuOpen(false);
    try {
      await logOutFirebase();
    } catch {
      // Ignore if signed in with password only
    }
    void checkBootstrapStatus();
  };

  if (checkingStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6FAF8] dark:bg-[#131B19]">
        <div className="flex items-center gap-3 text-sm font-medium text-emerald-800 dark:text-emerald-400">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          Loading Don Bosco Portal...
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        needsBootstrap={needsBootstrap}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (!db) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6FAF8] dark:bg-[#131B19]">
        <div className="flex items-center gap-3 text-sm font-medium text-emerald-800 dark:text-emerald-400">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          Loading school records...
        </div>
      </div>
    );
  }

  const perms = ROLE_PERMISSIONS[currentUser.role];
  const visibleNavItems = NAV_ITEMS.filter((item) =>
    perms.navSections.includes(item.id)
  ).map((item) => {
    if (item.id === 'accounts' && currentUser.role === 'secretary') {
      return { ...item, label: 'Student & Parent Accounts' };
    }
    if (
      item.id === 'courses' &&
      (currentUser.role === 'teacher' || currentUser.role === 'student')
    ) {
      return { ...item, label: 'My Subjects & Classes' };
    }
    if (
      item.id === 'schedule' &&
      (currentUser.role === 'student' || currentUser.role === 'teacher')
    ) {
      return { ...item, label: 'My Weekly Schedule' };
    }
    return item;
  });

  const activeNavItem =
    visibleNavItems.find((n) => n.id === activeSection) ?? visibleNavItems[0];

  const handleOpenProfile = (role: ActorRole, id: string) => {
    setSelectedProfileTarget({ role, id });
    setActiveSection('profiles');
    setMobileMenuOpen(false);
  };

  const handleSelectNav = (section: NavSection) => {
    if (section === 'profiles') {
      setSelectedProfileTarget(null);
    }
    setActiveSection(section);
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
  };

  // Account management handlers
  const handleCreateAccount = async (payload: {
    fullName: string;
    email: string;
    password: string;
    role: ActorRole;
    phone: string;
    title?: string;
    office?: string;
    linkedEntityId?: string;
    createRecord?: boolean;
    gradeLevel?: string;
    section?: string;
    stream?: '' | 'Natural Science' | 'Social Science';
    department?: string;
    relationship?: string;
    childStudentId?: string;
  }) => {
    await apiFetch('/api/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshSchoolData(currentUser);
  };

  const handleUpdateAccount = async (id: string, payload: UpdateAccountPayload) => {
    const res = await apiFetch<{ account?: UserAccount }>(`/api/accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (id === currentUser.id && res.account) {
      setCurrentUser(res.account);
      await refreshSchoolData(res.account);
      return;
    }
    await refreshSchoolData(currentUser);
  };

  const handleDeleteAccount = async (id: string) => {
    await apiFetch(`/api/accounts/${id}`, { method: 'DELETE' });
    await refreshSchoolData(currentUser);
  };

  // Profile handlers
  const handleUpdateMyProfile = async (payload: {
    title?: string;
    phone?: string;
    office?: string;
    bio?: string;
    avatarUrl?: string;
  }) => {
    const res = await apiFetch<{ user: UserAccount }>('/api/profile/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setCurrentUser(res.user);
    await refreshSchoolData(res.user);
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    const res = await apiFetch<{ user: UserAccount }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setCurrentUser(res.user);
  };

  // Domain action handlers (server-enforced + DB persisted)
  const handleAddStudent = async (
    studentData: Omit<Student, 'id'> & {
      password: string;
      parentEmail?: string;
      parentPassword?: string;
    }
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      await apiFetch('/api/students', {
        method: 'POST',
        body: JSON.stringify(studentData),
      });
      await refreshSchoolData(currentUser);
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not enroll student.';
      showError(err);
      return { ok: false, error: message };
    }
  };

  const handleUpdateStudent = async (
    id: string,
    payload: {
      studentCode?: string;
      fullName: string;
      email: string;
      gradeLevel: string;
      section: string;
      stream?: '' | 'Natural Science' | 'Social Science';
      guardianName: string;
      guardianPhone: string;
      gpa: number;
      status: StudentStatus;
      newPassword?: string;
    }
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!perms.canManageStudents) return { ok: false, error: 'Not permitted.' };
    try {
      await apiFetch(`/api/students/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await refreshSchoolData(currentUser);
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update student.';
      showError(err);
      return { ok: false, error: message };
    }
  };

  const handleUpdateStudentStatus = async (id: string, status: StudentStatus) => {
    if (!perms.canManageStudents) return;
    try {
      await apiFetch(`/api/students/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    if (!perms.canDeleteStudents) return;
    try {
      await apiFetch(`/api/students/${id}`, { method: 'DELETE' });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleAddTeacher = async (
    teacherData: Omit<Teacher, 'id'> & { password?: string }
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!perms.canManageTeachers) return { ok: false, error: 'Not permitted.' };
    try {
      await apiFetch('/api/teachers', {
        method: 'POST',
        body: JSON.stringify(teacherData),
      });
      await refreshSchoolData(currentUser);
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not add teacher.';
      showError(err);
      return { ok: false, error: message };
    }
  };

  const handleAddCourse = async (courseData: Omit<SchoolClass, 'id'>) => {
    if (!perms.canManageClasses) return;
    try {
      await apiFetch('/api/classes', {
        method: 'POST',
        body: JSON.stringify(courseData),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleAddCoursesBulk = async (
    items: Array<Omit<SchoolClass, 'id'>>
  ): Promise<
    | { ok: true; createdCount: number; skipped: Array<{ code: string; reason: string }> }
    | { ok: false; error: string }
  > => {
    if (!perms.canManageClasses) return { ok: false, error: 'Not permitted.' };
    try {
      const res = await apiFetch<{
        createdCount: number;
        skipped: Array<{ code: string; reason: string }>;
      }>('/api/classes/bulk', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      await refreshSchoolData(currentUser);
      return { ok: true, createdCount: res.createdCount, skipped: res.skipped ?? [] };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not add subject to selected classes.';
      showError(err);
      return { ok: false, error: message };
    }
  };

  const handleUpdateCourseProgress = async (id: string, progress: number) => {
    if (!perms.canManageClasses && currentUser.role !== 'teacher') return;
    setDb((prev) =>
      prev
        ? {
            ...prev,
            classes: prev.classes.map((c) => (c.id === id ? { ...c, progress } : c)),
          }
        : prev
    );
    try {
      await apiFetch(`/api/classes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ progress }),
      });
    } catch (err) {
      showError(err);
      await refreshSchoolData(currentUser);
    }
  };

  const handleUpdateCourse = async (id: string, updated: Partial<SchoolClass>) => {
    if (!perms.canManageClasses) return;
    try {
      await apiFetch(`/api/classes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updated),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleDeleteCourse = async (id: string) => {
    if (!perms.canDeleteClasses) return;
    try {
      await apiFetch(`/api/classes/${id}`, { method: 'DELETE' });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveWeeklySlot = async (
    payload: {
      classId: string;
      teacherId: string;
      dayOfWeek: ScheduleDay;
      periodNumber: number;
      startTime: string;
      endTime: string;
      room: string;
    },
    editingId?: string | null
  ): Promise<boolean> => {
    if (!perms.canManageWeeklySchedule) return false;
    try {
      if (editingId) {
        await apiFetch(`/api/weekly-schedule/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/weekly-schedule', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleDeleteWeeklySlot = async (id: string): Promise<boolean> => {
    if (!perms.canManageWeeklySchedule) return false;
    try {
      await apiFetch(`/api/weekly-schedule/${id}`, { method: 'DELETE' });
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleAutoAssignWeeklySchedule = async (options: {
    periodsPerClass: number;
    onlyUnscheduled: boolean;
    autoAssignTeachers: boolean;
  }): Promise<{
    createdCount: number;
    updatedTeachersCount: number;
    scheduledClassesCount: number;
    skippedClasses: Array<{ code: string; name: string; reason: string }>;
  } | null> => {
    if (!perms.canManageWeeklySchedule) return null;
    try {
      const result = await apiFetch<{
        createdCount: number;
        updatedTeachersCount: number;
        scheduledClassesCount: number;
        skippedClasses: Array<{ code: string; name: string; reason: string }>;
      }>('/api/weekly-schedule/auto-assign', {
        method: 'POST',
        body: JSON.stringify(options),
      });
      await refreshSchoolData(currentUser);
      return result;
    } catch (err) {
      showError(err);
      return null;
    }
  };

  const handleSetAttendance = async (
    studentId: string,
    classCode: string,
    date: string,
    status: AttendanceStatus
  ) => {
    if (!perms.canMarkAttendance) return;
    try {
      await apiFetch('/api/attendance', {
        method: 'PUT',
        body: JSON.stringify({ studentId, classCode, date, status }),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleUpdateGrade = async (
    id: string,
    field: 'midterm' | 'finalExam' | 'coursework',
    value: number
  ) => {
    if (!perms.canEditGrades) return;
    setDb((prev) =>
      prev
        ? {
            ...prev,
            grades: prev.grades.map((g) => (g.id === id ? { ...g, [field]: value } : g)),
          }
        : prev
    );
    try {
      await apiFetch(`/api/grades/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ field, value }),
      });
    } catch (err) {
      showError(err);
      await refreshSchoolData(currentUser);
    }
  };

  const handleAddGrade = async (payload: {
    studentId: string;
    subject: string;
    term: string;
    midterm: number;
    finalExam: number;
    coursework: number;
  }): Promise<boolean> => {
    if (!perms.canEditGrades) return false;
    try {
      await apiFetch('/api/grades', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleMarkPaid = async (id: string) => {
    if (!perms.canManageFees) return;
    try {
      await apiFetch(`/api/fees/${id}/pay`, { method: 'PATCH' });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveAcademicYear = async (payload: {
    academicYear: string;
    yearStartDate: string;
    yearEndDate: string;
    sem1StartDate: string;
    sem1EndDate: string;
    sem2StartDate: string;
    sem2EndDate: string;
    notes: string;
    isActive: boolean;
  }): Promise<boolean> => {
    if (!perms.canManageAcademicYears) return false;
    try {
      await apiFetch('/api/academic-years', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleActivateAcademicYear = async (id: string): Promise<boolean> => {
    if (!perms.canManageAcademicYears) return false;
    try {
      await apiFetch(`/api/academic-years/${id}/activate`, {
        method: 'PATCH',
      });
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleSaveFeeSchedule = async (payload: {
    academicYearId: string;
    gradeLevel: string;
    semester: string;
    semesterAmount: number;
  }): Promise<boolean> => {
    if (!perms.canSetFeeSchedules) return false;
    try {
      await apiFetch('/api/fee-schedules', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleDecideFeeSchedule = async (
    id: string,
    decision: 'Approved' | 'Rejected',
    note: string
  ): Promise<boolean> => {
    if (!perms.canApproveFeeSchedules) return false;
    try {
      await apiFetch(`/api/fee-schedules/${id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, note }),
      });
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleGenerateInvoices = async (payload: {
    scheduleId: string;
    paymentPlan: FeePaymentPlan;
    studentId?: string;
    applyToGrade?: boolean;
    dueDate: string;
  }): Promise<boolean> => {
    if (!perms.canManageFees && currentUser.role !== 'student') return false;
    try {
      await apiFetch('/api/fees/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshSchoolData(currentUser);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleAddAnnouncement = async (annData: Omit<Announcement, 'id'>) => {
    if (!perms.canPostAnnouncements) return;
    try {
      await apiFetch('/api/announcements', {
        method: 'POST',
        body: JSON.stringify(annData),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!perms.canDeleteAnnouncements) return;
    try {
      await apiFetch(`/api/announcements/${id}`, { method: 'DELETE' });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleToggleHolidaySync = async (enabled: boolean) => {
    if (!perms.canManageHolidays) return;
    try {
      await apiFetch('/api/holidays/settings', {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleToggleAutoExcuse = async (autoMarkExcused: boolean) => {
    if (!perms.canManageHolidays) return;
    try {
      await apiFetch('/api/holidays/settings', {
        method: 'PATCH',
        body: JSON.stringify({ autoMarkExcused }),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleToggleHolidayItem = async (holidayId: string) => {
    if (!perms.canManageHolidays) return;
    try {
      await apiFetch(`/api/holidays/${holidayId}`, { method: 'PATCH' });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleUpdateHolidayRestDays = async (
    holidayId: string,
    restDaysBefore: number,
    restDaysAfter: number
  ) => {
    if (!perms.canManageHolidays) return;
    try {
      await apiFetch(`/api/holidays/${holidayId}`, {
        method: 'PATCH',
        body: JSON.stringify({ restDaysBefore, restDaysAfter }),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleSyncHolidaysNow = async () => {
    if (!perms.canManageHolidays) return;
    try {
      await apiFetch('/api/holidays/sync', { method: 'POST' });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleApplyHolidayExcused = async (date: string, holidayName: string) => {
    if (!perms.canMarkAttendance) return;
    try {
      await apiFetch('/api/attendance/holiday-excuse', {
        method: 'POST',
        body: JSON.stringify({ date, holidayName }),
      });
      await refreshSchoolData(currentUser);
    } catch (err) {
      showError(err);
    }
  };

  const handleInspectHolidayInAttendance = (date: string) => {
    setAttendanceDate(date);
    setActiveSection('attendance');
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
  };

  const renderSidebarNav = () => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3.5 py-5">
      <nav className="space-y-1">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'text-emerald-50/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-6 space-y-2 border-t border-white/15 pt-4">
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-emerald-100 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-slate-900 dark:bg-[#131B19] dark:text-[#E6ECE9] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#064E3B] text-white dark:border-r dark:border-[#2B3B36] dark:bg-[#0D261F] lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/15 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white font-display text-sm font-bold text-emerald-800 shadow-xs">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="truncate font-display text-base font-bold tracking-tight text-white">
              Don Bosco
            </div>
            <div className="truncate text-[11px] font-medium text-emerald-100/80">
              High School &amp; Prep
            </div>
          </div>
        </div>
        {renderSidebarNav()}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-[#064E3B] text-white dark:bg-[#0D261F]">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/15 px-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-800">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="truncate font-display text-base font-bold tracking-tight text-white">
                    Don Bosco
                  </div>
                  <div className="truncate text-[11px] font-medium text-emerald-100/80">
                    High School &amp; Prep
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-emerald-100 bg-white/95 px-6 py-3.5 backdrop-blur-sm dark:border-[#2B3B36] dark:bg-[#1B2623]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-emerald-50 dark:text-[#B5C6BF] dark:hover:bg-[#23302C] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              {activeSection === 'overview' ? (
                <>
                  <h1 className="truncate font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    Welcome back, {currentUser.fullName}
                  </h1>
                  <p className="truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                    Don Bosco High School &amp; Preparatory · {perms.label}
                    {(() => {
                      const activeYr = db.academicYears.find((ay) => ay.isActive);
                      return activeYr ? ` · ${activeYr.academicYear}` : '';
                    })()}{' '}
                    ·{' '}
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {calendarMode === 'EC'
                        ? formatEthiopianDate(todayIso)
                        : todayIso}
                    </span>
                  </p>
                </>
              ) : (
                <div className="flex items-center gap-2 truncate text-sm text-slate-500 dark:text-[#8FA49C]">
                  <button
                    type="button"
                    onClick={() => handleSelectNav('overview')}
                    className="font-medium text-slate-900 hover:text-emerald-700 dark:text-[#E6ECE9] dark:hover:text-emerald-400"
                  >
                    Don Bosco
                  </button>
                  <span aria-hidden="true">/</span>
                  <span className="truncate font-medium text-slate-700 dark:text-[#D5E0DC]">
                    {activeNavItem.label}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="View school announcements"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200/80 bg-white text-slate-600 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#23302C] dark:text-[#B5C6BF] dark:hover:bg-[#2B3B36]"
              >
                <Bell className="h-4 w-4" />
                {db.announcements.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 font-mono text-[10px] font-semibold text-white">
                    {db.announcements.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-[#2B3B36]">
                    <span className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                      Recent Notices
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectNav('announcements')}
                      className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
                    >
                      View all
                    </button>
                  </div>
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-[#2B3B36]">
                    {db.announcements.slice(0, 3).map((ann) => (
                      <button
                        key={ann.id}
                        type="button"
                        onClick={() => handleSelectNav('announcements')}
                        className="w-full py-2.5 text-left transition-opacity hover:opacity-80"
                      >
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-[#E6ECE9]">
                          {ann.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                          {ann.audience} · {ann.date}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleCalendarMode}
              title={
                calendarMode === 'EC'
                  ? 'Showing Ethiopian Calendar (E.C.) — click for Gregorian (G.C.)'
                  : 'Showing Gregorian Calendar (G.C.) — click for Ethiopian (E.C.)'
              }
              aria-label="Switch calendar between Ethiopian and Gregorian"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-white px-2.5 font-mono text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#23302C] dark:text-emerald-300 dark:hover:bg-[#2B3B36] whitespace-nowrap shrink-0"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{calendarMode === 'EC' ? 'E.C.' : 'G.C.'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200/80 bg-white text-slate-600 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#23302C] dark:text-[#B5C6BF] dark:hover:bg-[#2B3B36]"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('profiles')}
              title="Open my profile"
              className="flex items-center gap-2.5 rounded-xl border border-transparent px-2 py-1 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/70 dark:hover:border-[#344640] dark:hover:bg-[#23302C]"
            >
              <Avatar
                src={currentUser.avatarUrl}
                name={currentUser.fullName}
                className="h-9 w-9 rounded-xl bg-emerald-700 text-xs font-semibold text-white"
              />
              <div className="hidden leading-tight sm:block">
                <div className="text-xs font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {currentUser.fullName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                  {perms.shortLabel}
                </div>
              </div>
            </button>

            {perms.canManageStudents && (
              <button
                type="button"
                onClick={() => {
                  setActiveSection('students');
                  setEnrollModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Student
              </button>
            )}
          </div>
        </header>

        {toastError && (
          <div className="mx-auto mt-4 w-full max-w-7xl px-6 lg:px-8">
            <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <span>{toastError}</span>
              <button type="button" onClick={() => setToastError(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-6 lg:p-8">
          {activeSection === 'overview' && (
            <OverviewView
              db={db}
              allowedSections={perms.navSections}
              canManageHolidays={perms.canManageHolidays}
              canMarkAttendance={perms.canMarkAttendance}
              onNavigate={(sec) => {
                if (perms.navSections.includes(sec)) handleSelectNav(sec);
              }}
              onToggleHolidaySync={handleToggleHolidaySync}
              onSyncHolidaysNow={handleSyncHolidaysNow}
              onToggleHolidayItem={handleToggleHolidayItem}
              onInspectHolidayInAttendance={handleInspectHolidayInAttendance}
            />
          )}

          {activeSection === 'accounts' && perms.canCreateRoles.length > 0 && (
            <AccountsView
              currentUser={currentUser}
              accounts={accounts}
              students={db.students}
              teachers={db.teachers}
              parents={db.parents}
              onCreateAccount={handleCreateAccount}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
            />
          )}

          {activeSection === 'courses' && (
            <CoursesView
              classes={db.classes}
              teachers={db.teachers}
              userRole={currentUser.role}
              studentClassLabel={
                currentUser.role === 'student' && db.students[0]
                  ? `${db.students[0].gradeLevel} · ${db.students[0].section}`
                  : undefined
              }
              canManageClasses={perms.canManageClasses}
              canDeleteClasses={perms.canDeleteClasses}
              canUpdateProgress={perms.canManageClasses || currentUser.role === 'teacher'}
              canViewTeacherProfiles={perms.navSections.includes('teachers')}
              onAddCourse={handleAddCourse}
              onAddCoursesBulk={handleAddCoursesBulk}
              onUpdateProgress={handleUpdateCourseProgress}
              onUpdateCourse={handleUpdateCourse}
              onDeleteCourse={handleDeleteCourse}
              onOpenTeacherProfile={(teacherId) => handleOpenProfile('teacher', teacherId)}
              onOpenWeeklySchedule={() => handleSelectNav('schedule')}
            />
          )}

          {activeSection === 'students' && (
            <StudentsView
              students={db.students}
              grades={db.grades}
              fees={db.fees}
              attendance={db.attendance}
              canManageStudents={perms.canManageStudents}
              canDeleteStudents={perms.canDeleteStudents}
              onAddStudent={handleAddStudent}
              onUpdateStudent={handleUpdateStudent}
              onUpdateStatus={handleUpdateStudentStatus}
              onDeleteStudent={handleDeleteStudent}
              onOpenProfile={handleOpenProfile}
              isModalOpen={enrollModalOpen}
              onSetModalOpen={setEnrollModalOpen}
            />
          )}

          {activeSection === 'teachers' && (
            <TeachersView
              teachers={db.teachers}
              classes={db.classes}
              userRole={currentUser.role}
              canManageTeachers={perms.canManageTeachers}
              onAddTeacher={handleAddTeacher}
              onOpenProfile={handleOpenProfile}
            />
          )}

          {activeSection === 'attendance' && (
            <AttendanceView
              students={db.students}
              classes={db.classes}
              attendance={db.attendance}
              selectedDate={attendanceDate}
              onChangeDate={setAttendanceDate}
              holidaySync={db.holidaySync}
              canMarkAttendance={perms.canMarkAttendance}
              canManageHolidays={perms.canManageHolidays}
              onToggleHolidaySync={handleToggleHolidaySync}
              onToggleAutoExcuse={handleToggleAutoExcuse}
              onToggleHolidayItem={handleToggleHolidayItem}
              onSyncHolidaysNow={handleSyncHolidaysNow}
              onApplyHolidayExcused={handleApplyHolidayExcused}
              onSetAttendance={handleSetAttendance}
            />
          )}

          {activeSection === 'grades' && (
            <GradesView
              students={db.students}
              classes={db.classes}
              grades={db.grades}
              canEditGrades={perms.canEditGrades}
              onUpdateGrade={handleUpdateGrade}
              onAddGrade={handleAddGrade}
            />
          )}

          {activeSection === 'announcements' && (
            <AnnouncementsView
              announcements={db.announcements}
              authorName={currentUser.fullName}
              canPostAnnouncements={perms.canPostAnnouncements}
              canDeleteAnnouncements={perms.canDeleteAnnouncements}
              onAddAnnouncement={handleAddAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
            />
          )}

          {activeSection === 'schedule' && (
            <WeeklyScheduleView
              classes={db.classes}
              teachers={db.teachers}
              classSchedules={db.classSchedules}
              academicYears={db.academicYears}
              userRole={currentUser.role}
              studentClassLabel={
                currentUser.role === 'student' && db.students[0]
                  ? `${db.students[0].gradeLevel} · ${db.students[0].section}`
                  : undefined
              }
              canManageWeeklySchedule={perms.canManageWeeklySchedule}
              onSaveSlot={handleSaveWeeklySlot}
              onDeleteSlot={handleDeleteWeeklySlot}
              onAutoAssign={handleAutoAssignWeeklySchedule}
            />
          )}

          {activeSection === 'calendar' && (
            <AcademicCalendarView
              academicYears={db.academicYears}
              holidaySync={db.holidaySync}
              canManageAcademicYears={perms.canManageAcademicYears}
              canManageHolidays={perms.canManageHolidays}
              onSaveAcademicYear={handleSaveAcademicYear}
              onActivateAcademicYear={handleActivateAcademicYear}
              onToggleHolidaySync={handleToggleHolidaySync}
              onToggleHolidayItem={handleToggleHolidayItem}
              onUpdateHolidayRestDays={handleUpdateHolidayRestDays}
              onSyncHolidaysNow={handleSyncHolidaysNow}
            />
          )}

          {activeSection === 'fees' && (
            <FeesView
              students={db.students}
              academicYears={db.academicYears}
              feeSchedules={db.feeSchedules}
              fees={db.fees}
              userRole={currentUser.role}
              canSetFeeSchedules={perms.canSetFeeSchedules}
              canApproveFeeSchedules={perms.canApproveFeeSchedules}
              canManageFees={perms.canManageFees}
              onSaveSchedule={handleSaveFeeSchedule}
              onNavigateToCalendar={() => handleSelectNav('calendar')}
              onDecideSchedule={handleDecideFeeSchedule}
              onGenerateInvoices={handleGenerateInvoices}
              onMarkPaid={handleMarkPaid}
              isDark={isDark}
            />
          )}

          {activeSection === 'profiles' && (
            <ProfilesView
              currentUser={currentUser}
              db={db}
              selectedTarget={selectedProfileTarget}
              onBackToMe={() => setSelectedProfileTarget(null)}
              onUpdateMyProfile={handleUpdateMyProfile}
              onChangePassword={handleChangePassword}
            />
          )}
        </main>
      </div>
    </div>
  );
}
