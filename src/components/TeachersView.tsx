import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, KeyRound, Plus, Search, X } from 'lucide-react';
import { TEACHER_DEPARTMENTS } from '../data/ethiopianCurriculum';
import { ActorRole, SchoolClass, Teacher } from '../types/school';
import { Avatar } from './Avatar';

interface TeachersViewProps {
  teachers: Teacher[];
  classes: SchoolClass[];
  userRole?: ActorRole;
  canManageTeachers: boolean;
  onAddTeacher: (
    teacher: Omit<Teacher, 'id'> & { password?: string }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onOpenProfile?: (role: ActorRole, id: string) => void;
}

export const TeachersView: React.FC<TeachersViewProps> = ({
  teachers,
  classes,
  userRole,
  canManageTeachers,
  onAddTeacher,
  onOpenProfile,
}) => {
  const canCreateTeacherAccount = userRole === 'super_admin';
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    password: '',
    department: 'Mathematics',
    phone: '',
    assignedClass: '',
  });

  const resetForm = () => {
    setFormState({
      fullName: '',
      email: '',
      password: '',
      department: 'Mathematics',
      phone: '',
      assignedClass: '',
    });
    setShowPassword(false);
    setFormError(null);
  };

  const departments = useMemo(() => {
    const set = new Set(teachers.map((t) => t.department));
    return ['All', ...Array.from(set)];
  }, [teachers]);

  const filtered = useMemo(() => {
    return teachers.filter((t) => {
      const matchesDept = departmentFilter === 'All' || t.department === departmentFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        t.fullName.toLowerCase().includes(q) ||
        t.facultyCode.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q);
      return matchesDept && matchesQuery;
    });
  }, [teachers, departmentFilter, query]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.fullName.trim() || !formState.email.trim()) return;

    if (canCreateTeacherAccount && formState.password.length < 8) {
      setFormError('Temporary login password must be at least 8 characters.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    const result = await onAddTeacher({
      facultyCode: `DB-T${101 + teachers.length}`,
      fullName: formState.fullName.trim(),
      email: formState.email.trim(),
      password: canCreateTeacherAccount ? formState.password : undefined,
      department: formState.department,
      assignedClasses: formState.assignedClass.trim()
        ? [formState.assignedClass.trim().toUpperCase()]
        : [],
      phone: formState.phone.trim() || '+251 911 204 900',
      hireDate: new Date().toISOString().slice(0, 10),
      status: 'Active',
    });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    resetForm();
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            Teachers
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {teachers.length} teachers across {departments.length - 1} subject departments
          </p>
        </div>
        {canManageTeachers && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Teacher
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          {departments.map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => setDepartmentFilter(dept)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                departmentFilter === dept
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
              }`}
            >
              {dept}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search teacher name or department..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                <th className="px-6 py-3">Teacher ID</th>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Classes Taught</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-6 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
                      No teachers match your search
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
                      Try another name or select &ldquo;All&rdquo; departments.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((teacher) => {
                  const classCount = classes.filter((c) => c.teacherId === teacher.id).length;
                  return (
                    <tr
                      key={teacher.id}
                      onClick={() => onOpenProfile?.('teacher', teacher.id)}
                      className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-[#23302C]/40 ${
                        onOpenProfile ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-[#8FA49C]">
                        {teacher.facultyCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={teacher.avatarUrl}
                            name={teacher.fullName}
                            className="h-8 w-8 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-[#23302C] dark:text-[#D5E0DC]"
                          />
                          <div>
                            <div className="font-medium text-slate-900 dark:text-[#E6ECE9]">
                              {teacher.fullName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-[#8FA49C]">
                              {teacher.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-[#B5C6BF]">
                        {teacher.department}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-[#B5C6BF]">
                        {teacher.assignedClasses.length > 0
                          ? teacher.assignedClasses.join(' · ')
                          : `${classCount} assigned`}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-[#8FA49C]">
                        {teacher.phone}
                      </td>
                      <td className="px-6 py-3 text-right text-xs font-medium">
                        <span
                          className={
                            teacher.status === 'Active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {teacher.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {canManageTeachers && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Add New Teacher
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setIsModalOpen(false);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  value={formState.fullName}
                  onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                  placeholder="e.g. Ato Dawit Hailu"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    School Email
                  </label>
                  <input
                    required
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="d.hailu@donbosco.edu.et"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Phone (+251)
                  </label>
                  <input
                    type="text"
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                    placeholder="+251 911 345 678"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Department
                  </label>
                  <select
                    value={formState.department}
                    onChange={(e) => setFormState({ ...formState, department: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {TEACHER_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Class Code
                  </label>
                  <input
                    type="text"
                    value={formState.assignedClass}
                    onChange={(e) => setFormState({ ...formState, assignedClass: e.target.value })}
                    placeholder="MATH-10A"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>
              {canCreateTeacherAccount ? (
                <div className="space-y-2 rounded-lg border border-emerald-100 bg-[#F6FAF8] p-3.5 dark:border-[#2B3B36] dark:bg-[#131B19]">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                    <KeyRound className="h-3.5 w-3.5" />
                    Teacher Sign-In Account
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#8FA49C]">
                    Adding this teacher automatically creates their login account using the School
                    Email above and adds them to User Accounts.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Temporary Login Password (min 8 characters)
                    </label>
                    <div className="relative mt-1">
                      <input
                        required
                        minLength={8}
                        type={showPassword ? 'text' : 'password'}
                        value={formState.password}
                        onChange={(e) => {
                          setFormState({ ...formState, password: e.target.value });
                          if (formError) setFormError(null);
                        }}
                        placeholder="Enter initial teacher password"
                        autoComplete="new-password"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-[#D5E0DC]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
                  After saving, this teacher will appear under <strong>User Accounts</strong> so the
                  Super Admin can issue their sign-in password.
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
                    setIsModalOpen(false);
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
                    : canCreateTeacherAccount
                    ? 'Save Teacher & Account'
                    : 'Save Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
