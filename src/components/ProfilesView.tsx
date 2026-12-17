import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ActiveActorSession,
  ActorRole,
  DirectorProfile,
  ParentProfile,
  SchoolDatabase,
  Student,
  Teacher,
} from '../types/school';

interface ProfilesViewProps {
  db: SchoolDatabase;
  session: ActiveActorSession;
  selectedTarget: { role: ActorRole; id: string };
  onSelectTarget: (target: { role: ActorRole; id: string }) => void;
  onUpdateDirector: (updated: DirectorProfile) => void;
  onUpdateTeacher: (id: string, updated: Partial<Teacher>) => void;
  onUpdateStudent: (id: string, updated: Partial<Student>) => void;
  onUpdateParent: (id: string, updated: Partial<ParentProfile>) => void;
}

interface ActorEntry {
  role: ActorRole;
  id: string;
  name: string;
  code: string;
  subtitle: string;
  email: string;
  phone?: string;
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Dr\.|Prof\.|Ato|W\/ro|W\/t)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getRoleLabel(role: ActorRole): string {
  switch (role) {
    case 'director':
      return 'School Director';
    case 'teacher':
      return 'Teacher';
    case 'student':
      return 'Student';
    case 'parent':
      return 'Parent / Guardian';
  }
}

export const ProfilesView: React.FC<ProfilesViewProps> = ({
  db,
  session,
  selectedTarget,
  onSelectTarget,
  onUpdateDirector,
  onUpdateTeacher,
  onUpdateStudent,
  onUpdateParent,
}) => {
  const [savedBanner, setSavedBanner] = useState(false);

  const directory = useMemo<ActorEntry[]>(() => {
    return [
      {
        role: 'director',
        id: db.director.id,
        name: db.director.fullName,
        code: db.director.staffCode,
        subtitle: db.director.title,
        email: db.director.email,
        phone: db.director.phone,
      },
      ...db.teachers.map((t) => ({
        role: 'teacher' as ActorRole,
        id: t.id,
        name: t.fullName,
        code: t.facultyCode,
        subtitle: `${t.department} Department`,
        email: t.email,
        phone: t.phone,
      })),
      ...db.students.map((s) => ({
        role: 'student' as ActorRole,
        id: s.id,
        name: s.fullName,
        code: s.studentCode,
        subtitle: `${s.gradeLevel} · Section ${s.section}`,
        email: s.email,
        phone: s.guardianPhone,
      })),
      ...db.parents.map((p) => ({
        role: 'parent' as ActorRole,
        id: p.id,
        name: p.fullName,
        code: p.parentCode,
        subtitle: `Parent / Guardian (${p.relationship})`,
        email: p.email,
        phone: p.phone,
      })),
    ];
  }, [db]);

  const activeEntry = useMemo(() => {
    return (
      directory.find(
        (item) => item.role === selectedTarget.role && item.id === selectedTarget.id
      ) ??
      directory.find(
        (item) => item.role === session.role && item.id === session.actorId
      ) ??
      directory[0]
    );
  }, [directory, selectedTarget, session]);

  const isOwnProfile =
    activeEntry.role === session.role && activeEntry.id === session.actorId;

  const selectedDirector =
    activeEntry.role === 'director' ? db.director : null;
  const selectedTeacher =
    activeEntry.role === 'teacher'
      ? db.teachers.find((t) => t.id === activeEntry.id) ?? null
      : null;
  const selectedStudent =
    activeEntry.role === 'student'
      ? db.students.find((s) => s.id === activeEntry.id) ?? null
      : null;
  const selectedParent =
    activeEntry.role === 'parent'
      ? db.parents.find((p) => p.id === activeEntry.id) ?? null
      : null;

  const [directorDraft, setDirectorDraft] = useState<DirectorProfile>(db.director);
  const [teacherDraft, setTeacherDraft] = useState<Teacher | null>(selectedTeacher);
  const [studentDraft, setStudentDraft] = useState<Student | null>(selectedStudent);
  const [parentDraft, setParentDraft] = useState<ParentProfile | null>(selectedParent);

  useEffect(() => {
    setSavedBanner(false);
    setDirectorDraft(db.director);
    setTeacherDraft(selectedTeacher);
    setStudentDraft(selectedStudent);
    setParentDraft(selectedParent);
  }, [
    activeEntry.id,
    activeEntry.role,
    db.director,
    selectedTeacher,
    selectedStudent,
    selectedParent,
  ]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnProfile) return;

    if (activeEntry.role === 'director') {
      onUpdateDirector(directorDraft);
    } else if (activeEntry.role === 'teacher' && teacherDraft) {
      onUpdateTeacher(teacherDraft.id, teacherDraft);
    } else if (activeEntry.role === 'student' && studentDraft) {
      onUpdateStudent(studentDraft.id, studentDraft);
    } else if (activeEntry.role === 'parent' && parentDraft) {
      onUpdateParent(parentDraft.id, parentDraft);
    }

    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 2600);
  };

  const inputBase =
    'mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none transition-colors';
  const editableInput =
    'border-emerald-200 bg-white text-slate-900 focus:border-emerald-600 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]';
  const lockedInput =
    'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500 dark:border-[#2B3B36] dark:bg-[#17211E] dark:text-[#8FA49C]';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {!isOwnProfile && (
            <button
              type="button"
              onClick={() =>
                onSelectTarget({ role: session.role, id: session.actorId })
              }
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to My Profile
            </button>
          )}
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            {isOwnProfile ? 'My Profile' : activeEntry.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {isOwnProfile
              ? 'Manage your contact information and view your official Don Bosco school record'
              : `${getRoleLabel(activeEntry.role)} profile · View-only access`}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold self-start sm:self-auto shrink-0 ${
            isOwnProfile
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-[#172621] dark:text-emerald-400'
              : 'border-slate-200 bg-white text-slate-600 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#B5C6BF]'
          }`}
        >
          {isOwnProfile ? (
            <>
              <UserCheck className="h-3.5 w-3.5" />
              Your Account · Editable
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" />
              Locked · View Only
            </>
          )}
        </div>
      </div>

      {/* Main Two-Column Profile Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Identity Summary Column */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 font-display text-xl font-bold text-white shadow-xs">
                {getInitials(activeEntry.name)}
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {activeEntry.name}
                </h2>
                <p className="truncate text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {getRoleLabel(activeEntry.role)}
                </p>
                <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-[#8FA49C]">
                  {activeEntry.code}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-xs dark:border-[#2B3B36]">
              <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate">{activeEntry.subtitle}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                <Mail className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate">{activeEntry.email}</span>
              </div>
              {activeEntry.phone && (
                <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                  <Phone className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-mono">{activeEntry.phone}</span>
                </div>
              )}
              {selectedDirector && (
                <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                  <Building2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">{selectedDirector.office}</span>
                </div>
              )}
              {selectedTeacher && (
                <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                  <Calendar className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Joined {selectedTeacher.hireDate}</span>
                </div>
              )}
              {selectedStudent && (
                <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                  <Calendar className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Enrolled {selectedStudent.enrollmentDate}</span>
                </div>
              )}
              {selectedParent && (
                <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">{selectedParent.address}</span>
                </div>
              )}
            </div>
          </div>

          {/* Role-Specific Context Card */}
          {selectedDirector && (
            <div className="rounded-2xl border border-emerald-100 bg-white p-5 dark:border-[#2B3B36] dark:bg-[#1B2623]">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#8FA49C]">
                Campus Overview
              </h3>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#F6FAF8] p-3 dark:bg-[#131B19]">
                  <div className="font-mono text-base font-bold text-slate-900 dark:text-[#E6ECE9]">
                    {db.students.length}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Students
                  </div>
                </div>
                <div className="rounded-xl bg-[#F6FAF8] p-3 dark:bg-[#131B19]">
                  <div className="font-mono text-base font-bold text-slate-900 dark:text-[#E6ECE9]">
                    {db.teachers.length}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Teachers
                  </div>
                </div>
                <div className="rounded-xl bg-[#F6FAF8] p-3 dark:bg-[#131B19]">
                  <div className="font-mono text-base font-bold text-slate-900 dark:text-[#E6ECE9]">
                    {db.classes.length}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                    Classes
                  </div>
                </div>
              </div>
            </div>
          )}

          {selectedTeacher && (
            <div className="rounded-2xl border border-emerald-100 bg-white p-5 dark:border-[#2B3B36] dark:bg-[#1B2623]">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#8FA49C]">
                Assigned Classes
              </h3>
              <div className="mt-3 space-y-2">
                {db.classes
                  .filter((c) => c.teacherId === selectedTeacher.id)
                  .map((cls) => (
                    <div
                      key={cls.id}
                      className="rounded-xl border border-emerald-100 bg-[#F6FAF8] px-3 py-2 text-xs dark:border-[#2B3B36] dark:bg-[#131B19]"
                    >
                      <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {cls.code} · {cls.gradeLevel}
                      </div>
                      <div className="text-slate-700 dark:text-[#D5E0DC]">
                        {cls.name}
                      </div>
                    </div>
                  ))}
                {db.classes.filter((c) => c.teacherId === selectedTeacher.id).length ===
                  0 && (
                  <p className="text-xs text-slate-500 dark:text-[#8FA49C]">
                    Sections: {selectedTeacher.assignedClasses.join(', ') || 'None'}
                  </p>
                )}
              </div>
            </div>
          )}

          {selectedStudent &&
            (() => {
              const linkedParent = db.parents.find((p) =>
                p.studentIds.includes(selectedStudent.id)
              );
              return (
                <div className="rounded-2xl border border-emerald-100 bg-white p-5 dark:border-[#2B3B36] dark:bg-[#1B2623]">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#8FA49C]">
                    Parent / Guardian
                  </h3>
                  <div className="mt-3 flex items-start gap-3 rounded-xl bg-[#F6FAF8] p-3.5 dark:bg-[#131B19]">
                    <Users className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                        {linkedParent?.fullName ?? selectedStudent.guardianName}
                      </div>
                      <div className="mt-0.5 font-mono text-slate-500 dark:text-[#8FA49C]">
                        {linkedParent?.phone ?? selectedStudent.guardianPhone}
                      </div>
                      {linkedParent && (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectTarget({ role: 'parent', id: linkedParent.id })
                          }
                          className="mt-2 inline-flex text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                        >
                          View Parent Profile
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

          {selectedParent && (
            <div className="rounded-2xl border border-emerald-100 bg-white p-5 dark:border-[#2B3B36] dark:bg-[#1B2623]">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#8FA49C]">
                Linked Student(s)
              </h3>
              <div className="mt-3 space-y-2.5">
                {db.students
                  .filter((s) => selectedParent.studentIds.includes(s.id))
                  .map((child) => (
                    <div
                      key={child.id}
                      className="rounded-xl border border-emerald-100 bg-[#F6FAF8] p-3.5 dark:border-[#2B3B36] dark:bg-[#131B19]"
                    >
                      <div className="flex items-start gap-2.5">
                        <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                        <div className="min-w-0 text-xs">
                          <div className="font-semibold text-slate-900 dark:text-[#E6ECE9]">
                            {child.fullName}
                          </div>
                          <div className="text-slate-500 dark:text-[#8FA49C]">
                            {child.gradeLevel} ({child.section}) · GPA{' '}
                            <span className="font-mono">{child.gpa.toFixed(2)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onSelectTarget({ role: 'student', id: child.id })
                            }
                            className="mt-1.5 inline-flex text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            View Student Profile
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </aside>

        {/* Right Details & Form Column */}
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623] lg:col-span-8">
          {!isOwnProfile && (
            <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 dark:border-[#344640] dark:bg-[#23302C] dark:text-[#D5E0DC]">
              <Lock className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>
                You are viewing <strong>{activeEntry.name}</strong>&apos;s profile in read-only mode. Only the account owner can edit their own profile.
              </span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-6">
            {/* DIRECTOR FORM */}
            {activeEntry.role === 'director' && selectedDirector && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    Personal &amp; Office Details
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                    Contact details displayed across school notices and office records
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        disabled={!isOwnProfile}
                        value={directorDraft.fullName}
                        onChange={(e) =>
                          setDirectorDraft({ ...directorDraft, fullName: e.target.value })
                        }
                        className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Title
                      </label>
                      <input
                        type="text"
                        disabled={!isOwnProfile}
                        value={directorDraft.title}
                        onChange={(e) =>
                          setDirectorDraft({ ...directorDraft, title: e.target.value })
                        }
                        className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        School Email
                      </label>
                      <input
                        type="email"
                        disabled={!isOwnProfile}
                        value={directorDraft.email}
                        onChange={(e) =>
                          setDirectorDraft({ ...directorDraft, email: e.target.value })
                        }
                        className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Office Phone (+251)
                      </label>
                      <input
                        type="text"
                        disabled={!isOwnProfile}
                        value={directorDraft.phone}
                        onChange={(e) =>
                          setDirectorDraft({ ...directorDraft, phone: e.target.value })
                        }
                        className={`${inputBase} font-mono ${
                          isOwnProfile ? editableInput : lockedInput
                        }`}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Office Location
                    </label>
                    <input
                      type="text"
                      disabled={!isOwnProfile}
                      value={directorDraft.office}
                      onChange={(e) =>
                        setDirectorDraft({ ...directorDraft, office: e.target.value })
                      }
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Leadership Bio
                    </label>
                    <textarea
                      rows={3}
                      disabled={!isOwnProfile}
                      value={directorDraft.bio}
                      onChange={(e) =>
                        setDirectorDraft({ ...directorDraft, bio: e.target.value })
                      }
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-5 dark:border-[#2B3B36]">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Official School Identification
                  </h3>
                  <div className="mt-3 max-w-xs">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Staff ID
                    </label>
                    <input
                      type="text"
                      disabled
                      value={directorDraft.staffCode}
                      className={`${inputBase} font-mono ${lockedInput}`}
                    />
                  </div>
                </div>
              </>
            )}

            {/* TEACHER FORM */}
            {activeEntry.role === 'teacher' && teacherDraft && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    Contact &amp; Teaching Bio
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                    {isOwnProfile
                      ? 'Keep your contact details and staff room up to date'
                      : 'Teacher contact details'}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        School Email
                      </label>
                      <input
                        type="email"
                        disabled={!isOwnProfile}
                        value={teacherDraft.email}
                        onChange={(e) =>
                          setTeacherDraft({ ...teacherDraft, email: e.target.value })
                        }
                        className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Phone (+251)
                      </label>
                      <input
                        type="text"
                        disabled={!isOwnProfile}
                        value={teacherDraft.phone}
                        onChange={(e) =>
                          setTeacherDraft({ ...teacherDraft, phone: e.target.value })
                        }
                        className={`${inputBase} font-mono ${
                          isOwnProfile ? editableInput : lockedInput
                        }`}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Staff Room / Office
                    </label>
                    <input
                      type="text"
                      disabled={!isOwnProfile}
                      value={teacherDraft.office ?? ''}
                      onChange={(e) =>
                        setTeacherDraft({ ...teacherDraft, office: e.target.value })
                      }
                      placeholder="e.g. Prep Staff Room · Desk 4"
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      About &amp; Office Hours
                    </label>
                    <textarea
                      rows={3}
                      disabled={!isOwnProfile}
                      value={teacherDraft.bio ?? ''}
                      onChange={(e) =>
                        setTeacherDraft({ ...teacherDraft, bio: e.target.value })
                      }
                      placeholder="Subjects taught, mentoring focus, or student consultation hours..."
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-5 dark:border-[#2B3B36]">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Official School Record
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        disabled
                        value={teacherDraft.fullName}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Teacher ID
                      </label>
                      <input
                        type="text"
                        disabled
                        value={teacherDraft.facultyCode}
                        className={`${inputBase} font-mono ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Department
                      </label>
                      <input
                        type="text"
                        disabled
                        value={teacherDraft.department}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Employment Status
                      </label>
                      <input
                        type="text"
                        disabled
                        value={teacherDraft.status}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* STUDENT FORM */}
            {activeEntry.role === 'student' && studentDraft && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    Personal Contact &amp; Study Bio
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                    {isOwnProfile
                      ? 'Update your student email and academic interests'
                      : 'Student contact details'}
                  </p>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      School Email
                    </label>
                    <input
                      type="email"
                      disabled={!isOwnProfile}
                      value={studentDraft.email}
                      onChange={(e) =>
                        setStudentDraft({ ...studentDraft, email: e.target.value })
                      }
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Bio &amp; School Clubs
                    </label>
                    <textarea
                      rows={3}
                      disabled={!isOwnProfile}
                      value={studentDraft.bio ?? ''}
                      onChange={(e) =>
                        setStudentDraft({ ...studentDraft, bio: e.target.value })
                      }
                      placeholder="Academic stream, clubs, or study interests..."
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-5 dark:border-[#2B3B36]">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Official Academic Record
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        disabled
                        value={studentDraft.fullName}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Student ID
                      </label>
                      <input
                        type="text"
                        disabled
                        value={studentDraft.studentCode}
                        className={`${inputBase} font-mono ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Grade &amp; Section
                      </label>
                      <input
                        type="text"
                        disabled
                        value={`${studentDraft.gradeLevel} (${studentDraft.section})`}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Status
                      </label>
                      <input
                        type="text"
                        disabled
                        value={studentDraft.status}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Semester GPA
                      </label>
                      <input
                        type="text"
                        disabled
                        value={studentDraft.gpa.toFixed(2)}
                        className={`${inputBase} font-mono ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Attendance Rate
                      </label>
                      <input
                        type="text"
                        disabled
                        value={`${studentDraft.attendanceRate.toFixed(1)}%`}
                        className={`${inputBase} font-mono ${lockedInput}`}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* PARENT FORM */}
            {activeEntry.role === 'parent' && parentDraft && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    Parent / Guardian Contact Details
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                    {isOwnProfile
                      ? 'Keep your phone number, email, and home address accurate for school notices'
                      : 'Registered family contact information'}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Phone (+251)
                      </label>
                      <input
                        type="text"
                        disabled={!isOwnProfile}
                        value={parentDraft.phone}
                        onChange={(e) =>
                          setParentDraft({ ...parentDraft, phone: e.target.value })
                        }
                        className={`${inputBase} font-mono ${
                          isOwnProfile ? editableInput : lockedInput
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Email
                      </label>
                      <input
                        type="email"
                        disabled={!isOwnProfile}
                        value={parentDraft.email}
                        onChange={(e) =>
                          setParentDraft({ ...parentDraft, email: e.target.value })
                        }
                        className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Home Sub-city / Address
                    </label>
                    <input
                      type="text"
                      disabled={!isOwnProfile}
                      value={parentDraft.address}
                      onChange={(e) =>
                        setParentDraft({ ...parentDraft, address: e.target.value })
                      }
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Contact Preference / Pickup Note
                    </label>
                    <textarea
                      rows={2}
                      disabled={!isOwnProfile}
                      value={parentDraft.notes ?? ''}
                      onChange={(e) =>
                        setParentDraft({ ...parentDraft, notes: e.target.value })
                      }
                      placeholder="Best hours to call or authorized pickup notes..."
                      className={`${inputBase} ${isOwnProfile ? editableInput : lockedInput}`}
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-5 dark:border-[#2B3B36]">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Official Registration Record
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        disabled
                        value={parentDraft.fullName}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Relationship
                      </label>
                      <input
                        type="text"
                        disabled
                        value={parentDraft.relationship}
                        className={`${inputBase} ${lockedInput}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Parent ID
                      </label>
                      <input
                        type="text"
                        disabled
                        value={parentDraft.parentCode}
                        className={`${inputBase} font-mono ${lockedInput}`}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Footer Save Row */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
              <div className="text-xs">
                {savedBanner ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="h-4 w-4" />
                    Profile saved
                  </span>
                ) : !isOwnProfile ? (
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#8FA49C]">
                    <Lock className="h-3.5 w-3.5" />
                    Only the profile owner can save changes
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-[#8FA49C]">
                    Updates save immediately to Don Bosco school records
                  </span>
                )}
              </div>

              {isOwnProfile && (
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
                >
                  Save Changes
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
