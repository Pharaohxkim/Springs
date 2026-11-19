import { useEffect, useState, type FormEvent } from 'react';
import { GoogleLogo } from '@phosphor-icons/react';
import { useBoot } from '@/foundation/boot';
import { signInWithPassword, sendMagicLink, signInWithOAuth } from '@/foundation/auth';
import { useToast } from '@/foundation/design/overlays/Toast';

type Mode = 'password' | 'magic';

export default function LoginPage() {
  const { state } = useBoot();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const handlePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await signInWithPassword(email, password);
    setSubmitting(false);
    if (!result.ok) setError(result.message);
  };

  const handleMagicLink = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await sendMagicLink(email);
    setSubmitting(false);
    if (result.ok) {
      toast.success('Check your email', 'We sent you a sign-in link.');
      setMode('password');
    } else {
      setError(result.message);
    }
  };

  const reasonMessage =
    state.kind === 'login' && state.reason === 'expired'
      ? 'Your session expired. Please sign in again.'
      : state.kind === 'login' && state.reason === 'signed-out'
      ? 'You have been signed out.'
      : null;

  return (
    <main className="min-h-screen bg-paper text-ink flex items-center justify-center px-6 py-16 relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 bg-ruled opacity-[0.08] pointer-events-none" />

      <section className="w-full max-w-[380px] relative animate-in fade-in slide-in-from-bottom-2 duration-slow ease-enter">
        <header className="flex flex-col items-center text-center mb-10">
          <svg width={56} height={56} viewBox="0 0 48 48" className="text-petrol" aria-hidden>
            <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="2" />
            <text x="24" y="30" textAnchor="middle" fontFamily="Fraunces Variable, Georgia, serif" fontSize="16" fill="currentColor">SS</text>
          </svg>
          <div className="h-px w-16 bg-petrol mt-6" />
          <h1 className="font-display text-h1 mt-6">Springs Connect</h1>
          <p className="text-small text-ink-muted mt-2">Suzzie Springs Academy</p>
        </header>

        {reasonMessage && (
          <div className="mb-6 text-small text-ink-muted border border-line rounded-md px-4 py-3 bg-paper-raised">
            {reasonMessage}
          </div>
        )}
        {!online && (
          <div className="mb-6 text-small text-state-warn border border-state-warn rounded-md px-4 py-3 bg-paper-raised">
            No internet connection. Sign in requires connectivity.
          </div>
        )}

        <form
          onSubmit={mode === 'password' ? handlePassword : handleMagicLink}
          className="flex flex-col gap-5"
        >
          <label className="flex flex-col gap-2">
            <span className="text-caption uppercase tracking-[0.08em] text-ink-muted">Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              className="bg-paper-sunk text-ink text-body px-4 py-3 rounded-md border border-line focus:border-petrol focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50"
            />
          </label>

          {mode === 'password' && (
            <label className="flex flex-col gap-2">
              <span className="text-caption uppercase tracking-[0.08em] text-ink-muted">Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                className="bg-paper-sunk text-ink text-body px-4 py-3 rounded-md border border-line focus:border-petrol focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50"
              />
            </label>
          )}

          {error && <p className="text-small text-state-danger">{error}</p>}

          <button
            type="submit"
            disabled={
              submitting ||
              !online ||
              email.length === 0 ||
              (mode === 'password' && password.length === 0)
            }
            className="press bg-petrol text-ink-inverse text-body font-medium px-6 py-3 rounded-md shadow-elev1 hover:bg-petrol-hover disabled:opacity-50 transition-colors duration-fast"
          >
            {submitting
              ? mode === 'password'
                ? 'Signing in…'
                : 'Sending…'
              : mode === 'password'
              ? 'Sign in'
              : 'Send sign-in link'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'password' ? 'magic' : 'password');
              setError(null);
            }}
            className="text-small text-brass hover:text-brass-hover underline-offset-4 hover:underline"
          >
            {mode === 'password' ? 'Send a sign-in link instead' : 'Use password instead'}
          </button>
        </form>

        <div className="mt-8">
          <div className="relative flex items-center">
            <div className="flex-1 h-px bg-line" />
            <span className="px-3 text-micro uppercase tracking-[0.08em] text-ink-faint">or</span>
            <div className="flex-1 h-px bg-line" />
          </div>
          <button
            type="button"
            onClick={() => void signInWithOAuth('google')}
            disabled={!online || submitting}
            className="mt-4 w-full press inline-flex items-center justify-center gap-2 bg-paper-raised text-ink border border-line text-body font-medium px-6 py-3 rounded-md hover:bg-paper-sunk disabled:opacity-50 transition-colors duration-fast"
          >
            <GoogleLogo size={16} weight="bold" />
            Continue with Google
          </button>
        </div>

        <footer className="mt-12 text-center text-micro text-ink-faint uppercase tracking-[0.08em]">
          Springs Connect · v0.1.0
        </footer>
      </section>
    </main>
  );
}