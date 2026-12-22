'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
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
  KeyRound,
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
      <aside className="relative hidden w-1/2 shrink-0 overflow-hidden bg-slate-950 lg:flex xl:w-[55%]">
        {/* Fallback while the 3D scene loads (or if WebGL is unavailable) */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#060a1c] via-[#1b2466] to-[#3b3770]" />
        <VillaShowcase className="absolute inset-0" />

        {/* Legibility overlays */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-slate-950/85 via-slate-950/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[35%] bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent" />

        <div className="relative z-10 flex w-full flex-col justify-between p-12 xl:p-14">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
                <Building2 className="h-6 w-6 text-white" />
              </div>
              <div>
                <p className="text-lg font-semibold tracking-tight text-white">Real Estate CRM</p>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-blue-200/80">
                  Property Management Suite
                </p>
              </div>
            </div>

            <h1 className="mt-14 max-w-xl text-4xl font-bold leading-[1.1] tracking-tight text-white drop-shadow-sm xl:text-[2.75rem]">
              Manage properties, leads &amp; teams in one place.
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-blue-100/80">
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
                  className="rounded-xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md"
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
      <main className="relative flex min-w-0 flex-1 items-center justify-center bg-slate-50 px-6 py-12 sm:px-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-60 lg:hidden"
          style={{ background: 'radial-gradient(circle at top, rgba(37,99,235,.12), transparent 60%)' }}
        />
        <div className="relative w-full max-w-[420px]">
          {/* Mobile brand */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/25">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight text-slate-900">Real Estate CRM</p>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                Property Management Suite
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/60 sm:p-10">
            <div className="mb-8">
              <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 ring-1 ring-blue-100">
                <KeyRound className="h-6 w-6 text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Sign in to your administrative portal to continue.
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
                <label htmlFor="username" className="block text-sm font-medium text-slate-700">
                  Username
                </label>
                <div className="relative mt-1.5">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                    <User className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    className="block w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-3 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/10"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                    <Lock className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="block w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-11 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 transition hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:from-blue-700 hover:to-indigo-700 hover:shadow-blue-600/35 focus:outline-none focus:ring-4 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Spinner size="sm" className="text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 flex items-center justify-center gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Secured with encrypted session authentication</span>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            Having trouble signing in? Contact your system administrator.
          </p>
        </div>
      </main>
    </div>
  );
}
