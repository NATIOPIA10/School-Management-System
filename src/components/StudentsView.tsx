import React, { useMemo, useState } from 'react';
import { Download, Mail, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { ActorRole, AttendanceRecord, FeeInvoice, GradeRecord, Student, StudentStatus } from '../types/school';
import { Avatar } from './Avatar';

interface StudentsViewProps {
  students: Student[];
  grades: GradeRecord[];
  fees: FeeInvoice[];
  attendance: AttendanceRecord[];
  canManageStudents: boolean;
  canDeleteStudents: boolean;
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onUpdateStatus: (id: string, status: StudentStatus) => void;
  onDeleteStudent: (id: string) => void;
  onOpenProfile?: (role: ActorRole, id: string) => void;
  isModalOpen: boolean;
  onSetModalOpen: (open: boolean) => void;
}

const GRADE_FILTERS = [
  'All',
  'High School (9–10)',
  'Preparatory (11–12)',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

function getDivisionLabel(gradeLevel: string): string {
  return gradeLevel === 'Grade 9' || gradeLevel === 'Grade 10'
    ? 'High School'
    : 'Preparatory';
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  grades,
  fees,
  attendance,
  canManageStudents,
  canDeleteStudents,
  onAddStudent,
  onUpdateStatus,
  onDeleteStudent,
  onOpenProfile,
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
      const matchesGrade =
        gradeFilter === 'All' ||
        (gradeFilter === 'High School (9–10)' &&
          (s.gradeLevel === 'Grade 9' || s.gradeLevel === 'Grade 10')) ||
        (gradeFilter === 'Preparatory (11–12)' &&
          (s.gradeLevel === 'Grade 11' || s.gradeLevel === 'Grade 12')) ||
        s.gradeLevel === gradeFilter;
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
      studentCode: `DB-2026-0${nextNum}`,
      fullName: formState.fullName.trim(),
      email: formState.email.trim(),
      gradeLevel: formState.gradeLevel,
      section: formState.section.trim() || '10-A',
      guardianName: formState.guardianName.trim() || 'Parent on file',
      guardianPhone: formState.guardianPhone.trim() || '+251 911 000 000',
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
    a.download = 'don-bosco-students.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            Students List
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            Showing {filtered.length} of {students.length} students · Click any student row to view marks, attendance, and fees
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#D5E0DC] dark:hover:bg-[#23302C] whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Download CSV
          </button>
          {canManageStudents && (
            <button
              type="button"
              onClick={() => onSetModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Student
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          {GRADE_FILTERS.map((grade) => (
            <button
              key={grade}
              type="button"
              onClick={() => setGradeFilter(grade)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                gradeFilter === grade
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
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
            placeholder="Search student name, ID, or parent..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
          />
        </div>
      </div>

      {/* Student Roster Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
              No students match your search
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
              Try another name or clear the grade filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setGradeFilter('All');
              }}
              className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C]"
            >
              Show All Students
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                  <th className="px-6 py-3">Student ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Grade &amp; Section</th>
                  <th className="px-4 py-3">Parent / Guardian</th>
                  <th className="px-4 py-3 text-right">GPA (4.0)</th>
                  <th className="px-4 py-3 text-right">Attendance</th>
                  <th className="px-4 py-3">Status</th>
                  {canDeleteStudents && <th className="px-6 py-3 text-right">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
                {filtered.map((stu) => (
                  <tr
                    key={stu.id}
                    onClick={() => setSelectedStudentId(stu.id)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/90 dark:hover:bg-[#23302C]/50"
                  >
                    <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-[#8FA49C]">
                      {stu.studentCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={stu.avatarUrl}
                          name={stu.fullName}
                          className="h-8 w-8 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-[#23302C] dark:text-[#D5E0DC]"
                        />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-[#E6ECE9]">
                            {stu.fullName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-[#8FA49C]">
                            {stu.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-[#B5C6BF]">
                      <div>{stu.gradeLevel} · {stu.section}</div>
                      <div className="text-[11px] text-slate-400 dark:text-[#8FA49C]">
                        {getDivisionLabel(stu.gradeLevel)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800 dark:text-[#D5E0DC]">
                        {stu.guardianName}
                      </div>
                      <div className="font-mono text-xs text-slate-500 dark:text-[#8FA49C]">
                        {stu.guardianPhone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                      {stu.gpa.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-[#B5C6BF]">
                      {stu.attendanceRate.toFixed(1)}%
                    </td>
                    <td
                      className="px-4 py-3"
                      onClick={(e) => {
                        if (canManageStudents) e.stopPropagation();
                      }}
                    >
                      {canManageStudents ? (
                        <select
                          aria-label={`Status for ${stu.fullName}`}
                          value={stu.status}
                          onChange={(e) =>
                            onUpdateStatus(stu.id, e.target.value as StudentStatus)
                          }
                          className={`rounded-md border border-slate-200 bg-transparent px-2 py-1 text-xs font-medium focus:border-emerald-500 focus:outline-none dark:border-[#344640] ${
                            stu.status === 'Active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : stu.status === 'On Leave'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-[#8FA49C]'
                          }`}
                        >
                          <option value="Active">Active</option>
                          <option value="On Leave">On Leave</option>
                          <option value="Graduated">Graduated</option>
                        </select>
                      ) : (
                        <span
                          className={`text-xs font-medium ${
                            stu.status === 'Active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : stu.status === 'On Leave'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-[#8FA49C]'
                          }`}
                        >
                          {stu.status}
                        </span>
                      )}
                    </td>
                    {canDeleteStudents && (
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
                    )}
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
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-[#2B3B36]">
              <div className="flex items-center gap-3">
                <Avatar
                  src={selectedStudent.avatarUrl}
                  name={selectedStudent.fullName}
                  className="h-10 w-10 rounded-lg bg-emerald-600 text-sm font-semibold text-white"
                />
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    {selectedStudent.fullName}
                  </h2>
                  <p className="font-mono text-xs text-slate-500 dark:text-[#8FA49C]">
                    {selectedStudent.studentCode} · {selectedStudent.gradeLevel} ({selectedStudent.section})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#23302C] dark:hover:text-[#E6ECE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {onOpenProfile && (
              <div className="border-b border-slate-100 bg-[#F6FAF8] px-6 py-3 dark:border-[#2B3B36] dark:bg-[#131B19]">
                <button
                  type="button"
                  onClick={() => {
                    const targetId = selectedStudent.id;
                    setSelectedStudentId(null);
                    onOpenProfile('student', targetId);
                  }}
                  className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                >
                  Open Full Profile &amp; Permissions
                </button>
              </div>
            )}

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Academic Metrics */}
              <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-5 dark:border-[#2B3B36]">
                <div>
                  <div className="text-xs text-slate-500 dark:text-[#8FA49C]">Semester GPA</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                    {selectedStudent.gpa.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-[#8FA49C]">Attendance</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#E6ECE9]">
                    {selectedStudent.attendanceRate.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-[#8FA49C]">Status</div>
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
              <div className="space-y-2.5 border-b border-slate-100 pb-5 dark:border-[#2B3B36]">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-[#8FA49C]">
                  Student &amp; Parent Contact
                </h3>
                <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-[#B5C6BF]">
                  <Mail className="h-4 w-4 text-slate-400" />
                  <span>{selectedStudent.email}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-[#B5C6BF]">
                  <Phone className="h-4 w-4 text-slate-400" />
                  <span>
                    {selectedStudent.guardianName} ·{' '}
                    <span className="font-mono text-xs">{selectedStudent.guardianPhone}</span>
                  </span>
                </div>
              </div>

              {/* Gradebook Snapshot */}
              <div className="space-y-2.5 border-b border-slate-100 pb-5 dark:border-[#2B3B36]">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-[#8FA49C]">
                  Subject Marks
                </h3>
                {selectedGrades.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8FA49C]">No marks entered yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedGrades.map((g) => {
                      const avg = g.midterm * 0.3 + g.finalExam * 0.4 + g.coursework * 0.3;
                      return (
                        <div
                          key={g.id}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="text-slate-700 dark:text-[#B5C6BF]">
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
                <h3 className="text-xs font-semibold text-slate-500 dark:text-[#8FA49C]">
                  School Fees &amp; Recent Attendance
                </h3>
                {selectedFees.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="font-mono text-xs text-slate-600 dark:text-[#B5C6BF]">
                      {inv.invoiceNumber} · ETB {inv.amount.toLocaleString()}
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
                    className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8FA49C]"
                  >
                    <span className="font-mono">
                      {att.date} · {att.classCode}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-[#B5C6BF]">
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
      {canManageStudents && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Add New Student
              </h2>
              <button
                type="button"
                onClick={() => onSetModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#23302C] dark:hover:text-[#E6ECE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Student Full Name
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.fullName}
                    onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                    placeholder="e.g. Kidist Abebe"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    School Email
                  </label>
                  <input
                    required
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="kidist.abebe@donbosco.edu.et"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Grade &amp; Level
                  </label>
                  <select
                    value={formState.gradeLevel}
                    onChange={(e) => setFormState({ ...formState, gradeLevel: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    <option value="Grade 9">Grade 9 (High School)</option>
                    <option value="Grade 10">Grade 10 (High School)</option>
                    <option value="Grade 11">Grade 11 (Preparatory)</option>
                    <option value="Grade 12">Grade 12 (Preparatory)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Section
                  </label>
                  <input
                    type="text"
                    value={formState.section}
                    onChange={(e) => setFormState({ ...formState, section: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    GPA (out of 4.0)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    value={formState.gpa}
                    onChange={(e) => setFormState({ ...formState, gpa: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Parent / Guardian Name
                  </label>
                  <input
                    type="text"
                    value={formState.guardianName}
                    onChange={(e) => setFormState({ ...formState, guardianName: e.target.value })}
                    placeholder="Ato Abebe Bekele"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Parent Phone (+251)
                  </label>
                  <input
                    type="text"
                    value={formState.guardianPhone}
                    onChange={(e) => setFormState({ ...formState, guardianPhone: e.target.value })}
                    placeholder="+251 911 210 488"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => onSetModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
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
