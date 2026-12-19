import React, { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { doesStudentBelongToClass } from '../lib/teacherScope';
import { GradeRecord, SchoolClass, Student } from '../types/school';

interface GradesViewProps {
  students: Student[];
  classes: SchoolClass[];
  grades: GradeRecord[];
  canEditGrades: boolean;
  onUpdateGrade: (
    id: string,
    field: 'midterm' | 'finalExam' | 'coursework',
    value: number
  ) => void;
  onAddGrade: (payload: {
    studentId: string;
    subject: string;
    term: string;
    midterm: number;
    finalExam: number;
    coursework: number;
  }) => Promise<boolean>;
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
  classes,
  grades,
  canEditGrades,
  onUpdateGrade,
  onAddGrade,
}) => {
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    classId: '',
    studentId: '',
    term: 'Semester 1',
    midterm: '0',
    finalExam: '0',
    coursework: '0',
  });

  const studentMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === form.classId) ?? null,
    [classes, form.classId]
  );

  const eligibleStudents = useMemo(() => {
    if (!selectedClass) return students;
    return students.filter((s) => doesStudentBelongToClass(s, selectedClass));
  }, [students, selectedClass]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filterClass =
      classFilter !== 'All' ? classes.find((c) => c.id === classFilter) : undefined;
    return grades.filter((g) => {
      const stu = studentMap.get(g.studentId);
      if (filterClass) {
        const subjLower = g.subject.trim().toLowerCase();
        const matchesClass =
          subjLower === filterClass.name.trim().toLowerCase() ||
          subjLower === filterClass.code.trim().toLowerCase();
        if (!matchesClass) return false;
      }
      if (!q) return true;
      return (
        g.subject.toLowerCase().includes(q) ||
        g.term.toLowerCase().includes(q) ||
        (stu?.fullName.toLowerCase().includes(q) ?? false) ||
        (stu?.studentCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [grades, query, classFilter, classes, studentMap]);

  const classAverage = useMemo(() => {
    if (filtered.length === 0) return 0;
    const sum = filtered.reduce(
      (acc, r) => acc + r.midterm * 0.3 + r.finalExam * 0.4 + r.coursework * 0.3,
      0
    );
    return sum / filtered.length;
  }, [filtered]);

  const previewWeighted =
    (Number(form.midterm) || 0) * 0.3 +
    (Number(form.finalExam) || 0) * 0.4 +
    (Number(form.coursework) || 0) * 0.3;

  const openGiveMarkModal = () => {
    const firstClass = classes[0] ?? null;
    const firstEligible = firstClass
      ? students.filter((s) => doesStudentBelongToClass(s, firstClass))[0] ?? null
      : students[0] ?? null;
    setForm({
      classId: firstClass?.id ?? '',
      studentId: firstEligible?.id ?? '',
      term: 'Semester 1',
      midterm: '0',
      finalExam: '0',
      coursework: '0',
    });
    setModalOpen(true);
  };

  const handleClassChange = (classId: string) => {
    const cls = classes.find((c) => c.id === classId) ?? null;
    const firstStu = cls
      ? students.filter((s) => doesStudentBelongToClass(s, cls))[0] ?? null
      : students[0] ?? null;
    setForm((prev) => ({
      ...prev,
      classId,
      studentId: firstStu?.id ?? '',
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentId || !selectedClass) return;
    setSubmitting(true);
    const ok = await onAddGrade({
      studentId: form.studentId,
      subject: selectedClass.name,
      term: form.term,
      midterm: Math.min(100, Math.max(0, Number(form.midterm) || 0)),
      finalExam: Math.min(100, Math.max(0, Number(form.finalExam) || 0)),
      coursework: Math.min(100, Math.max(0, Number(form.coursework) || 0)),
    });
    setSubmitting(false);
    if (ok) setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            Student Marks &amp; Grades
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {canEditGrades
              ? 'Give marks or edit scores out of 100 (30% Mid-Exam + 40% Final + 30% Classwork)'
              : 'Read-only marks summary (30% Mid-Exam + 40% Final + 30% Classwork)'}{' '}
            · Average{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-[#B5C6BF]">
              {classAverage.toFixed(1)}%
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {classes.length > 0 && (
            <select
              aria-label="Filter marks by subject"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#D5E0DC]"
            >
              <option value="All">All My Subjects</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search student or subject..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
            />
          </div>

          {canEditGrades && (
            <button
              type="button"
              disabled={classes.length === 0 || students.length === 0}
              onClick={openGiveMarkModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Give Mark / Grade
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                <th className="px-6 py-3">Student</th>
                <th className="px-4 py-3">Subject / Term</th>
                <th className="px-4 py-3 text-right">Mid-Exam (30%)</th>
                <th className="px-4 py-3 text-right">Final Exam (40%)</th>
                <th className="px-4 py-3 text-right">Classwork (30%)</th>
                <th className="px-4 py-3 text-right">Total (/100)</th>
                <th className="px-6 py-3 text-right">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
                      {classes.length === 0
                        ? 'No assigned classes yet'
                        : 'No student marks recorded yet'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
                      {canEditGrades && classes.length > 0 && students.length > 0
                        ? 'Click "Give Mark / Grade" to record scores for your assigned students.'
                        : 'Marks for your assigned subjects and students will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => {
                  const stu = studentMap.get(rec.studentId);
                  const weighted =
                    rec.midterm * 0.3 + rec.finalExam * 0.4 + rec.coursework * 0.3;
                  const letter = getLetterGrade(weighted);

                  return (
                    <tr
                      key={rec.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#23302C]/50"
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-[#E6ECE9]">
                          {stu?.fullName ?? 'Unknown'}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-[#8FA49C]">
                          {stu?.studentCode ?? rec.studentId}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-800 dark:text-[#D5E0DC]">{rec.subject}</div>
                        <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                          {rec.term}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canEditGrades ? (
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
                            className="w-16 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:text-[#E6ECE9]"
                          />
                        ) : (
                          <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-[#D5E0DC]">
                            {rec.midterm}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canEditGrades ? (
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
                            className="w-16 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:text-[#E6ECE9]"
                          />
                        ) : (
                          <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-[#D5E0DC]">
                            {rec.finalExam}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canEditGrades ? (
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
                            className="w-16 rounded-md border border-slate-200 bg-transparent px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:text-[#E6ECE9]"
                          />
                        ) : (
                          <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-[#D5E0DC]">
                            {rec.coursework}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                          {weighted.toFixed(1)}%
                        </div>
                        <div className="mt-1 ml-auto h-1 w-14 overflow-hidden rounded-full bg-slate-100 dark:bg-[#23302C]">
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
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Give Mark / Grade Modal */}
      {canEditGrades && modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Give Mark / Grade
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
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Assigned Subject / Class
                </label>
                <select
                  required
                  value={form.classId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name} ({c.gradeLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Assigned Student
                  </label>
                  <select
                    required
                    value={form.studentId}
                    onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {eligibleStudents.length === 0 ? (
                      <option value="">No students in this class</option>
                    ) : (
                      eligibleStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.gradeLevel} · {s.section}
                          {s.stream ? ` · ${s.stream}` : ''})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Term
                  </label>
                  <select
                    value={form.term}
                    onChange={(e) => setForm({ ...form, term: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    <option>Semester 1</option>
                    <option>Semester 2</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Mid-Exam (30%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.midterm}
                    onChange={(e) => setForm({ ...form, midterm: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Final Exam (40%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.finalExam}
                    onChange={(e) => setForm({ ...form, finalExam: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Classwork (30%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.coursework}
                    onChange={(e) => setForm({ ...form, coursework: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F6FAF8] px-4 py-2.5 text-xs dark:bg-[#131B19]">
                <span className="text-slate-600 dark:text-[#8FA49C]">Weighted Result</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {previewWeighted.toFixed(1)}% · Grade {getLetterGrade(previewWeighted)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.studentId || !selectedClass}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Mark'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
