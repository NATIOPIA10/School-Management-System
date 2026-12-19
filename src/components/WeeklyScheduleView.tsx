import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  getDepartmentForSubject,
  validateTeacherAssignmentForClass,
} from '../data/ethiopianCurriculum';
import type {
  AcademicYearSchedule,
  ActorRole,
  ClassScheduleSlot,
  ScheduleDay,
  SchoolClass,
  Teacher,
} from '../types/school';

const DAYS: readonly ScheduleDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
];

const PERIOD_DEFAULTS: ReadonlyArray<{
  period: number;
  startTime: string;
  endTime: string;
  label: string;
  breakAfter?: string;
}> = [
  { period: 1, startTime: '08:30', endTime: '09:15', label: 'Period 1' },
  {
    period: 2,
    startTime: '09:15',
    endTime: '10:00',
    label: 'Period 2',
    breakAfter: 'Morning Break · 10:00 – 10:15',
  },
  { period: 3, startTime: '10:15', endTime: '11:00', label: 'Period 3' },
  {
    period: 4,
    startTime: '11:00',
    endTime: '11:45',
    label: 'Period 4',
    breakAfter: 'Lunch Break · 11:45 – 13:00',
  },
  { period: 5, startTime: '13:00', endTime: '13:45', label: 'Period 5' },
  { period: 6, startTime: '13:45', endTime: '14:30', label: 'Period 6' },
  { period: 7, startTime: '14:30', endTime: '15:15', label: 'Period 7' },
  { period: 8, startTime: '15:15', endTime: '16:00', label: 'Period 8' },
];

interface WeeklyScheduleViewProps {
  classes: SchoolClass[];
  teachers: Teacher[];
  classSchedules: ClassScheduleSlot[];
  academicYears: AcademicYearSchedule[];
  userRole?: ActorRole;
  studentClassLabel?: string;
  canManageWeeklySchedule: boolean;
  onSaveSlot: (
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
  ) => Promise<boolean>;
  onDeleteSlot: (id: string) => Promise<boolean>;
  onAutoAssign?: (options: {
    periodsPerClass: number;
    onlyUnscheduled: boolean;
    autoAssignTeachers: boolean;
  }) => Promise<{
    createdCount: number;
    updatedTeachersCount: number;
    scheduledClassesCount: number;
    skippedClasses: Array<{ code: string; name: string; reason: string }>;
  } | null>;
}

const DEFAULT_SLOT_FORM = {
  classId: '',
  teacherId: '',
  dayOfWeek: 'Monday' as ScheduleDay,
  periodNumber: 1,
  startTime: '08:30',
  endTime: '09:15',
  room: '',
};

