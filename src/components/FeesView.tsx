import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  FilePlus2,
  Pencil,
  Plus,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EthiopianDatePicker } from './EthiopianDatePicker';
import { useCalendar } from '../lib/calendarContext';
import {
  AcademicYearSchedule,
  FeeInvoice,
  FeePaymentPlan,
  FeeSchedule,
  FeeStatus,
  Student,
} from '../types/school';

interface FeesViewProps {
  students: Student[];
  academicYears: AcademicYearSchedule[];
  feeSchedules: FeeSchedule[];
  fees: FeeInvoice[];
  userRole: string;
  canSetFeeSchedules: boolean;
  canApproveFeeSchedules: boolean;
  canManageFees: boolean;
  onSaveSchedule: (payload: {
    academicYearId: string;
    gradeLevel: string;
    semester: string;
    semesterAmount: number;
  }) => Promise<boolean>;
  onNavigateToCalendar: () => void;
  onDecideSchedule: (
    id: string,
    decision: 'Approved' | 'Rejected',
    note: string
  ) => Promise<boolean>;
  onGenerateInvoices: (payload: {
    scheduleId: string;
    paymentPlan: FeePaymentPlan;
    studentId?: string;
    applyToGrade?: boolean;
    dueDate: string;
  }) => Promise<boolean>;
  onMarkPaid: (id: string) => void;
  isDark?: boolean;
}

const STATUS_FILTERS: Array<'All' | FeeStatus> = ['All', 'Paid', 'Pending', 'Overdue'];
const GRADE_LEVELS = ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
const SEMESTERS = ['Semester 1', 'Semester 2'];

