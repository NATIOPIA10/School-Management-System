import React from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  Calculator,
  Code2,
  CreditCard,
  FlaskConical,
  Megaphone,
  Users,
} from 'lucide-react';
import { NavSection, SchoolDatabase, SubjectColor } from '../types/school';

interface OverviewViewProps {
  db: SchoolDatabase;
  onNavigate: (section: NavSection) => void;
}

const SUBJECT_STYLES: Record<
  SubjectColor,
  { solidIcon: string; softIcon: string; bar: string }
> = {
  blue: {
    solidIcon: 'bg-emerald-700 text-white',
    softIcon: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400',
    bar: 'bg-emerald-700 dark:bg-emerald-500',
  },
  emerald: {
    solidIcon: 'bg-emerald-600 text-white',
    softIcon: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    bar: 'bg-emerald-600 dark:bg-emerald-400',
  },
  violet: {
    solidIcon: 'bg-teal-700 text-white',
    softIcon: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400',
    bar: 'bg-teal-700 dark:bg-teal-500',
  },
  amber: {
    solidIcon: 'bg-emerald-800 text-white',
    softIcon: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    bar: 'bg-emerald-800 dark:bg-emerald-500',
  },
};

function getSubjectIcon(color: SubjectColor) {
  switch (color) {
    case 'blue':
      return Calculator;
    case 'emerald':
      return FlaskConical;
    case 'violet':
      return BookOpen;
    case 'amber':
      return Code2;
  }
}

export const OverviewView: React.FC<OverviewViewProps> = ({ db, onNavigate }) => {
  const avgAttendance =
    db.students.length > 0
      ? db.students.reduce((sum, s) => sum + s.attendanceRate, 0) / db.students.length
      : 0;

  const avgScore =
    db.grades.length > 0
      ? db.grades.reduce(
          (sum, g) => sum + g.midterm * 0.3 + g.finalExam * 0.4 + g.coursework * 0.3,
          0
        ) / db.grades.length
      : 0;

  const pendingInvoices = db.fees.filter((f) => f.status !== 'Paid').length;

  const teacherMap = new Map(db.teachers.map((t) => [t.id, t]));

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Green & White Academic KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-5 text-left transition-colors hover:border-emerald-300 dark:border-emerald-900/50 dark:bg-slate-900"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {db.students.length}
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Students Enrolled
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-emerald-700 group-hover:underline dark:text-emerald-400">
            View roster
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-[#EEF9F3] p-5 text-left transition-colors hover:border-emerald-300 dark:border-emerald-900/50 dark:bg-emerald-950/30"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {avgAttendance.toFixed(1)}%
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Daily Attendance
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-emerald-800 group-hover:underline dark:text-emerald-400">
            Open register
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fees')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-5 text-left transition-colors hover:border-emerald-300 dark:border-emerald-900/50 dark:bg-slate-900"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {pendingInvoices}
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Tuition Invoices Due
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-teal-700 group-hover:underline dark:text-teal-400">
            Review ledger
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('grades')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-[#EEF9F3] p-5 text-left transition-colors hover:border-emerald-300 dark:border-emerald-900/50 dark:bg-emerald-950/30"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white shadow-xs">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {Math.round(avgScore)}%
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Average Term Score
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-emerald-800 group-hover:underline dark:text-emerald-400">
            View gradebook
          </div>
        </button>
      </div>

      {/* Row 2: 2-Column Main Dashboard Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Active Courses & Curriculum Progress */}
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Courses
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap shrink-0"
            >
              View all
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {db.classes.slice(0, 4).map((course) => {
              const style = SUBJECT_STYLES[course.color];
              const Icon = getSubjectIcon(course.color);

              return (
                <div
                  key={course.id}
                  onClick={() => onNavigate('courses')}
                  className="flex cursor-pointer items-center gap-4 py-4 first:pt-4 last:pb-0 transition-opacity hover:opacity-85"
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.solidIcon}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {course.name}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {course.gradeLevel}
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-emerald-50 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${style.bar}`}
                          style={{ width: `${course.progress}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                        {course.progress}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Column: Stacked Today's Class Schedule + Recent Announcements */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Today's Class Schedule */}
          <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Today&apos;s Class Schedule
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap shrink-0"
              >
                View all
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.classes.slice(0, 3).map((cls) => {
                const style = SUBJECT_STYLES[cls.color];
                const Icon = getSubjectIcon(cls.color);
                const teacher = teacherMap.get(cls.teacherId);

                return (
                  <div
                    key={cls.id}
                    className="flex flex-col gap-3 py-4 first:pt-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.softIcon}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {cls.name}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {cls.topic} · {teacher?.fullName ?? 'Faculty'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span className="font-mono tabular-nums">{cls.timeSlot}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('attendance')}
                        className="rounded-lg border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-600 hover:border-emerald-600 hover:text-white dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400 dark:hover:border-emerald-500 whitespace-nowrap shrink-0"
                      >
                        Register
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Announcements */}
          <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Announcements
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('announcements')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap shrink-0"
              >
                View all
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.announcements.slice(0, 2).map((ann) => (
                <div
                  key={ann.id}
                  onClick={() => onNavigate('announcements')}
                  className="flex cursor-pointer flex-col gap-2 py-4 first:pt-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                      <Megaphone className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {ann.title}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                        {ann.message}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                    {ann.date}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
