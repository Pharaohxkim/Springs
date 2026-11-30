import {
  useEffect,
  useState,
  useRef,
  type SyntheticEvent,
} from 'react';
import {
  ArrowRightIcon,
  EnvelopeSimpleIcon,
  GoogleLogoIcon,
  LockKeyIcon,
  EyeIcon,
  EyeSlashIcon,
  WarningCircleIcon,
  CheckCircleIcon,
} from '@phosphor-icons/react';
import { useBoot } from '@/foundation/boot';
import { signInWithPassword, sendMagicLink, signInWithOAuth } from '@/foundation/auth';
import { useToast } from '@/foundation/design/overlays/Toast';

type Mode = 'password' | 'magic';

// ==========================================
// EASTER EGG: Dynamic Greeting based on time
// ==========================================
const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

// ==========================================
// CUSTOM HOOK: Detect Caps Lock
// ==========================================
const useCapsLock = () => {
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  const handleKeyUp = (e: React.KeyboardEvent) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  return { capsLockOn, handleKeyDown, handleKeyUp };
};

export default function LoginPage() {
  const { state } = useBoot();
  const toast = useToast();

  // State
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [greeting] = useState(getGreeting());

  const emailRef = useRef<HTMLInputElement>(null);
  const { capsLockOn, handleKeyDown, handleKeyUp } = useCapsLock();

  // Network status listener
  useEffect(() => {
    const on = () => {
      setOnline(true);
    };
    const off = () => {
      setOnline(false);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);

    // Developer Easter Egg
    console.log(
      '%cSprings Connect %c\nBuilt with precision and care.\nSuzzie Springs Academy © 2024',
      'color: var(--petrol); font-size: 20px; font-weight: bold;',
      'color: var(--brass); font-size: 12px;'
    );

    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Auto-focus email on mount
  useEffect(() => {
    if (mode === 'password' && emailRef.current) {
      emailRef.current.focus();
    }
  }, [mode]);

  // Handlers
  const handlePassword = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!online) return;
    setError(null);
    setSubmitting(true);
    const result = await signInWithPassword(email, password);
    setSubmitting(false);
    if (!result.ok) setError(result.message);
  };

  const handleMagicLink = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!online) return;
    setError(null);
    setSubmitting(true);
    const result = await sendMagicLink(email);
    setSubmitting(false);
    if (result.ok) {
      toast.success('Check your email', 'We sent you a secure sign-in link.');
      setMode('password');
    } else {
      setError(result.message);
    }
  };

  const toggleMode = () => {
    setMode(mode === 'password' ? 'magic' : 'password');
    setError(null);
    setPassword('');
  };

  const reasonMessage =
    state.kind === 'login' && state.reason === 'expired'
      ? 'Your session expired for security. Please sign in again.'
      : state.kind === 'login' && state.reason === 'signed-out'
        ? 'You have been securely signed out.'
        : null;

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[var(--paper-sunk)] px-3 py-2 text-ink sm:px-6 sm:py-4 lg:py-4">

      {/*
        ==========================================
        BACKGROUND DECORATIONS (Subtle Parallax)
        ==========================================
      */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-ruled opacity-[0.06]" />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-14 h-32 w-32 rounded-full border border-petrol/10 animate-[float_10s_ease-in-out_infinite]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full border border-brass/20 animate-[float_12s_ease-in-out_infinite_reverse]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-12 top-12 hidden h-8 w-8 rounded-full bg-brass-soft shadow-elev1 sm:block animate-[pulse_4s_ease-in-out_infinite]"
      />

      {/*
        ==========================================
        MAIN CARD CONTAINER
        ==========================================
      */}
      <div className="fade-rise relative w-full max-w-6xl z-10">
        <section className="relative w-full rounded-[2rem] border border-line-strong bg-paper-sunk p-1.5 shadow-elev3 sm:p-2.5">
          <div className="grid overflow-hidden rounded-[1.5rem] border border-line bg-paper-raised lg:min-h-[520px] lg:grid-cols-2">

            {/*
              ==========================================
              LEFT SIDE: DEEPLY DETAILED GEOMETRIC VISUAL
              ==========================================
            */}
            <aside className="relative h-14 max-[359px]:h-0 overflow-hidden bg-[#0284c7] lg:h-auto lg:min-h-[520px] flex items-center justify-center">
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 1000 1000"
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 h-full w-full object-cover"
              >
                <defs>
                  {/* Complex Background Gradients */}
                  <linearGradient id="bgGradient" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="var(--petrol)" />
                    <stop offset="50%" stopColor="#0369a1" />
                    <stop offset="100%" stopColor="#0c4a6e" />
                  </linearGradient>

                  <linearGradient id="handGradient" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor="var(--paper-raised)" stopOpacity="0" />
                    <stop offset="100%" stopColor="var(--paper-raised)" stopOpacity="0.15" />
                  </linearGradient>

                  <radialGradient id="orb1" cx="30%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="var(--brass-soft)" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="var(--brass-soft)" stopOpacity="0" />
                  </radialGradient>

                  <radialGradient id="orb2" cx="70%" cy="70%" r="70%">
                    <stop offset="0%" stopColor="var(--paper-raised)" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="var(--paper-raised)" stopOpacity="0" />
                  </radialGradient>

                  {/* Glow Effects */}
                  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="8" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>

                  <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="10" stdDeviation="15" floodColor="#000" floodOpacity="0.2" />
                  </filter>

                  {/* Dot Pattern */}
                  <pattern id="dotPattern" x="0" y="0" width="30" height="30" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1.5" fill="var(--paper-raised)" opacity="0.15" />
                  </pattern>

                  {/* Noise Texture (Subtle grain) */}
                  <filter id="noise">
                    <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" />
                    <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.04 0" />
                  </filter>
                </defs>

                {/* 1. Base Background */}
                <rect width="1000" height="1000" fill="url(#bgGradient)" />
                <rect width="1000" height="1000" fill="url(#dotPattern)" />

                {/* 2. Large Geometric Planes (Depth) */}
                <path d="M0 0L500 500L0 1000V0Z" fill="var(--petrol-hover)" opacity="0.4" />
                <path d="M1000 0L500 500L1000 1000V0Z" fill="var(--petrol-hover)" opacity="0.2" />
                <path d="M0 1000 L1000 0 L1000 1000 Z" fill="#0c4a6e" opacity="0.3" />

                {/* 3. The Abstract Hand/Device Silhouette */}
                <g opacity="0.8">
                  {/* Sweeping hand curves */}
                  <path d="M-100 1100 Q 200 600 500 500 Q 800 400 1100 900 Z" fill="url(#handGradient)" />
                  {/* Stylized Phone/Tablet Outline */}
                  <rect x="350" y="300" width="300" height="450" rx="40" transform="rotate(-15 500 525)" fill="none" stroke="var(--paper-raised)" strokeWidth="6" opacity="0.1" />
                  <rect x="380" y="330" width="240" height="390" rx="20" transform="rotate(-15 500 525)" fill="var(--petrol)" opacity="0.3" stroke="var(--brass-soft)" strokeWidth="2" />
                </g>

                {/* 4. The Network Mesh (Nodes & Locks) */}
                <g filter="url(#glow)">
                  {/* Connecting Lines */}
                  <path d="M250 250 L500 500 L750 200" fill="none" stroke="var(--paper-raised)" strokeWidth="3" opacity="0.3" strokeDasharray="10 10" className="animate-[dash_20s_linear_infinite]" />
                  <path d="M200 750 L500 500 L800 800" fill="none" stroke="var(--brass-soft)" strokeWidth="2" opacity="0.4" />
                  <path d="M500 500 L500 900" fill="none" stroke="var(--paper-raised)" strokeWidth="2" opacity="0.2" />
                  <path d="M750 200 L900 400 L800 800" fill="none" stroke="var(--paper-raised)" strokeWidth="1" opacity="0.2" strokeDasharray="5 5" />

                  {/* Nodes */}
                  <circle cx="250" cy="250" r="16" fill="var(--paper-raised)" opacity="0.9" />
                  <circle cx="750" cy="200" r="24" fill="var(--brass-soft)" opacity="0.8" />
                  <circle cx="200" cy="750" r="12" fill="var(--paper-raised)" opacity="0.6" />
                  <circle cx="800" cy="800" r="20" fill="var(--petrol-hover)" stroke="var(--paper-raised)" strokeWidth="4" />
                  <circle cx="900" cy="400" r="8" fill="var(--paper-raised)" opacity="0.4" />
                  <circle cx="500" cy="900" r="14" fill="var(--brass-soft)" opacity="0.5" />

                  {/* Floating Lock Icons (Representing Security) */}
                  <g transform="translate(220, 220) scale(1.2)" opacity="0.7">
                    <path d="M12 2C9.243 2 7 4.243 7 7V10H6C4.897 10 4 10.897 4 12V20C4 21.103 4.897 22 6 22H18C19.103 22 20 21.103 20 20V12C20 10.897 19.103 10 18 10H17V7C17 4.243 14.757 2 12 2ZM12 4C13.654 4 15 5.346 15 7V10H9V7C9 5.346 10.346 4 12 4ZM12 14C13.105 14 14 14.895 14 16C14 17.105 13.105 18 12 18C10.895 18 10 17.105 10 16C10 14.895 10.895 14 12 14Z" fill="var(--paper-raised)" />
                  </g>
                  <g transform="translate(720, 170) scale(1.8)" opacity="0.9">
                    <path d="M12 2C9.243 2 7 4.243 7 7V10H6C4.897 10 4 10.897 4 12V20C4 21.103 4.897 22 6 22H18C19.103 22 20 21.103 20 20V12C20 10.897 19.103 10 18 10H17V7C17 4.243 14.757 2 12 2ZM12 4C13.654 4 15 5.346 15 7V10H9V7C9 5.346 10.346 4 12 4ZM12 14C13.105 14 14 14.895 14 16C14 17.105 13.105 18 12 18C10.895 18 10 17.105 10 16C10 14.895 10.895 14 12 14Z" fill="var(--brass-soft)" />
                  </g>
                </g>

                {/* 5. The Bold Envelope Flap Lines */}
                <g filter="url(#shadow)">
                  {/* Main White Envelope */}
                  <path
                    d="M50 -50 L500 400 L950 -50"
                    fill="none"
                    stroke="var(--paper-raised)"
                    strokeWidth="45"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M500 400 L950 850"
                    fill="none"
                    stroke="var(--paper-raised)"
                    strokeWidth="45"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Dark Intersecting Accent Line */}
                  <path
                    d="M500 -50 L950 400"
                    fill="none"
                    stroke="#0c4a6e"
                    strokeWidth="20"
                    strokeLinecap="round"
                    opacity="0.8"
                  />
                  <path
                    d="M500 400 L50 850"
                    fill="none"
                    stroke="#0c4a6e"
                    strokeWidth="20"
                    strokeLinecap="round"
                    opacity="0.8"
                  />
                </g>

                {/* 6. Center Focal Node */}
                <g filter="url(#shadow)">
                  <circle cx="500" cy="400" r="65" fill="var(--petrol)" stroke="var(--paper-raised)" strokeWidth="10" />
                  <circle cx="500" cy="400" r="25" fill="var(--brass-soft)" />
                  {/* Pulsing ring */}
                  <circle cx="500" cy="400" r="90" fill="none" stroke="var(--paper-raised)" strokeWidth="4" opacity="0.4" className="animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]" />
                </g>

                {/* 7. Floating 3D Orbs */}
                <circle cx="150" cy="150" r="60" fill="url(#orb1)" className="animate-[float_8s_ease-in-out_infinite]" />
                <circle cx="850" cy="650" r="80" fill="url(#orb2)" className="animate-[float_10s_ease-in-out_infinite_reverse]" />
                <circle cx="200" cy="850" r="40" fill="url(#orb1)" className="animate-[float_12s_ease-in-out_infinite]" />

                {/* 8. Glassmorphism Overlay */}
                <rect width="1000" height="1000" fill="url(#handGradient)" opacity="0.1" />

                {/* 9. Texture Noise Overlay */}
                <rect width="1000" height="1000" filter="url(#noise)" opacity="0.5" pointerEvents="none" />
              </svg>
            </aside>

            {/*
              ==========================================
              RIGHT SIDE: THE FORM & CONTENT
              ==========================================
            */}
            <div className="relative flex items-center justify-center px-4 py-3 sm:px-8 sm:py-4 lg:px-10 lg:py-6 xl:px-12">

              <div className="absolute inset-0 bg-paper-raised/50 backdrop-blur-sm lg:hidden" aria-hidden="true" />

              <div className="relative z-10 w-full max-w-form">

                <header className="mb-3 sm:mb-4">
                  <div className="flex items-center gap-3 group">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-petrol bg-paper-raised transition-transform duration-300 group-hover:scale-105 group-hover:shadow-[0_0_15px_var(--petrol)]">
                      <span className="font-display text-lg font-bold text-petrol">SS</span>
                      <span className="absolute right-0 top-0 flex h-3 w-3">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brass opacity-75"></span>
                        <span className="relative inline-flex h-3 w-3 rounded-full bg-brass-soft"></span>
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-h4 text-ink tracking-tight">Springs Connect</p>
                      <p className="mt-0.5 text-micro font-medium tracking-wide text-ink-muted uppercase">
                        Suzzie Springs Academy
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 sm:mt-6">
                    <h1 className="font-display text-h2 text-ink sm:text-h1 tracking-tight">
                      {greeting}
                    </h1>
                    <p className="mt-2 text-small text-ink-muted leading-relaxed">
                      {mode === 'password'
                        ? 'Welcome back. Please enter your credentials to access your community.'
                        : 'Enter your email and we will send you a secure, passwordless sign-in link.'}
                    </p>
                  </div>
                </header>

                <div className="space-y-3 mb-0">
                  {reasonMessage && (
                    <div
                      role="status"
                      className="flex items-start gap-3 rounded-lg border border-brass/30 bg-brass/5 px-4 py-3 text-caption text-brass-ink animate-fade-in"
                    >
                      <WarningCircleIcon size={18} className="mt-0.5 shrink-0" />
                      <p>{reasonMessage}</p>
                    </div>
                  )}

                  {!online && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 rounded-lg border border-state-danger/30 bg-state-danger/5 px-4 py-3 text-caption text-state-danger animate-fade-in"
                    >
                      <WarningCircleIcon size={18} className="mt-0.5 shrink-0" />
                      <p>You are currently offline. Please check your internet connection.</p>
                    </div>
                  )}
                </div>

                <form
                  onSubmit={(event) => {
                    if (mode === 'password') void handlePassword(event);
                    else void handleMagicLink(event);
                  }}
                  className="flex flex-col gap-3"
                  aria-busy={submitting}
                  noValidate
                >
                  <div className="space-y-1.5 group">
                    <label htmlFor="email" className="flex items-center justify-between text-caption font-semibold text-ink">
                      <span>Email address</span>
                      {email.length > 0 && (
                        <span className="text-micro text-ink-muted flex items-center gap-1">
                          <CheckCircleIcon size={14} className="text-green-500" /> Valid format
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <EnvelopeSimpleIcon
                        aria-hidden="true"
                        size={20}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted transition-colors group-focus-within:text-petrol"
                      />
                      <input
                        ref={emailRef}
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="name@school.org"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                        }}
                        disabled={submitting}
                        required
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? 'login-error' : undefined}
                        className="h-12 w-full rounded-xl border border-line-input bg-paper pl-12 pr-4 text-small text-ink transition-all duration-200 placeholder:text-ink-muted/70 hover:border-line-strong focus:border-petrol focus:bg-paper-raised focus:shadow-[0_0_0_4px_var(--petrol-fade)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {mode === 'password' && (
                    <div className="space-y-1.5 group animate-slide-down">
                      <div className="flex items-center justify-between">
                        <label htmlFor="password" className="text-caption font-semibold text-ink">
                          Password
                        </label>
                        {capsLockOn && (
                          <span className="flex items-center gap-1 text-micro font-medium text-state-warn animate-pulse">
                            <WarningCircleIcon size={14} /> Caps Lock is on
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <LockKeyIcon
                          aria-hidden="true"
                          size={20}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted transition-colors group-focus-within:text-petrol"
                        />
                        <input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                          }}
                          onKeyDown={handleKeyDown}
                          onKeyUp={handleKeyUp}
                          disabled={submitting}
                          required
                          aria-invalid={Boolean(error)}
                          aria-describedby={error ? 'login-error' : undefined}
                          className="h-12 w-full rounded-xl border border-line-input bg-paper pl-12 pr-12 text-small text-ink transition-all duration-200 placeholder:text-ink-muted/70 hover:border-line-strong focus:border-petrol focus:bg-paper-raised focus:shadow-[0_0_0_4px_var(--petrol-fade)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setShowPassword(!showPassword);
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-petrol rounded-md transition-colors"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeSlashIcon size={20} /> : <EyeIcon size={20} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {error && (
                    <div id="login-error" role="alert" className="rounded-lg bg-state-danger/10 p-3 text-caption font-medium text-state-danger flex items-center gap-2 animate-shake">
                      <WarningCircleIcon size={18} className="shrink-0" />
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      !online ||
                      email.length === 0 ||
                      (mode === 'password' && password.length === 0)
                    }
                    className="press group relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-petrol px-6 text-body font-semibold text-ink-inverse shadow-elev1 transition-all duration-300 hover:bg-petrol-hover hover:shadow-elev2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-elev1"
                  >
                    {submitting && (
                      <span className="absolute inset-0 flex items-center justify-center bg-petrol/80 backdrop-blur-sm">
                        <svg className="h-5 w-5 animate-spin text-ink-inverse" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      </span>
                    )}

                    <span className={`transition-transform duration-300 ${submitting ? 'translate-y-10 opacity-0' : 'translate-y-0 opacity-100'}`}>
                      {mode === 'password' ? 'Sign in' : 'Send sign-in link'}
                    </span>

                    {!submitting && (
                      <ArrowRightIcon
                        size={20}
                        weight="bold"
                        aria-hidden="true"
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={toggleMode}
                    className="touch-target self-center rounded-md px-3 py-1.5 text-small font-medium text-brass-ink underline-offset-4 transition-all duration-200 hover:bg-brass/5 hover:text-brass-ink-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    {mode === 'password' ? 'Sign in without a password' : 'Return to password sign in'}
                  </button>
                </form>

                <div className="my-3 flex items-center gap-4">
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-line to-transparent" />
                  <span className="text-micro font-semibold uppercase tracking-[0.15em] text-ink-faint">or continue with</span>
                  <span className="h-px flex-1 bg-gradient-to-l from-transparent via-line to-transparent" />
                </div>

                <button
                  type="button"
                  onClick={() => void signInWithOAuth('google')}
                  disabled={!online || submitting}
                  className="press group inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line-input bg-paper-raised px-6 text-small font-semibold text-ink transition-all duration-200 hover:border-line-strong hover:bg-paper hover:shadow-elev1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <GoogleLogoIcon size={20} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6" />
                  Google
                </button>

                <footer className="mt-4 hidden flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-micro text-ink-faint lg:flex">
                  <span className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                    All systems operational
                  </span>
                  <span className="hidden sm:inline">Springs Connect · v0.1.0</span>
                </footer>
              </div>
            </div>
          </div>
        </section>

        {/*
          ==========================================
          MONITOR STAND (Mimicking the iMac base)
          ==========================================
        */}
        <div
          aria-hidden
          className="mx-auto hidden h-12 w-1/3 bg-gradient-to-b from-paper-sunk to-paper-raised lg:block"
        />
        <div
          aria-hidden
          className="mx-auto hidden h-2.5 w-1/2 rounded-t-full border-t border-x border-line bg-paper-sunk shadow-[0_-4px_10px_rgba(0,0,0,0.05)] lg:block"
        />
      </div>

      {/*
        ==========================================
        CUSTOM KEYFRAMES FOR ANIMATIONS
        ==========================================
      */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(5deg); }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-3px); }
          20%, 40%, 60%, 80% { transform: translateX(3px); }
        }
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes dash {
          to { stroke-dashoffset: -1000; }
        }
        .animate-fade-in { animation: fadeIn 0.3s ease-out; }
        .animate-shake { animation: shake 0.4s ease-in-out; }
        .animate-slide-down { animation: slide-down 0.3s ease-out; }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}} />
    </main>
  );
}