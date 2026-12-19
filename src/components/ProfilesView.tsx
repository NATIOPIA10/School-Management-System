import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Camera,
  Check,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { ROLE_PERMISSIONS } from '../lib/permissions';
import type { ActorRole, SchoolDatabase, UserAccount } from '../types/school';
import { Avatar } from './Avatar';

interface ProfilesViewProps {
  currentUser: UserAccount;
  db: SchoolDatabase;
  selectedTarget: { role: ActorRole; id: string } | null;
  onBackToMe: () => void;
  onUpdateMyProfile: (payload: {
    title?: string;
    phone?: string;
    office?: string;
    bio?: string;
    avatarUrl?: string;
  }) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024;
const AVATAR_OUTPUT_SIZE = 320;

async function processAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP image.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Could not decode the selected image.'));
    element.src = rawDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_OUTPUT_SIZE;
  canvas.height = AVATAR_OUTPUT_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser image processing is unavailable.');
  }

  // Center-crop to square so avatars stay crisp and balanced
  const sourceSize = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.floor((img.naturalWidth - sourceSize) / 2);
  const sy = Math.floor((img.naturalHeight - sourceSize) / 2);
  ctx.drawImage(
    img,
    sx,
    sy,
    sourceSize,
    sourceSize,
    0,
    0,
    AVATAR_OUTPUT_SIZE,
    AVATAR_OUTPUT_SIZE
  );

  // Prefer WebP when supported, otherwise fall back to JPEG
  let encoded = canvas.toDataURL('image/webp', 0.85);
  if (!encoded.startsWith('data:image/webp;base64,')) {
    encoded = canvas.toDataURL('image/jpeg', 0.85);
  }
  if (encoded.length > 340_000) {
    encoded = canvas.toDataURL('image/jpeg', 0.72);
  }
  return encoded;
}

