'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  ArrowRight,
  Building2,
  ShieldCheck,
  Users,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { VillaShowcase } from './VillaShowcase';

interface LoginFormProps {
  reason?: string;
}

export function LoginForm({ reason }: LoginFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    reason === 'deactivated'
      ? 'Your account has been deactivated or your session has expired. Please contact an administrator or log in again.'
      : null
  );

  React.useEffect(() => {
    // If arriving at login with a revoked or stale session, clear the dead cookie
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Authentication failed. Please verify credentials.');
        setLoading(false);
        return;
      }

      // Successful login
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("app:navigation-start"));
      }
      router.push('/dashboard');
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Network error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel with live 3D villa */}
      <aside className="relative z-10 hidden w-1/2 shrink-0 overflow-hidden bg-slate-950 shadow-[12px_0_40px_-16px_rgba(2,6,23,0.45)] lg:flex xl:w-[55%]">
        {/* Fallback while the 3D scene loads (or if WebGL is unavailable) */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1d3a74] via-[#6b8cc4] to-[#c9a892]" />
        <VillaShowcase className="absolute inset-0" />

        {/* Legibility overlays */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[48%] bg-gradient-to-b from-slate-950/85 via-slate-950/35 to-transparent transition-opacity duration-1000"
          style={{ opacity: 'calc(1 - var(--daylight, 0) * 0.55)' }}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />

        <div className="pointer-events-none relative z-10 flex w-full select-none flex-col justify-between p-12 xl:p-14">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-white/10 ring-1 ring-white/20 backdrop-blur">
                <Building2 className="h-6 w-6 text-white" />
              </div>
              <div>
                <p className="text-lg font-semibold tracking-tight text-white">Real Estate CRM</p>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-blue-200/80">
                  Property Management Suite
                </p>
              </div>
            </div>

            <h1 className="mt-14 max-w-xl text-4xl font-bold leading-[1.1] tracking-tight text-white [text-shadow:0_2px_18px_rgba(2,6,23,0.45)] xl:text-[2.75rem]">
              Manage properties, leads &amp; teams in one place.
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-blue-50/90 [text-shadow:0_1px_10px_rgba(2,6,23,0.5)]">
              A unified workspace for your sales and operations staff &mdash; track every listing,
              follow up on every enquiry and close deals faster.
            </p>
          </div>

          <div>
            <ul className="grid grid-cols-3 gap-3">
              {[
                { icon: TrendingUp, title: 'Pipeline insights', text: 'Leads, visits & conversions' },
                { icon: Users, title: 'Team collaboration', text: 'Role-based access' },
                { icon: ShieldCheck, title: 'Enterprise security', text: 'Encrypted sessions' },
              ].map(({ icon: Icon, title, text }) => (
                <li
                  key={title}
                  className="rounded-[10px] border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md"
                >
                  <Icon className="h-5 w-5 text-blue-200" />
                  <p className="mt-3 text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-xs text-blue-100/70">{text}</p>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs text-blue-200/60">
              &copy; {new Date().getFullYear()} Real Estate CRM. All rights reserved.
            </p>
          </div>
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden bg-slate-50 px-6 py-12 sm:px-10">
        {/* Background: soft colour fields + fine dot grid */}
        <div className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-indigo-300/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-32 h-[30rem] w-[30rem] rounded-full bg-amber-200/30 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.55]"
          style={{
            backgroundImage: 'radial-gradient(rgba(100,116,139,0.28) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
            maskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
          }}
        />

        <div className="relative w-full max-w-[440px]">
          {/* Mobile brand */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/25">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight text-slate-900">Real Estate CRM</p>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                Property Management Suite
              </p>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[20px] border border-white bg-white/85 p-8 shadow-[0_24px_60px_-20px_rgba(30,41,59,0.25),0_0_0_1px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-10">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500" />

            <div className="mb-8">
              <div className="flex items-center justify-between">
                <div className="hidden h-12 w-12 items-center justify-center rounded-[14px] bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30 lg:flex">
                  <Building2 className="h-6 w-6" />
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                  Admin Portal
                </span>
              </div>
              <h2 className="mt-6 text-[26px] font-bold leading-tight tracking-tight text-slate-900">
                Welcome back
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                Sign in with your staff credentials to access the CRM dashboard.
              </p>
            </div>

            {error && (
              <div className="mb-6">
                <Alert
                  type="error"
                  title="Authentication Error"
                  message={error}
                  onClose={() => setError(null)}
                />
              </div>
            )}

            <form className="space-y-5" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Username
                </label>
                <div className="relative">
                  <input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    className="peer block h-12 w-full rounded-[10px] border border-slate-200 bg-slate-50/70 pl-11 text-[15px] text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 autofill:shadow-[inset_0_0_0_1000px_#f8fafc] autofill:[-webkit-text-fill-color:#0f172a] pr-3"
                  />
                  <User className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 transition peer-focus:text-blue-600" />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                    onKeyDown={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                    onBlur={() => setCapsLock(false)}
                    placeholder="Enter your password"
                    className="peer block h-12 w-full rounded-[10px] border border-slate-200 bg-slate-50/70 pl-11 text-[15px] text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 autofill:shadow-[inset_0_0_0_1000px_#f8fafc] autofill:[-webkit-text-fill-color:#0f172a] pr-12"
                  />
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 transition peer-focus:text-blue-600" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                  </button>
                </div>
                {capsLock && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-600">
                    <TriangleAlert className="h-3.5 w-3.5" />
                    Caps Lock is on
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group relative mt-2 flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-[10px] bg-gradient-to-r from-blue-600 to-indigo-600 text-[15px] font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:shadow-xl hover:shadow-blue-600/30 focus:outline-none focus:ring-4 focus:ring-blue-500/25 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                {loading ? (
                  <>
                    <Spinner size="sm" className="text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in to dashboard</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6">
              <div className="flex items-center gap-2.5 rounded-[10px] bg-slate-50 px-3 py-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-emerald-100">
                  <Lock className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-slate-700">Encrypted</p>
                  <p className="text-[11px] text-slate-500">Secure sessions</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-[10px] bg-slate-50 px-3 py-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-blue-100">
                  <Users className="h-4 w-4 text-blue-600" />
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-slate-700">Role-based</p>
                  <p className="text-[11px] text-slate-500">Access control</p>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            Trouble signing in?{' '}
            <span className="font-medium text-slate-700">Contact your system administrator.</span>
          </p>
          <nav aria-label="Legal" className="mt-3 flex items-center justify-center gap-3 text-xs text-slate-500">
            <Link href="/privacy-policy" className="font-medium transition hover:text-blue-600 hover:underline">
              Privacy Policy
            </Link>
            <span className="h-3 w-px bg-slate-300" aria-hidden="true" />
            <Link href="/terms-and-conditions" className="font-medium transition hover:text-blue-600 hover:underline">
              Terms &amp; Conditions
            </Link>
          </nav>
        </div>
      </main>
    </div>
  );
}
