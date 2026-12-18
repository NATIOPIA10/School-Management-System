import React, { useMemo, useState } from 'react';
import {
  Check,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { TEACHER_DEPARTMENTS } from '../data/ethiopianCurriculum';
import { ROLE_PERMISSIONS } from '../lib/permissions';
import type { ActorRole, Student, UserAccount } from '../types/school';

interface AccountsViewProps {
  currentUser: UserAccount;
  accounts: UserAccount[];
  students: Student[];
  onCreateAccount: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: ActorRole;
    phone: string;
    title?: string;
    office?: string;
    createRecord?: boolean;
    gradeLevel?: string;
    section?: string;
    department?: string;
    relationship?: string;
    childStudentId?: string;
  }) => Promise<void>;
  onUpdateAccount: (
    id: string,
    payload: {
      fullName?: string;
      role?: ActorRole;
      isActive?: boolean;
      newPassword?: string;
    }
  ) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  currentUser,
  accounts,
  students,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
}) => {
  const perms = ROLE_PERMISSIONS[currentUser.role];
  const isSuperAdmin = currentUser.role === 'super_admin';
  const creatableRoles = perms.canCreateRoles;

  const [roleFilter, setRoleFilter] = useState<'all' | ActorRole>('all');
  const [query, setQuery] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    password: '',
    role: (creatableRoles[0] ?? 'student') as ActorRole,
    phone: '+251 911 ',
    title: '',
    office: '',
    createRecord: true,
    gradeLevel: 'Grade 10',
    section: '10-A (HS)',
    department: 'Mathematics',
    relationship: 'Mother',
    childStudentId: students[0]?.id ?? '',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((acc) => {
      const matchesRole = roleFilter === 'all' || acc.role === roleFilter;
      const matchesQuery =
        !q ||
        acc.fullName.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        ROLE_PERMISSIONS[acc.role].label.toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [accounts, roleFilter, query]);

  const counts = useMemo(() => {
    const staff = accounts.filter((a) =>
      ['super_admin', 'director', 'secretary', 'teacher'].includes(a.role)
    ).length;
    const studentParent = accounts.filter((a) =>
      ['student', 'parent'].includes(a.role)
    ).length;
    const active = accounts.filter((a) => a.isActive).length;
    return { total: accounts.length, staff, studentParent, active };
  }, [accounts]);

  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onCreateAccount({
        fullName: formState.fullName.trim(),
        email: formState.email.trim(),
        password: formState.password,
        role: formState.role,
        phone: formState.phone.trim(),
        title: formState.title.trim() || undefined,
        office: formState.office.trim() || undefined,
        createRecord: formState.createRecord,
        gradeLevel: formState.gradeLevel,
        section: formState.section,
        department: formState.department,
        relationship: formState.relationship,
        childStudentId: formState.childStudentId || undefined,
      });
      setIsCreateOpen(false);
      setFormState({
        fullName: '',
        email: '',
        password: '',
        role: creatableRoles[0] ?? 'student',
        phone: '+251 911 ',
        title: '',
        office: '',
        createRecord: true,
        gradeLevel: 'Grade 10',
        section: '10-A (HS)',
        department: 'Mathematics',
        relationship: 'Mother',
        childStudentId: students[0]?.id ?? '',
      });
      showNotice('Account created successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError(null);
    setSaving(true);
    try {
      await onUpdateAccount(resetTarget.id, { newPassword: newPasswordInput });
      showNotice(`Password reset for ${resetTarget.fullName}.`);
      setResetTarget(null);
      setNewPasswordInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setSaving(false);
    }
  };

  const filterTabs: Array<'all' | ActorRole> = isSuperAdmin
    ? ['all', 'super_admin', 'director', 'secretary', 'teacher', 'student', 'parent']
    : ['all', 'student', 'parent'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            {isSuperAdmin ? 'User Accounts & Authority' : 'Student & Parent Accounts'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {isSuperAdmin
              ? 'Full authority: create, edit roles, reset passwords, suspend, or remove any account.'
              : 'Secretary access: create and manage login accounts for Students and Parents only.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setIsCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {isSuperAdmin ? 'Create Account' : 'Create Student / Parent'}
        </button>
      </div>

      {/* Role Policy Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-[#EEF9F3] px-4 py-3 text-xs text-emerald-950 dark:border-[#2B3B36] dark:bg-[#172621] dark:text-[#D5E0DC]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <span>
          {isSuperAdmin ? (
            <>
              As <strong>Super Admin</strong>, you can create accounts for every role (Super Admin, Director, Secretary, Teacher, Student, Parent). Secretaries can only create Student and Parent accounts.
            </>
          ) : (
            <>
              As <strong>Secretary / Registrar</strong>, you can create, suspend, and reset passwords for <strong>Student</strong> and <strong>Parent</strong> accounts. Staff accounts are managed by the Super Admin.
            </>
          )}
        </span>
      </div>

      {notice && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-[#172621] dark:text-emerald-400">
          <Check className="h-4 w-4" />
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-[#E6ECE9]">
            {counts.total}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
            {isSuperAdmin ? 'Total Login Accounts' : 'Managed Student & Parent Accounts'}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <div className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {counts.active}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
            Active Accounts
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-[#E6ECE9]">
            {isSuperAdmin ? counts.staff : counts.studentParent}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
            {isSuperAdmin ? 'Staff & Admin Accounts' : 'Total Students & Parents'}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          {filterTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRoleFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                roleFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
              }`}
            >
              {tab === 'all' ? 'All' : ROLE_PERMISSIONS[tab].shortLabel}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or email..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
          />
        </div>
      </div>

      {/* Accounts Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                <th className="px-6 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Sign-In</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-12 text-center text-sm text-slate-500 dark:text-[#8FA49C]"
                  >
                    No accounts match your filter. Click &ldquo;Create Account&rdquo; to issue a new login.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => {
                  const isSelf = acc.id === currentUser.id;
                  return (
                    <tr
                      key={acc.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-[#23302C]/40"
                    >
                      <td className="px-6 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                          {acc.fullName}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              (You)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#8FA49C]">
                          {acc.email}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {isSuperAdmin && !isSelf ? (
                          <select
                            aria-label={`Role for ${acc.fullName}`}
                            value={acc.role}
                            onChange={async (e) => {
                              setError(null);
                              try {
                                await onUpdateAccount(acc.id, {
                                  role: e.target.value as ActorRole,
                                });
                                showNotice(`Updated role for ${acc.fullName}.`);
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Failed to update role.'
                                );
                              }
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                          >
                            {creatableRoles.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_PERMISSIONS[r].label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                            {ROLE_PERMISSIONS[acc.role].label}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-[#B5C6BF]">
                        {acc.authProvider === 'both'
                          ? 'Password & Google'
                          : acc.authProvider === 'google'
                          ? 'Google'
                          : 'Email & Password'}
                      </td>

                      <td className="px-4 py-3.5 text-xs font-semibold">
                        <span
                          className={
                            acc.isActive
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }
                        >
                          {acc.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>

                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(acc);
                              setNewPasswordInput('');
                              setError(null);
                            }}
                            title="Reset password"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#D5E0DC] dark:hover:bg-[#23302C]"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset
                          </button>

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={async () => {
                                setError(null);
                                try {
                                  await onUpdateAccount(acc.id, {
                                    isActive: !acc.isActive,
                                  });
                                  showNotice(
                                    `${acc.fullName} is now ${
                                      acc.isActive ? 'suspended' : 'active'
                                    }.`
                                  );
                                } catch (err) {
                                  setError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Could not update status.'
                                  );
                                }
                              }}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                                acc.isActive
                                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-[#23302C] dark:text-amber-300'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/50 dark:bg-[#172621] dark:text-emerald-400'
                              }`}
                            >
                              {acc.isActive ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Activate
                                </>
                              )}
                            </button>
                          )}

                          {isSuperAdmin && !isSelf && (
                            confirmDeleteId === acc.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await onDeleteAccount(acc.id);
                                      setConfirmDeleteId(null);
                                      showNotice('Account deleted.');
                                    } catch (err) {
                                      setError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Could not delete account.'
                                      );
                                    }
                                  }}
                                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(acc.id)}
                                title="Delete account"
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-[#344640] dark:text-[#8FA49C] dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Account Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Create New Account
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Account Role
                  </label>
                  <select
                    value={formState.role}
                    onChange={(e) =>
                      setFormState({ ...formState, role: e.target.value as ActorRole })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {creatableRoles.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_PERMISSIONS[r].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.fullName}
                    onChange={(e) =>
                      setFormState({ ...formState, fullName: e.target.value })
                    }
                    placeholder="e.g. Abebe Kebede"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={formState.email}
                    onChange={(e) =>
                      setFormState({ ...formState, email: e.target.value })
                    }
                    placeholder="user@donbosco.edu.et"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Phone (+251)
                  </label>
                  <input
                    type="text"
                    value={formState.phone}
                    onChange={(e) =>
                      setFormState({ ...formState, phone: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Temporary Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={formState.password}
                  onChange={(e) =>
                    setFormState({ ...formState, password: e.target.value })
                  }
                  placeholder="Enter a strong initial password"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                />
              </div>

              {formState.role === 'student' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Grade Level
                    </label>
                    <select
                      value={formState.gradeLevel}
                      onChange={(e) =>
                        setFormState({ ...formState, gradeLevel: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    >
                      <option>Grade 9</option>
                      <option>Grade 10</option>
                      <option>Grade 11</option>
                      <option>Grade 12</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Section
                    </label>
                    <input
                      type="text"
                      value={formState.section}
                      onChange={(e) =>
                        setFormState({ ...formState, section: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    />
                  </div>
                </div>
              )}

              {formState.role === 'parent' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Relationship
                    </label>
                    <select
                      value={formState.relationship}
                      onChange={(e) =>
                        setFormState({ ...formState, relationship: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    >
                      <option>Mother</option>
                      <option>Father</option>
                      <option>Guardian</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Link to Student
                    </label>
                    <select
                      value={formState.childStudentId}
                      onChange={(e) =>
                        setFormState({ ...formState, childStudentId: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    >
                      <option value="">None yet</option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.gradeLevel})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {formState.role === 'teacher' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Department
                  </label>
                  <select
                    value={formState.department}
                    onChange={(e) =>
                      setFormState({ ...formState, department: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {TEACHER_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
              Reset Password
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
              Set a new temporary password for <strong>{resetTarget.fullName}</strong> ({resetTarget.email}).
            </p>
            <form onSubmit={handleResetPasswordSubmit} className="mt-4 space-y-4">
              <input
                type="password"
                required
                minLength={8}
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                placeholder="New password (min 8 characters)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-[#344640] dark:text-[#B5C6BF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