export const ProfilesView: React.FC<ProfilesViewProps> = ({
  currentUser,
  db,
  selectedTarget,
  onBackToMe,
  onUpdateMyProfile,
  onChangePassword,
}) => {
  const isViewingOther = Boolean(selectedTarget);

  const viewedOther = (() => {
    if (!selectedTarget) return null;
    if (selectedTarget.role === 'teacher') {
      const t = db.teachers.find((item) => item.id === selectedTarget.id);
      if (t) {
        return {
          name: t.fullName,
          roleLabel: 'Teacher',
          code: t.facultyCode,
          subtitle: `${t.department} Department`,
          email: t.email,
          phone: t.phone,
          office: t.office || 'Staff Room',
          bio: t.bio || '',
          avatarUrl: t.avatarUrl,
        };
      }
    }
    if (selectedTarget.role === 'student') {
      const s = db.students.find((item) => item.id === selectedTarget.id);
      if (s) {
        return {
          name: s.fullName,
          roleLabel: 'Student',
          code: s.studentCode,
          subtitle: `${s.gradeLevel} · Section ${s.section}${s.stream ? ` · ${s.stream}` : ''}`,
          email: s.email,
          phone: s.guardianPhone,
          office: `GPA ${s.gpa.toFixed(2)} · Attendance ${s.attendanceRate.toFixed(1)}%`,
          bio: s.bio || '',
          avatarUrl: s.avatarUrl,
        };
      }
    }
    if (selectedTarget.role === 'parent') {
      const p = db.parents.find((item) => item.id === selectedTarget.id);
      if (p) {
        return {
          name: p.fullName,
          roleLabel: 'Parent / Guardian',
          code: p.parentCode,
          subtitle: p.relationship,
          email: p.email,
          phone: p.phone,
          office: p.address,
          bio: p.notes || '',
          avatarUrl: p.avatarUrl,
        };
      }
    }
    return null;
  })();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState(currentUser.title);
  const [phone, setPhone] = useState(currentUser.phone);
  const [office, setOffice] = useState(currentUser.office);
  const [bio, setBio] = useState(currentUser.bio);
  const [savedBanner, setSavedBanner] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarSaved, setAvatarSaved] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaved, setPwSaved] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    setTitle(currentUser.title);
    setPhone(currentUser.phone);
    setOffice(currentUser.office);
    setBio(currentUser.bio);
  }, [currentUser]);

  const roleMeta = ROLE_PERMISSIONS[currentUser.role];
  const canEditTitle =
    currentUser.role === 'super_admin' || currentUser.role === 'director';

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError(null);
    setAvatarBusy(true);
    try {
      const processedDataUrl = await processAvatarFile(file);
      await onUpdateMyProfile({ avatarUrl: processedDataUrl });
      setAvatarSaved(true);
      window.setTimeout(() => setAvatarSaved(false), 2600);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : 'Could not update profile picture.'
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError(null);
    setAvatarBusy(true);
    try {
      await onUpdateMyProfile({ avatarUrl: '' });
      setAvatarSaved(true);
      window.setTimeout(() => setAvatarSaved(false), 2600);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : 'Could not remove profile picture.'
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setSavingProfile(true);
    try {
      await onUpdateMyProfile({
        title: canEditTitle ? title : undefined,
        phone,
        office,
        bio,
      });
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 2600);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSaved(true);
      window.setTimeout(() => setPwSaved(false), 2600);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSavingPw(false);
    }
  };

  const inputBase =
    'mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none transition-colors';
  const editableInput =
    'border-emerald-200 bg-white text-slate-900 focus:border-emerald-600 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]';
  const lockedInput =
    'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500 dark:border-[#2B3B36] dark:bg-[#17211E] dark:text-[#8FA49C]';

  if (isViewingOther && viewedOther) {
    return (
      <div className="space-y-6">
        <div>
          <button
            type="button"
            onClick={onBackToMe}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Profile
          </button>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
                {viewedOther.name}
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
                {viewedOther.roleLabel} · {viewedOther.code} · View-only profile
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#B5C6BF]">
              <Lock className="h-3.5 w-3.5" />
              Locked · View Only
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5 dark:border-[#2B3B36]">
            <Avatar
              src={viewedOther.avatarUrl}
              name={viewedOther.name}
              className="h-16 w-16 rounded-2xl bg-emerald-700 text-xl font-bold text-white"
            />
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                {viewedOther.name}
              </h2>
              <p className="text-sm text-slate-500 dark:text-[#8FA49C]">
                {viewedOther.subtitle}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-[#8FA49C]">Email</div>
              <div className="mt-0.5 text-slate-900 dark:text-[#E6ECE9]">{viewedOther.email}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-[#8FA49C]">Phone</div>
              <div className="mt-0.5 font-mono text-slate-900 dark:text-[#E6ECE9]">{viewedOther.phone}</div>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs font-medium text-slate-500 dark:text-[#8FA49C]">Details</div>
              <div className="mt-0.5 text-slate-900 dark:text-[#E6ECE9]">{viewedOther.office}</div>
            </div>
            {viewedOther.bio && (
              <div className="sm:col-span-2">
                <div className="text-xs font-medium text-slate-500 dark:text-[#8FA49C]">About</div>
                <div className="mt-0.5 text-slate-700 dark:text-[#D5E0DC]">{viewedOther.bio}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            Manage your own account details and password. You can only edit your own profile.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-[#172621] dark:text-emerald-400">
          <UserCheck className="h-3.5 w-3.5" />
          {roleMeta.label} · Editable
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Summary Card */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <Avatar
                  src={currentUser.avatarUrl}
                  name={currentUser.fullName}
                  className="h-16 w-16 rounded-2xl bg-emerald-700 text-xl font-bold text-white ring-2 ring-emerald-100 dark:ring-[#2B3B36]"
                />
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  title="Change profile picture"
                  aria-label="Change profile picture"
                  className="absolute -right-1.5 -bottom-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white bg-emerald-600 text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:border-[#1B2623]"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {currentUser.fullName}
                </h2>
                <p className="truncate text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {roleMeta.label}
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleAvatarSelected}
              className="hidden"
            />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-[#344640] dark:bg-[#23302C] dark:text-emerald-400"
              >
                <Upload className="h-3.5 w-3.5" />
                {avatarBusy
                  ? 'Saving...'
                  : currentUser.avatarUrl
                  ? 'Change Photo'
                  : 'Upload Photo'}
              </button>
              {currentUser.avatarUrl && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>

            {avatarError && (
              <div className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                {avatarError}
              </div>
            )}
            {avatarSaved && (
              <div className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Profile picture updated
              </div>
            )}
            <p className="mt-2 text-[11px] text-slate-500 dark:text-[#8FA49C]">
              PNG, JPEG, or WebP up to 5 MB. Automatically cropped square.
            </p>

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-xs dark:border-[#2B3B36]">
              <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                <Mail className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate">{currentUser.email}</span>
              </div>
              {currentUser.phone && (
                <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                  <Phone className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-mono">{currentUser.phone}</span>
                </div>
              )}
              {currentUser.office && (
                <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                  <Building2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">{currentUser.office}</span>
                </div>
              )}
              <div className="flex items-start gap-2.5 text-slate-600 dark:text-[#B5C6BF]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{roleMeta.description}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Edit Forms */}
        <div className="space-y-6 lg:col-span-8">
          <form
            onSubmit={handleSaveProfile}
            className="space-y-5 rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Personal &amp; Contact Information
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
                Full name, role level, and login email are locked and cannot be edited here.
              </p>
            </div>

            {profileError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                {profileError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Full Name (Locked)
                </label>
                <input
                  type="text"
                  disabled
                  value={currentUser.fullName}
                  className={`${inputBase} ${lockedInput}`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Role Level (Locked)
                </label>
                <input
                  type="text"
                  disabled
                  value={roleMeta.label}
                  className={`${inputBase} ${lockedInput}`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Login Email (Locked)
                </label>
                <input
                  type="email"
                  disabled
                  value={currentUser.email}
                  className={`${inputBase} ${lockedInput}`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Phone (+251)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`${inputBase} font-mono ${editableInput}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Title {canEditTitle ? '' : '(Locked)'}
                </label>
                <input
                  type="text"
                  disabled={!canEditTitle}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={`${inputBase} ${canEditTitle ? editableInput : lockedInput}`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Office / Address / Room
                </label>
                <input
                  type="text"
                  value={office}
                  onChange={(e) => setOffice(e.target.value)}
                  className={`${inputBase} ${editableInput}`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                Bio / Notes
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className={`${inputBase} ${editableInput}`}
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
              <div className="text-xs">
                {savedBanner && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="h-4 w-4" />
                    Profile saved
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>

          {/* Change Password Card */}
          <form
            onSubmit={handleSavePassword}
            className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-6 dark:border-[#2B3B36] dark:bg-[#1B2623]"
          >
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
                  {currentUser.hasPassword ? 'Change Password' : 'Set Account Password'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#8FA49C]">
                  {currentUser.hasPassword
                    ? 'Update your personal sign-in password at any time.'
                    : 'Add a password so you can also sign in with email and password.'}
                </p>
              </div>
            </div>

            {pwError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                {pwError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {currentUser.hasPassword && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={`${inputBase} ${editableInput}`}
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`${inputBase} ${editableInput}`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`${inputBase} ${editableInput}`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
              <div className="text-xs">
                {pwSaved && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="h-4 w-4" />
                    Password updated
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={savingPw}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-[#344640] dark:bg-[#23302C] dark:text-emerald-400"
              >
                {savingPw ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
