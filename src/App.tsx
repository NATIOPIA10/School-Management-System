import { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CreditCard,
  Database,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AttendanceView } from './components/AttendanceView';
import { FeesView } from './components/FeesView';
import { GradesView } from './components/GradesView';
import { LaragonSyncView } from './components/LaragonSyncView';
import { OverviewView } from './components/OverviewView';
import { StudentsView } from './components/StudentsView';
import { TeachersView } from './components/TeachersView';
import {
  loadSchoolDatabase,
  resetSchoolDatabase,
  saveSchoolDatabase,
} from './data/initialSchoolData';
import {
  AttendanceStatus,
  FeeInvoice,
  NavSection,
  SchoolDatabase,
  Student,
  StudentStatus,
  Teacher,
} from './types/school';

const NAV_GROUPS: Array<{
  groupLabel: string;
  items: Array<{
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
  }>;
}> = [
  {
    groupLabel: 'Academics',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'students', label: 'Students', icon: Users },
      { id: 'teachers', label: 'Faculty', icon: GraduationCap },
      { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
      { id: 'grades', label: 'Gradebook', icon: BookOpen },
    ],
  },
  {
    groupLabel: 'Administration',
    items: [
      { id: 'fees', label: 'Tuition & Fees', icon: CreditCard },
      { id: 'laragon', label: 'Laragon & Git', icon: Database },
    ],
  },
];

export default function App() {
  const [db, setDb] = useState<SchoolDatabase>(() => loadSchoolDatabase());
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [isDark, setIsDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);

  useEffect(() => {
    saveSchoolDatabase(db);
  }, [db]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const allItems = NAV_GROUPS.flatMap((g) => g.items);
  const activeNavItem = allItems.find((n) => n.id === activeSection) ?? allItems[0];

  const handleAddStudent = (studentData: Omit<Student, 'id'>) => {
    const newStudent: Student = {
      ...studentData,
      id: `stu-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      students: [newStudent, ...prev.students],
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

  const handleResetData = () => {
    setDb(resetSchoolDatabase());
  };

  const handleSelectNav = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const renderSidebarNav = () => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4">
      <div className="space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.groupLabel}>
            <div className="px-3 pb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
              {group.groupLabel}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-display text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            EV
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              Dr. Elena Vance
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Academic Registrar
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetData}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Sample Data
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-slate-200 px-6 dark:border-slate-800">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 font-display text-xs font-bold text-white">
            A
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Acadex
          </span>
        </div>
        {renderSidebarNav()}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-6 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 font-display text-xs font-bold text-white">
                  A
                </div>
                <span className="font-display text-lg font-bold tracking-tight">
                  Acadex
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-8 border-b border-slate-200 bg-white/95 px-6 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 truncate text-sm text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-900 dark:text-slate-100">
                Acadex
              </span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{activeNavItem.label}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden text-xs text-slate-400 sm:inline">Fall 2026</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('students');
                setEnrollModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Enroll Student
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-6 lg:p-8">
          {activeSection === 'overview' && (
            <OverviewView
              db={db}
              onNavigate={setActiveSection}
              onOpenEnrollModal={() => {
                setActiveSection('students');
                setEnrollModalOpen(true);
              }}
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
              isModalOpen={enrollModalOpen}
              onSetModalOpen={setEnrollModalOpen}
            />
          )}

          {activeSection === 'teachers' && (
            <TeachersView
              teachers={db.teachers}
              classes={db.classes}
              onAddTeacher={handleAddTeacher}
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

          {activeSection === 'fees' && (
            <FeesView
              students={db.students}
              fees={db.fees}
              onMarkPaid={handleMarkPaid}
              onAddInvoice={handleAddInvoice}
            />
          )}

          {activeSection === 'laragon' && <LaragonSyncView db={db} />}
        </main>
      </div>
    </div>
  );
}
