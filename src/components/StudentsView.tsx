import React, { useMemo, useState } from 'react';
import { Download, Mail, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import {
  AttendanceRecord,
  FeeInvoice,
  GradeRecord,
  Student,
  StudentStatus,
} from '../types/school';

interface StudentsViewProps {
  students: Student[];
  grades: GradeRecord[];
  fees: FeeInvoice[];
  attendance: AttendanceRecord[];
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onUpdateStatus: (id: string, status: StudentStatus) => void;
  onDeleteStudent: (id: string) => void;
  isModalOpen: boolean;
  onSetModalOpen: (open: boolean) => void;
}

const GRADE_FILTERS = ['All', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  grades,
  fees,
  attendance,
  onAddStudent,
  onUpdateStatus,
  onDeleteStudent,
  isModalOpen,
  onSetModalOpen,
}) => {
  const [query, setQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>('All');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    gradeLevel: 'Grade 10',
    section: '10-A',
    guardianName: '',
    guardianPhone: '',
    gpa: '3.60',
  });

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const matchesGrade = gradeFilter === 'All' || s.gradeLevel === gradeFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q);
      return matchesGrade && matchesQuery;
    });
  }, [students, gradeFilter, query]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId]
  );

  const selectedGrades = useMemo(
    () => (selectedStudent ? grades.filter((g) => g.studentId === selectedStudent.id) : []),
    [grades, selectedStudent]
  );

  const selectedFees = useMemo(
    () => (selectedStudent ? fees.filter((f) => f.studentId === selectedStudent.id) : []),
    [fees, selectedStudent]
  );

  const selectedAttendance = useMemo(
    () =>
      selectedStudent
        ? attendance.filter((a) => a.studentId === selectedStudent.id)
        : [],
    [attendance, selectedStudent]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.fullName.trim() || !formState.email.trim()) return;

    const nextNum = 101 + students.length;
    onAddStudent({
      studentCode: `STU-2026-0${nextNum}`,
      fullName: formState.fullName.trim(),
      email: formState.email.trim(),
      gradeLevel: formState.gradeLevel,
      section: formState.section.trim() || '10-A',
      guardianName: formState.guardianName.trim() || 'Parent on file',
      guardianPhone: formState.guardianPhone.trim() || '+1 (555) 010-2000',
      enrollmentDate: new Date().toISOString().slice(0, 10),
      gpa: Math.min(4.0, Math.max(0, Number(formState.gpa) || 3.5)),
      attendanceRate: 100,
      status: 'Active',
    });

    setFormState({
      fullName: '',
      email: '',
      gradeLevel: 'Grade 10',
      section: '10-A',
      guardianName: '',
      guardianPhone: '',
      gpa: '3.60',
    });
    onSetModalOpen(false);
  };

  const handleExportCsv = () => {
    const header = [
      'Student Code',
      'Full Name',
      'Email',
      'Grade',
      'Section',
      'Guardian',
      'GPA',
      'Attendance %',
      'Status',
    ];
    const lines = filtered.map((s) =>
      [
        s.studentCode,
        `"${s.fullName}"`,
        s.email,
        s.gradeLevel,
        s.section,
        `"${s.guardianName}"`,
        s.gpa.toFixed(2),
        s.attendanceRate.toFixed(1),
        s.status,
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'acadex-students.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Student Directory
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Showing {filtered.length} of {students.length} enrolled students · Click any row for full profile
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onSetModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {GRADE_FILTERS.map((grade) => (
            <button
              key={grade}
              type="button"
              onClick={() => setGradeFilter(grade)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                gradeFilter === grade
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {grade}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, ID, or guardian..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Student Roster Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No student records match your current filter
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Adjust the search query or enroll a new student record.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setGradeFilter('All');
              }}
              className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-6 py-3">Student ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Grade &amp; Section</th>
                  <th className="px-4 py-3">Guardian</th>
                  <th className="px-4 py-3 text-right">GPA</th>
                  <th className="px-4 py-3 text-right">Attendance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((stu) => (
                  <tr
                    key={stu.id}
                    onClick={() => setSelectedStudentId(stu.id)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {stu.studentCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-display text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {getInitials(stu.fullName)}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {stu.fullName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {stu.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {stu.gradeLevel} · {stu.section}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800 dark:text-slate-200">
                        {stu.guardianName}
                      </div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {stu.guardianPhone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {stu.gpa.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {stu.attendanceRate.toFixed(1)}%
                    </td>
                    <td
                      className="px-4 py-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`Status for ${stu.fullName}`}
                        value={stu.status}
                        onChange={(e) =>
                          onUpdateStatus(stu.id, e.target.value as StudentStatus)
                        }
                        className={`rounded-md border border-slate-200 bg-transparent px-2 py-1 text-xs font-medium focus:border-emerald-500 focus:outline-none dark:border-slate-700 ${
                          stu.status === 'Active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : stu.status === 'On Leave'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <option value="Active">Active</option>
                        <option value="On Leave">On Leave</option>
                        <option value="Graduated">Graduated</option>
                      </select>
                    </td>
                    <td
                      className="px-6 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedStudentId === stu.id) {
                            setSelectedStudentId(null);
                          }
                          onDeleteStudent(stu.id);
                        }}
                        aria-label={`Remove ${stu.fullName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Student Profile Slide-Over Drawer */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setSelectedStudentId(null)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 font-display text-sm font-semibold text-white">
                  {getInitials(selectedStudent.fullName)}
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {selectedStudent.fullName}
                  </h2>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {selectedStudent.studentCode} · {selectedStudent.gradeLevel} ({selectedStudent.section})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Academic Metrics */}
              <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-5 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Term GPA</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedStudent.gpa.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Attendance</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedStudent.attendanceRate.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Status</div>
                  <div
                    className={`mt-1 text-sm font-semibold ${
                      selectedStudent.status === 'Active'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {selectedStudent.status}
                  </div>
                </div>
              </div>

              {/* Contact & Guardian */}
              <div className="space-y-2.5 border-b border-slate-100 pb-5 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Contact &amp; Guardian
                </h3>
                <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <Mail className="h-4 w-4 text-slate-400" />
                  <span>{selectedStudent.email}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <Phone className="h-4 w-4 text-slate-400" />
                  <span>
                    {selectedStudent.guardianName} ·{' '}
                    <span className="font-mono text-xs">{selectedStudent.guardianPhone}</span>
                  </span>
                </div>
              </div>

              {/* Gradebook Snapshot */}
              <div className="space-y-2.5 border-b border-slate-100 pb-5 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Coursework &amp; Grades
                </h3>
                {selectedGrades.length === 0 ? (
                  <p className="text-xs text-slate-500">No term grades posted yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedGrades.map((g) => {
                      const avg = g.midterm * 0.3 + g.finalExam * 0.4 + g.coursework * 0.3;
                      return (
                        <div
                          key={g.id}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="text-slate-700 dark:text-slate-300">
                            {g.subject}
                          </span>
                          <span className="font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                            {avg.toFixed(1)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Attendance & Tuition */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tuition &amp; Recent Check-ins
                </h3>
                {selectedFees.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                      {inv.invoiceNumber} · ${inv.amount.toLocaleString()}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        inv.status === 'Paid'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : inv.status === 'Pending'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>
                ))}
                {selectedAttendance.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400"
                  >
                    <span className="font-mono">
                      {att.date} · {att.classCode}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {att.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Add Student Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Enroll New Student
              </h2>
              <button
                type="button"
                onClick={() => onSetModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Full Name
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.fullName}
                    onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                    placeholder="e.g. Nadia Alverez"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    School Email
                  </label>
                  <input
                    required
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="nadia.alverez@acadex.edu"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Grade Level
                  </label>
                  <select
                    value={formState.gradeLevel}
                    onChange={(e) => setFormState({ ...formState, gradeLevel: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option>Grade 9</option>
                    <option>Grade 10</option>
                    <option>Grade 11</option>
                    <option>Grade 12</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Section
                  </label>
                  <input
                    type="text"
                    value={formState.section}
                    onChange={(e) => setFormState({ ...formState, section: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Entry GPA
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    value={formState.gpa}
                    onChange={(e) => setFormState({ ...formState, gpa: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Guardian Name
                  </label>
                  <input
                    type="text"
                    value={formState.guardianName}
                    onChange={(e) => setFormState({ ...formState, guardianName: e.target.value })}
                    placeholder="Carlos Alverez"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Guardian Phone
                  </label>
                  <input
                    type="text"
                    value={formState.guardianPhone}
                    onChange={(e) => setFormState({ ...formState, guardianPhone: e.target.value })}
                    placeholder="+1 (555) 210-4488"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onSetModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
