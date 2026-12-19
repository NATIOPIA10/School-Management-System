import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Sun,
  X,
} from 'lucide-react';
import { EthiopianDatePicker } from './EthiopianDatePicker';
import { useCalendar } from '../lib/calendarContext';
import {
  buildAcademicYearOptions,
  countCalendarMonthsBetween,
  formatAcademicYearByMode,
  getTodayIso,
  isoToEthiopian,
} from '../lib/ethiopianCalendar';
import {
  collectUniqueHolidayRestDates,
  getHolidayRestDates,
  getHolidayRestDaysSpan,
} from '../data/ethiopianHolidays';
import { AcademicYearSchedule, HolidaySyncState } from '../types/school';

interface AcademicCalendarViewProps {
  academicYears: AcademicYearSchedule[];
  holidaySync: HolidaySyncState;
  canManageAcademicYears: boolean;
  canManageHolidays: boolean;
  onSaveAcademicYear: (payload: {
    academicYear: string;
    yearStartDate: string;
    yearEndDate: string;
    sem1StartDate: string;
    sem1EndDate: string;
    sem2StartDate: string;
    sem2EndDate: string;
    notes: string;
    isActive: boolean;
  }) => Promise<boolean>;
  onActivateAcademicYear: (id: string) => Promise<boolean>;
  onToggleHolidaySync: (enabled: boolean) => void;
  onToggleHolidayItem: (holidayId: string) => void;
  onUpdateHolidayRestDays: (
    holidayId: string,
    restDaysBefore: number,
    restDaysAfter: number
  ) => void;
  onSyncHolidaysNow: () => void;
}

const DEFAULT_FORM = {
  academicYear: '2019 E.C. (2026/27 G.C.)',
  yearStartDate: '2026-09-14',
  yearEndDate: '2027-06-30',
  sem1StartDate: '2026-09-14',
  sem1EndDate: '2027-01-29',
  sem2StartDate: '2027-02-08',
  sem2EndDate: '2027-06-25',
  notes: '',
  isActive: true,
};

