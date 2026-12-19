import React, { useMemo, useState } from 'react';
import { Download, Eye, EyeOff, KeyRound, Mail, Pencil, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { ActorRole, AttendanceRecord, FeeInvoice, GradeRecord, Student, StudentStatus, StudentStream } from '../types/school';
import { isPreparatoryGrade } from '../lib/teacherScope';
import { Avatar } from './Avatar';

interface StudentsViewProps {
  students: Student[];
  grades: GradeRecord[];
  fees: FeeInvoice[];
  attendance: AttendanceRecord[];
  canManageStudents: boolean;
  canDeleteStudents: boolean;
  onAddStudent: (
    student: Omit<Student, 'id'> & {
      password: string;
      parentEmail?: string;
      parentPassword?: string;
    }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onUpdateStudent: (
    id: string,
    payload: {
      studentCode?: string;
      fullName: string;
      email: string;
      gradeLevel: string;
      section: string;
      stream?: StudentStream;
      guardianName: string;
      guardianPhone: string;
      gpa: number;
      status: StudentStatus;
      newPassword?: string;
    }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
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

const STREAM_FILTERS = [
  'All',
  'Natural Science',
  'Social Science',
  'Unassigned',
] as const;

type StreamFilter = (typeof STREAM_FILTERS)[number];

function getDivisionLabel(gradeLevel: string, stream?: StudentStream): string {
  if (gradeLevel === 'Grade 9' || gradeLevel === 'Grade 10') {
    return 'High School';
  }
  if (stream === 'Natural Science') return 'Preparatory · Natural Science';
  if (stream === 'Social Science') return 'Preparatory · Social Science';
  return 'Preparatory · Stream needed';
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  grades,
  fees,
  attendance,
  canManageStudents,
  canDeleteStudents,
  onAddStudent,
  onUpdateStudent,
  onUpdateStatus,
  onDeleteStudent,
  onOpenProfile,
  isModalOpen,
  onSetModalOpen,
}) => {
  const [query, setQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>('All');
  const [streamFilter, setStreamFilter] = useState<StreamFilter>('All');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showParentPassword, setShowParentPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    studentCode: '',
    fullName: '',
    email: '',
    password: '',
    gradeLevel: 'Grade 10',
    section: '10-A',
    stream: '' as StudentStream,
    guardianName: '',
    guardianPhone: '',
    parentEmail: '',
    parentPassword: '',
    gpa: '3.60',
    status: 'Active' as StudentStatus,
  });

  const resetForm = () => {
    setFormState({
      studentCode: '',
      fullName: '',
      email: '',
      password: '',
      gradeLevel: 'Grade 10',
      section: '10-A',
      stream: '',
      guardianName: '',
      guardianPhone: '',
      parentEmail: '',
      parentPassword: '',
      gpa: '3.60',
      status: 'Active',
    });
    setEditingStudentId(null);
    setShowPassword(false);
    setShowParentPassword(false);
    setFormError(null);
  };

  const openAddStudentModal = () => {
    resetForm();
    onSetModalOpen(true);
  };

  const openEditStudentModal = (stu: Student) => {
    setEditingStudentId(stu.id);
    setFormState({
      studentCode: stu.studentCode,
      fullName: stu.fullName,
      email: stu.email,
      password: '',
      gradeLevel: stu.gradeLevel,
      section: stu.section,
      stream: isPreparatoryGrade(stu.gradeLevel) ? stu.stream ?? '' : '',
      guardianName: stu.guardianName,
      guardianPhone: stu.guardianPhone,
      parentEmail: '',
      parentPassword: '',
      gpa: stu.gpa.toFixed(2),
      status: stu.status,
    });
    setShowPassword(false);
    setShowParentPassword(false);
    setFormError(null);
    onSetModalOpen(true);
  };

  const prepStreamStats = useMemo(() => {
    const prep = students.filter((s) => isPreparatoryGrade(s.gradeLevel));
    return {
      total: prep.length,
      natural: prep.filter((s) => s.stream === 'Natural Science').length,
      social: prep.filter((s) => s.stream === 'Social Science').length,
      unassigned: prep.filter(
        (s) => s.stream !== 'Natural Science' && s.stream !== 'Social Science'
      ).length,
    };
  }, [students]);

  const showStreamFilter =
    gradeFilter === 'All' ||
    gradeFilter === 'Preparatory (11–12)' ||
    gradeFilter === 'Grade 11' ||
    gradeFilter === 'Grade 12';

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const matchesGrade =
        gradeFilter === 'All' ||
        (gradeFilter === 'High School (9–10)' &&
          (s.gradeLevel === 'Grade 9' || s.gradeLevel === 'Grade 10')) ||
        (gradeFilter === 'Preparatory (11–12)' &&
          (s.gradeLevel === 'Grade 11' || s.gradeLevel === 'Grade 12')) ||
        s.gradeLevel === gradeFilter;
      const isPrep = isPreparatoryGrade(s.gradeLevel);
      const matchesStream =
        !showStreamFilter ||
        streamFilter === 'All' ||
        (streamFilter === 'Natural Science' && isPrep && s.stream === 'Natural Science') ||
        (streamFilter === 'Social Science' && isPrep && s.stream === 'Social Science') ||
        (streamFilter === 'Unassigned' &&
          isPrep &&
          s.stream !== 'Natural Science' &&
          s.stream !== 'Social Science');
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q) ||
        (s.stream ?? '').toLowerCase().includes(q);
      return matchesGrade && matchesStream && matchesQuery;
    });
  }, [students, gradeFilter, streamFilter, showStreamFilter, query]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.fullName.trim() || !formState.email.trim()) return;

    const isPrepForm = isPreparatoryGrade(formState.gradeLevel);
    if (isPrepForm && formState.stream !== 'Natural Science' && formState.stream !== 'Social Science') {
      setFormError('Please select Natural Science or Social Science stream for Grade 11 and 12 students.');
      return;
    }

    if (editingStudentId) {
      if (formState.password && formState.password.length < 8) {
        setFormError('New login password must be at least 8 characters.');
        return;
      }
      setFormError(null);
      setSubmitting(true);
      const result = await onUpdateStudent(editingStudentId, {
        studentCode: formState.studentCode.trim() || undefined,
        fullName: formState.fullName.trim(),
        email: formState.email.trim(),
        gradeLevel: formState.gradeLevel,
        section: formState.section.trim() || '10-A',
        stream: isPrepForm ? formState.stream : '',
        guardianName: formState.guardianName.trim() || 'Parent on file',
        guardianPhone: formState.guardianPhone.trim() || '+251 911 000 000',
        gpa: Math.min(4.0, Math.max(0, Number(formState.gpa) || 0)),
        status: formState.status,
        newPassword: formState.password || undefined,
      });
      setSubmitting(false);

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      resetForm();
      onSetModalOpen(false);
      return;
    }

    if (formState.password.length < 8) {
      setFormError('Temporary login password must be at least 8 characters.');
      return;
    }
    const trimmedParentEmail = formState.parentEmail.trim();
    if (formState.parentPassword) {
      if (!trimmedParentEmail) {
        setFormError('Please enter a parent email address to create a parent login account.');
        return;
      }
      if (formState.parentPassword.length < 8) {
        setFormError('Parent login password must be at least 8 characters.');
        return;
      }
      if (trimmedParentEmail.toLowerCase() === formState.email.trim().toLowerCase()) {
        setFormError('Parent email must be different from the student login email.');
        return;
      }
    }

    setFormError(null);
    setSubmitting(true);
    const nextNum = 101 + students.length;
    const result = await onAddStudent({
      studentCode: `DB-2026-0${nextNum}`,
      fullName: formState.fullName.trim(),
      email: formState.email.trim(),
      password: formState.password,
      parentEmail: trimmedParentEmail || undefined,
      parentPassword: formState.parentPassword || undefined,
      gradeLevel: formState.gradeLevel,
      section: formState.section.trim() || '10-A',
      stream: isPrepForm ? formState.stream : '',
      guardianName: formState.guardianName.trim() || 'Parent on file',
      guardianPhone: formState.guardianPhone.trim() || '+251 911 000 000',
      enrollmentDate: new Date().toISOString().slice(0, 10),
      gpa: Math.min(4.0, Math.max(0, Number(formState.gpa) || 3.5)),
      attendanceRate: 100,
      status: 'Active',
    });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    resetForm();
    onSetModalOpen(false);
  };

  const handleExportCsv = () => {
    const header = [
      'Student Code',
      'Full Name',
      'Email',
      'Grade',
      'Section',
      'Stream',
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
        isPreparatoryGrade(s.gradeLevel) ? s.stream || 'Unassigned' : 'General Secondary',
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
              onClick={openAddStudentModal}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Student
            </button>
          )}
        </div>
      </div>

      {/* Grade 11–12 Stream Assignment Reminder */}
      {canManageStudents && prepStreamStats.unassigned > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-200">
          <span>
            <strong>
              {prepStreamStats.unassigned} Grade 11–12{' '}
              {prepStreamStats.unassigned === 1 ? 'student needs' : 'students need'} a stream
              assigned
            </strong>{' '}
            (Natural Science or Social Science) so they only see their own stream subjects and
            schedule.
          </span>
          <button
            type="button"
            onClick={() => {
              setGradeFilter('Preparatory (11–12)');
              setStreamFilter('Unassigned');
            }}
            className="font-semibold text-amber-900 underline-offset-2 hover:underline dark:text-amber-300 whitespace-nowrap self-start sm:self-auto"
          >
            View unassigned
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="space-y-3">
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
              placeholder="Search student name, ID, or stream..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
            />
          </div>
        </div>

        {showStreamFilter && prepStreamStats.total > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-500 dark:text-[#8FA49C]">
              Grade 11–12 Streams:
            </span>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#1B2623]">
              {STREAM_FILTERS.map((st) => {
                if (st === 'Unassigned' && prepStreamStats.unassigned === 0) return null;
                const count =
                  st === 'All'
                    ? prepStreamStats.total
                    : st === 'Natural Science'
                    ? prepStreamStats.natural
                    : st === 'Social Science'
                    ? prepStreamStats.social
                    : prepStreamStats.unassigned;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStreamFilter(st)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      streamFilter === st
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                        : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
                    }`}
                  >
                    {st === 'All' ? 'All Streams' : st} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Student Roster Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
              No students match your search
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
              Try another name or clear the grade and stream filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setGradeFilter('All');
                setStreamFilter('All');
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
                  {(canManageStudents || canDeleteStudents) && (
                    <th className="px-6 py-3 text-right">Actions</th>
                  )}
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
                      <div
                        className={`text-[11px] font-medium ${
                          isPreparatoryGrade(stu.gradeLevel) && !stu.stream
                            ? 'text-amber-700 dark:text-amber-400'
                            : stu.stream === 'Natural Science'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : stu.stream === 'Social Science'
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-slate-400 dark:text-[#8FA49C]'
                        }`}
                      >
                        {getDivisionLabel(stu.gradeLevel, stu.stream)}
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
                    {(canManageStudents || canDeleteStudents) && (
                      <td
                        className="px-6 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          {canManageStudents && (
                            <button
                              type="button"
                              onClick={() => openEditStudentModal(stu)}
                              aria-label={`Edit ${stu.fullName}`}
                              title="Edit student"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-[#23302C] dark:hover:text-emerald-400"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {canDeleteStudents && (
                            <button
                              type="button"
                              onClick={() => {
                                if (selectedStudentId === stu.id) {
                                  setSelectedStudentId(null);
                                }
                                onDeleteStudent(stu.id);
                              }}
                              aria-label={`Remove ${stu.fullName}`}
                              title="Remove student"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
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
                    {isPreparatoryGrade(selectedStudent.gradeLevel)
                      ? ` · ${selectedStudent.stream || 'Stream needed'}`
                      : ''}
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

            {(onOpenProfile || canManageStudents) && (
              <div className="flex items-center gap-2 border-b border-slate-100 bg-[#F6FAF8] px-6 py-3 dark:border-[#2B3B36] dark:bg-[#131B19]">
                {canManageStudents && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedStudent;
                      setSelectedStudentId(null);
                      openEditStudentModal(target);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-[#344640] dark:bg-[#1B2623] dark:text-emerald-300 dark:hover:bg-[#23302C]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Student
                  </button>
                )}
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = selectedStudent.id;
                      setSelectedStudentId(null);
                      onOpenProfile('student', targetId);
                    }}
                    className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                  >
                    Open Full Profile
                  </button>
                )}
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

      {/* Add / Edit Student Modal */}
      {canManageStudents && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                {editingStudentId ? 'Edit Student' : 'Add New Student'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  onSetModalOpen(false);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#23302C] dark:hover:text-[#E6ECE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {editingStudentId && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Student ID
                    </label>
                    <input
                      type="text"
                      value={formState.studentCode}
                      onChange={(e) => setFormState({ ...formState, studentCode: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Enrollment Status
                    </label>
                    <select
                      value={formState.status}
                      onChange={(e) =>
                        setFormState({ ...formState, status: e.target.value as StudentStatus })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    >
                      <option value="Active">Active</option>
                      <option value="On Leave">On Leave</option>
                      <option value="Graduated">Graduated</option>
                    </select>
                  </div>
                </div>
              )}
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
                    onChange={(e) => {
                      const nextGrade = e.target.value;
                      setFormState({
                        ...formState,
                        gradeLevel: nextGrade,
                        stream: isPreparatoryGrade(nextGrade) ? formState.stream : '',
                      });
                      if (formError) setFormError(null);
                    }}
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
                    placeholder={isPreparatoryGrade(formState.gradeLevel) ? 'e.g. 11-A' : 'e.g. 10-A'}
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

              {isPreparatoryGrade(formState.gradeLevel) && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Preparatory Stream (Required for Grades 11 &amp; 12)
                  </label>
                  <select
                    required
                    value={formState.stream}
                    onChange={(e) => {
                      setFormState({ ...formState, stream: e.target.value as StudentStream });
                      if (formError) setFormError(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    <option value="">Select stream...</option>
                    <option value="Natural Science">Natural Science Stream</option>
                    <option value="Social Science">Social Science Stream</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Separates Grade 11 &amp; 12 students so they only see Common subjects plus their
                    chosen stream&apos;s subjects and weekly schedule.
                  </p>
                </div>
              )}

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

              <div className="rounded-lg border border-emerald-100 bg-[#F6FAF8] p-3.5 space-y-2 dark:border-[#2B3B36] dark:bg-[#131B19]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                  <KeyRound className="h-3.5 w-3.5" />
                  Student Sign-In Account
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#8FA49C]">
                  {editingStudentId
                    ? 'Changes to the student name and email automatically sync to their login account. Leave the password blank to keep their current password.'
                    : 'Adding this student automatically creates their portal login account using the School Email above.'}
                </p>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    {editingStudentId
                      ? 'Reset Login Password (optional, min 8 characters)'
                      : 'Temporary Login Password (min 8 characters)'}
                  </label>
                  <div className="relative mt-1">
                    <input
                      required={!editingStudentId}
                      minLength={editingStudentId ? undefined : 8}
                      type={showPassword ? 'text' : 'password'}
                      value={formState.password}
                      onChange={(e) => {
                        setFormState({ ...formState, password: e.target.value });
                        if (formError) setFormError(null);
                      }}
                      placeholder={
                        editingStudentId
                          ? 'Leave blank to keep current password'
                          : 'Enter initial student password'
                      }
                      autoComplete="new-password"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-[#D5E0DC]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {!editingStudentId && (
                <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#2B3B36] dark:bg-[#131B19]">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-[#D5E0DC]">
                    <KeyRound className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    Parent / Guardian Sign-In Account (Optional)
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#8FA49C]">
                    Provide the parent email and temporary password to create their portal account
                    now. If left blank, the parent still appears on User Accounts so you can issue
                    their login later.
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Parent Email
                      </label>
                      <input
                        type="email"
                        value={formState.parentEmail}
                        onChange={(e) => {
                          setFormState({ ...formState, parentEmail: e.target.value });
                          if (formError) setFormError(null);
                        }}
                        placeholder="parent@donbosco.edu.et"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Parent Password (min 8 chars)
                      </label>
                      <div className="relative mt-1">
                        <input
                          type={showParentPassword ? 'text' : 'password'}
                          value={formState.parentPassword}
                          onChange={(e) => {
                            setFormState({ ...formState, parentPassword: e.target.value });
                            if (formError) setFormError(null);
                          }}
                          placeholder="Optional initial password"
                          autoComplete="new-password"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowParentPassword((prev) => !prev)}
                          aria-label={
                            showParentPassword ? 'Hide parent password' : 'Show parent password'
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-[#D5E0DC]"
                        >
                          {showParentPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {formError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    resetForm();
                    onSetModalOpen(false);
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editingStudentId
                    ? 'Save Changes'
                    : 'Save Student & Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
