import React, { useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { TEACHER_DEPARTMENTS } from '../data/ethiopianCurriculum';
import { isPreparatoryGrade } from '../lib/teacherScope';
import { canActorManageTargetRole, ROLE_PERMISSIONS } from '../lib/permissions';
import type { ActorRole, ParentProfile, Student, StudentStream, Teacher, UserAccount } from '../types/school';

export interface UpdateAccountPayload {
  fullName?: string;
  email?: string;
  phone?: string;
  title?: string;
  office?: string;
  bio?: string;
  role?: ActorRole;
  isActive?: boolean;
  newPassword?: string;
  linkedDetails?: {
    studentCode?: string;
    gradeLevel?: string;
    section?: string;
    stream?: StudentStream;
    guardianName?: string;
    guardianPhone?: string;
    facultyCode?: string;
    department?: string;
    teacherStatus?: 'Active' | 'Sabbatical';
    relationship?: string;
    address?: string;
    studentIds?: string[];
  };
}

interface AccountsViewProps {
  currentUser: UserAccount;
  accounts: UserAccount[];
  students: Student[];
  teachers: Teacher[];
  parents: ParentProfile[];
  onCreateAccount: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: ActorRole;
    phone: string;
    title?: string;
    office?: string;
    linkedEntityId?: string;
    createRecord?: boolean;
    gradeLevel?: string;
    section?: string;
    stream?: StudentStream;
    department?: string;
    relationship?: string;
    childStudentId?: string;
  }) => Promise<void>;
  onUpdateAccount: (id: string, payload: UpdateAccountPayload) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  currentUser,
  accounts,
  students,
  teachers,
  parents,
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
  const [editTarget, setEditTarget] = useState<UserAccount | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    title: '',
    office: '',
    bio: '',
    role: 'student' as ActorRole,
    isActive: true,
    newPassword: '',
    // Student
    studentCode: '',
    gradeLevel: 'Grade 10',
    section: '10-A',
    stream: '' as StudentStream,
    guardianName: '',
    guardianPhone: '',
    // Teacher
    facultyCode: '',
    department: 'Mathematics',
    teacherStatus: 'Active' as 'Active' | 'Sabbatical',
    // Parent
    relationship: 'Guardian',
    address: '',
    studentIds: [] as string[],
  });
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
    linkedEntityId: '',
    createRecord: true,
    gradeLevel: 'Grade 10',
    section: '10-A',
    stream: '' as StudentStream,
    department: 'Mathematics',
    relationship: 'Mother',
    childStudentId: students[0]?.id ?? '',
  });

  const studentsWithoutAccounts = useMemo(() => {
    const linkedIds = new Set(
      accounts
        .filter((a) => a.role === 'student' && a.linkedEntityId)
        .map((a) => a.linkedEntityId as string)
    );
    const accountEmails = new Set(accounts.map((a) => a.email.trim().toLowerCase()));
    return students.filter(
      (s) => !linkedIds.has(s.id) && !accountEmails.has(s.email.trim().toLowerCase())
    );
  }, [students, accounts]);

  const teachersWithoutAccounts = useMemo(() => {
    if (!isSuperAdmin) return [];
    const linkedIds = new Set(
      accounts
        .filter((a) => a.role === 'teacher' && a.linkedEntityId)
        .map((a) => a.linkedEntityId as string)
    );
    const accountEmails = new Set(accounts.map((a) => a.email.trim().toLowerCase()));
    return teachers.filter(
      (t) => !linkedIds.has(t.id) && !accountEmails.has(t.email.trim().toLowerCase())
    );
  }, [teachers, accounts, isSuperAdmin]);

  const parentsWithoutAccounts = useMemo(() => {
    const linkedIds = new Set(
      accounts
        .filter((a) => a.role === 'parent' && a.linkedEntityId)
        .map((a) => a.linkedEntityId as string)
    );
    const accountEmails = new Set(accounts.map((a) => a.email.trim().toLowerCase()));
    return parents.filter(
      (p) => !linkedIds.has(p.id) && !accountEmails.has(p.email.trim().toLowerCase())
    );
  }, [parents, accounts]);

  const totalMissingAccounts =
    studentsWithoutAccounts.length +
    teachersWithoutAccounts.length +
    parentsWithoutAccounts.length;

  const openCreateForStudent = (stu: Student) => {
    setError(null);
    setFormState({
      fullName: stu.fullName,
      email: stu.email,
      password: '',
      role: 'student',
      phone: stu.guardianPhone || '+251 911 ',
      title: 'Student',
      office: `${stu.gradeLevel} · ${stu.section}`,
      linkedEntityId: stu.id,
      createRecord: false,
      gradeLevel: stu.gradeLevel,
      section: stu.section,
      stream: stu.stream ?? '',
      department: 'Mathematics',
      relationship: 'Mother',
      childStudentId: '',
    });
    setIsCreateOpen(true);
  };

  const openCreateForTeacher = (tch: Teacher) => {
    setError(null);
    setFormState({
      fullName: tch.fullName,
      email: tch.email,
      password: '',
      role: 'teacher',
      phone: tch.phone || '+251 911 ',
      title: 'Teacher',
      office: tch.office || 'Staff Room',
      linkedEntityId: tch.id,
      createRecord: false,
      gradeLevel: 'Grade 10',
      section: '10-A',
      stream: '',
      department: tch.department || 'Mathematics',
      relationship: 'Mother',
      childStudentId: '',
    });
    setIsCreateOpen(true);
  };

  const openCreateForParent = (par: ParentProfile) => {
    setError(null);
    const linkedStudent = par.studentIds[0]
      ? students.find((s) => s.id === par.studentIds[0])
      : undefined;
    setFormState({
      fullName: par.fullName,
      email: par.email,
      password: '',
      role: 'parent',
      phone: par.phone || '+251 911 ',
      title: 'Parent / Guardian',
      office: linkedStudent?.fullName ?? '',
      linkedEntityId: par.id,
      createRecord: false,
      gradeLevel: 'Grade 10',
      section: '10-A',
      stream: '',
      department: 'Mathematics',
      relationship: par.relationship || 'Guardian',
      childStudentId: par.studentIds[0] ?? '',
    });
    setIsCreateOpen(true);
  };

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
        linkedEntityId: formState.linkedEntityId || undefined,
        createRecord: formState.linkedEntityId ? false : formState.createRecord,
        gradeLevel: formState.gradeLevel,
        section: formState.section,
        stream: isPreparatoryGrade(formState.gradeLevel) ? formState.stream : '',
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
        linkedEntityId: '',
        createRecord: true,
        gradeLevel: 'Grade 10',
        section: '10-A',
        stream: '',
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

  const openEditModal = (acc: UserAccount) => {
    const linkedStudent =
      acc.role === 'student' && acc.linkedEntityId
        ? students.find((s) => s.id === acc.linkedEntityId)
        : undefined;
    const linkedTeacher =
      acc.role === 'teacher' && acc.linkedEntityId
        ? teachers.find((t) => t.id === acc.linkedEntityId)
        : undefined;
    const linkedParent =
      acc.role === 'parent' && acc.linkedEntityId
        ? parents.find((p) => p.id === acc.linkedEntityId)
        : undefined;

    setEditError(null);
    setShowEditPassword(false);
    setEditForm({
      fullName: acc.fullName,
      email: acc.email,
      phone: acc.phone || linkedTeacher?.phone || linkedParent?.phone || '',
      title: acc.title || '',
      office: acc.office || linkedTeacher?.office || '',
      bio: acc.bio || linkedTeacher?.bio || linkedParent?.notes || '',
      role: acc.role,
      isActive: acc.isActive,
      newPassword: '',
      studentCode: linkedStudent?.studentCode ?? '',
      gradeLevel: linkedStudent?.gradeLevel ?? 'Grade 10',
      section: linkedStudent?.section ?? '10-A',
      stream: linkedStudent?.stream ?? '',
      guardianName: linkedStudent?.guardianName ?? '',
      guardianPhone: linkedStudent?.guardianPhone ?? '',
      facultyCode: linkedTeacher?.facultyCode ?? '',
      department: linkedTeacher?.department ?? 'Mathematics',
      teacherStatus: linkedTeacher?.status ?? 'Active',
      relationship: linkedParent?.relationship ?? 'Guardian',
      address: linkedParent?.address ?? '',
      studentIds: linkedParent?.studentIds ?? [],
    });
    setEditTarget(acc);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    if (!editForm.fullName.trim() || !editForm.email.trim()) {
      setEditError('Full name and email address are required.');
      return;
    }
    if (editForm.newPassword && editForm.newPassword.length < 8) {
      setEditError('New password must be at least 8 characters.');
      return;
    }

    const isSelf = editTarget.id === currentUser.id;
    const payload: UpdateAccountPayload = {
      fullName: editForm.fullName.trim(),
      email: editForm.email.trim(),
      phone: editForm.phone.trim(),
      title: editForm.title.trim(),
      office: editForm.office.trim(),
      bio: editForm.bio.trim(),
      isActive: isSelf ? editTarget.isActive : editForm.isActive,
      newPassword: editForm.newPassword || undefined,
    };

    if (isSuperAdmin && !isSelf && editForm.role !== editTarget.role) {
      payload.role = editForm.role;
    }

    if (editTarget.linkedEntityId && editTarget.role === 'student') {
      payload.linkedDetails = {
        studentCode: editForm.studentCode.trim() || undefined,
        gradeLevel: editForm.gradeLevel,
        section: editForm.section.trim() || undefined,
        stream: isPreparatoryGrade(editForm.gradeLevel) ? editForm.stream : '',
        guardianName: editForm.guardianName.trim() || undefined,
        guardianPhone: editForm.guardianPhone.trim() || undefined,
      };
    } else if (editTarget.linkedEntityId && editTarget.role === 'teacher') {
      payload.linkedDetails = {
        facultyCode: editForm.facultyCode.trim() || undefined,
        department: editForm.department,
        teacherStatus: editForm.teacherStatus,
      };
    } else if (editTarget.linkedEntityId && editTarget.role === 'parent') {
      payload.linkedDetails = {
        relationship: editForm.relationship,
        address: editForm.address.trim(),
        studentIds: editForm.studentIds,
      };
    }

    setEditError(null);
    setSaving(true);
    try {
      await onUpdateAccount(editTarget.id, payload);
      showNotice(`Updated account for ${editForm.fullName.trim()}.`);
      setEditTarget(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update account.');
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
            setFormState({
              fullName: '',
              email: '',
              password: '',
              role: creatableRoles[0] ?? 'student',
              phone: '+251 911 ',
              title: '',
              office: '',
              linkedEntityId: '',
              createRecord: true,
              gradeLevel: 'Grade 10',
              section: '10-A',
              stream: '',
              department: 'Mathematics',
              relationship: 'Mother',
              childStudentId: students[0]?.id ?? '',
            });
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

      {/* Existing Students, Teachers, and Parents Missing a Login Account */}
      {totalMissingAccounts > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div>
            <h2 className="font-display text-sm font-semibold text-amber-900 dark:text-amber-200">
              {totalMissingAccounts}{' '}
              {totalMissingAccounts === 1 ? 'School Record Needs' : 'School Records Need'} a Login
              Account
            </h2>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
              These {isSuperAdmin ? 'teachers, students, and parents' : 'students and parents'} are
              on file without a portal sign-in yet. Create their account below to link it directly
              to their record.
            </p>
          </div>
          <div className="mt-3 divide-y divide-amber-200/70 rounded-xl border border-amber-200 bg-white dark:divide-amber-900/40 dark:border-amber-900/50 dark:bg-[#1B2623]">
            {teachersWithoutAccounts.map((tch) => (
              <div
                key={tch.id}
                className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    <span className="truncate">{tch.fullName}</span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Teacher
                    </span>
                    <span className="font-mono text-xs font-normal text-slate-500 dark:text-[#8FA49C]">
                      ({tch.facultyCode} · {tch.department})
                    </span>
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                    {tch.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateForTeacher(tch)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Create Login Account
                </button>
              </div>
            ))}

            {studentsWithoutAccounts.map((stu) => (
              <div
                key={stu.id}
                className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    <span className="truncate">{stu.fullName}</span>
                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                      Student
                    </span>
                    <span className="font-mono text-xs font-normal text-slate-500 dark:text-[#8FA49C]">
                      ({stu.studentCode} · {stu.gradeLevel} · {stu.section})
                    </span>
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                    {stu.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateForStudent(stu)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Create Login Account
                </button>
              </div>
            ))}

            {parentsWithoutAccounts.map((par) => {
              const linkedChildNames = par.studentIds
                .map((sid) => students.find((s) => s.id === sid)?.fullName)
                .filter(Boolean)
                .join(', ');
              return (
                <div
                  key={par.id}
                  className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                      <span className="truncate">{par.fullName}</span>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Parent
                      </span>
                      <span className="font-mono text-xs font-normal text-slate-500 dark:text-[#8FA49C]">
                        ({par.parentCode}
                        {linkedChildNames ? ` · Guardian of ${linkedChildNames}` : ''})
                      </span>
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                      {par.email} · {par.phone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateForParent(par)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Create Login Account
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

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
                          {canActorManageTargetRole(currentUser.role, acc.role) && (
                            <button
                              type="button"
                              onClick={() => openEditModal(acc)}
                              title={`Edit ${acc.fullName}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-[#172621] dark:text-emerald-300 dark:hover:bg-[#23302C]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          )}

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
              {formState.linkedEntityId && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-[#172621] dark:text-emerald-300">
                  Linking this login account directly to existing {formState.role}{' '}
                  <strong>{formState.fullName}</strong>
                  {formState.role === 'student'
                    ? ` (${formState.gradeLevel} · ${formState.section})`
                    : formState.role === 'teacher'
                    ? ` (${formState.department})`
                    : formState.office
                    ? ` (Guardian of ${formState.office})`
                    : ''}
                  . Set a temporary password below.
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Account Role
                  </label>
                  <select
                    disabled={Boolean(formState.linkedEntityId)}
                    value={formState.role}
                    onChange={(e) =>
                      setFormState({ ...formState, role: e.target.value as ActorRole })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-70 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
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

              {!formState.linkedEntityId && formState.role === 'student' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Grade Level
                      </label>
                      <select
                        value={formState.gradeLevel}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            gradeLevel: e.target.value,
                            stream: isPreparatoryGrade(e.target.value) ? formState.stream : '',
                          })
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
                  {isPreparatoryGrade(formState.gradeLevel) && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Preparatory Stream (Required)
                      </label>
                      <select
                        required
                        value={formState.stream}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            stream: e.target.value as StudentStream,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                      >
                        <option value="">Select stream...</option>
                        <option value="Natural Science">Natural Science Stream</option>
                        <option value="Social Science">Social Science Stream</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {!formState.linkedEntityId && formState.role === 'parent' && (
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

              {!formState.linkedEntityId && formState.role === 'teacher' && (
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

      {/* Edit Account Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#2B3B36]">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  Edit {ROLE_PERMISSIONS[editTarget.role].label} Account
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#8FA49C]">
                  {isSuperAdmin
                    ? 'Changes sync automatically to this user’s linked school profile.'
                    : 'Registrar access: update student or parent account details and linked record.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Phone (+251)
                  </label>
                  <input
                    type="text"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Account Role
                  </label>
                  {isSuperAdmin && editTarget.id !== currentUser.id ? (
                    <select
                      value={editForm.role}
                      onChange={(e) =>
                        setEditForm({ ...editForm, role: e.target.value as ActorRole })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    >
                      {creatableRoles.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_PERMISSIONS[r].label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-[#344640] dark:bg-[#131B19]/60 dark:text-[#8FA49C]">
                      {ROLE_PERMISSIONS[editTarget.role].label}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Account Status
                  </label>
                  <select
                    disabled={editTarget.id === currentUser.id}
                    value={editForm.isActive ? 'active' : 'suspended'}
                    onChange={(e) =>
                      setEditForm({ ...editForm, isActive: e.target.value === 'active' })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Title / Position
                  </label>
                  <input
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    placeholder={ROLE_PERMISSIONS[editTarget.role].label}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Office / Class / Note
                  </label>
                  <input
                    type="text"
                    value={editForm.office}
                    onChange={(e) => setEditForm({ ...editForm, office: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              {/* Linked Teacher Details */}
              {editTarget.linkedEntityId && editTarget.role === 'teacher' && (
                <div className="space-y-3 rounded-xl border border-emerald-100 bg-[#F6FAF8] p-3.5 dark:border-[#2B3B36] dark:bg-[#131B19]">
                  <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                    Teacher Profile Details
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Faculty ID
                      </label>
                      <input
                        type="text"
                        value={editForm.facultyCode}
                        onChange={(e) =>
                          setEditForm({ ...editForm, facultyCode: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Department
                      </label>
                      <select
                        value={editForm.department}
                        onChange={(e) =>
                          setEditForm({ ...editForm, department: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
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
                        Status
                      </label>
                      <select
                        value={editForm.teacherStatus}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            teacherStatus: e.target.value as 'Active' | 'Sabbatical',
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        <option value="Active">Active</option>
                        <option value="Sabbatical">Sabbatical</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Linked Student Details */}
              {editTarget.linkedEntityId && editTarget.role === 'student' && (
                <div className="space-y-3 rounded-xl border border-sky-100 bg-sky-50/50 p-3.5 dark:border-[#2B3B36] dark:bg-[#131B19]">
                  <div className="text-xs font-semibold text-sky-900 dark:text-sky-300">
                    Student Record Details
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Student ID
                      </label>
                      <input
                        type="text"
                        value={editForm.studentCode}
                        onChange={(e) =>
                          setEditForm({ ...editForm, studentCode: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Grade Level
                      </label>
                      <select
                        value={editForm.gradeLevel}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            gradeLevel: e.target.value,
                            stream: isPreparatoryGrade(e.target.value) ? editForm.stream : '',
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        <option value="Grade 9">Grade 9</option>
                        <option value="Grade 10">Grade 10</option>
                        <option value="Grade 11">Grade 11</option>
                        <option value="Grade 12">Grade 12</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Section
                      </label>
                      <input
                        type="text"
                        value={editForm.section}
                        onChange={(e) => setEditForm({ ...editForm, section: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                    </div>
                  </div>
                  {isPreparatoryGrade(editForm.gradeLevel) && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Preparatory Stream (Grade 11 &amp; 12)
                      </label>
                      <select
                        value={editForm.stream}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            stream: e.target.value as StudentStream,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        <option value="">Select stream...</option>
                        <option value="Natural Science">Natural Science Stream</option>
                        <option value="Social Science">Social Science Stream</option>
                      </select>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Parent / Guardian Name
                      </label>
                      <input
                        type="text"
                        value={editForm.guardianName}
                        onChange={(e) =>
                          setEditForm({ ...editForm, guardianName: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Parent Phone
                      </label>
                      <input
                        type="text"
                        value={editForm.guardianPhone}
                        onChange={(e) =>
                          setEditForm({ ...editForm, guardianPhone: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Linked Parent Details */}
              {editTarget.linkedEntityId && editTarget.role === 'parent' && (
                <div className="space-y-3 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 dark:border-[#2B3B36] dark:bg-[#131B19]">
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                    Parent / Guardian Details
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Relationship
                      </label>
                      <select
                        value={editForm.relationship}
                        onChange={(e) =>
                          setEditForm({ ...editForm, relationship: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        <option value="Mother">Mother</option>
                        <option value="Father">Father</option>
                        <option value="Guardian">Guardian</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Address
                      </label>
                      <input
                        type="text"
                        value={editForm.address}
                        onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                        placeholder="Addis Ababa"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      />
                    </div>
                  </div>
                  {students.length > 0 && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Linked Students
                      </label>
                      <div className="mt-1.5 grid max-h-32 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 sm:grid-cols-2 dark:border-[#344640] dark:bg-[#1B2623]">
                        {students.map((stu) => {
                          const checked = editForm.studentIds.includes(stu.id);
                          return (
                            <label
                              key={stu.id}
                              className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:text-[#D5E0DC] dark:hover:bg-[#23302C]"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...editForm.studentIds, stu.id]
                                    : editForm.studentIds.filter((id) => id !== stu.id);
                                  setEditForm({ ...editForm, studentIds: next });
                                }}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                              />
                              <span className="truncate">
                                {stu.fullName} ({stu.gradeLevel})
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Notes / Bio
                </label>
                <textarea
                  rows={2}
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  New Password (optional, min 8 characters)
                </label>
                <div className="relative mt-1">
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    value={editForm.newPassword}
                    onChange={(e) => {
                      setEditForm({ ...editForm, newPassword: e.target.value });
                      if (editError) setEditError(null);
                    }}
                    placeholder="Leave blank to keep current password"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((prev) => !prev)}
                    aria-label={showEditPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-[#D5E0DC]"
                  >
                    {showEditPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {editError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                  {editError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-[#344640] dark:text-[#B5C6BF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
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
