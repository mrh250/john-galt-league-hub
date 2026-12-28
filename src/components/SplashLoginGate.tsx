import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface Props {
  leagueName: string;
  seasonSpan: string;
  seasonCount: number;
  managers: string[];
}

type AuthMode = 'signin' | 'signup' | 'reset';

export const SplashLoginGate: React.FC<Props> = ({
  leagueName,
  seasonSpan,
  seasonCount,
  managers,
}) => {
  const [step, setStep] = useState<'splash' | 'login'>('splash');
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(managers[0] || '');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Subtle mouse-driven parallax coordinates (-1 to 1)
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointer({ x: nx, y: ny });
  };

  const handleMouseLeave = () => setPointer({ x: 0, y: 0 });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.split('@')[0],
            },
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice('Account created! Check your email to confirm your address before signing in.');
          setMode('signin');
        }
      } else if (mode === 'reset') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin + window.location.pathname,
        });
        if (resetError) throw resetError;
        setNotice('Password reset link sent. Check your inbox.');
        setMode('signin');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) return;
    setError(null);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname,
      },
    });
    if (oauthError) setError(oauthError.message);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#090c10] px-4 py-12 text-zinc-100"
    >
      {/* Broadcast Top Accent Line */}
      <div className="fixed inset-x-0 top-0 z-30 h-[2px] bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500" />

      {/* Parallax Night Stadium Backdrop */}
      <div
        className="pointer-events-none absolute -inset-8 bg-cover bg-center transition-transform duration-300 ease-out"
        style={{
          backgroundImage: `url('./images/stadium-hero.jpg')`,
          transform: `translate3d(${-pointer.x * 16}px, ${-pointer.y * 12}px, 0) scale(1.06)`,
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#090c10]/80 via-[#090c10]/70 to-[#090c10]/95" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-emerald-500/15 blur-[120px]" />

      {step === 'splash' ? (
        <div className="animate-page-enter relative z-10 flex max-w-2xl flex-col items-center text-center">
          {/* 3D Mouse-Tilt Crest Medallion */}
          <div className="animate-float-slow relative mb-8">
            <div className="pointer-events-none absolute -inset-4 rounded-full bg-gradient-to-tr from-emerald-500/35 via-amber-400/35 to-emerald-500/20 blur-2xl" />
            <div
              className="relative h-44 w-44 overflow-hidden rounded-3xl border-2 border-amber-400/60 bg-[#12161c] shadow-2xl shadow-black/90 transition-transform duration-200 ease-out sm:h-52 sm:w-52"
              style={{
                transform: `perspective(900px) rotateY(${pointer.x * 10}deg) rotateX(${
                  -pointer.y * 10
                }deg)`,
              }}
            >
              <img
                src="./league-crest.png"
                alt={leagueName}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-black/50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300 backdrop-blur-md">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Official League Hub
            {seasonSpan && (
              <>
                <span className="text-zinc-500">•</span>
                <span className="font-mono">{seasonSpan}</span>
              </>
            )}
          </div>

          <h1 className="mt-5 font-display text-5xl font-extrabold uppercase tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] sm:text-7xl">
            {leagueName}
          </h1>

          <p className="mt-4 max-w-lg text-sm leading-relaxed text-zinc-300 drop-shadow sm:text-base">
            {seasonCount} seasons of league history, Finish Points Metric (FPM) standings, rivalry
            records, and veteran &amp; rookie keeper tracking.
          </p>

          <button
            type="button"
            onClick={() => setStep('login')}
            className="shimmer-sweep group mt-9 inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-300 px-9 py-4 font-display text-xl font-extrabold uppercase tracking-wider text-zinc-950 shadow-2xl shadow-emerald-500/30 transition hover:scale-[1.03] hover:shadow-emerald-400/45"
          >
            Enter League
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>

          <p className="mt-6 text-xs uppercase tracking-[0.25em] text-zinc-400/80">
            Private Member Portal
          </p>
        </div>
      ) : (
        <div className="animate-page-enter relative z-10 w-full max-w-md">
          <button
            type="button"
            onClick={() => {
              setStep('splash');
              setError(null);
              setNotice(null);
            }}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-300 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Splash
          </button>

          <div className="rounded-2xl border border-white/15 bg-[#0e131b]/90 p-7 shadow-2xl shadow-black/80 backdrop-blur-xl">
            <div className="flex items-center gap-3.5 border-b border-white/10 pb-5">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-amber-400/50 bg-[#12161c]">
                <img
                  src="./league-crest.png"
                  alt={leagueName}
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                  {mode === 'signin'
                    ? 'Manager Sign In'
                    : mode === 'signup'
                    ? 'Create League Account'
                    : 'Reset Password'}
                </h2>
                <p className="text-xs text-zinc-400">{leagueName}</p>
              </div>
            </div>

            {!isSupabaseConfigured ? (
              <div className="mt-5 space-y-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-200">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Supabase Credentials Not Configured Yet
                </div>
                <p className="leading-relaxed text-amber-100/90">
                  Create a <code className="rounded bg-black/40 px-1 py-0.5">.env.local</code> file
                  in your project root with{' '}
                  <code className="rounded bg-black/40 px-1 py-0.5">VITE_SUPABASE_URL</code> and{' '}
                  <code className="rounded bg-black/40 px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code>,
                  then restart <code className="rounded bg-black/40 px-1 py-0.5">npm run dev</code>.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="manager-name"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                    >
                      Manager / Franchise Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <input
                        id="manager-name"
                        type="text"
                        list="league-managers-list"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Mark"
                        className="w-full rounded-xl border border-white/10 bg-[#090c10] py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-600 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <datalist id="league-managers-list">
                        {managers.map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      className="w-full rounded-xl border border-white/10 bg-[#090c10] py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-600 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                      >
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setError(null);
                            setNotice(null);
                          }}
                          className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'Min 6 characters' : 'Enter your password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        minLength={6}
                        required
                        className="w-full rounded-xl border border-white/10 bg-[#090c10] py-2.5 pl-10 pr-10 text-sm text-white placeholder-zinc-600 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition hover:text-zinc-300"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
                    {error}
                  </div>
                )}

                {notice && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                    {notice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="shimmer-sweep w-full rounded-xl bg-emerald-500 py-3 font-display text-lg font-extrabold uppercase tracking-wider text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
                >
                  {submitting
                    ? 'Please wait...'
                    : mode === 'signin'
                    ? 'Sign In'
                    : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
                </button>

                {mode !== 'reset' && (
                  <>
                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-white/10" />
                      </div>
                      <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                        <span className="bg-[#0e131b] px-2 text-zinc-500">or</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/[0.1]"
                    >
                      Continue with Google
                    </button>
                  </>
                )}

                <div className="pt-2 text-center text-xs text-zinc-400">
                  {mode === 'signin' ? (
                    <>
                      Need an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup');
                          setError(null);
                          setNotice(null);
                        }}
                        className="font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        Sign up
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setError(null);
                          setNotice(null);
                        }}
                        className="font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        Back to Sign In
                      </button>
                    </>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
