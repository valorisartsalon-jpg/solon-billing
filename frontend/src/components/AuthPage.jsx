import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck
} from 'lucide-react';
import { signIn } from '../supabaseClient';

const AuthPage = ({ onAuthenticated }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = await signIn(email.trim(), password);
      onAuthenticated(data.session);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
        <section className="relative hidden overflow-hidden bg-black px-14 py-12 text-white lg:flex">
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 20%, #52525b 0, transparent 34%), radial-gradient(circle at 80% 80%, #27272a 0, transparent 36%)'
            }}
          />
          <div className="relative z-10 flex w-full max-w-2xl flex-col justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-lg font-bold text-black shadow-xl">
                S
              </div>
              <span className="text-xl font-semibold">Valoris</span>
            </div>

            <div className="max-w-xl">
              <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
                Business operations
              </p>
              <h1 className="text-5xl font-bold leading-tight tracking-tight">
                Sales, customers, services and appointments in one place.
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
                Run your salon with clear daily sales, repeat-customer insights and a simple booking workflow.
              </p>
              <div className="mt-10 grid grid-cols-2 gap-4">
                {[
                  'Daily sales insights',
                  'Secure Supabase access',
                  'Customer history',
                  'Appointment scheduling'
                ].map((item) => (
                  <div key={item} className="flex items-center gap-3 text-sm text-slate-200">
                    <CheckCircle2 className="h-5 w-5 text-zinc-300" />
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm text-slate-400">
              <ShieldCheck className="h-5 w-5" />
              Protected by Supabase authentication
            </div>
          </div>
        </section>

        <section className="flex min-w-0 items-center justify-center px-6 py-10 sm:px-10">
          <div className="w-full max-w-md">
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white">
                S
              </div>
              <span className="text-xl font-semibold">Valoris</span>
            </div>

            <div className="mb-8">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                Welcome back
              </p>
              <h2 className="mt-3 break-words text-3xl font-bold tracking-tight">
                Sign in to your salon dashboard
              </h2>
              <p className="mt-3 text-sm leading-6 text-foreground/60">
                Enter your account details to continue.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Email address</span>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground/40" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="premium-input w-full rounded-xl py-3 pl-11 pr-4 text-sm outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium">Password</span>
                <div className="relative">
                  <LockKeyhole className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground/40" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Your password"
                    className="premium-input w-full rounded-xl py-3 pl-11 pr-12 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/10 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Please wait…' : 'Sign in'}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-8 text-center text-xs leading-5 text-foreground/40">
              Access is restricted to authorized salon staff.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};

export default AuthPage;
