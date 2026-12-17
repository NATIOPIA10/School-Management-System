import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { GradeRecord, Student } from '../types/school';

interface GradesViewProps {
  students: Student[];
  grades: GradeRecord[];
  onUpdateGrade: (
    id: string,
    field: 'midterm' | 'finalExam' | 'coursework',
    value: number
  ) => void;
}

function getLetterGrade(score: number): string {
  if (score >= 93) return 'A';
  if (score >= 90) return 'A-';
  if (score >= 87) return 'B+';
  if (score >= 83) return 'B';
  if (score >= 80) return 'B-';
  if (score >= 77) return 'C+';
  if (score >= 73) return 'C';
  return 'C-';
}

export const GradesView: React.FC<GradesViewProps> = ({
  students,
  grades,
  onUpdateGrade,
}) => {
  const [query, setQuery] = useState('');
  const studentMap = new Map(students.map((s) => [s.id, s]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return grades.filter((g) => {
      const stu = studentMap.get(g.studentId);
      if (!q) return true;
      return (
        g.subject.toLowerCase().includes(q) ||
        (stu?.fullName.toLowerCase().includes(q) ?? false) ||
        (stu?.studentCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [grades, query, studentMap]);

  const classAverage = useMemo(() => {
    if (filtered.length === 0) return 0;
    const sum = filtered.reduce(
      (acc, r) => acc + r.midterm * 0.3 + r.finalExam * 0.4 + r.coursework * 0.3,
      0
    );
    return sum / filtered.length;
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Academic Gradebook
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Weighted formula: 30% Midterm · 40% Final Exam · 30% Coursework · Cohort average{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {classAverage.toFixed(1)}%
            </span>
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by student or subject..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-6 py-3">Student</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3 text-right">Midterm (30%)</th>
                <th className="px-4 py-3 text-right">Final (40%)</th>
                <th className="px-4 py-3 text-right">Coursework (30%)</th>
                <th className="px-4 py-3 text-right">Weighted</th>
                <th className="px-6 py-3 text-right">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((rec) => {
                const stu = studentMap.get(rec.studentId);
                const weighted =
                  rec.midterm * 0.3 + rec.finalExam * 0.4 + rec.coursework * 0.3;
                const letter = getLetterGrade(weighted);

                return (
                  <tr
                    key={rec.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {stu?.fullName ?? 'Unknown'}
                      </div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {stu?.studentCode ?? rec.studentId}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {rec.subject}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`Midterm score for ${stu?.fullName ?? rec.id}`}
                        value={rec.midterm}
                        onChange={(e) =>
                          onUpdateGrade(
                            rec.id,
                            'midterm',
                            Math.min(100, Math.max(0, Number(e.target.value) || 0))
                          )
                        }
                        className="w-16 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`Final score for ${stu?.fullName ?? rec.id}`}
                        value={rec.finalExam}
                        onChange={(e) =>
                          onUpdateGrade(
                            rec.id,
                            'finalExam',
                            Math.min(100, Math.max(0, Number(e.target.value) || 0))
                          )
                        }
                        className="w-16 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`Coursework score for ${stu?.fullName ?? rec.id}`}
                        value={rec.coursework}
                        onChange={(e) =>
                          onUpdateGrade(
                            rec.id,
                            'coursework',
                            Math.min(100, Math.max(0, Number(e.target.value) || 0))
                          )
                        }
                        className="w-16 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                        {weighted.toFixed(1)}%
                      </div>
                      <div className="mt-1 ml-auto h-1 w-14 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                          style={{ width: `${Math.min(100, weighted)}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {letter}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