export const AcademicCalendarView: React.FC<AcademicCalendarViewProps> = ({
  academicYears,
  holidaySync,
  canManageAcademicYears,
  canManageHolidays,
  onSaveAcademicYear,
  onActivateAcademicYear,
  onToggleHolidaySync,
  onToggleHolidayItem,
  onUpdateHolidayRestDays,
  onSyncHolidaysNow,
}) => {
  const { mode: calendarMode, formatDate } = useCalendar();
  const todayIso = useMemo(() => getTodayIso(), []);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [holidayScope, setHolidayScope] = useState<
    'All' | 'Year' | 'Semester 1' | 'Semester 2' | 'Open'
  >('All');

  const academicYearOptions = useMemo(() => {
    const todayEc = isoToEthiopian(todayIso)?.year ?? 2019;
    const base = buildAcademicYearOptions(calendarMode, {
      pastYears: 2,
      futureYears: 5,
      anchorEcYear: todayEc,
    });
    // Ensure any currently saved/edited year label is always selectable
    const existingSet = new Set(base.map((o) => o.value));
    const extras: Array<{ value: string; label: string }> = [];
    if (form.academicYear && !existingSet.has(form.academicYear)) {
      extras.push({
        value: form.academicYear,
        label: formatAcademicYearByMode(form.academicYear, calendarMode),
      });
    }
    return { base, extras };
  }, [calendarMode, todayIso, form.academicYear]);

  const activeYear = useMemo(
    () => academicYears.find((ay) => ay.isActive) ?? academicYears[0] ?? null,
    [academicYears]
  );

  const holidayDates = useMemo(
    () =>
      holidaySync.enabled
        ? collectUniqueHolidayRestDates(holidaySync.holidays)
        : new Set<string>(),
    [holidaySync.holidays, holidaySync.enabled]
  );

  const activeSemesterLabel = useMemo(() => {
    if (!activeYear) return null;
    if (todayIso >= activeYear.sem1StartDate && todayIso <= activeYear.sem1EndDate) {
      return 'Semester 1';
    }
    if (todayIso >= activeYear.sem2StartDate && todayIso <= activeYear.sem2EndDate) {
      return 'Semester 2';
    }
    return 'Between Semesters';
  }, [activeYear, todayIso]);

  const sem1LiveMonths = useMemo(
    () => countCalendarMonthsBetween(form.sem1StartDate, form.sem1EndDate, 'EC'),
    [form.sem1StartDate, form.sem1EndDate]
  );
  const sem2LiveMonths = useMemo(
    () => countCalendarMonthsBetween(form.sem2StartDate, form.sem2EndDate, 'EC'),
    [form.sem2StartDate, form.sem2EndDate]
  );

  const formValidationError = useMemo(() => {
    if (!form.academicYear.trim()) return 'Select an academic year from the dropdown.';
    if (
      !form.yearStartDate ||
      !form.yearEndDate ||
      !form.sem1StartDate ||
      !form.sem1EndDate ||
      !form.sem2StartDate ||
      !form.sem2EndDate
    ) {
      return 'Select all start and end dates on the calendar.';
    }
    if (form.yearEndDate <= form.yearStartDate) {
      return 'Year end date must be after the year start date.';
    }
    if (form.sem1EndDate <= form.sem1StartDate) {
      return 'Semester 1 end date must be after its start date.';
    }
    if (form.sem2EndDate <= form.sem2StartDate) {
      return 'Semester 2 end date must be after its start date.';
    }
    if (form.sem1StartDate < form.yearStartDate || form.sem2EndDate > form.yearEndDate) {
      return 'Both semesters must fall inside the school year dates.';
    }
    if (form.sem2StartDate <= form.sem1EndDate) {
      return 'Semester 2 must start after Semester 1 ends.';
    }
    return '';
  }, [form]);

  const openModal = (existing?: AcademicYearSchedule) => {
    if (existing) {
      setEditingYearId(existing.id);
      setForm({
        academicYear: existing.academicYear,
        yearStartDate: existing.yearStartDate,
        yearEndDate: existing.yearEndDate,
        sem1StartDate: existing.sem1StartDate,
        sem1EndDate: existing.sem1EndDate,
        sem2StartDate: existing.sem2StartDate,
        sem2EndDate: existing.sem2EndDate,
        notes: existing.notes,
        isActive: existing.isActive,
      });
    } else {
      setEditingYearId(null);
      const todayEc = isoToEthiopian(todayIso)?.year ?? 2019;
      const opts = buildAcademicYearOptions(calendarMode, {
        pastYears: 0,
        futureYears: 0,
        anchorEcYear: todayEc,
      });
      const currentOpt = opts[0];
      setForm(
        currentOpt
          ? {
              academicYear: currentOpt.value,
              yearStartDate: currentOpt.defaultYearStartDate,
              yearEndDate: currentOpt.defaultYearEndDate,
              sem1StartDate: currentOpt.defaultSem1StartDate,
              sem1EndDate: currentOpt.defaultSem1EndDate,
              sem2StartDate: currentOpt.defaultSem2StartDate,
              sem2EndDate: currentOpt.defaultSem2EndDate,
              notes: '',
              isActive: true,
            }
          : DEFAULT_FORM
      );
    }
    setModalOpen(true);
  };

  const handleSelectAcademicYear = (value: string) => {
    const matched = academicYearOptions.base.find((o) => o.value === value);
    if (!editingYearId && matched) {
      setForm((prev) => ({
        ...prev,
        academicYear: value,
        yearStartDate: matched.defaultYearStartDate,
        yearEndDate: matched.defaultYearEndDate,
        sem1StartDate: matched.defaultSem1StartDate,
        sem1EndDate: matched.defaultSem1EndDate,
        sem2StartDate: matched.defaultSem2StartDate,
        sem2EndDate: matched.defaultSem2EndDate,
      }));
      return;
    }
    setForm((prev) => ({ ...prev, academicYear: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formValidationError) return;
    setSubmitting(true);
    const ok = await onSaveAcademicYear({
      ...form,
      academicYear: form.academicYear.trim(),
      notes: form.notes.trim(),
    });
    setSubmitting(false);
    if (ok) setModalOpen(false);
  };

  const sortedHolidays = useMemo(
    () => [...holidaySync.holidays].sort((a, b) => a.date.localeCompare(b.date)),
    [holidaySync.holidays]
  );

  const semesterHolidayStats = useMemo(() => {
    if (!activeYear) {
      return {
        yearClosed: 0,
        yearRestDays: 0,
        yearOpen: 0,
        sem1Closed: 0,
        sem1RestDays: 0,
        sem1Open: 0,
        sem2Closed: 0,
        sem2RestDays: 0,
        sem2Open: 0,
      };
    }
    const isClosed = (enabled: boolean) => holidaySync.enabled && enabled;
    const inRange = (d: string, start: string, end: string) => d >= start && d <= end;

    let yearClosed = 0;
    let yearOpen = 0;
    let sem1Closed = 0;
    let sem1Open = 0;
    let sem2Closed = 0;
    let sem2Open = 0;

    const yearRestDates = new Set<string>();
    const sem1RestDates = new Set<string>();
    const sem2RestDates = new Set<string>();

    for (const h of sortedHolidays) {
      if (inRange(h.date, activeYear.yearStartDate, activeYear.yearEndDate)) {
        if (isClosed(h.enabled)) yearClosed += 1;
        else yearOpen += 1;
      }
      if (inRange(h.date, activeYear.sem1StartDate, activeYear.sem1EndDate)) {
        if (isClosed(h.enabled)) sem1Closed += 1;
        else sem1Open += 1;
      }
      if (inRange(h.date, activeYear.sem2StartDate, activeYear.sem2EndDate)) {
        if (isClosed(h.enabled)) sem2Closed += 1;
        else sem2Open += 1;
      }
      if (isClosed(h.enabled)) {
        for (const entry of getHolidayRestDates(h)) {
          if (inRange(entry.date, activeYear.yearStartDate, activeYear.yearEndDate)) {
            yearRestDates.add(entry.date);
          }
          if (inRange(entry.date, activeYear.sem1StartDate, activeYear.sem1EndDate)) {
            sem1RestDates.add(entry.date);
          }
          if (inRange(entry.date, activeYear.sem2StartDate, activeYear.sem2EndDate)) {
            sem2RestDates.add(entry.date);
          }
        }
      }
    }

    return {
      yearClosed,
      yearRestDays: yearRestDates.size,
      yearOpen,
      sem1Closed,
      sem1RestDays: sem1RestDates.size,
      sem1Open,
      sem2Closed,
      sem2RestDays: sem2RestDates.size,
      sem2Open,
    };
  }, [activeYear, sortedHolidays, holidaySync.enabled]);

  const filteredHolidays = useMemo(() => {
    return sortedHolidays.filter((h) => {
      if (holidayScope === 'Open') return !holidaySync.enabled || !h.enabled;
      if (!activeYear || holidayScope === 'All') return true;
      if (holidayScope === 'Year') {
        return h.date >= activeYear.yearStartDate && h.date <= activeYear.yearEndDate;
      }
      if (holidayScope === 'Semester 1') {
        return h.date >= activeYear.sem1StartDate && h.date <= activeYear.sem1EndDate;
      }
      if (holidayScope === 'Semester 2') {
        return h.date >= activeYear.sem2StartDate && h.date <= activeYear.sem2EndDate;
      }
      return true;
    });
  }, [sortedHolidays, holidayScope, activeYear, holidaySync.enabled]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            Academic Year Schedule ({calendarMode === 'EC' ? 'E.C.' : 'G.C.'})
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            The official school year calendar created by the Director. Class fees, semesters,
            attendance, and grades all follow this active schedule.
          </p>
        </div>

        {canManageAcademicYears && (
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Create Year Schedule
          </button>
        )}
      </div>

      {/* Active School Year Spotlight */}
      {activeYear ? (
        <section className="rounded-2xl border border-emerald-200 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B3B36]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-[#23302C] dark:text-emerald-400">
                <CalendarRange className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    {formatAcademicYearByMode(activeYear.academicYear, calendarMode)} Official
                    Schedule
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Active{activeSemesterLabel ? ` · ${activeSemesterLabel}` : ''}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                  {formatDate(activeYear.yearStartDate)} → {formatDate(activeYear.yearEndDate)} ·
                  Set by {activeYear.createdByName} ·{' '}
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {semesterHolidayStats.yearClosed} holiday
                    {semesterHolidayStats.yearClosed === 1 ? '' : 's'} (
                    {semesterHolidayStats.yearRestDays} rest{' '}
                    {semesterHolidayStats.yearRestDays === 1 ? 'day' : 'days'})
                  </span>
                  {semesterHolidayStats.yearOpen > 0 && (
                    <span className="text-amber-700 dark:text-amber-400">
                      {' '}
                      · {semesterHolidayStats.yearOpen} open override
                      {semesterHolidayStats.yearOpen === 1 ? '' : 's'}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {canManageAcademicYears && (
              <button
                type="button"
                onClick={() => openModal(activeYear)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Schedule
              </button>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div
              className={`rounded-xl border p-4 ${
                activeSemesterLabel === 'Semester 1'
                  ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/20'
                  : 'border-slate-200 bg-slate-50/60 dark:border-[#2B3B36] dark:bg-[#131B19]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  Semester 1
                </span>
                <span className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {activeYear.sem1Months} {activeYear.sem1Months === 1 ? 'month' : 'months'}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-[#B5C6BF]">
                {formatDate(activeYear.sem1StartDate)} → {formatDate(activeYear.sem1EndDate)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                {semesterHolidayStats.sem1Closed}{' '}
                {semesterHolidayStats.sem1Closed === 1 ? 'holiday' : 'holidays'} ·{' '}
                {semesterHolidayStats.sem1RestDays} rest{' '}
                {semesterHolidayStats.sem1RestDays === 1 ? 'day' : 'days'}
                {semesterHolidayStats.sem1Open > 0
                  ? ` · ${semesterHolidayStats.sem1Open} kept open`
                  : ''}
              </p>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                activeSemesterLabel === 'Semester 2'
                  ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/20'
                  : 'border-slate-200 bg-slate-50/60 dark:border-[#2B3B36] dark:bg-[#131B19]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  Semester 2
                </span>
                <span className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {activeYear.sem2Months} {activeYear.sem2Months === 1 ? 'month' : 'months'}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-[#B5C6BF]">
                {formatDate(activeYear.sem2StartDate)} → {formatDate(activeYear.sem2EndDate)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                {semesterHolidayStats.sem2Closed}{' '}
                {semesterHolidayStats.sem2Closed === 1 ? 'holiday' : 'holidays'} ·{' '}
                {semesterHolidayStats.sem2RestDays} rest{' '}
                {semesterHolidayStats.sem2RestDays === 1 ? 'day' : 'days'}
                {semesterHolidayStats.sem2Open > 0
                  ? ` · ${semesterHolidayStats.sem2Open} kept open`
                  : ''}
              </p>
            </div>
          </div>

          {activeYear.notes && (
            <p className="mt-4 text-xs text-slate-600 dark:text-[#8FA49C]">
              Notes: {activeYear.notes}
            </p>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-8 text-center dark:border-amber-900/50 dark:bg-amber-950/20">
          <CalendarCheck2 className="mx-auto h-8 w-8 text-amber-600 dark:text-amber-400" />
          <h2 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
            No Academic Year Schedule Created Yet
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#B5C6BF]">
            {canManageAcademicYears
              ? 'Create the whole year schedule first so class fees, semesters, and school calendars follow your official dates.'
              : 'Waiting for the School Director to create and activate the official academic year schedule.'}
          </p>
          {canManageAcademicYears && (
            <button
              type="button"
              onClick={() => openModal()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Create Year Schedule
            </button>
          )}
        </section>
      )}

      {/* All Saved Academic Years */}
      {academicYears.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <div className="border-b border-slate-100 px-6 py-4 dark:border-[#2B3B36]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
              Saved Academic Years
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                  <th className="px-6 py-3">Academic Year</th>
                  <th className="px-4 py-3">Semester 1</th>
                  <th className="px-4 py-3">Semester 2</th>
                  <th className="px-4 py-3">Status</th>
                  {canManageAcademicYears && <th className="px-6 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
                {academicYears.map((ay) => (
                  <tr
                    key={ay.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#23302C]/40"
                  >
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-[#E6ECE9]">
                        {formatAcademicYearByMode(ay.academicYear, calendarMode)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                        {formatDate(ay.yearStartDate)} → {formatDate(ay.yearEndDate)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-[#B5C6BF]">
                      <div>
                        {formatDate(ay.sem1StartDate)} → {formatDate(ay.sem1EndDate)}
                      </div>
                      <div className="text-[11px] text-slate-400">{ay.sem1Months} months</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-[#B5C6BF]">
                      <div>
                        {formatDate(ay.sem2StartDate)} → {formatDate(ay.sem2EndDate)}
                      </div>
                      <div className="text-[11px] text-slate-400">{ay.sem2Months} months</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium">
                      {ay.isActive ? (
                        <span className="text-emerald-700 dark:text-emerald-400">Active</span>
                      ) : (
                        <span className="text-slate-500 dark:text-[#8FA49C]">Archived</span>
                      )}
                    </td>
                    {canManageAcademicYears && (
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {!ay.isActive && (
                            <button
                              type="button"
                              onClick={() => void onActivateAcademicYear(ay.id)}
                              className="rounded-md border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-300 dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
                            >
                              Set Active
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openModal(ay)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Official Ethiopian Holidays Rest & Override Schedule */}
      <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B3B36]">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
              Holiday Rest Schedule &amp; Class Exceptions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
              The academic calendar follows Ethiopian holidays as rest days by default.{' '}
              {canManageHolidays
                ? 'Choose any holiday below to keep classes open instead of closing.'
                : 'Showing holidays observed or kept open by the School Director.'}
            </p>
          </div>

          {canManageHolidays && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleHolidaySync(!holidaySync.enabled)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  holidaySync.enabled
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                {holidaySync.enabled ? 'Following Holidays' : 'All Holidays Overridden'}
              </button>
              <button
                type="button"
                onClick={onSyncHolidaysNow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C] whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync
              </button>
            </div>
          )}
        </div>

        {/* Scope filter */}
        <div className="border-b border-slate-100 px-6 py-3 dark:border-[#2B3B36]">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#131B19]">
            {(['All', 'Year', 'Semester 1', 'Semester 2', 'Open'] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setHolidayScope(scope)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  holidayScope === scope
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
                }`}
              >
                {scope === 'Year'
                  ? 'Active Year'
                  : scope === 'Open'
                  ? 'Kept Open'
                  : scope}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                <th className="px-6 py-3">Holiday</th>
                <th className="px-4 py-3">Date ({calendarMode === 'EC' ? 'E.C.' : 'G.C.'})</th>
                <th className="px-4 py-3">Rest Days</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Class Status</th>
                {canManageHolidays && <th className="px-6 py-3 text-right">Director Override</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {filteredHolidays.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageHolidays ? 6 : 5}
                    className="px-6 py-10 text-center text-xs text-slate-500 dark:text-[#8FA49C]"
                  >
                    No holidays match this filter.
                  </td>
                </tr>
              ) : (
                filteredHolidays.map((h) => {
                  const isClosed = holidaySync.enabled && h.enabled;
                  const span = getHolidayRestDaysSpan(h);
                  const isThreeDay = span.before === 1 && span.after === 1;
                  const periodLabel = activeYear
                    ? h.date >= activeYear.sem1StartDate && h.date <= activeYear.sem1EndDate
                      ? 'Semester 1'
                      : h.date >= activeYear.sem2StartDate && h.date <= activeYear.sem2EndDate
                      ? 'Semester 2'
                      : h.date >= activeYear.yearStartDate && h.date <= activeYear.yearEndDate
                      ? 'School Break'
                      : 'Outside Year'
                    : `${h.category}`;

                  return (
                    <tr
                      key={h.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#23302C]/40"
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-[#E6ECE9]">
                          {h.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                          {h.localName} · {h.tradition}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-[#B5C6BF]">
                        <div className="font-medium text-slate-800 dark:text-[#E6ECE9]">
                          {formatDate(h.date)}
                        </div>
                        {span.total > 1 && (
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                            {formatDate(span.startDate)} → {formatDate(span.endDate)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {span.total > 1 ? (
                          <div className="font-medium text-emerald-700 dark:text-emerald-400">
                            {span.total} days
                            <span className="block text-[11px] font-normal text-slate-500 dark:text-[#8FA49C]">
                              1 before · day · 1 after
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-600 dark:text-[#B5C6BF]">1 day</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-[#B5C6BF]">
                        {periodLabel}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        <span
                          className={
                            isClosed
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {isClosed
                            ? 'Rest Day (Closed)'
                            : !holidaySync.enabled
                            ? 'Open (Sync Paused)'
                            : 'Open Class (Override)'}
                        </span>
                      </td>
                      {canManageHolidays && (
                        <td className="px-6 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={!holidaySync.enabled}
                              onClick={() =>
                                onUpdateHolidayRestDays(
                                  h.id,
                                  isThreeDay ? 0 : 1,
                                  isThreeDay ? 0 : 1
                                )
                              }
                              title="Switch between 1 rest day and 3 rest days (1 day before + holiday + 1 day after)"
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 ${
                                isThreeDay
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-300'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]'
                              }`}
                            >
                              {isThreeDay ? '3 Days (±1)' : '1 Day'}
                            </button>
                            <button
                              type="button"
                              disabled={!holidaySync.enabled}
                              onClick={() => onToggleHolidayItem(h.id)}
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 ${
                                h.enabled
                                  ? 'border-amber-200 text-amber-800 hover:bg-amber-50 dark:border-amber-900/60 dark:text-amber-300 dark:hover:bg-amber-950/30'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-300 dark:hover:bg-[#23302C]'
                              }`}
                            >
                              {h.enabled ? 'Keep Class Open' : 'Observe Rest Day'}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Director Modal: Create / Edit Whole-Year Academic Schedule */}
      {canManageAcademicYears && modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Set Academic Year Schedule
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="academic-year-select"
                  className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]"
                >
                  Academic Year Label (E.C. &amp; G.C.)
                </label>
                <select
                  id="academic-year-select"
                  required
                  value={form.academicYear}
                  disabled={Boolean(editingYearId)}
                  onChange={(e) => handleSelectAcademicYear(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9] dark:disabled:bg-[#1B2623] dark:disabled:text-[#8FA49C]"
                >
                  {academicYearOptions.extras.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  {academicYearOptions.base.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                  {editingYearId
                    ? 'Editing the existing year schedule keeps its academic year linked to class fees.'
                    : 'Selecting a year updates default start and end dates for both Ethiopian and Gregorian calendars.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    School Year Start ({calendarMode === 'EC' ? 'E.C.' : 'G.C.'})
                  </label>
                  <EthiopianDatePicker
                    required
                    ariaLabel="School year start date"
                    value={form.yearStartDate}
                    holidayDates={holidayDates}
                    onChange={(iso) =>
                      setForm({
                        ...form,
                        yearStartDate: iso,
                        sem1StartDate:
                          form.sem1StartDate < iso ? iso : form.sem1StartDate,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    School Year End ({calendarMode === 'EC' ? 'E.C.' : 'G.C.'})
                  </label>
                  <EthiopianDatePicker
                    required
                    ariaLabel="School year end date"
                    minDate={form.yearStartDate || undefined}
                    value={form.yearEndDate}
                    holidayDates={holidayDates}
                    onChange={(iso) =>
                      setForm({
                        ...form,
                        yearEndDate: iso,
                        sem2EndDate:
                          form.sem2EndDate > iso ? iso : form.sem2EndDate,
                      })
                    }
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 dark:border-[#2B3B36] dark:bg-[#131B19]">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-[#E6ECE9]">
                  <span>Semester 1</span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">
                    {sem1LiveMonths > 0 ? `${sem1LiveMonths} E.C. months` : 'Select dates'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Start Date
                    </label>
                    <EthiopianDatePicker
                      required
                      ariaLabel="Semester 1 start date"
                      minDate={form.yearStartDate || undefined}
                      maxDate={form.yearEndDate || undefined}
                      value={form.sem1StartDate}
                      holidayDates={holidayDates}
                      onChange={(iso) => setForm({ ...form, sem1StartDate: iso })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                      End Date
                    </label>
                    <EthiopianDatePicker
                      required
                      ariaLabel="Semester 1 end date"
                      minDate={form.sem1StartDate || form.yearStartDate || undefined}
                      maxDate={form.yearEndDate || undefined}
                      value={form.sem1EndDate}
                      holidayDates={holidayDates}
                      onChange={(iso) => setForm({ ...form, sem1EndDate: iso })}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 dark:border-[#2B3B36] dark:bg-[#131B19]">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-[#E6ECE9]">
                  <span>Semester 2</span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">
                    {sem2LiveMonths > 0 ? `${sem2LiveMonths} E.C. months` : 'Select dates'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Start Date
                    </label>
                    <EthiopianDatePicker
                      required
                      ariaLabel="Semester 2 start date"
                      minDate={form.sem1EndDate || form.yearStartDate || undefined}
                      maxDate={form.yearEndDate || undefined}
                      value={form.sem2StartDate}
                      holidayDates={holidayDates}
                      onChange={(iso) => setForm({ ...form, sem2StartDate: iso })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                      End Date
                    </label>
                    <EthiopianDatePicker
                      required
                      ariaLabel="Semester 2 end date"
                      minDate={form.sem2StartDate || form.yearStartDate || undefined}
                      maxDate={form.yearEndDate || undefined}
                      value={form.sem2EndDate}
                      holidayDates={holidayDates}
                      onChange={(iso) => setForm({ ...form, sem2EndDate: iso })}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Schedule Notes (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={255}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional notes about breaks, exam weeks, or term dates."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-[#D5E0DC]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Set as the active school year across the entire system
              </label>

              {formValidationError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formValidationError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || Boolean(formValidationError)}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Year Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
