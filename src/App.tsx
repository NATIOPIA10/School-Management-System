import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Layers,
  Megaphone,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AnnouncementsView } from './components/AnnouncementsView';
import { AttendanceView } from './components/AttendanceView';
import { CoursesView } from './components/CoursesView';
import { FeesView } from './components/FeesView';
import { GradesView } from './components/GradesView';
import { OverviewView } from './components/OverviewView';
import { ProfilesView } from './components/ProfilesView';
import { StudentsView } from './components/StudentsView';
import { TeachersView } from './components/TeachersView';
import {
  loadSchoolDatabase,
  resetSchoolDatabase,
  saveSchoolDatabase,
} from './data/initialSchoolData';
import {
  ActiveActorSession,
  ActorRole,
  Announcement,
  AttendanceStatus,
  DirectorProfile,
  FeeInvoice,
  NavSection,
  ParentProfile,
  SchoolClass,
  SchoolDatabase,
  Student,
  StudentStatus,
  Teacher,
} from './types/school';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Home Overview', icon: LayoutDashboard },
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
  const [db, setDb] = useState<SchoolDatabase>(() => loadSchoolDatabase());
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [activeSession, setActiveSession] = useState<ActiveActorSession>({
    role: 'director',
    actorId: 'dir-1',
  });
  const [selectedProfileTarget, setSelectedProfileTarget] = useState<{
    role: ActorRole;
    id: string;
  }>({
    role: 'director',
    id: 'dir-1',
  });
  const [isDark, setIsDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountMenuRole, setAccountMenuRole] = useState<ActorRole>('director');

  useEffect(() => {
    saveSchoolDatabase(db);
  }, [db]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  const signedInActor = (() => {
    if (activeSession.role === 'teacher') {
      const t = db.teachers.find((item) => item.id === activeSession.actorId);
      if (t) return { name: t.fullName, roleLabel: 'Teacher' };
    }
    if (activeSession.role === 'student') {
      const s = db.students.find((item) => item.id === activeSession.actorId);
      if (s) return { name: s.fullName, roleLabel: `Student · ${s.gradeLevel}` };
    }
    if (activeSession.role === 'parent') {
      const p = db.parents.find((item) => item.id === activeSession.actorId);
      if (p) return { name: p.fullName, roleLabel: 'Parent' };
    }
    return { name: db.director.fullName, roleLabel: 'Director · Semester 1' };
  })();

  const signedInInitials = signedInActor.name
    .replace(/^(Dr\.|Prof\.|Ato|W\/ro|W\/t)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleOpenProfile = (role: ActorRole, id: string) => {
    setSelectedProfileTarget({ role, id });
    setActiveSection('profiles');
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  };

  const handleSwitchAccount = (role: ActorRole, actorId: string) => {
    setActiveSession({ role, actorId });
    setSelectedProfileTarget({ role, id: actorId });
    setAccountMenuOpen(false);
  };

  const handleAddStudent = (studentData: Omit<Student, 'id'>) => {
    const newStudentId = `stu-${Date.now()}`;
    const newStudent: Student = {
      ...studentData,
      id: newStudentId,
    };
    const newParent: ParentProfile = {
      id: `par-${Date.now()}`,
      parentCode: `DB-P${101 + db.parents.length}`,
      fullName: studentData.guardianName,
      relationship: 'Guardian',
      email: `${studentData.guardianName.toLowerCase().replace(/[^a-z]+/g, '.')}@ethionet.et`,
      phone: studentData.guardianPhone,
      address: 'Addis Ababa',
      studentIds: [newStudentId],
    };
    setDb((prev) => ({
      ...prev,
      students: [newStudent, ...prev.students],
      parents: [newParent, ...prev.parents],
    }));
  };

  const handleUpdateStudentStatus = (id: string, status: StudentStatus) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, status } : s)),
    }));
  };

  const handleDeleteStudent = (id: string) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
    }));
  };

  const handleUpdateDirector = (updated: DirectorProfile) => {
    setDb((prev) => ({ ...prev, director: updated }));
  };

  const handleUpdateTeacher = (id: string, updated: Partial<Teacher>) => {
    setDb((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === id ? { ...t, ...updated } : t)),
    }));
  };

  const handleUpdateStudent = (id: string, updated: Partial<Student>) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, ...updated } : s)),
    }));
  };

  const handleUpdateParent = (id: string, updated: Partial<ParentProfile>) => {
    setDb((prev) => ({
      ...prev,
      parents: prev.parents.map((p) => (p.id === id ? { ...p, ...updated } : p)),
      students: prev.students.map((s) => {
        const targetParent = prev.parents.find((p) => p.id === id);
        if (targetParent && targetParent.studentIds.includes(s.id)) {
          return {
            ...s,
            guardianName: updated.fullName ?? s.guardianName,
            guardianPhone: updated.phone ?? s.guardianPhone,
          };
        }
        return s;
      }),
    }));
  };

  const handleAddTeacher = (teacherData: Omit<Teacher, 'id'>) => {
    const newTeacher: Teacher = {
      ...teacherData,
      id: `tch-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      teachers: [newTeacher, ...prev.teachers],
    }));
  };

  const handleAddCourse = (courseData: Omit<SchoolClass, 'id'>) => {
    const newCourse: SchoolClass = {
      ...courseData,
      id: `cls-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      classes: [newCourse, ...prev.classes],
    }));
  };

  const handleUpdateCourseProgress = (id: string, progress: number) => {
    setDb((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === id ? { ...c, progress } : c)),
    }));
  };

  const handleUpdateCourse = (id: string, updated: Partial<SchoolClass>) => {
    setDb((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === id ? { ...c, ...updated } : c)),
    }));
  };

  const handleDeleteCourse = (id: string) => {
    setDb((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== id),
    }));
  };

  const handleSetAttendance = (
    studentId: string,
    classCode: string,
    date: string,
    status: AttendanceStatus
  ) => {
    setDb((prev) => {
      const idx = prev.attendance.findIndex(
        (a) => a.studentId === studentId && a.date === date
      );
      if (idx >= 0) {
        const updated = [...prev.attendance];
        updated[idx] = { ...updated[idx], classCode, status };
        return { ...prev, attendance: updated };
      }
      return {
        ...prev,
        attendance: [
          ...prev.attendance,
          {
            id: `att-${Date.now()}`,
            studentId,
            classCode,
            date,
            status,
          },
        ],
      };
    });
  };

  const handleUpdateGrade = (
    id: string,
    field: 'midterm' | 'finalExam' | 'coursework',
    value: number
  ) => {
    setDb((prev) => ({
      ...prev,
      grades: prev.grades.map((g) => (g.id === id ? { ...g, [field]: value } : g)),
    }));
  };

  const handleMarkPaid = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setDb((prev) => ({
      ...prev,
      fees: prev.fees.map((f) =>
        f.id === id ? { ...f, status: 'Paid', paidDate: today } : f
      ),
    }));
  };

  const handleAddInvoice = (invoiceData: Omit<FeeInvoice, 'id'>) => {
    const newInv: FeeInvoice = {
      ...invoiceData,
      id: `fee-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      fees: [newInv, ...prev.fees],
    }));
  };

  const handleAddAnnouncement = (annData: Omit<Announcement, 'id'>) => {
    const newAnn: Announcement = {
      ...annData,
      id: `ann-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      announcements: [newAnn, ...prev.announcements],
    }));
  };

  const handleDeleteAnnouncement = (id: string) => {
    setDb((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
  };

  const handleResetData = () => {
    const fresh = resetSchoolDatabase();
    setDb(fresh);
    setActiveSession({ role: 'director', actorId: fresh.director.id });
    setSelectedProfileTarget({ role: 'director', id: fresh.director.id });
  };

  const handleSelectNav = (section: NavSection) => {
    if (section === 'profiles') {
      setSelectedProfileTarget({
        role: activeSession.role,
        id: activeSession.actorId,
      });
    }
    setActiveSection(section);
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    setAccountMenuOpen(false);
  };

  const renderSidebarNav = () => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3.5 py-5">
      <nav className="space-y-1">
        {NAV_ITEMS.map((item) => {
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
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-6 border-t border-white/15 pt-4">
        <button
          type="button"
          onClick={handleResetData}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Demo Data
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-slate-900 dark:bg-[#131B19] dark:text-[#E6ECE9] lg:flex">
      {/* Deep Forest Green Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#064E3B] text-white dark:border-r dark:border-[#2B3B36] dark:bg-[#0D261F] lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/15 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white font-display text-sm font-bold text-emerald-800 shadow-xs">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="font-display truncate text-base font-bold tracking-tight text-white">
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
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white font-display text-sm font-bold text-emerald-800">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="font-display truncate text-base font-bold tracking-tight text-white">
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
        <header className="sticky top-0 z-30 flex items-center justify-between gap-6 border-b border-emerald-100 bg-white/95 px-6 py-3.5 backdrop-blur-sm dark:border-[#2B3B36] dark:bg-[#1B2623]/95">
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
                  <h1 className="font-display truncate text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    Welcome back, {signedInActor.name}
                  </h1>
                  <p className="truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                    Don Bosco High School &amp; Preparatory · Semester 1 (2019 E.C.)
                  </p>
                </>
              ) : (
                <div className="flex items-center gap-2 truncate text-sm text-slate-500 dark:text-[#8FA49C]">
                  <button
                    type="button"
                    onClick={() => setActiveSection('overview')}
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

          <div className="flex items-center gap-3 shrink-0">
            {/* Announcements Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setNotificationsOpen((prev) => !prev);
                }}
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
                      onClick={() => {
                        setNotificationsOpen(false);
                        setActiveSection('announcements');
                      }}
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
                        onClick={() => {
                          setNotificationsOpen(false);
                          setActiveSection('announcements');
                        }}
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
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light mode' : 'Switch to comfortable dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200/80 bg-white text-slate-600 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#23302C] dark:text-[#B5C6BF] dark:hover:bg-[#2B3B36]"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(false);
                  setAccountMenuRole(activeSession.role);
                  setAccountMenuOpen((prev) => !prev);
                }}
                aria-label="Account menu"
                className="flex items-center gap-2 rounded-xl border border-transparent px-2 py-1 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/70 dark:hover:border-[#344640] dark:hover:bg-[#23302C]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 font-display text-xs font-semibold text-white">
                  {signedInInitials || 'DB'}
                </div>
                <div className="hidden leading-tight sm:block">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    {signedInActor.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    {signedInActor.roleLabel}
                  </div>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#2B3B36]">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-[#E6ECE9]">
                        {signedInActor.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-[#8FA49C]">
                        {signedInActor.roleLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenProfile(activeSession.role, activeSession.actorId)
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                    >
                      My Profile
                    </button>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#8FA49C]">
                      Switch Account
                    </div>
                    <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#131B19]">
                      {(
                        [
                          { id: 'director', label: 'Director' },
                          { id: 'teacher', label: 'Teacher' },
                          { id: 'student', label: 'Student' },
                          { id: 'parent', label: 'Parent' },
                        ] as Array<{ id: ActorRole; label: string }>
                      ).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setAccountMenuRole(r.id)}
                          className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                            accountMenuRole === r.id
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                              : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>

                    <div className="max-h-48 space-y-1 overflow-y-auto">
                      {accountMenuRole === 'director' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSwitchAccount('director', db.director.id)
                          }
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                            activeSession.role === 'director' &&
                            activeSession.actorId === db.director.id
                              ? 'bg-emerald-50 font-semibold text-emerald-900 dark:bg-[#23302C] dark:text-emerald-400'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-[#D5E0DC] dark:hover:bg-[#23302C]/60'
                          }`}
                        >
                          <span className="truncate">{db.director.fullName}</span>
                          <span className="ml-2 font-mono text-[10px] text-slate-400">
                            {db.director.staffCode}
                          </span>
                        </button>
                      )}

                      {accountMenuRole === 'teacher' &&
                        db.teachers.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleSwitchAccount('teacher', t.id)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                              activeSession.role === 'teacher' &&
                              activeSession.actorId === t.id
                                ? 'bg-emerald-50 font-semibold text-emerald-900 dark:bg-[#23302C] dark:text-emerald-400'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-[#D5E0DC] dark:hover:bg-[#23302C]/60'
                            }`}
                          >
                            <span className="truncate">{t.fullName}</span>
                            <span className="ml-2 font-mono text-[10px] text-slate-400">
                              {t.department}
                            </span>
                          </button>
                        ))}

                      {accountMenuRole === 'student' &&
                        db.students.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => handleSwitchAccount('student', s.id)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                              activeSession.role === 'student' &&
                              activeSession.actorId === s.id
                                ? 'bg-emerald-50 font-semibold text-emerald-900 dark:bg-[#23302C] dark:text-emerald-400'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-[#D5E0DC] dark:hover:bg-[#23302C]/60'
                            }`}
                          >
                            <span className="truncate">{s.fullName}</span>
                            <span className="ml-2 font-mono text-[10px] text-slate-400">
                              {s.gradeLevel}
                            </span>
                          </button>
                        ))}

                      {accountMenuRole === 'parent' &&
                        db.parents.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSwitchAccount('parent', p.id)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                              activeSession.role === 'parent' &&
                              activeSession.actorId === p.id
                                ? 'bg-emerald-50 font-semibold text-emerald-900 dark:bg-[#23302C] dark:text-emerald-400'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-[#D5E0DC] dark:hover:bg-[#23302C]/60'
                            }`}
                          >
                            <span className="truncate">{p.fullName}</span>
                            <span className="ml-2 font-mono text-[10px] text-slate-400">
                              {p.relationship}
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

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
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-6 lg:p-8">
          {activeSection === 'overview' && (
            <OverviewView db={db} onNavigate={setActiveSection} />
          )}

          {activeSection === 'courses' && (
            <CoursesView
              classes={db.classes}
              teachers={db.teachers}
              onAddCourse={handleAddCourse}
              onUpdateProgress={handleUpdateCourseProgress}
              onUpdateCourse={handleUpdateCourse}
              onDeleteCourse={handleDeleteCourse}
              onOpenTeacherProfile={(teacherId) => handleOpenProfile('teacher', teacherId)}
            />
          )}

          {activeSection === 'students' && (
            <StudentsView
              students={db.students}
              grades={db.grades}
              fees={db.fees}
              attendance={db.attendance}
              onAddStudent={handleAddStudent}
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
              onAddTeacher={handleAddTeacher}
              onOpenProfile={handleOpenProfile}
            />
          )}

          {activeSection === 'attendance' && (
            <AttendanceView
              students={db.students}
              classes={db.classes}
              attendance={db.attendance}
              onSetAttendance={handleSetAttendance}
            />
          )}

          {activeSection === 'grades' && (
            <GradesView
              students={db.students}
              grades={db.grades}
              onUpdateGrade={handleUpdateGrade}
            />
          )}

          {activeSection === 'announcements' && (
            <AnnouncementsView
              announcements={db.announcements}
              onAddAnnouncement={handleAddAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
            />
          )}

          {activeSection === 'fees' && (
            <FeesView
              students={db.students}
              fees={db.fees}
              onMarkPaid={handleMarkPaid}
              onAddInvoice={handleAddInvoice}
              isDark={isDark}
            />
          )}

          {activeSection === 'profiles' && (
            <ProfilesView
              db={db}
              session={activeSession}
              selectedTarget={selectedProfileTarget}
              onSelectTarget={setSelectedProfileTarget}
              onUpdateDirector={handleUpdateDirector}
              onUpdateTeacher={handleUpdateTeacher}
              onUpdateStudent={handleUpdateStudent}
              onUpdateParent={handleUpdateParent}
            />
          )}
        </main>
      </div>
    </div>
  );
}
