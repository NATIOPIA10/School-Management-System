import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Download,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  collectUniqueHolidayRestDates,
  downloadHolidaysIcs,
  findHolidayForDate,
  formatGregorianShort,
  getHolidayRestDaysSpan,
  toEthiopianDateLabel,
} from '../data/ethiopianHolidays';
import { doesStudentBelongToClass } from '../lib/teacherScope';
import { EthiopianDatePicker } from './EthiopianDatePicker';
import {
  AttendanceRecord,
  AttendanceStatus,
  HolidaySyncState,
  SchoolClass,
  Student,
} from '../types/school';

interface AttendanceViewProps {
  students: Student[];
  classes: SchoolClass[];
  attendance: AttendanceRecord[];
  selectedDate: string;
  onChangeDate: (date: string) => void;
  holidaySync: HolidaySyncState;
  canMarkAttendance: boolean;
  canManageHolidays: boolean;
  onToggleHolidaySync: (enabled: boolean) => void;
  onToggleAutoExcuse: (autoMarkExcused: boolean) => void;
  onToggleHolidayItem: (holidayId: string) => void;
  onSyncHolidaysNow: () => void;
  onApplyHolidayExcused: (date: string, holidayName: string) => void;
  onSetAttendance: (
    studentId: string,
    classCode: string,
    date: string,
    status: AttendanceStatus
  ) => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Late', 'Excused', 'Absent'];

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  students,
  classes,
  attendance,
  selectedDate,
  onChangeDate,
  holidaySync,
  canMarkAttendance,
  canManageHolidays,
  onToggleHolidaySync,
  onToggleAutoExcuse,
  onToggleHolidayItem,
  onSyncHolidaysNow,
  onApplyHolidayExcused,
  onSetAttendance,
}) => {
  const [selectedClass, setSelectedClass] = useState('All');
  const [overrideHoliday, setOverrideHoliday] = useState(false);
  const [justSynced, setJustSynced] = useState(false);
  const [appliedBanner, setAppliedBanner] = useState(false);

  useEffect(() => {
    setOverrideHoliday(false);
    setAppliedBanner(false);
  }, [selectedDate]);

  const classMap = new Map(classes.map((c) => [c.code, c]));

  const holidayMatch = useMemo(() => {
    const enabledMatch = findHolidayForDate(holidaySync.holidays, selectedDate, {
      requireEnabled: true,
    });
    if (enabledMatch) return enabledMatch;
    return findHolidayForDate(holidaySync.holidays, selectedDate);
  }, [holidaySync.holidays, selectedDate]);

  const matchingHoliday = holidayMatch?.holiday ?? null;

  const isHolidayClosedActive = Boolean(
    matchingHoliday && holidaySync.enabled && matchingHoliday.enabled
  );
  const isLockedForHoliday = isHolidayClosedActive && !overrideHoliday;

  const sortedHolidays = useMemo(
    () => [...holidaySync.holidays].sort((a, b) => a.date.localeCompare(b.date)),
    [holidaySync.holidays]
  );

  const holidayDates = useMemo(
    () =>
      holidaySync.enabled
        ? collectUniqueHolidayRestDates(holidaySync.holidays)
        : new Set<string>(),
    [holidaySync.holidays, holidaySync.enabled]
  );

  const rows = useMemo(() => {
    const chosenClassObj =
      selectedClass !== 'All' ? classes.find((c) => c.code === selectedClass) : undefined;
    return students
      .filter((student) =>
        chosenClassObj ? doesStudentBelongToClass(student, chosenClassObj) : true
      )
      .map((student) => {
        const record = attendance.find(
          (a) =>
            a.studentId === student.id &&
            a.date === selectedDate &&
            (!chosenClassObj || a.classCode === chosenClassObj.code)
        );
        const matchingClass =
          chosenClassObj ??
          classes.find((c) => doesStudentBelongToClass(student, c)) ??
          classes[0];
        const classCode = record?.classCode ?? matchingClass?.code ?? 'GENERAL';
        const defaultStatus: AttendanceStatus =
          isHolidayClosedActive && holidaySync.autoMarkExcused ? 'Excused' : 'Present';
        return {
          student,
          classCode,
          status: record?.status ?? defaultStatus,
          note:
            record?.note ??
            (isHolidayClosedActive && holidaySync.autoMarkExcused && holidayMatch
              ? holidayMatch.offset === -1
                ? `Holiday Eve (1 day before): ${holidayMatch.holiday.name}`
                : holidayMatch.offset === 1
                ? `Day After Holiday: ${holidayMatch.holiday.name}`
                : `Holiday: ${holidayMatch.holiday.name}`
              : undefined),
        };
      })
      .filter((row) => selectedClass === 'All' || row.classCode === selectedClass);
  }, [
    students,
    attendance,
    classes,
    selectedDate,
    selectedClass,
    isHolidayClosedActive,
    holidaySync.autoMarkExcused,
    holidayMatch,
  ]);

  const counts = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc[r.status] += 1;
        return acc;
      },
      { Present: 0, Late: 0, Excused: 0, Absent: 0 } as Record<AttendanceStatus, number>
    );
  }, [rows]);

  const handleSyncNow = () => {
    onSyncHolidaysNow();
    setJustSynced(true);
    window.setTimeout(() => setJustSynced(false), 2200);
  };

  const handleApplyHoliday = () => {
    if (!holidayMatch) return;
    const label =
      holidayMatch.offset === -1
        ? `${holidayMatch.holiday.name} (Day Before)`
        : holidayMatch.offset === 1
        ? `${holidayMatch.holiday.name} (Day After)`
        : holidayMatch.holiday.name;
    onApplyHolidayExcused(selectedDate, label);
    setAppliedBanner(true);
    window.setTimeout(() => setAppliedBanner(false), 2400);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            Daily Attendance
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {toEthiopianDateLabel(selectedDate)} · {counts.Present} Present · {counts.Late} Late ·{' '}
            {counts.Excused} Excused · {counts.Absent} Absent
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-52">
            <EthiopianDatePicker
              ariaLabel="Attendance date"
              value={selectedDate}
              onChange={onChangeDate}
              holidayDates={holidayDates}
            />
          </div>
          <select
            aria-label="Filter by class"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
          >
            <option value="All">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.code}>
                {cls.code} — {cls.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ethiopian Holidays Calendar Sync Bar */}
      <section className="rounded-2xl border border-emerald-100 bg-white p-4 dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-[#23302C] dark:text-emerald-400">
              <CalendarDays className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Ethiopian National &amp; Religious Holiday Sync
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                {holidaySync.enabled
                  ? `${holidaySync.holidays.filter((h) => h.enabled).length} holidays (${holidayDates.size} rest days) synced · Last synced ${holidaySync.lastSyncedAt}`
                  : 'Holiday sync paused — regular attendance active on all dates'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Jump to Ethiopian holiday date"
              value={matchingHoliday ? matchingHoliday.date : ''}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
            >
              <option value="">Jump to Ethiopian Holiday...</option>
              {sortedHolidays.map((h) => {
                const span = getHolidayRestDaysSpan(h);
                return (
                  <option key={h.id} value={h.date}>
                    {formatGregorianShort(h.date)} — {h.name} ({span.total > 1 ? `${span.total} days` : h.category})
                  </option>
                );
              })}
            </select>

            {canManageHolidays && (
              <>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#B5C6BF]">
                  <input
                    type="checkbox"
                    checked={holidaySync.autoMarkExcused}
                    onChange={(e) => onToggleAutoExcuse(e.target.checked)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  Auto-Excuse Holidays
                </label>

                <button
                  type="button"
                  onClick={() => onToggleHolidaySync(!holidaySync.enabled)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    holidaySync.enabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-[#172621] dark:text-emerald-400'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#B5C6BF]'
                  }`}
                >
                  {holidaySync.enabled ? 'Sync: ON' : 'Sync: OFF'}
                </button>

                <button
                  type="button"
                  onClick={handleSyncNow}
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
                      Sync Now
                    </>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => downloadHolidaysIcs(holidaySync.holidays)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              .ICS
            </button>
          </div>
        </div>
      </section>

      {/* Active Holiday Banner when selectedDate matches an Ethiopian Holiday or its ±1 rest day */}
      {holidayMatch && matchingHoliday && isHolidayClosedActive && (
        <div className="flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-[#EEF9F3] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-800/60 dark:bg-[#172621]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {matchingHoliday.name}
                </h2>
                <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                  {matchingHoliday.localName} · {matchingHoliday.category} ({matchingHoliday.tradition})
                </span>
                {holidayMatch.totalDays > 1 && (
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    · {holidayMatch.label} ({holidayMatch.totalDays}-day rest)
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-[#B5C6BF]">
                {matchingHoliday.ethiopianDate}
                {holidayMatch.totalDays > 1
                  ? ` · Rest window: ${formatGregorianShort(holidayMatch.startDate)} – ${formatGregorianShort(holidayMatch.endDate)}`
                  : ''}{' '}
                — {matchingHoliday.description}
              </p>
              <p className="mt-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-400">
                {overrideHoliday
                  ? 'Override active: you can mark custom attendance for special campus sessions.'
                  : 'Campus closed — attendance marking is locked to protect student rates.'}
              </p>
            </div>
          </div>

          {canMarkAttendance && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleApplyHoliday}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
              >
                {appliedBanner ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved Excused
                  </>
                ) : (
                  'Save Holiday Excused for All'
                )}
              </button>
              <button
                type="button"
                onClick={() => setOverrideHoliday((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#1B2623] dark:text-emerald-400 dark:hover:bg-[#23302C] whitespace-nowrap"
              >
                {overrideHoliday ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Lock Holiday
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    Override Holiday
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {matchingHoliday && !isHolidayClosedActive && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-[#344640] dark:bg-[#23302C] dark:text-[#D5E0DC]">
          <span>
            <strong>{matchingHoliday.name}</strong> ({matchingHoliday.ethiopianDate}) is on this date, but holiday sync is currently disabled for it.
          </span>
          {canManageHolidays && (
            <button
              type="button"
              onClick={() => {
                if (!holidaySync.enabled) onToggleHolidaySync(true);
                if (!matchingHoliday.enabled) onToggleHolidayItem(matchingHoliday.id);
              }}
              className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400 whitespace-nowrap self-start sm:self-auto"
            >
              Enable Holiday Sync
            </button>
          )}
        </div>
      )}

      {/* Attendance Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
              No students found for this class on {selectedDate}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
              Select &ldquo;All Classes&rdquo; or pick another date to view students.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-4 py-3">Class &amp; Subject</th>
                  <th className="px-4 py-3">Overall Rate</th>
                  <th className="px-6 py-3 text-right">
                    {isLockedForHoliday ? 'Holiday Status' : "Today's Status"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
                {rows.map(({ student, classCode, status, note }) => {
                  const cls = classMap.get(classCode);
                  return (
                    <tr
                      key={student.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#23302C]/50"
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-[#E6ECE9]">
                          {student.fullName}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-[#8FA49C]">
                          {student.studentCode} · {student.gradeLevel}
                          {student.stream ? ` · ${student.stream}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-[#B5C6BF]">
                        <div>
                          <span className="font-mono">{classCode}</span>
                          {cls ? ` · ${cls.name}` : ''}
                        </div>
                        {note && (
                          <div className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                            {note}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 dark:text-[#B5C6BF]">
                        {student.attendanceRate.toFixed(1)}%
                      </td>
                      <td className="px-6 py-3">
                        {isLockedForHoliday ? (
                          <div className="flex justify-end">
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-[#172621] dark:text-emerald-400">
                              <CalendarDays className="h-3.5 w-3.5" />
                              {status === 'Excused' ? 'Excused (Holiday)' : status}
                            </span>
                          </div>
                        ) : !canMarkAttendance ? (
                          <div className="flex justify-end">
                            <span
                              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${
                                status === 'Present'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-[#172621] dark:text-emerald-400'
                                  : status === 'Late'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-[#23302C] dark:text-amber-300'
                                  : status === 'Absent'
                                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#344640] dark:bg-[#23302C] dark:text-[#D5E0DC]'
                              }`}
                            >
                              {status}
                            </span>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-1">
                            {STATUS_OPTIONS.map((opt) => {
                              const active = status === opt;
                              let activeStyle =
                                'bg-emerald-600 text-white border-emerald-600';
                              if (active && opt === 'Present') {
                                activeStyle = 'bg-emerald-600 text-white border-emerald-600';
                              } else if (active && opt === 'Late') {
                                activeStyle = 'bg-amber-600 text-white border-amber-600';
                              } else if (active && opt === 'Absent') {
                                activeStyle = 'bg-rose-600 text-white border-rose-600';
                              } else if (active && opt === 'Excused') {
                                activeStyle = 'bg-slate-700 text-white border-slate-700';
                              }

                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    onSetAttendance(student.id, classCode, selectedDate, opt)
                                  }
                                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                    active
                                      ? activeStyle
                                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
