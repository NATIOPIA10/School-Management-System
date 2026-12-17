import React, { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { ActorRole, SchoolClass, Teacher } from '../types/school';

interface TeachersViewProps {
  teachers: Teacher[];
  classes: SchoolClass[];
  onAddTeacher: (teacher: Omit<Teacher, 'id'>) => void;
  onOpenProfile?: (role: ActorRole, id: string) => void;
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Dr\.|Prof\.|Ato|W\/ro|W\/t)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const TeachersView: React.FC<TeachersViewProps> = ({
  teachers,
  classes,
  onAddTeacher,
  onOpenProfile,
}) => {
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    department: 'Mathematics',
    phone: '',
    assignedClass: '',
  });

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.fullName.trim() || !formState.email.trim()) return;
    onAddTeacher({
      facultyCode: `DB-T${101 + teachers.length}`,
      fullName: formState.fullName.trim(),
      email: formState.email.trim(),
      department: formState.department,
      assignedClasses: formState.assignedClass.trim()
        ? [formState.assignedClass.trim().toUpperCase()]
        : [],
      phone: formState.phone.trim() || '+251 911 204 900',
      hireDate: new Date().toISOString().slice(0, 10),
      status: 'Active',
    });
    setFormState({
      fullName: '',
      email: '',
      department: 'Mathematics',
      phone: '',
      assignedClass: '',
    });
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
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Teacher
        </button>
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
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-display text-xs font-semibold text-slate-700 dark:bg-[#23302C] dark:text-[#D5E0DC]">
                            {getInitials(teacher.fullName)}
                          </div>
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Add New Teacher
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
                    <option>Mathematics</option>
                    <option>Natural Sciences</option>
                    <option>ICT &amp; Computing</option>
                    <option>Languages</option>
                    <option>Social Studies</option>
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
                  Save Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