export const WeeklyScheduleView: React.FC<WeeklyScheduleViewProps> = ({
  classes,
  teachers,
  classSchedules,
  academicYears,
  userRole,
  studentClassLabel,
  canManageWeeklySchedule,
  onSaveSlot,
  onDeleteSlot,
  onAutoAssign,
}) => {
  const isStudentView = userRole === 'student';
  const isTeacherView = userRole === 'teacher';
  const [teacherFilter, setTeacherFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(DEFAULT_SLOT_FORM);
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [autoSubmitting, setAutoSubmitting] = useState(false);
  const [autoOptions, setAutoOptions] = useState({
    periodsPerClass: 2,
    onlyUnscheduled: true,
    autoAssignTeachers: true,
  });
  const [autoSummary, setAutoSummary] = useState<{
    createdCount: number;
    updatedTeachersCount: number;
    scheduledClassesCount: number;
    skippedClasses: Array<{ code: string; name: string; reason: string }>;
  } | null>(null);

  const activeYear = useMemo(
    () => academicYears.find((ay) => ay.isActive) ?? academicYears[0] ?? null,
    [academicYears]
  );
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);

  const unscheduledClasses = useMemo(() => {
    const scheduledIds = new Set(classSchedules.map((s) => s.classId));
    return classes.filter((c) => !scheduledIds.has(c.id));
  }, [classes, classSchedules]);

  const filteredSlots = useMemo(
    () =>
      classSchedules.filter((slot) => {
        if (teacherFilter !== 'All' && slot.teacherId !== teacherFilter) return false;
        if (classFilter !== 'All' && slot.classId !== classFilter) return false;
        return true;
      }),
    [classSchedules, teacherFilter, classFilter]
  );

  const slotsByCell = useMemo(() => {
    const map = new Map<string, ClassScheduleSlot[]>();
    for (const slot of filteredSlots) {
      const key = `${slot.dayOfWeek}-${slot.periodNumber}`;
      const list = map.get(key) ?? [];
      list.push(slot);
      map.set(key, list);
    }
    return map;
  }, [filteredSlots]);

  const selectedModalClass = form.classId ? classMap.get(form.classId) : undefined;
  const modalRequiredDepartment = useMemo(
    () =>
      selectedModalClass
        ? getDepartmentForSubject(selectedModalClass.code, selectedModalClass.name)
        : null,
    [selectedModalClass]
  );

  const modalEligibleTeachers = useMemo(() => {
    if (!selectedModalClass) return teachers;
    return teachers.filter(
      (t) =>
        validateTeacherAssignmentForClass(
          t,
          { code: selectedModalClass.code, name: selectedModalClass.name },
          classes,
          selectedModalClass.id
        ).ok
    );
  }, [teachers, selectedModalClass, classes]);

  const subjectMismatchMessage = useMemo(() => {
    if (!modalOpen || !selectedModalClass || !form.teacherId) return '';
    const chosenTeacher = teacherMap.get(form.teacherId);
    if (!chosenTeacher) return '';
    const check = validateTeacherAssignmentForClass(
      chosenTeacher,
      { code: selectedModalClass.code, name: selectedModalClass.name },
      classes,
      selectedModalClass.id
    );
    return check.ok ? '' : check.reason ?? 'Teacher department does not match this subject.';
  }, [modalOpen, selectedModalClass, form.teacherId, teacherMap, classes]);

  const conflictMessage = useMemo(() => {
    if (!modalOpen || !form.classId) return '';
    const effectiveRoom = (form.room || classMap.get(form.classId)?.room || '').trim();
    for (const slot of classSchedules) {
      if (editingId && slot.id === editingId) continue;
      if (slot.dayOfWeek !== form.dayOfWeek || slot.periodNumber !== form.periodNumber) {
        continue;
      }
      if (form.teacherId && slot.teacherId === form.teacherId) {
        const tName = teacherMap.get(form.teacherId)?.fullName ?? 'Selected teacher';
        return `${tName} already has a class on ${form.dayOfWeek}, Period ${form.periodNumber}.`;
      }
      if (slot.classId === form.classId) {
        const code = classMap.get(form.classId)?.code ?? 'Selected class';
        return `${code} is already scheduled on ${form.dayOfWeek}, Period ${form.periodNumber}.`;
      }
      if (effectiveRoom && slot.room.toLowerCase() === effectiveRoom.toLowerCase()) {
        return `Room "${effectiveRoom}" is already booked on ${form.dayOfWeek}, Period ${form.periodNumber}.`;
      }
    }
    return '';
  }, [modalOpen, form, classSchedules, editingId, classMap, teacherMap]);

  const openCreateModal = (opts?: {
    classId?: string;
    dayOfWeek?: ScheduleDay;
    periodNumber?: number;
  }) => {
    const chosenClass =
      (opts?.classId ? classMap.get(opts.classId) : undefined) ??
      (classFilter !== 'All' ? classMap.get(classFilter) : undefined) ??
      unscheduledClasses[0] ??
      classes[0];
    const periodMeta =
      PERIOD_DEFAULTS.find((p) => p.period === (opts?.periodNumber ?? 1)) ??
      PERIOD_DEFAULTS[0];
    const eligibleForChosen = chosenClass
      ? teachers.filter(
          (t) =>
            validateTeacherAssignmentForClass(
              t,
              { code: chosenClass.code, name: chosenClass.name },
              classes,
              chosenClass.id
            ).ok
        )
      : teachers;
    const preferredTeacherId =
      chosenClass?.teacherId &&
      eligibleForChosen.some((t) => t.id === chosenClass.teacherId)
        ? chosenClass.teacherId
        : teacherFilter !== 'All' &&
          eligibleForChosen.some((t) => t.id === teacherFilter)
        ? teacherFilter
        : eligibleForChosen[0]?.id ?? '';

    setEditingId(null);
    setForm({
      classId: chosenClass?.id ?? '',
      teacherId: preferredTeacherId,
      dayOfWeek: opts?.dayOfWeek ?? 'Monday',
      periodNumber: periodMeta.period,
      startTime: periodMeta.startTime,
      endTime: periodMeta.endTime,
      room: chosenClass?.room ?? '',
    });
    setModalOpen(true);
  };

  const openEditModal = (slot: ClassScheduleSlot) => {
    setEditingId(slot.id);
    setForm({
      classId: slot.classId,
      teacherId: slot.teacherId,
      dayOfWeek: slot.dayOfWeek,
      periodNumber: slot.periodNumber,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room,
    });
    setModalOpen(true);
  };

  const handleClassChange = (classId: string) => {
    const cls = classMap.get(classId);
    const eligibleForCls = cls
      ? teachers.filter(
          (t) =>
            validateTeacherAssignmentForClass(
              t,
              { code: cls.code, name: cls.name },
              classes,
              cls.id
            ).ok
        )
      : teachers;
    setForm((prev) => {
      const nextTeacherId =
        cls?.teacherId && eligibleForCls.some((t) => t.id === cls.teacherId)
          ? cls.teacherId
          : eligibleForCls.some((t) => t.id === prev.teacherId)
          ? prev.teacherId
          : eligibleForCls[0]?.id ?? '';
      return {
        ...prev,
        classId,
        teacherId: nextTeacherId,
        room: cls?.room || prev.room,
      };
    });
  };

  const handlePeriodChange = (periodNumber: number) => {
    const meta = PERIOD_DEFAULTS.find((p) => p.period === periodNumber);
    setForm((prev) => ({
      ...prev,
      periodNumber,
      startTime: meta?.startTime ?? prev.startTime,
      endTime: meta?.endTime ?? prev.endTime,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.classId || !form.teacherId || conflictMessage || subjectMismatchMessage) return;
    if (!form.startTime || !form.endTime || form.endTime <= form.startTime) return;
    setSubmitting(true);
    const ok = await onSaveSlot(
      {
        ...form,
        room: form.room.trim(),
      },
      editingId
    );
    setSubmitting(false);
    if (ok) {
      setModalOpen(false);
      setEditingId(null);
    }
  };

  const handleDelete = async () => {
    if (!editingId) return;
    setSubmitting(true);
    const ok = await onDeleteSlot(editingId);
    setSubmitting(false);
    if (ok) {
      setModalOpen(false);
      setEditingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            {isStudentView || isTeacherView ? 'My Weekly Schedule' : 'Weekly Class Schedule'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {activeYear ? `${activeYear.academicYear} · ` : ''}
            {isStudentView && studentClassLabel ? `${studentClassLabel} · ` : ''}
            {classSchedules.length} scheduled{' '}
            {classSchedules.length === 1 ? 'period' : 'periods'}
            {isStudentView
              ? ' for your class · Read-only timetable managed by the Registrar.'
              : isTeacherView
              ? ' assigned to you · Read-only timetable managed by the Registrar.'
              : ` across ${teachers.length} ${teachers.length === 1 ? 'teacher' : 'teachers'} · ${
                  canManageWeeklySchedule
                    ? 'Manage class days and period times for every teacher.'
                    : 'Read-only timetable — created and managed exclusively by the Registrar.'
                }`}
          </p>
        </div>

        {canManageWeeklySchedule ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onAutoAssign && (
              <button
                type="button"
                disabled={classes.length === 0 || teachers.length === 0}
                onClick={() => setAutoModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-medium text-emerald-800 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-900/60 dark:bg-[#1B2623] dark:text-emerald-300 dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
              >
                <Wand2 className="h-4 w-4" />
                Auto-Assign Schedule
              </button>
            )}
            <button
              type="button"
              disabled={classes.length === 0 || teachers.length === 0}
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Assign Day &amp; Time
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#B5C6BF] whitespace-nowrap shrink-0">
            <Lock className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            Managed by Registrar
          </div>
        )}
      </div>

      {/* Auto-Assign Result Summary */}
      {autoSummary && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-[#172621]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <div className="text-xs text-emerald-950 dark:text-[#D5E0DC]">
                <p className="font-semibold">
                  Scheduled {autoSummary.createdCount}{' '}
                  {autoSummary.createdCount === 1 ? 'period' : 'periods'} across{' '}
                  {autoSummary.scheduledClassesCount}{' '}
                  {autoSummary.scheduledClassesCount === 1 ? 'class' : 'classes'}
                  {autoSummary.updatedTeachersCount > 0
                    ? ` and assigned ${autoSummary.updatedTeachersCount} matching ${
                        autoSummary.updatedTeachersCount === 1 ? 'teacher' : 'teachers'
                      }`
                    : ''}
                  .
                </p>
                {autoSummary.skippedClasses.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[11px] text-amber-900 dark:text-amber-300">
                    {autoSummary.skippedClasses.map((item) => (
                      <li key={item.code}>
                        <span className="font-mono font-semibold">{item.code}</span> ·{' '}
                        {item.name}: {item.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoSummary(null)}
              aria-label="Dismiss auto-assign summary"
              className="rounded-lg p-1 text-emerald-700/70 hover:bg-emerald-100 dark:text-emerald-300/70 dark:hover:bg-[#23302C]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Pending / Unscheduled Classes */}
      {unscheduledClasses.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-amber-900 dark:text-amber-200">
                {unscheduledClasses.length}{' '}
                {unscheduledClasses.length === 1 ? 'Class Needs' : 'Classes Need'} Weekly Day
                &amp; Time
              </h2>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                {canManageWeeklySchedule
                  ? 'Select a class below to assign its teacher periods on the weekly timetable.'
                  : 'These subjects are waiting for the Secretary / Registrar to set their class days and times.'}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {unscheduledClasses.map((cls) => {
              const teacher = teacherMap.get(cls.teacherId);
              return canManageWeeklySchedule ? (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => openCreateModal({ classId: cls.id })}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-emerald-500 hover:text-emerald-800 dark:border-amber-800/70 dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                >
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {cls.code}
                  </span>
                  <span className="truncate max-w-[160px]">{cls.name}</span>
                  {teacher && (
                    <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                      · {teacher.fullName}
                    </span>
                  )}
                  <Plus className="h-3 w-3 text-emerald-600" />
                </button>
              ) : (
                <div
                  key={cls.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-white/80 px-3 py-1.5 text-xs text-slate-700 dark:border-amber-900/50 dark:bg-[#1B2623] dark:text-[#B5C6BF]"
                >
                  <span className="font-mono font-semibold">{cls.code}</span>
                  <span>{cls.name}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter weekly schedule by teacher"
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-[#D5E0DC]"
          >
            <option value="All">All Teachers ({teachers.length})</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} ({t.department})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter weekly schedule by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-[#D5E0DC]"
          >
            <option value="All">All Classes ({classes.length})</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </div>

        {(teacherFilter !== 'All' || classFilter !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setTeacherFilter('All');
              setClassFilter('All');
            }}
            className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400 self-start sm:self-auto"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Empty state if no classes/teachers exist */}
      {classes.length === 0 ? (
        <div className="rounded-2xl border border-emerald-100 bg-white px-6 py-12 text-center dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <Clock className="mx-auto h-8 w-8 text-slate-300 dark:text-[#3A5049]" />
          <p className="mt-3 text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
            {isStudentView
              ? 'No weekly classes are scheduled for your grade and section yet'
              : 'No subjects/classes created yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
            {isStudentView
              ? 'Once the Registrar publishes periods for your class, they will appear here automatically.'
              : 'Once Super Admin or Director adds subjects & classes, the Registrar can assign every teacher\'s weekly class days and times here.'}
          </p>
        </div>
      ) : (
        /* Weekly Timetable Grid */
        <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F6FAF8] text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-[#8FA49C]">
                  <th className="w-32 border-r border-slate-200 px-3 py-3 dark:border-[#2B3B36]">
                    Period / Time
                  </th>
                  {DAYS.map((day) => (
                    <th
                      key={day}
                      className="border-r border-slate-200 px-3 py-3 last:border-r-0 dark:border-[#2B3B36]"
                    >
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#2B3B36]">
                {PERIOD_DEFAULTS.map((pMeta) => (
                  <React.Fragment key={pMeta.period}>
                    <tr>
                      <td className="border-r border-slate-200 bg-[#F6FAF8]/60 px-3 py-3 align-top dark:border-[#2B3B36] dark:bg-[#131B19]/60">
                        <div className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                          {pMeta.label}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#8FA49C]">
                          {pMeta.startTime}–{pMeta.endTime}
                        </div>
                      </td>

                      {DAYS.map((day) => {
                        const cellSlots = slotsByCell.get(`${day}-${pMeta.period}`) ?? [];
                        return (
                          <td
                            key={day}
                            className="border-r border-slate-200 p-1.5 align-top last:border-r-0 dark:border-[#2B3B36]"
                          >
                            <div className="flex min-h-[68px] flex-col gap-1.5">
                              {cellSlots.map((slot) => {
                                const cls = classMap.get(slot.classId);
                                const teacher = teacherMap.get(slot.teacherId);
                                return canManageWeeklySchedule ? (
                                  <button
                                    key={slot.id}
                                    type="button"
                                    onClick={() => openEditModal(slot)}
                                    className="w-full rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 text-left transition-colors hover:border-emerald-500 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:hover:border-emerald-600"
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-mono text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                                        {cls?.code ?? 'CLASS'}
                                      </span>
                                      <span className="font-mono text-[10px] text-slate-500 dark:text-[#8FA49C]">
                                        {slot.startTime}–{slot.endTime}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 truncate font-medium text-slate-900 dark:text-[#E6ECE9]">
                                      {cls?.name ?? 'Subject'}
                                    </div>
                                    <div className="mt-0.5 truncate text-[10px] text-slate-600 dark:text-[#B5C6BF]">
                                      {teacher?.fullName ?? 'Unassigned'} · {slot.room}
                                    </div>
                                  </button>
                                ) : (
                                  <div
                                    key={slot.id}
                                    className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-2 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-mono text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                                        {cls?.code ?? 'CLASS'}
                                      </span>
                                      <span className="font-mono text-[10px] text-slate-500 dark:text-[#8FA49C]">
                                        {slot.startTime}–{slot.endTime}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 truncate font-medium text-slate-900 dark:text-[#E6ECE9]">
                                      {cls?.name ?? 'Subject'}
                                    </div>
                                    <div className="mt-0.5 truncate text-[10px] text-slate-600 dark:text-[#B5C6BF]">
                                      {teacher?.fullName ?? 'Unassigned'} · {slot.room}
                                    </div>
                                  </div>
                                );
                              })}

                              {canManageWeeklySchedule &&
                                (cellSlots.length === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCreateModal({
                                        dayOfWeek: day,
                                        periodNumber: pMeta.period,
                                      })
                                    }
                                    className="flex h-[68px] w-full items-center justify-center rounded-lg border border-dashed border-slate-200 text-[11px] font-medium text-slate-400 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40 hover:text-emerald-700 dark:border-[#2B3B36] dark:text-[#5B7068] dark:hover:border-emerald-700 dark:hover:text-emerald-400"
                                  >
                                    + Assign
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCreateModal({
                                        dayOfWeek: day,
                                        periodNumber: pMeta.period,
                                      })
                                    }
                                    className="rounded py-0.5 text-center text-[10px] font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-[#23302C]"
                                  >
                                    + Add another class
                                  </button>
                                ))}
                            </div>
                          </td>
                        );
                      })}
                    </tr>

                    {pMeta.breakAfter && (
                      <tr className="bg-slate-50/80 dark:bg-[#131B19]">
                        <td
                          colSpan={6}
                          className="px-4 py-1.5 text-center font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-[#6E857D]"
                        >
                          {pMeta.breakAfter}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Registrar Modal: Assign / Edit Weekly Period */}
      {canManageWeeklySchedule && modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {editingId ? 'Edit Weekly Period' : 'Assign Class Day & Time'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                  Secretary / Registrar weekly timetable assignment
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingId(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Subject / Class
                </label>
                <select
                  required
                  value={form.classId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                >
                  <option value="">Select subject/class...</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name} ({c.gradeLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Teacher
                </label>
                <select
                  required
                  value={form.teacherId}
                  onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
                  className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none dark:bg-[#131B19] dark:text-[#E6ECE9] ${
                    subjectMismatchMessage
                      ? 'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-700 dark:text-rose-200'
                      : 'border-slate-200 bg-white text-slate-900 dark:border-[#344640]'
                  }`}
                >
                  <option value="">Select teacher...</option>
                  {form.teacherId &&
                    !modalEligibleTeachers.some((t) => t.id === form.teacherId) &&
                    teacherMap.get(form.teacherId) && (
                      <option value={form.teacherId}>
                        {teacherMap.get(form.teacherId)!.fullName} (Mismatch:{' '}
                        {teacherMap.get(form.teacherId)!.department})
                      </option>
                    )}
                  {modalEligibleTeachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.department})
                    </option>
                  ))}
                </select>
                {modalRequiredDepartment && !subjectMismatchMessage && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    {modalEligibleTeachers.length > 0
                      ? `Showing ${modalRequiredDepartment} teachers only — teachers can handle multiple subjects within this department.`
                      : `No ${modalRequiredDepartment} teacher available for this class yet.`}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Class Day
                  </label>
                  <select
                    value={form.dayOfWeek}
                    onChange={(e) =>
                      setForm({ ...form, dayOfWeek: e.target.value as ScheduleDay })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Period
                  </label>
                  <select
                    value={form.periodNumber}
                    onChange={(e) => handlePeriodChange(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {PERIOD_DEFAULTS.map((p) => (
                      <option key={p.period} value={p.period}>
                        {p.label} ({p.startTime}–{p.endTime})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Start Time
                  </label>
                  <input
                    required
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    End Time
                  </label>
                  <input
                    required
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Room
                  </label>
                  <input
                    type="text"
                    value={form.room}
                    onChange={(e) => setForm({ ...form, room: e.target.value })}
                    placeholder="Room 201"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              {(subjectMismatchMessage || conflictMessage) && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                  {subjectMismatchMessage || conflictMessage}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                {editingId ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDelete()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Slot
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      setEditingId(null);
                    }}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      Boolean(conflictMessage) ||
                      Boolean(subjectMismatchMessage) ||
                      !form.classId ||
                      !form.teacherId
                    }
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Assign Period'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Registrar Modal: Auto-Assign Weekly Schedule */}
      {canManageWeeklySchedule && onAutoAssign && autoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  Auto-Assign Weekly Schedule
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                  Automatically builds conflict-free teacher and room periods
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAutoSubmitting(true);
                const result = await onAutoAssign(autoOptions);
                setAutoSubmitting(false);
                if (result) {
                  setAutoSummary(result);
                  setAutoModalOpen(false);
                }
              }}
              className="mt-5 space-y-4"
            >
              <div className="rounded-xl bg-[#F6FAF8] p-3 text-xs text-slate-600 dark:bg-[#131B19] dark:text-[#B5C6BF]">
                Currently{' '}
                <strong className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {unscheduledClasses.length}
                </strong>{' '}
                of {classes.length} classes have no periods scheduled yet, and{' '}
                <strong className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {classes.filter((c) => !c.teacherId).length}
                </strong>{' '}
                have no teacher assigned.
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Periods per Subject (per week)
                </label>
                <select
                  value={autoOptions.periodsPerClass}
                  onChange={(e) =>
                    setAutoOptions({
                      ...autoOptions,
                      periodsPerClass: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                >
                  <option value={1}>1 period / week</option>
                  <option value={2}>2 periods / week (Recommended)</option>
                  <option value={3}>3 periods / week</option>
                  <option value={4}>4 periods / week</option>
                  <option value={5}>5 periods / week (Daily)</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-[#D5E0DC]">
                <input
                  type="checkbox"
                  checked={autoOptions.onlyUnscheduled}
                  onChange={(e) =>
                    setAutoOptions({ ...autoOptions, onlyUnscheduled: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  <strong className="font-semibold">Only schedule unscheduled classes</strong>
                  <br />
                  <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Leaves classes you already scheduled untouched. Uncheck to top up any class
                    below the weekly target.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-[#D5E0DC]">
                <input
                  type="checkbox"
                  checked={autoOptions.autoAssignTeachers}
                  onChange={(e) =>
                    setAutoOptions({ ...autoOptions, autoAssignTeachers: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  <strong className="font-semibold">
                    Auto-assign matching teachers for unassigned classes
                  </strong>
                  <br />
                  <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Selects the lightest-loaded teacher in the exact same subject department.
                  </span>
                </span>
              </label>

              <p className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                Places subjects in random, non-sequential periods spread across different days
                while avoiding teacher, room, and grade-section conflicts.
              </p>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  disabled={autoSubmitting}
                  onClick={() => setAutoModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={autoSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Wand2 className="h-4 w-4" />
                  {autoSubmitting ? 'Assigning...' : 'Run Auto-Assign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
