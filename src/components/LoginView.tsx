import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { apiFetch, setSessionToken } from '../lib/api';
import { signInWithGoogle } from '../lib/firebase';
import type { UserAccount } from '../types/school';

interface LoginViewProps {
  needsBootstrap: boolean;
  onAuthenticated: (user: UserAccount) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  needsBootstrap,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'bootstrap'>(
    needsBootstrap ? 'bootstrap' : 'login'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+251 11 550 1200');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = mode === 'bootstrap' ? '/api/auth/bootstrap' : '/api/auth/login';
      const body =
        mode === 'bootstrap'
          ? { fullName, email, phone, password }
          : { email, password };
      const data = await apiFetch<{ token: string; user: UserAccount }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSessionToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const data = await apiFetch<{ token: string; user: UserAccount }>(
        '/api/auth/google',
        {
          method: 'POST',
          body: JSON.stringify({ idToken }),
        }
      );
      setSessionToken(data.token);
      onAuthenticated(data.user);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Sign-in was cancelled. Please try again.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Google sign-in could not be completed.'
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F6FAF8] dark:bg-[#131B19]">
      {/* Left Brand Panel (Desktop) */}
      <div className="hidden w-[44%] flex-col justify-between bg-[#064E3B] p-12 text-white lg:flex dark:border-r dark:border-[#2B3B36] dark:bg-[#0D261F]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-emerald-800 shadow-sm">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <div className="font-display text-xl font-bold tracking-tight">
              Don Bosco
            </div>
            <div className="text-xs font-medium text-emerald-100/80">
              High School &amp; Preparatory · Addis Ababa
            </div>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight">
            One portal for every school role.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-100/85">
            Sign in with the personal account issued by the school. Every user sees only the classes, records, attendance, fees, and controls approved for their role.
          </p>

          <div className="space-y-3 border-t border-white/15 pt-6 text-xs text-emerald-50/90">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <div>
                <span className="font-semibold text-white">Super Admin:</span>{' '}
                Full authority and creates all staff, director, secretary, and teacher accounts.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <div>
                <span className="font-semibold text-white">Secretary / Registrar:</span>{' '}
                Creates Student and Parent login accounts and manages enrollments and ETB fees.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <div>
                <span className="font-semibold text-white">Teachers, Students &amp; Parents:</span>{' '}
                Dedicated dashboards with role-specific permissions and Ethiopian holiday calendar sync.
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-emerald-100/65">
          Academic Year 2019 E.C. · Semester 1
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#064E3B] text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-bold text-slate-900 dark:text-[#E6ECE9]">
                Don Bosco
              </div>
              <div className="text-xs text-slate-500 dark:text-[#8FA49C]">
                High School &amp; Preparatory
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-white p-7 shadow-sm dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
                {mode === 'bootstrap'
                  ? 'Set Up Super Admin'
                  : 'Sign In to Your Account'}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
                {mode === 'bootstrap'
                  ? 'Create the first Super Admin account to unlock Don Bosco portal management.'
                  : 'Enter the email and password issued to you by the school office.'}
              </p>
            </div>

            {needsBootstrap && (
              <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#131B19]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('bootstrap');
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'bootstrap'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C]'
                  }`}
                >
                  First-Time Setup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C]'
                  }`}
                >
                  Sign In
                </button>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
              {mode === 'bootstrap' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Ato Natnael Tsedeke"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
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
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Email Address
                </label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@donbosco.edu.et"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Password
                </label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'bootstrap' ? 8 : 1}
                    autoComplete={
                      mode === 'bootstrap' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'bootstrap' ? 'At least 8 characters' : 'Enter password'
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-10 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-[#D5E0DC]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'bootstrap'
                  ? 'Create Super Admin Account'
                  : 'Sign In'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200 dark:bg-[#2B3B36]" />
              <span>or</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-[#2B3B36]" />
            </div>

            {/* Official-style Sign in with Google button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9] dark:hover:bg-[#23302C]"
            >
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="h-4 w-4 shrink-0"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{googleLoading ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>

            <p className="mt-5 text-center text-[11px] text-slate-500 dark:text-[#8FA49C]">
              Accounts cannot be self-registered. Staff accounts are created by the Super Admin; Student &amp; Parent accounts are created by the Secretary.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
