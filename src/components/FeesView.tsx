import React, { useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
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
import { FeeInvoice, FeeStatus, Student } from '../types/school';

interface FeesViewProps {
  students: Student[];
  fees: FeeInvoice[];
  onMarkPaid: (id: string) => void;
  onAddInvoice: (invoice: Omit<FeeInvoice, 'id'>) => void;
  isDark?: boolean;
}

const STATUS_FILTERS: Array<'All' | FeeStatus> = ['All', 'Paid', 'Pending', 'Overdue'];

export const FeesView: React.FC<FeesViewProps> = ({
  students,
  fees,
  onMarkPaid,
  onAddInvoice,
  isDark = false,
}) => {
  const [filter, setFilter] = useState<'All' | FeeStatus>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState({
    studentId: students[0]?.id ?? '',
    term: 'Semester 1',
    amount: '12500',
    dueDate: '2026-12-30',
  });

  const studentMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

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
    const grades = ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
    return grades.map((grade) => {
      let paid = 0;
      let unpaid = 0;
      for (const inv of fees) {
        const stu = studentMap.get(inv.studentId);
        if (stu?.gradeLevel === grade) {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.studentId) return;
    const nextNum = 4401 + fees.length;
    onAddInvoice({
      invoiceNumber: `DB-2026-${nextNum}`,
      studentId: formState.studentId,
      term: formState.term,
      amount: Math.max(100, Number(formState.amount) || 2450),
      dueDate: formState.dueDate,
      status: 'Pending',
    });
    setIsModalOpen(false);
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

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Create Fee Bill
        </button>
      </div>

      {/* Recharts Visual Breakdown: Paid vs Pending Tuition Revenue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Donut Breakdown */}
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

        {/* Grouped Bar Chart by Grade Level */}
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
                <th className="px-4 py-3">Semester</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount (ETB)</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {filtered.map((inv) => {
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
                    <td className="px-4 py-3 text-slate-600 dark:text-[#B5C6BF]">
                      {inv.term}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-[#8FA49C]">
                      {inv.dueDate}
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
                        {inv.paidDate ? ` · ${inv.paidDate}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                      ETB {inv.amount.toLocaleString()}
                    </td>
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Create School Fee Bill
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Student
                </label>
                <select
                  value={formState.studentId}
                  onChange={(e) => setFormState({ ...formState, studentId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Amount (ETB)
                  </label>
                  <input
                    required
                    type="number"
                    min={100}
                    value={formState.amount}
                    onChange={(e) => setFormState({ ...formState, amount: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Due Date
                  </label>
                  <input
                    required
                    type="date"
                    value={formState.dueDate}
                    onChange={(e) => setFormState({ ...formState, dueDate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Save Fee Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
