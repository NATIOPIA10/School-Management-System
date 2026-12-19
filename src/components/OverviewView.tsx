import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  CalendarDays,
  Calculator,
  Check,
  Code2,
  CreditCard,
  Download,
  FlaskConical,
  Megaphone,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  downloadHolidaysIcs,
  formatGregorianShort,
  formatRelativeDays,
  getHolidayRestDaysSpan,
  SCHOOL_TODAY_ISO,
  toEthiopianDateLabel,
} from '../data/ethiopianHolidays';
import { NavSection, SchoolDatabase, SubjectColor } from '../types/school';

interface OverviewViewProps {
  db: SchoolDatabase;
  allowedSections: NavSection[];
  canManageHolidays: boolean;
  canMarkAttendance: boolean;
  onNavigate: (section: NavSection) => void;
  onToggleHolidaySync: (enabled: boolean) => void;
  onSyncHolidaysNow: () => void;
  onToggleHolidayItem: (holidayId: string) => void;
  onInspectHolidayInAttendance: (date: string) => void;
}

const SUBJECT_STYLES: Record<
  SubjectColor,
  { solidIcon: string; softIcon: string; bar: string }
> = {
  blue: {
    solidIcon: 'bg-emerald-700 text-white',
    softIcon: 'bg-emerald-50 text-emerald-700 dark:bg-[#23302C] dark:text-emerald-400',
    bar: 'bg-emerald-700 dark:bg-emerald-500',
  },
  emerald: {
    solidIcon: 'bg-emerald-600 text-white',
    softIcon: 'bg-emerald-50 text-emerald-600 dark:bg-[#23302C] dark:text-emerald-400',
    bar: 'bg-emerald-600 dark:bg-emerald-400',
  },
  violet: {
    solidIcon: 'bg-teal-700 text-white',
    softIcon: 'bg-teal-50 text-teal-700 dark:bg-[#23302C] dark:text-teal-400',
    bar: 'bg-teal-700 dark:bg-teal-400',
  },
  amber: {
    solidIcon: 'bg-emerald-800 text-white',
    softIcon: 'bg-emerald-50 text-emerald-800 dark:bg-[#23302C] dark:text-emerald-300',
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

export const OverviewView: React.FC<OverviewViewProps> = ({
  db,
  allowedSections,
  canManageHolidays,
  canMarkAttendance,
  onNavigate,
  onToggleHolidaySync,
  onSyncHolidaysNow,
  onToggleHolidayItem,
  onInspectHolidayInAttendance,
}) => {
  const canOpen = (section: NavSection) => allowedSections.includes(section);
  const [holidayFilter, setHolidayFilter] = useState<'Upcoming' | 'National' | 'Religious' | 'All'>(
    'Upcoming'
  );
  const [justSynced, setJustSynced] = useState(false);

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

  const enabledHolidayCount = db.holidaySync.holidays.filter((h) => h.enabled).length;

  const visibleHolidays = useMemo(() => {
    const sorted = [...db.holidaySync.holidays].sort((a, b) => a.date.localeCompare(b.date));
    if (holidayFilter === 'Upcoming') {
      return sorted.filter((h) => h.date >= SCHOOL_TODAY_ISO);
    }
    if (holidayFilter === 'National' || holidayFilter === 'Religious') {
      return sorted.filter((h) => h.category === holidayFilter);
    }
    return sorted;
  }, [db.holidaySync.holidays, holidayFilter]);

  const handleSyncClick = () => {
    onSyncHolidaysNow();
    setJustSynced(true);
    window.setTimeout(() => setJustSynced(false), 2200);
  };

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Green & White Academic KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-5 text-left transition-colors hover:border-emerald-300 dark:border-[#2B3B36] dark:bg-[#1B2623] dark:hover:border-[#3A5049]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                {db.students.length}
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                Total Students
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-emerald-700 group-hover:underline dark:text-emerald-400">
            {canOpen('students') ? 'Open student list' : 'Linked record(s)'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-[#EEF9F3] p-5 text-left transition-colors hover:border-emerald-300 dark:border-[#2B3B36] dark:bg-[#172621] dark:hover:border-[#3A5049]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                {avgAttendance.toFixed(1)}%
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                Average Attendance
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-emerald-800 group-hover:underline dark:text-emerald-400">
            {canMarkAttendance ? 'Take attendance' : 'View attendance'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fees')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-5 text-left transition-colors hover:border-emerald-300 dark:border-[#2B3B36] dark:bg-[#1B2623] dark:hover:border-[#3A5049]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                {pendingInvoices}
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                Unpaid Fee Bills
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-teal-700 group-hover:underline dark:text-teal-400">
            View school fees
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('grades')}
          className="group flex flex-col justify-between rounded-2xl border border-emerald-100 bg-[#EEF9F3] p-5 text-left transition-colors hover:border-emerald-300 dark:border-[#2B3B36] dark:bg-[#172621] dark:hover:border-[#3A5049]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white shadow-xs">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                {Math.round(avgScore)}%
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                Average Exam Score
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs font-medium text-emerald-800 group-hover:underline dark:text-emerald-400">
            Open marks &amp; grades
          </div>
        </button>
      </div>

      {/* Row 2: 2-Column Main Dashboard Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Active Courses & Curriculum Progress */}
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
              Subjects &amp; Progress
            </h2>
            {canOpen('courses') && (
              <button
                type="button"
                onClick={() => onNavigate('courses')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap shrink-0"
              >
                View all
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
            {db.classes.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-[#8FA49C]">
                No subjects or classes added to the database yet.
              </div>
            ) : (
              db.classes.slice(0, 4).map((course) => {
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
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                        {course.name}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                        {course.gradeLevel}
                      </div>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-emerald-50 dark:bg-[#23302C]">
                          <div
                            className={`h-full rounded-full ${style.bar}`}
                            style={{ width: `${course.progress}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-[#D5E0DC]">
                          {course.progress}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Stacked Today's Class Schedule + Recent Announcements */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Today's Class Schedule */}
          <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Today&apos;s Classes
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap shrink-0"
              >
                View all
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {db.classes.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-[#8FA49C]">
                  No classes scheduled yet.
                </div>
              ) : (
                db.classes.slice(0, 3).map((cls) => {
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
                          <div className="truncate text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                            {cls.name}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                            {cls.topic} · {teacher?.fullName ?? 'Unassigned'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                          <Calendar className="h-3.5 w-3.5 shrink-0" />
                          <span className="font-mono tabular-nums">{cls.timeSlot}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('attendance')}
                          className="rounded-lg border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:border-emerald-600 hover:bg-emerald-600 hover:text-white dark:border-[#344640] dark:bg-[#23302C] dark:text-emerald-400 dark:hover:border-emerald-500 dark:hover:bg-emerald-600 dark:hover:text-white whitespace-nowrap shrink-0"
                        >
                          Attendance
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Latest School Notices */}
          <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Latest School Notices
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('announcements')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap shrink-0"
              >
                View all
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {db.announcements.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-[#8FA49C]">
                  No school notices published yet.
                </div>
              ) : (
                db.announcements.slice(0, 2).map((ann) => (
                  <div
                    key={ann.id}
                    onClick={() => onNavigate('announcements')}
                    className="flex cursor-pointer flex-col gap-2 py-4 first:pt-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-[#23302C] dark:text-emerald-400">
                        <Megaphone className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                          {ann.title}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-[#8FA49C]">
                          {ann.message}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-[#8FA49C] shrink-0">
                      {ann.date}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Row 3: Ethiopian National & Religious Holidays Calendar Sync */}
      <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-[#2B3B36]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-[#23302C] dark:text-emerald-400">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Ethiopian Holidays Calendar &amp; Attendance Sync
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                Today: <span className="font-medium text-slate-700 dark:text-[#D5E0DC]">{toEthiopianDateLabel(SCHOOL_TODAY_ISO)}</span> ·{' '}
                {db.holidaySync.enabled
                  ? `${enabledHolidayCount} holidays synced to Attendance (last synced ${db.holidaySync.lastSyncedAt})`
                  : 'Holiday sync to Attendance is paused'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageHolidays && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleHolidaySync(!db.holidaySync.enabled)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    db.holidaySync.enabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-[#172621] dark:text-emerald-400'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#B5C6BF]'
                  }`}
                >
                  {db.holidaySync.enabled ? 'Auto-Sync: ON' : 'Auto-Sync: OFF'}
                </button>

                <button
                  type="button"
                  onClick={handleSyncClick}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#23302C] dark:text-emerald-400 dark:hover:bg-[#2B3B36] whitespace-nowrap shrink-0"
                >
                  {justSynced ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Synced
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sync Calendar
                    </>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => downloadHolidaysIcs(db.holidaySync.holidays)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export .ICS
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#131B19]">
            {(['Upcoming', 'National', 'Religious', 'All'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setHolidayFilter(tab)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  holidayFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
                }`}
              >
                {tab === 'All' ? 'All 2019 E.C.' : tab}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 dark:text-[#8FA49C]">
            Showing {visibleHolidays.length} Ethiopian public holidays
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleHolidays.map((holiday) => {
            const isSyncedActive = db.holidaySync.enabled && holiday.enabled;
            return (
              <div
                key={holiday.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors ${
                  holiday.enabled
                    ? 'border-emerald-100 bg-[#F6FAF8] dark:border-[#2B3B36] dark:bg-[#131B19]'
                    : 'border-slate-200 bg-slate-50/70 opacity-75 dark:border-[#2B3B36] dark:bg-[#17211E]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                        {holiday.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-[#8FA49C]">
                        {holiday.localName}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-medium ${
                          holiday.category === 'National'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-teal-700 dark:text-teal-400'
                        }`}
                      >
                        {holiday.category} · {holiday.tradition}
                      </span>
                      {holiday.isLunarEstimated && (
                        <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                          (Lunar est.)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-semibold text-slate-900 dark:text-[#E6ECE9]">
                      {formatGregorianShort(holiday.date)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                      {holiday.ethiopianDate}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100/70 pt-2.5 text-xs dark:border-[#2B3B36]">
                  <span className="font-mono text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    {formatRelativeDays(holiday.date)} ·{' '}
                    {(() => {
                      const span = getHolidayRestDaysSpan(holiday);
                      return span.total > 1
                        ? `${span.total} rest days (${formatGregorianShort(span.startDate)} – ${formatGregorianShort(span.endDate)}) · `
                        : '';
                    })()}
                    {isSyncedActive ? 'Synced to Attendance' : 'Not synced'}
                  </span>

                  <div className="flex items-center gap-3">
                    {canManageHolidays && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                        <input
                          type="checkbox"
                          checked={holiday.enabled}
                          onChange={() => onToggleHolidayItem(holiday.id)}
                          className="h-3.5 w-3.5 accent-emerald-600"
                        />
                        Include
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => onInspectHolidayInAttendance(holiday.date)}
                      className="font-medium text-emerald-700 hover:underline dark:text-emerald-400 whitespace-nowrap"
                    >
                      Check Attendance
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
