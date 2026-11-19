import { useState } from 'react';
import { useBoot } from '@/foundation/boot';
import { authenticateBiometric, isBiometricAvailable } from './biometric';
import { signInWithPassword } from './signIn';
import { signOut } from './signOut';

export function LockScreen() {
  const { state, unlockSuccess, unlockFailedLimit, signOut: bootSignOut } = useBoot();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [biometricFails, setBiometricFails] = useState(0);
  const [biometricAvailable, setBiometricAvailable] = useState<boolean | null>(null);

  // Kick off biometric availability check on mount.
  useState(() => {
    void isBiometricAvailable().then(setBiometricAvailable);
  });

  if (state.kind !== 'locked') return null;

  const handleBiometric = async () => {
    setError(null);
    setBusy(true);
    const ok = await authenticateBiometric('Unlock Springs Connect');
    setBusy(false);
    if (ok) {
      unlockSuccess();
      return;
    }
    const fails = biometricFails + 1;
    setBiometricFails(fails);
    if (fails >= 3) {
      unlockFailedLimit();
      await signOut();
    } else {
      setError('Biometric failed. Try again or use your password.');
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.session.email) {
      setError('Session is missing an email. Sign out and back in.');
      return;
    }
    setError(null);
    setBusy(true);
    const result = await signInWithPassword(state.session.email, password);
    setBusy(false);
    if (result.ok) {
      setPassword('');
      unlockSuccess();
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-paper flex items-center justify-center px-6">
      <div
        aria-hidden
        className="absolute inset-0 bg-ruled opacity-[0.08] pointer-events-none"
      />
      <div className="relative w-full max-w-[360px] animate-in fade-in duration-base ease-enter">
        <header className="text-center mb-8">
          <svg
            width={48}
            height={48}
            viewBox="0 0 48 48"
            className="text-petrol mx-auto"
            aria-hidden
          >
            <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="2" />
            <text
              x="24"
              y="30"
              textAnchor="middle"
              fontFamily="Fraunces Variable, Georgia, serif"
              fontSize="16"
              fill="currentColor"
            >
              SS
            </text>
          </svg>
          <h1 className="font-display text-h2 mt-6">Locked</h1>
          <p className="text-small text-ink-muted mt-2">
            {state.reason === 'idle' ? 'You were away for a while.' : 'Session locked.'}
          </p>
        </header>

        {biometricAvailable && biometricFails < 3 && (
          <button
            type="button"
            onClick={handleBiometric}
            disabled={busy}
            className="w-full press bg-petrol text-ink-inverse text-body font-medium px-6 py-3 rounded-md hover:bg-petrol-hover disabled:opacity-50 transition-colors duration-fast ease-standard"
          >
            {busy ? 'Verifying…' : 'Unlock with biometrics'}
          </button>
        )}

        <form onSubmit={handlePassword} className="flex flex-col gap-4 mt-4">
          <label className="flex flex-col gap-2">
            <span className="text-caption uppercase tracking-[0.08em] text-ink-muted">
              Password
            </span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
              className="bg-paper-sunk text-ink text-body px-4 py-3 rounded-md border border-line focus:border-petrol focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50"
            />
          </label>
          {error && <p className="text-small text-state-danger">{error}</p>}
          <button
            type="submit"
            disabled={busy || password.length === 0}
            className="press bg-paper-raised text-ink border border-line text-body font-medium px-6 py-3 rounded-md hover:bg-paper-sunk disabled:opacity-50 transition-colors duration-fast ease-standard"
          >
            {busy ? 'Verifying…' : 'Unlock with password'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => void bootSignOut()}
            className="text-small text-brass hover:text-brass-hover underline-offset-4 hover:underline"
          >
            Sign out instead
          </button>
        </div>
      </div>
    </div>
  );
}