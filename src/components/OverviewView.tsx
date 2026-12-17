import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CalendarCheck,
  Clock,
  CreditCard,
  Download,
  GraduationCap,
  Users,
} from 'lucide-react';
import { NavSection, SchoolDatabase } from '../types/school';

interface OverviewViewProps {
  db: SchoolDatabase;
  onNavigate: (section: NavSection) => void;
  onOpenEnrollModal: () => void;
}

const WEEKLY_ATTENDANCE = [
  { day: 'Mon', fullDate: 'Dec 12', rate: 96.2, present: 184, total: 191 },
  { day: 'Tue', fullDate: 'Dec 13', rate: 95.8, present: 183, total: 191 },
  { day: 'Wed', fullDate: 'Dec 14', rate: 97.4, present: 186, total: 191 },
  { day: 'Thu', fullDate: 'Dec 15', rate: 94.9, present: 181, total: 191 },
  { day: 'Fri', fullDate: 'Dec 16', rate: 96.8, present: 185, total: 191 },
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  db,
  onNavigate,
  onOpenEnrollModal,
}) => {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const activeStudents = db.students.filter((s) => s.status === 'Active').length;
  const avgAttendance =
    db.students.length > 0
      ? db.students.reduce((sum, s) => sum + s.attendanceRate, 0) / db.students.length
      : 0;
  const avgGpa =
    db.students.length > 0
      ? db.students.reduce((sum, s) => sum + s.gpa, 0) / db.students.length
      : 0;

  const totalCollected = db.fees
    .filter((f) => f.status === 'Paid')
    .reduce((sum, f) => sum + f.amount, 0);
  const totalOutstanding = db.fees
    .filter((f) => f.status !== 'Paid')
    .reduce((sum, f) => sum + f.amount, 0);

  const gradeDistribution = useMemo(() => {
    const grades = ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
    const total = Math.max(1, db.students.length);
    return grades.map((grade) => {
      const count = db.students.filter((s) => s.gradeLevel === grade).length;
      return {
        grade,
        count,
        percent: Math.round((count / total) * 100),
      };
    });
  }, [db.students]);

  const studentMap = new Map(db.students.map((s) => [s.id, s]));
  const teacherMap = new Map(db.teachers.map((t) => [t.id, t]));

  const activeDayDetail =
    WEEKLY_ATTENDANCE.find((d) => d.day === hoveredDay) ??
    WEEKLY_ATTENDANCE[WEEKLY_ATTENDANCE.length - 1];

  const handleExportSummary = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Students', String(db.students.length)],
      ['Active Students', String(activeStudents)],
      ['Average Attendance', `${avgAttendance.toFixed(1)}%`],
      ['Average GPA', avgGpa.toFixed(2)],
      ['Collected Tuition', `$${totalCollected}`],
      ['Outstanding Tuition', `$${totalOutstanding}`],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'acadex-term-summary.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Page Intro + Primary Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Academic Term Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Fall 2026 semester operations · {db.students.length} enrolled records · {db.classes.length} active sections
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportSummary}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Export Summary
          </button>
          <button
            type="button"
            onClick={onOpenEnrollModal}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0"
          >
            Enroll Student
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4-Column Interactive KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Enrollment
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-400">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {db.students.length}
            </span>
            <span className="text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
              {activeStudents} Active
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Avg GPA{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {avgGpa.toFixed(2)}
            </span>{' '}
            across 4 grade levels
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Term Attendance Rate
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-400">
              <CalendarCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {avgAttendance.toFixed(1)}%
            </span>
            <span className="text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
              +1.2% vs Nov
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Above 95.0% institutional target
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('teachers')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Faculty &amp; Sections
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-400">
              <GraduationCap className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {db.teachers.length}
            </span>
            <span className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
              {db.classes.length} Sections
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {db.teachers.filter((t) => t.status === 'Active').length} teaching ·{' '}
            {db.teachers.filter((t) => t.status === 'Sabbatical').length} sabbatical
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fees')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tuition Collected
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-400">
              <CreditCard className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              ${totalCollected.toLocaleString()}
            </span>
            <span className="text-xs font-medium tabular-nums text-amber-700 dark:text-amber-400">
              ${totalOutstanding.toLocaleString()} Due
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {db.fees.filter((f) => f.status === 'Paid').length} of {db.fees.length} invoices settled
          </p>
        </button>
      </div>

      {/* Main Split: Interactive Attendance Chart + Cohort Breakdown & Calendar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Weekly Attendance Trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {activeDayDetail.day} ({activeDayDetail.fullDate}) ·{' '}
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {activeDayDetail.present}/{activeDayDetail.total}
                </span>{' '}
                present ({activeDayDetail.rate.toFixed(1)}%)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 whitespace-nowrap shrink-0"
            >
              Open Register
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-5 items-end gap-4">
            {WEEKLY_ATTENDANCE.map((item) => {
              const barHeight = Math.max(48, Math.round((item.rate - 85) * 11));
              const isSelected = activeDayDetail.day === item.day;
              return (
                <button
                  key={item.day}
                  type="button"
                  onMouseEnter={() => setHoveredDay(item.day)}
                  onFocus={() => setHoveredDay(item.day)}
                  onClick={() => setHoveredDay(item.day)}
                  className="group flex flex-col items-center gap-2 focus:outline-none"
                >
                  <span
                    className={`font-mono text-xs font-medium tabular-nums transition-colors ${
                      isSelected
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.rate.toFixed(1)}%
                  </span>
                  <div className="flex h-40 w-full max-w-[60px] items-end rounded-lg bg-slate-100 p-1.5 dark:bg-slate-800/70">
                    <div
                      className={`w-full rounded-md transition-all duration-150 ${
                        isSelected
                          ? 'bg-indigo-600 dark:bg-indigo-500'
                          : 'bg-indigo-500/60 group-hover:bg-indigo-600 dark:bg-indigo-500/50'
                      }`}
                      style={{ height: `${barHeight}px` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {item.day}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grade Cohort Breakdown */}
          <div className="mt-8 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Enrollment by Grade Level
              </span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {db.students.length} total
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {gradeDistribution.map((g) => (
                <div key={g.grade} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">{g.grade}</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {g.count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500"
                      style={{ width: `${Math.max(8, g.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Upcoming Academic Calendar */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Academic Calendar
            </h2>
            <Calendar className="h-4 w-4 text-slate-400" />
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {db.events.map((evt) => (
              <div key={evt.id} className="py-3.5 first:pt-4 last:pb-0">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">{evt.date}</span>
                  <span>{evt.category}</span>
                </div>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {evt.title}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="h-3 w-3 shrink-0" />
                  <span>
                    {evt.time} · {evt.location}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Split: Class Schedule + Recent Fee Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Class Sections
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 whitespace-nowrap shrink-0"
            >
              Faculty Roster
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-6 py-3">Course</th>
                  <th className="px-4 py-3">Instructor</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-6 py-3 text-right">Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.classes.map((cls) => {
                  const teacher = teacherMap.get(cls.teacherId);
                  const fillPct = Math.round((cls.enrolledCount / cls.capacity) * 100);
                  return (
                    <tr
                      key={cls.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {cls.name}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {cls.code} · {cls.room}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {teacher?.fullName ?? 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {cls.schedule}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <div className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                          {cls.enrolledCount}/{cls.capacity}
                        </div>
                        <div className="mt-1 ml-auto h-1 w-14 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Tuition Invoices
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 whitespace-nowrap shrink-0"
            >
              Open Ledger
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-6 py-3">Invoice</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.fees.slice(0, 5).map((inv) => {
                  const stu = studentMap.get(inv.studentId);
                  return (
                    <tr
                      key={inv.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {stu?.fullName ?? 'Unknown'}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        <span
                          className={
                            inv.status === 'Paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : inv.status === 'Pending'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                        ${inv.amount.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