export const FeesView: React.FC<FeesViewProps> = ({
  students,
  academicYears,
  feeSchedules,
  fees,
  userRole,
  canSetFeeSchedules,
  canApproveFeeSchedules,
  canManageFees,
  onSaveSchedule,
  onNavigateToCalendar,
  onDecideSchedule,
  onGenerateInvoices,
  onMarkPaid,
  isDark = false,
}) => {
  const { formatDate, mode: calendarMode } = useCalendar();
  const activeAcademicYear = useMemo(
    () => academicYears.find((ay) => ay.isActive) ?? academicYears[0] ?? null,
    [academicYears]
  );
  const [filter, setFilter] = useState<'All' | FeeStatus>('All');
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [decisionTarget, setDecisionTarget] = useState<{
    schedule: FeeSchedule;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [studentPlanTarget, setStudentPlanTarget] = useState<FeeSchedule | null>(null);
  const [studentPlanChoice, setStudentPlanChoice] = useState<FeePaymentPlan>('Full Semester');
  const [studentDueDate, setStudentDueDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [submitting, setSubmitting] = useState(false);

  const [scheduleForm, setScheduleForm] = useState({
    academicYearId: '',
    gradeLevel: 'Grade 9',
    semester: 'Semester 1',
    semesterAmount: '12500',
  });

  const approvedSchedules = useMemo(
    () => feeSchedules.filter((s) => s.status === 'Approved'),
    [feeSchedules]
  );

  const pendingApprovalCount = useMemo(
    () => feeSchedules.filter((s) => s.status === 'Pending Approval').length,
    [feeSchedules]
  );

  const [generateForm, setGenerateForm] = useState({
    scheduleId: '',
    applyToGrade: true,
    studentId: '',
    paymentPlan: 'Full Semester' as FeePaymentPlan,
    dueDate: new Date().toISOString().slice(0, 10),
  });

  const studentMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const selectedGenerateSchedule = useMemo(
    () => approvedSchedules.find((s) => s.id === generateForm.scheduleId) ?? approvedSchedules[0],
    [approvedSchedules, generateForm.scheduleId]
  );

  const matchingGradeStudents = useMemo(() => {
    if (!selectedGenerateSchedule) return [];
    return students.filter((s) => s.gradeLevel === selectedGenerateSchedule.gradeLevel);
  }, [students, selectedGenerateSchedule]);

  const ownStudent = userRole === 'student' ? students[0] : undefined;

  const billedScheduleIdsForStudent = useMemo(() => {
    if (!ownStudent) return new Set<string>();
    return new Set(
      fees
        .filter((f) => f.studentId === ownStudent.id && f.scheduleId)
        .map((f) => f.scheduleId as string)
    );
  }, [fees, ownStudent]);

  const filtered = useMemo(() => {
    return fees.filter((f) => filter === 'All' || f.status === filter);
  }, [fees, filter]);

  const totals = useMemo(() => {
    return fees.reduce(
      (acc, f) => {
        if (f.status === 'Paid') acc.paid += f.amount;
        else if (f.status === 'Pending') acc.pending += f.amount;
        else acc.overdue += f.amount;
        return acc;
      },
      { paid: 0, pending: 0, overdue: 0 }
    );
  }, [fees]);

  const totalBilled = totals.paid + totals.pending + totals.overdue;
  const collectionPct = totalBilled > 0 ? Math.round((totals.paid / totalBilled) * 100) : 0;

  const pieData = useMemo(
    () => [
      { name: 'Paid Fees', value: totals.paid, color: '#059669' },
      { name: 'Waiting Payment', value: totals.pending, color: '#D97706' },
      { name: 'Overdue', value: totals.overdue, color: '#DC2626' },
    ],
    [totals]
  );

  const gradeBreakdownData = useMemo(() => {
    return GRADE_LEVELS.map((grade) => {
      let paid = 0;
      let unpaid = 0;
      for (const inv of fees) {
        const stu = studentMap.get(inv.studentId);
        const invGrade = inv.gradeLevel || stu?.gradeLevel;
        if (invGrade === grade) {
          if (inv.status === 'Paid') paid += inv.amount;
          else unpaid += inv.amount;
        }
      }
      return {
        grade,
        Paid: paid,
        Pending: unpaid,
      };
    });
  }, [fees, studentMap]);

  const selectedAcademicYear = useMemo(
    () =>
      academicYears.find((ay) => ay.id === scheduleForm.academicYearId) ??
      activeAcademicYear,
    [academicYears, scheduleForm.academicYearId, activeAcademicYear]
  );

  const selectedSemesterMeta = useMemo(() => {
    if (!selectedAcademicYear) return null;
    if (scheduleForm.semester === 'Semester 2') {
      return {
        startDate: selectedAcademicYear.sem2StartDate,
        endDate: selectedAcademicYear.sem2EndDate,
        monthsCount: selectedAcademicYear.sem2Months,
      };
    }
    return {
      startDate: selectedAcademicYear.sem1StartDate,
      endDate: selectedAcademicYear.sem1EndDate,
      monthsCount: selectedAcademicYear.sem1Months,
    };
  }, [selectedAcademicYear, scheduleForm.semester]);

  const liveMonthlyPreview = useMemo(() => {
    const amt = Number(scheduleForm.semesterAmount);
    const months = selectedSemesterMeta?.monthsCount ?? 0;
    if (!Number.isFinite(amt) || amt <= 0 || months < 1) {
      return 0;
    }
    return Math.round((amt / months) * 100) / 100;
  }, [scheduleForm.semesterAmount, selectedSemesterMeta]);

  const openNewScheduleModal = (existing?: FeeSchedule) => {
    if (existing) {
      setScheduleForm({
        academicYearId: existing.academicYearId || activeAcademicYear?.id || '',
        gradeLevel: existing.gradeLevel,
        semester: existing.semester,
        semesterAmount: String(existing.semesterAmount),
      });
    } else {
      setScheduleForm({
        academicYearId: activeAcademicYear?.id || '',
        gradeLevel: 'Grade 9',
        semester: 'Semester 1',
        semesterAmount: '12500',
      });
    }
    setIsScheduleModalOpen(true);
  };

  const openGenerateModal = (presetScheduleId?: string) => {
    const defaultSched =
      approvedSchedules.find((s) => s.id === presetScheduleId) ?? approvedSchedules[0];
    const firstStu = defaultSched
      ? students.find((s) => s.gradeLevel === defaultSched.gradeLevel)
      : undefined;
    setGenerateForm({
      scheduleId: defaultSched?.id ?? '',
      applyToGrade: true,
      studentId: firstStu?.id ?? '',
      paymentPlan: 'Full Semester',
      dueDate: defaultSched?.startDate || new Date().toISOString().slice(0, 10),
    });
    setIsGenerateModalOpen(true);
  };

  const handleSaveScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAcademicYear) return;
    setSubmitting(true);
    const ok = await onSaveSchedule({
      academicYearId: selectedAcademicYear.id,
      gradeLevel: scheduleForm.gradeLevel,
      semester: scheduleForm.semester,
      semesterAmount: Number(scheduleForm.semesterAmount),
    });
    setSubmitting(false);
    if (ok) setIsScheduleModalOpen(false);
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setSubmitting(true);
    const ok = await onDecideSchedule(
      decisionTarget.schedule.id,
      decisionTarget.decision,
      decisionNote.trim()
    );
    setSubmitting(false);
    if (ok) {
      setDecisionTarget(null);
      setDecisionNote('');
    }
  };

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGenerateSchedule) return;
    setSubmitting(true);
    const ok = await onGenerateInvoices({
      scheduleId: selectedGenerateSchedule.id,
      paymentPlan: generateForm.paymentPlan,
      applyToGrade: generateForm.applyToGrade,
      studentId: generateForm.applyToGrade
        ? undefined
        : generateForm.studentId || matchingGradeStudents[0]?.id,
      dueDate: generateForm.dueDate,
    });
    setSubmitting(false);
    if (ok) setIsGenerateModalOpen(false);
  };

  const handleStudentPlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentPlanTarget) return;
    setSubmitting(true);
    const ok = await onGenerateInvoices({
      scheduleId: studentPlanTarget.id,
      paymentPlan: studentPlanChoice,
      dueDate: studentDueDate,
    });
    setSubmitting(false);
    if (ok) setStudentPlanTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            School Fees &amp; Payments (ETB)
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            Paid:{' '}
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              ETB {totals.paid.toLocaleString()}
            </span>{' '}
            · Waiting Payment:{' '}
            <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
              ETB {totals.pending.toLocaleString()}
            </span>{' '}
            · Late (Overdue):{' '}
            <span className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
              ETB {totals.overdue.toLocaleString()}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canSetFeeSchedules && (
            <button
              type="button"
              onClick={() => openNewScheduleModal()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Set Class Fee
            </button>
          )}
          {canManageFees && approvedSchedules.length > 0 && (
            <button
              type="button"
              onClick={() => openGenerateModal()}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-4 py-2 text-sm font-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#1B2623] dark:text-emerald-300 dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="h-4 w-4" />
              Generate Bills
            </button>
          )}
        </div>
      </div>

      {/* Class-Level Semester Fee Schedule & Director Approval */}
      <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B3B36]">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Class-Level Semester Fee Schedule
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
              {canApproveFeeSchedules
                ? pendingApprovalCount > 0
                  ? `${pendingApprovalCount} class fee schedule(s) waiting for your approval before students can be billed.`
                  : 'Review and approve semester tuition rates set by the Super Admin.'
                : canSetFeeSchedules
                ? 'Set semester tuition once per class level (Grades 9–12). Every new or edited rate requires Director approval.'
                : userRole === 'student'
                ? 'Choose to pay your approved semester fee in full or in equal monthly installments.'
                : userRole === 'parent'
                ? 'Approved semester tuition rate for your linked student’s class level.'
                : 'Issue full-semester or monthly installment bills strictly from Director-approved class rates.'}
            </p>
          </div>
          {canApproveFeeSchedules && pendingApprovalCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
              <Clock className="h-3.5 w-3.5" />
              {pendingApprovalCount} Pending Approval
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                <th className="px-6 py-3">Class Level</th>
                <th className="px-4 py-3">Year &amp; Semester</th>
                <th className="px-4 py-3 text-right">Full Semester (ETB)</th>
                <th className="px-4 py-3 text-right">Per Month (ETB)</th>
                <th className="px-4 py-3">Approval Status</th>
                {(canSetFeeSchedules ||
                  canApproveFeeSchedules ||
                  canManageFees ||
                  userRole === 'student') && (
                  <th className="px-6 py-3 text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {feeSchedules.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      canSetFeeSchedules ||
                      canApproveFeeSchedules ||
                      canManageFees ||
                      userRole === 'student'
                        ? 6
                        : 5
                    }
                    className="px-6 py-10 text-center text-xs text-slate-500 dark:text-[#8FA49C]"
                  >
                    {canSetFeeSchedules
                      ? 'No class-level fee schedules set yet. Click "Set Class Fee" to submit a semester rate for Director approval.'
                      : userRole === 'student' || userRole === 'parent'
                      ? 'No Director-approved fee schedule is published for this class level yet.'
                      : 'No class-level fee schedules available yet.'}
                  </td>
                </tr>
              ) : (
                feeSchedules.map((sched) => {
                  const alreadyChosen =
                    userRole === 'student' && billedScheduleIdsForStudent.has(sched.id);
                  return (
                    <tr
                      key={sched.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#23302C]/40"
                    >
                      <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-[#E6ECE9]">
                        {sched.gradeLevel}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 dark:text-[#B5C6BF]">
                        <div>
                          {sched.academicYear} · {sched.semester}
                          <span className="ml-1.5 text-xs text-slate-400">
                            ({sched.monthsCount} mos)
                          </span>
                        </div>
                        {sched.startDate && sched.endDate && (
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                            {formatDate(sched.startDate)} → {formatDate(sched.endDate)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                        ETB {sched.semesterAmount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-[#D5E0DC]">
                        ETB {sched.monthlyAmount.toLocaleString()}/mo
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              sched.status === 'Approved'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : sched.status === 'Pending Approval'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {sched.status === 'Approved' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            ) : sched.status === 'Pending Approval' ? (
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {sched.status}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                            Set by {sched.setByName}
                            {sched.approvedByName && sched.approvedAt
                              ? ` · ${sched.status} by ${sched.approvedByName} (${formatDate(sched.approvedAt)})`
                              : ''}
                          </span>
                          {sched.directorNote && (
                            <span className="text-[11px] italic text-slate-500 dark:text-[#8FA49C]">
                              Note: {sched.directorNote}
                            </span>
                          )}
                        </div>
                      </td>
                      {(canSetFeeSchedules ||
                        canApproveFeeSchedules ||
                        canManageFees ||
                        userRole === 'student') && (
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {canApproveFeeSchedules && (
                              <>
                                {sched.status !== 'Approved' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDecisionNote('');
                                      setDecisionTarget({
                                        schedule: sched,
                                        decision: 'Approved',
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Approve
                                  </button>
                                )}
                                {sched.status !== 'Rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDecisionNote('');
                                      setDecisionTarget({
                                        schedule: sched,
                                        decision: 'Rejected',
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Reject
                                  </button>
                                )}
                              </>
                            )}
                            {canSetFeeSchedules && (
                              <button
                                type="button"
                                onClick={() => openNewScheduleModal(sched)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                            )}
                            {canManageFees && sched.status === 'Approved' && (
                              <button
                                type="button"
                                onClick={() => openGenerateModal(sched.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-300 dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
                              >
                                <FilePlus2 className="h-3 w-3" />
                                Bill
                              </button>
                            )}
                            {userRole === 'student' && sched.status === 'Approved' && (
                              alreadyChosen ? (
                                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                  Plan Selected
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStudentPlanChoice('Full Semester');
                                    setStudentDueDate(
                                      sched.startDate || new Date().toISOString().slice(0, 10)
                                    );
                                    setStudentPlanTarget(sched);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                                >
                                  Choose Payment Plan
                                </button>
                              )
                            )}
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

      {/* Recharts Visual Breakdown: Paid vs Pending Tuition Revenue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623] lg:col-span-5">
          <div className="border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
              Paid vs. Unpaid Fees
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
              {collectionPct}% of ETB {totalBilled.toLocaleString()} total fees collected
            </p>
          </div>

          <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-48 w-48 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={80}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => `ETB ${Number(value ?? 0).toLocaleString()}`}
                    contentStyle={{
                      backgroundColor: isDark ? '#1B2623' : '#ffffff',
                      borderColor: isDark ? '#2B3B36' : '#d1fae5',
                      color: isDark ? '#E6ECE9' : '#0f172a',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                  {collectionPct}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                  Collected
                </span>
              </div>
            </div>

            <div className="w-full space-y-3">
              {pieData.map((item) => {
                const pct =
                  totalBilled > 0 ? Math.round((item.value / totalBilled) * 100) : 0;
                return (
                  <div
                    key={item.name}
                    className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0 last:pb-0 dark:border-[#2B3B36]"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-[#B5C6BF]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.name}</span>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                        ETB {item.value.toLocaleString()}
                      </span>
                      <span className="ml-1.5 text-slate-400">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623] lg:col-span-7">
          <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B3B36]">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Fee Collection by Grade (High School &amp; Prep)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                Grades 9–10 (High School) and Grades 11–12 (Preparatory)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-[#B5C6BF] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
                Paid
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                Still Due
              </span>
            </div>
          </div>

          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={gradeBreakdownData}
                margin={{ top: 8, right: 8, left: 10, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={isDark ? '#2B3B36' : '#e2e8f0'}
                />
                <XAxis
                  dataKey="grade"
                  tick={{ fontSize: 12, fill: isDark ? '#9BB0A8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: isDark ? '#9BB0A8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tickFormatter={(v) => `ETB ${Number(v).toLocaleString()}`}
                />
                <Tooltip
                  formatter={(value) => `ETB ${Number(value ?? 0).toLocaleString()}`}
                  contentStyle={{
                    backgroundColor: isDark ? '#1B2623' : '#ffffff',
                    borderColor: isDark ? '#2B3B36' : '#d1fae5',
                    color: isDark ? '#E6ECE9' : '#0f172a',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Paid" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Pending" fill="#F59E0B" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Status Filter Tabs */}
      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#1B2623]">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === st
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Tuition Invoice Table */}
      <div className="overflow-hidden rounded-2xl border border-emerald-100 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                <th className="px-6 py-3">Bill Number</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Class &amp; Semester</th>
                <th className="px-4 py-3">Payment Plan</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount (ETB)</th>
                {canManageFees && <th className="px-6 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageFees ? 8 : 7}
                    className="px-6 py-12 text-center text-xs text-slate-500 dark:text-[#8FA49C]"
                  >
                    No fee invoices found in the database yet.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => {
                  const stu = studentMap.get(inv.studentId);
                  return (
                    <tr
                      key={inv.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#23302C]/40"
                    >
                      <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-600 dark:text-[#B5C6BF]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-[#E6ECE9]">
                        {stu?.fullName ?? 'Unknown'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-[#B5C6BF]">
                        {inv.gradeLevel || stu?.gradeLevel || '—'} · {inv.term}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-[#B5C6BF]">
                        {inv.paymentPlan === 'Monthly'
                          ? inv.installmentLabel || 'Monthly'
                          : 'Full Semester'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-[#8FA49C]">
                        {formatDate(inv.dueDate)}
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
                          {inv.paidDate ? ` · ${formatDate(inv.paidDate)}` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                        ETB {inv.amount.toLocaleString()}
                      </td>
                      {canManageFees && (
                        <td className="px-6 py-3 text-right">
                          {inv.status !== 'Paid' ? (
                            <button
                              type="button"
                              onClick={() => onMarkPaid(inv.id)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
                            >
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              Mark as Paid
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Paid</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Super Admin Modal: Set / Revise Class-Level Semester Fee */}
      {canSetFeeSchedules && isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Set Class-Level Semester Fee
              </h2>
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {!selectedAcademicYear || !selectedSemesterMeta ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
                  <p className="font-semibold">Academic Year Schedule Required</p>
                  <p className="mt-1 opacity-90">
                    The School Director must create and activate the whole-year academic schedule
                    first. Class fee dates and month counts automatically follow that official
                    schedule.
                  </p>
                </div>
                <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                  <button
                    type="button"
                    onClick={() => setIsScheduleModalOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsScheduleModalOpen(false);
                      onNavigateToCalendar();
                    }}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                  >
                    View Academic Calendar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveScheduleSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Director&apos;s Academic Year Schedule
                  </label>
                  <select
                    value={selectedAcademicYear.id}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, academicYearId: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {academicYears.map((ay) => (
                      <option key={ay.id} value={ay.id}>
                        {ay.academicYear}
                        {ay.isActive ? ' (Active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Class Level
                    </label>
                    <select
                      value={scheduleForm.gradeLevel}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, gradeLevel: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    >
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Semester
                    </label>
                    <select
                      value={scheduleForm.semester}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, semester: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    >
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Locked schedule preview pulled straight from Director's Academic Year */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700 dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-[#D5E0DC]">
                  <div className="flex items-center justify-between font-medium">
                    <span>
                      {selectedAcademicYear.academicYear} · {scheduleForm.semester}
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                      {selectedSemesterMeta.monthsCount}{' '}
                      {selectedSemesterMeta.monthsCount === 1 ? 'Month' : 'Months'}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    {formatDate(selectedSemesterMeta.startDate)} →{' '}
                    {formatDate(selectedSemesterMeta.endDate)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Locked to the Director&apos;s official year schedule (set by{' '}
                    {selectedAcademicYear.createdByName}).
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Full Semester Fee (ETB)
                  </label>
                  <input
                    required
                    type="number"
                    min={100}
                    max={1000000}
                    step="0.01"
                    value={scheduleForm.semesterAmount}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, semesterAmount: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>

                <div className="rounded-lg border border-emerald-100 bg-emerald-50/70 p-3 text-xs text-emerald-900 dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-emerald-200">
                  <div className="flex items-center justify-between font-medium">
                    <span>
                      Monthly Option Preview ({selectedSemesterMeta.monthsCount}×)
                    </span>
                    <span className="font-mono tabular-nums">
                      ETB {liveMonthlyPreview.toLocaleString()} / month
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-emerald-800/80 dark:text-[#8FA49C]">
                    Submitting sends this schedule to the Director for approval. Students cannot be
                    billed at this rate until approved.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                  <button
                    type="button"
                    onClick={() => setIsScheduleModalOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {submitting ? 'Submitting...' : 'Submit for Approval'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Director Modal: Approve / Reject Class-Level Fee Schedule */}
      {canApproveFeeSchedules && decisionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                {decisionTarget.decision === 'Approved'
                  ? 'Approve Class Fee Schedule'
                  : 'Reject Class Fee Schedule'}
              </h2>
              <button
                type="button"
                onClick={() => setDecisionTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmDecision} className="mt-5 space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#D5E0DC]">
                <div className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {decisionTarget.schedule.gradeLevel} ·{' '}
                  {decisionTarget.schedule.academicYear} · {decisionTarget.schedule.semester}
                </div>
                {decisionTarget.schedule.startDate && decisionTarget.schedule.endDate && (
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Dates: {formatDate(decisionTarget.schedule.startDate)} →{' '}
                    {formatDate(decisionTarget.schedule.endDate)}
                  </div>
                )}
                <div className="mt-1 font-mono tabular-nums">
                  Full Semester: ETB {decisionTarget.schedule.semesterAmount.toLocaleString()} ·
                  Monthly: ETB {decisionTarget.schedule.monthlyAmount.toLocaleString()} ×{' '}
                  {decisionTarget.schedule.monthsCount} mos
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Director Note (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={255}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={
                    decisionTarget.decision === 'Approved'
                      ? 'Approved for the academic semester.'
                      : 'Explain what should be adjusted.'
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setDecisionTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60 ${
                    decisionTarget.decision === 'Approved'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting
                    ? 'Saving...'
                    : decisionTarget.decision === 'Approved'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Secretary / Super Admin Modal: Generate Bills from Approved Class Schedule */}
      {canManageFees && isGenerateModalOpen && selectedGenerateSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Generate Bills from Approved Fee
              </h2>
              <button
                type="button"
                onClick={() => setIsGenerateModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleGenerateSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Approved Class Schedule
                </label>
                <select
                  value={selectedGenerateSchedule.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const nextSched = approvedSchedules.find((s) => s.id === nextId);
                    const firstStu = nextSched
                      ? students.find((s) => s.gradeLevel === nextSched.gradeLevel)
                      : undefined;
                    setGenerateForm({
                      ...generateForm,
                      scheduleId: nextId,
                      studentId: firstStu?.id ?? '',
                      dueDate: nextSched?.startDate || generateForm.dueDate,
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                >
                  {approvedSchedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.gradeLevel} · {s.academicYear} · {s.semester} (ETB{' '}
                      {s.semesterAmount.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Apply To
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGenerateForm({ ...generateForm, applyToGrade: true })}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      generateForm.applyToGrade
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 dark:border-[#344640] dark:text-[#B5C6BF]'
                    }`}
                  >
                    Entire {selectedGenerateSchedule.gradeLevel} ({matchingGradeStudents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenerateForm({ ...generateForm, applyToGrade: false })}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      !generateForm.applyToGrade
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 dark:border-[#344640] dark:text-[#B5C6BF]'
                    }`}
                  >
                    Single Student
                  </button>
                </div>
              </div>

              {!generateForm.applyToGrade && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Student in {selectedGenerateSchedule.gradeLevel}
                  </label>
                  <select
                    value={generateForm.studentId || matchingGradeStudents[0]?.id || ''}
                    onChange={(e) =>
                      setGenerateForm({ ...generateForm, studentId: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {matchingGradeStudents.length === 0 ? (
                      <option value="">No students in {selectedGenerateSchedule.gradeLevel}</option>
                    ) : (
                      matchingGradeStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.studentCode})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Payment Plan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setGenerateForm({ ...generateForm, paymentPlan: 'Full Semester' })
                    }
                    className={`rounded-lg border p-3 text-left text-xs transition-colors ${
                      generateForm.paymentPlan === 'Full Semester'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-200'
                        : 'border-slate-200 text-slate-700 dark:border-[#344640] dark:text-[#B5C6BF]'
                    }`}
                  >
                    <div className="font-semibold">Full Semester</div>
                    <div className="mt-0.5 font-mono tabular-nums">
                      ETB {selectedGenerateSchedule.semesterAmount.toLocaleString()}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenerateForm({ ...generateForm, paymentPlan: 'Monthly' })}
                    className={`rounded-lg border p-3 text-left text-xs transition-colors ${
                      generateForm.paymentPlan === 'Monthly'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-200'
                        : 'border-slate-200 text-slate-700 dark:border-[#344640] dark:text-[#B5C6BF]'
                    }`}
                  >
                    <div className="font-semibold">
                      Monthly ({selectedGenerateSchedule.monthsCount}×)
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums">
                      ETB {selectedGenerateSchedule.monthlyAmount.toLocaleString()}/mo
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  {generateForm.paymentPlan === 'Monthly'
                    ? `First Month Due Date (${calendarMode === 'EC' ? 'E.C.' : 'G.C.'})`
                    : `Due Date (${calendarMode === 'EC' ? 'E.C.' : 'G.C.'})`}
                </label>
                <EthiopianDatePicker
                  required
                  ariaLabel="Due date"
                  value={generateForm.dueDate}
                  onChange={(iso) => setGenerateForm({ ...generateForm, dueDate: iso })}
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setIsGenerateModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || matchingGradeStudents.length === 0}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? 'Generating...' : 'Generate Bills'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Modal: Choose Full Semester or Monthly Payment Plan */}
      {userRole === 'student' && studentPlanTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Choose Semester Payment Plan
              </h2>
              <button
                type="button"
                onClick={() => setStudentPlanTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleStudentPlanSubmit} className="mt-5 space-y-4">
              <div className="text-xs text-slate-600 dark:text-[#B5C6BF]">
                {studentPlanTarget.gradeLevel} · {studentPlanTarget.academicYear} ·{' '}
                {studentPlanTarget.semester}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStudentPlanChoice('Full Semester')}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    studentPlanChoice === 'Full Semester'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-200'
                      : 'border-slate-200 text-slate-700 dark:border-[#344640] dark:text-[#B5C6BF]'
                  }`}
                >
                  <div className="text-sm font-semibold">Full Semester</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                    ETB {studentPlanTarget.semesterAmount.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] opacity-80">1 payment for the semester</div>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentPlanChoice('Monthly')}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    studentPlanChoice === 'Monthly'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-200'
                      : 'border-slate-200 text-slate-700 dark:border-[#344640] dark:text-[#B5C6BF]'
                  }`}
                >
                  <div className="text-sm font-semibold">Monthly Plan</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                    ETB {studentPlanTarget.monthlyAmount.toLocaleString()}/mo
                  </div>
                  <div className="mt-1 text-[11px] opacity-80">
                    {studentPlanTarget.monthsCount} equal monthly payments
                  </div>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                After confirming, your pending bill(s) will appear below. The Secretary marks them
                Paid once your payment is received.
              </p>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setStudentPlanTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? 'Confirming...' : `Confirm ${studentPlanChoice}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
