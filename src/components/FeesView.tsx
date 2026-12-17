import React, { useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { FeeInvoice, FeeStatus, Student } from '../types/school';

interface FeesViewProps {
  students: Student[];
  fees: FeeInvoice[];
  onMarkPaid: (id: string) => void;
  onAddInvoice: (invoice: Omit<FeeInvoice, 'id'>) => void;
}

const STATUS_FILTERS: Array<'All' | FeeStatus> = ['All', 'Paid', 'Pending', 'Overdue'];

export const FeesView: React.FC<FeesViewProps> = ({
  students,
  fees,
  onMarkPaid,
  onAddInvoice,
}) => {
  const [filter, setFilter] = useState<'All' | FeeStatus>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState({
    studentId: students[0]?.id ?? '',
    term: 'Fall 2026',
    amount: '2450',
    dueDate: '2026-12-30',
  });

  const studentMap = new Map(students.map((s) => [s.id, s]));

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.studentId) return;
    const nextNum = 4401 + fees.length;
    onAddInvoice({
      invoiceNumber: `INV-2026-${nextNum}`,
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
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Tuition &amp; Fee Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Collected{' '}
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              ${totals.paid.toLocaleString()}
            </span>{' '}
            · Pending{' '}
            <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
              ${totals.pending.toLocaleString()}
            </span>{' '}
            · Overdue{' '}
            <span className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
              ${totals.overdue.toLocaleString()}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Issue Invoice
        </button>
      </div>

      {/* Collection Progress Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Fall 2026 Tuition Collection Progress
          </span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {collectionPct}% collected (${totals.paid.toLocaleString()} / ${totalBilled.toLocaleString()})
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-200 dark:bg-emerald-500"
            style={{ width: `${collectionPct}%` }}
          />
        </div>
      </div>

      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === st
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-6 py-3">Invoice</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Term</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((inv) => {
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
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {inv.term}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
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
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      ${inv.amount.toLocaleString()}
                    </td>
                    <td className="px-6 py-3 text-right">
                      {inv.status !== 'Paid' ? (
                        <button
                          type="button"
                          onClick={() => onMarkPaid(inv.id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          Record Payment
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Settled</span>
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
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Issue Tuition Invoice
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Student
                </label>
                <select
                  value={formState.studentId}
                  onChange={(e) => setFormState({ ...formState, studentId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Amount (USD)
                  </label>
                  <input
                    required
                    type="number"
                    min={100}
                    value={formState.amount}
                    onChange={(e) => setFormState({ ...formState, amount: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Due Date
                  </label>
                  <input
                    required
                    type="date"
                    value={formState.dueDate}
                    onChange={(e) => setFormState({ ...formState, dueDate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Create Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
