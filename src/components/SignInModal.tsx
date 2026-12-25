import { useState } from 'react';
import { Lock, Mail, User, X } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export function SignInModal() {
  const {
    authModalOpen,
    authModalReason,
    authError,
    signingIn,
    closeAuthModal,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInLocalProfile,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  if (!authModalOpen) return null;

  const resetAndClose = () => {
    setLocalError(null);
    setVerificationSent(false);
    clearAuthError();
    closeAuthModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setVerificationSent(false);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (!isSupabaseConfigured) {
      if (mode === 'signup' && name.trim().length < 2) {
        setLocalError('Please enter your name.');
        return;
      }
      signInLocalProfile(
        name.trim() || trimmedEmail.split('@')[0] || 'SCENTORA Guest',
        trimmedEmail
      );
      setName('');
      setEmail('');
      setPassword('');
      return;
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setLocalError('Please enter your full name.');
        return;
      }
      const res = await signUpWithEmail(name, trimmedEmail, password);
      if (res.needsVerification) {
        setVerificationSent(true);
      }
      return;
    }

    await signInWithEmail(trimmedEmail, password);
  };

  const displayedError = localError || authError;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-charcoal/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to SCENTORA"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-ivory border border-line shadow-xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-line/70 px-5 py-4 bg-surface">
          <div>
            <p className="font-serif text-[24px] font-medium text-forest leading-none">
              {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
            </p>
            <p className="mt-1 text-[12px] text-muted">
              {authModalReason || 'Save your orders, wishlist & reward points.'}
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close sign in"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-ivory text-forest hover:bg-mist"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 rounded-full bg-mist/70 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setLocalError(null);
                setVerificationSent(false);
                clearAuthError();
              }}
              className={`rounded-full py-2 text-[13px] font-medium transition-colors ${
                mode === 'signin'
                  ? 'bg-forest text-white'
                  : 'text-forest hover:bg-surface/60'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setLocalError(null);
                setVerificationSent(false);
                clearAuthError();
              }}
              className={`rounded-full py-2 text-[13px] font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-forest text-white'
                  : 'text-forest hover:bg-surface/60'
              }`}
            >
              Create Account
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-2xl border border-forest/15 bg-mist/80 px-3.5 py-2.5 text-[12px] text-forest">
              Cloud sync is not connected yet. Sign in with your name & email to save your
              profile, wishlist, and orders on this device right now.
            </div>
          )}

          {verificationSent && (
            <div className="rounded-2xl border border-sage-deep/30 bg-mist px-4 py-3 text-[13px] text-forest">
              Account created! Please check your email inbox to confirm your address, then
              sign in.
            </div>
          )}

          {displayedError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-800">
              {displayedError}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            {(mode === 'signup' || !isSupabaseConfigured) && (
              <label className="relative block">
                <span className="sr-only">Full Name</span>
                <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={mode === 'signup' ? 'Full Name' : 'Your Name (optional)'}
                  autoComplete="name"
                  className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                />
              </label>
            )}

            <label className="relative block">
              <span className="sr-only">Email Address</span>
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                autoComplete="email"
                required
                className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
              />
            </label>

            {isSupabaseConfigured && (
              <label className="relative block">
                <span className="sr-only">Password</span>
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Create password (6+ chars)' : 'Password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full rounded-full bg-forest py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-60"
            >
              {signingIn
                ? 'Please wait...'
                : !isSupabaseConfigured
                  ? mode === 'signin'
                    ? 'Continue on This Device'
                    : 'Create Local Profile'
                  : mode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
            </button>
          </form>

          {isSupabaseConfigured && (
            <>
              <div className="flex items-center gap-3 text-[11px] text-subtle">
                <span className="h-px flex-1 bg-line" />
                <span>OR</span>
                <span className="h-px flex-1 bg-line" />
              </div>

              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="w-full flex items-center justify-center gap-2 rounded-full border border-line bg-surface py-3 text-[13px] font-medium text-forest hover:bg-mist transition-colors disabled:opacity-60"
              >
                <span>Continue with Google</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
