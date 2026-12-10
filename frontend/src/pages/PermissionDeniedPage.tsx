import { useMemo } from 'react';
import { Link } from 'react-router-dom';

const CSS = `
/* Three drift paths so items don't move in lockstep */
@keyframes drift-a {
  0%   { transform: translate3d(0, 0, 0) rotate(calc(var(--r0) * 1deg)) scale(1); }
  25%  { transform: translate3d(var(--ax), calc(var(--ay) * -0.6), 0) rotate(calc((var(--r0) + var(--ra)) * 1deg)) scale(var(--sc)); }
  50%  { transform: translate3d(calc(var(--ax) * -0.5), var(--ay), 0) rotate(calc((var(--r0) - var(--ra) * 0.6) * 1deg)) scale(1); }
  75%  { transform: translate3d(calc(var(--ax) * 0.8), calc(var(--ay) * 0.2), 0) rotate(calc((var(--r0) + var(--ra) * 0.4) * 1deg)) scale(var(--sc)); }
  100% { transform: translate3d(0, 0, 0) rotate(calc(var(--r0) * 1deg)) scale(1); }
}
@keyframes drift-b {
  0%   { transform: translate3d(0, 0, 0) rotate(calc(var(--r0) * 1deg)) scale(1); }
  33%  { transform: translate3d(calc(var(--ax) * -0.7), calc(var(--ay) * 0.6), 0) rotate(calc((var(--r0) - var(--ra)) * 1deg)) scale(var(--sc)); }
  66%  { transform: translate3d(calc(var(--ax) * 0.5), calc(var(--ay) * -1), 0) rotate(calc((var(--r0) + var(--ra) * 0.8) * 1deg)) scale(1); }
  100% { transform: translate3d(0, 0, 0) rotate(calc(var(--r0) * 1deg)) scale(1); }
}
@keyframes drift-c {
  0%   { transform: translate3d(0, 0, 0) rotate(calc(var(--r0) * 1deg)) scale(1); }
  20%  { transform: translate3d(var(--ax), 0, 0) rotate(calc((var(--r0) + var(--ra)) * 1deg)) scale(var(--sc)); }
  40%  { transform: translate3d(0, var(--ay), 0) rotate(calc((var(--r0) + var(--ra) * 1.5) * 1deg)) scale(1); }
  60%  { transform: translate3d(calc(var(--ax) * -1), 0, 0) rotate(calc((var(--r0) + var(--ra) * 2) * 1deg)) scale(var(--sc)); }
  80%  { transform: translate3d(0, calc(var(--ay) * -1), 0) rotate(calc((var(--r0) + var(--ra)) * 1deg)) scale(1); }
  100% { transform: translate3d(0, 0, 0) rotate(calc(var(--r0) * 1deg)) scale(1); }
}
@keyframes bob {
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(var(--bob, 6px)); }
}
@keyframes twinkle {
  0%, 100% { opacity: 0.15; transform: scale(0.8); }
  50%      { opacity: 0.6;  transform: scale(1.2); }
}
@keyframes float-slow {
  0%, 100% { transform: translateY(0) rotate(-12deg); }
  50%      { transform: translateY(-18px) rotate(-8deg); }
}
@media (prefers-reduced-motion: reduce) {
  [data-drift] { animation: none !important; }
}
`;

/* Nine shape variants — cycled across items */
function Shape({ index, strokeWidth, dashed }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    strokeDasharray: dashed ? '2 3' : undefined,
    className: 'h-full w-full',
  };
  switch (index) {
    case 0: // key
      return (
        <svg {...common}>
          <circle cx="8" cy="15" r="4" />
          <path d="m10.85 12.15 8.15-8.15" />
          <path d="m18 5 2 2" />
          <path d="m15 8 2 2" />
        </svg>
      );
    case 1: // padlock
      return (
        <svg {...common}>
          <rect x="4" y="10" width="16" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      );
    case 2: // keyhole
      return (
        <svg {...common}>
          <circle cx="12" cy="9" r="3.5" />
          <path d="M10 12.5 9 17h6l-1-4.5" />
        </svg>
      );
    case 3: // shield
      return (
        <svg {...common}>
          <path d="M12 3 4 6v6c0 4 3.5 7 8 9 4.5-2 8-5 8-9V6l-8-3z" />
        </svg>
      );
    case 4: // asterisk
      return (
        <svg {...common}>
          <path d="M12 3v18" />
          <path d="M4.5 7.5 19.5 16.5" />
          <path d="M4.5 16.5 19.5 7.5" />
        </svg>
      );
    case 5: // sparkle
      return (
        <svg {...common}>
          <path d="M12 3c.5 4 4 7.5 8 8-4 .5-7.5 4-8 8-.5-4-4-7.5-8-8 4-.5 7.5-4 8-8z" />
        </svg>
      );
    case 6: // hexagon
      return (
        <svg {...common}>
          <path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3z" />
        </svg>
      );
    case 7: // ring
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 8: // door
      return (
        <svg {...common}>
          <path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
          <path d="M4 21h16" />
          <circle cx="15" cy="13" r=".75" />
        </svg>
      );
    default:
      return null;
  }
}

export default function PermissionDeniedPage() {
  const items = useMemo(() => {
    const rand = (a, b) => a + Math.random() * (b - a);
    const count = 10;
    const golden = 137.508; // degrees — even angular spread
    const easings = [
      'ease-in-out',
      'cubic-bezier(0.65, 0, 0.35, 1)',
      'cubic-bezier(0.4, 0, 0.2, 1)',
    ];

    return Array.from({ length: count }).map((_, i) => {
      /* Golden-angle ring, squished vertically for widescreen */
      const angle =
        ((i * golden + rand(-18, 18)) * Math.PI) / 180;
      const radius = 34 + (i / count) * 42 + rand(-4, 4); // 34–76%
      const left = 50 + Math.cos(angle) * radius * 0.85;
      const top = 50 + Math.sin(angle) * radius * 0.7;

      /* Depth drives size / opacity / blur / duration together */
      const depth = Math.random(); // 0 = near, 1 = far
      const size = 28 - depth * 14; // 14–28px
      const opacity = 0.34 - depth * 0.2; // 0.14–0.34
      const blur = depth * 0.9; // 0–0.9px
      const duration = 14 + depth * 12 + rand(-2, 2); // 12–28s

      return {
        id: i,
        left,
        top,
        size,
        opacity,
        blur,
        duration,
        /* Negative delay → already mid-drift on first paint */
        delay: -rand(0, 14),
        /* Static tilt + rotation amplitude within the drift */
        r0: rand(-25, 25),
        ra: rand(4, 14),
        /* Translation amplitude */
        ax: rand(-22, 22),
        ay: rand(-16, 16),
        /* Subtle scale breathing inside the drift */
        sc: rand(1.02, 1.12),
        /* Compound bob layer */
        bob: rand(4, 10) * (Math.random() > 0.5 ? 1 : -1),
        bobDur: rand(5, 10),
        variant: ['a', 'b', 'c'][i % 3],
        shape: i % 9,
        dashed: Math.random() > 0.78,
        strokeW: rand(1.1, 1.8),
        /* Satellite dot on ~1/3 of items */
        hasSatellite: Math.random() > 0.65,
        easing: easings[i % easings.length],
      };
    });
  }, []);

  return (
    <>
      <style>{CSS}</style>

      <div className="relative min-h-full flex items-center justify-center overflow-hidden px-6 py-20">
        {/* Backdrop */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div
            className="absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
            style={{
              backgroundImage:
                'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />
          <div className="absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brass/10 blur-3xl motion-reduce:hidden" />
          <div className="absolute left-1/2 top-1/2 h-64 w-[24rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brass/10 blur-2xl motion-reduce:hidden" />
        </div>

        {/* Drifting items */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {items.map((it) => (
            <div
              key={it.id}
              className="absolute"
              style={{
                left: `${it.left}%`,
                top: `${it.top}%`,
                width: it.size,
                height: it.size,
                marginLeft: -it.size / 2,
                marginTop: -it.size / 2,
                opacity: it.opacity,
                filter: it.blur > 0.1 ? `blur(${it.blur}px)` : undefined,
              }}
            >
              {/* Bob layer — vertical drift, opposite phase from the main drift */}
              <div
                data-drift
                style={{
                  '--bob': `${it.bob}px`,
                  width: '100%',
                  height: '100%',
                  animation: `bob ${it.bobDur}s ease-in-out ${it.delay}s infinite`,
                }}
              >
                {/* Drift layer — translation + rotation + scale breathing */}
                <div
                  data-drift
                  className="relative h-full w-full text-brass"
                  style={{
                    '--r0': it.r0,
                    '--ra': it.ra,
                    '--ax': `${it.ax}px`,
                    '--ay': `${it.ay}px`,
                    '--sc': it.sc,
                    animation: `drift-${it.variant} ${it.duration}s ${it.easing} ${it.delay}s infinite`,
                  }}
                >
                  <Shape
                    index={it.shape}
                    strokeWidth={it.strokeW}
                    dashed={it.dashed}
                  />
                  {it.hasSatellite && (
                    <span
                      className="absolute h-1 w-1 rounded-full bg-brass"
                      style={{
                        top: -2,
                        right: -2,
                        animation: `twinkle ${3 + it.id * 0.4}s ease-in-out infinite`,
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Signature floating key */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[12%] top-[18%] hidden sm:block"
          data-drift
          style={{ animation: 'float-slow 9s ease-in-out 0s infinite' }}
        >
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-brass/20 blur-xl" />
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="relative h-10 w-10 text-brass/50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
            >
              <circle cx="8" cy="15" r="4" />
              <path d="m10.85 12.15 8.15-8.15" />
              <path d="m18 5 2 2" />
              <path d="m15 8 2 2" />
            </svg>
          </div>
        </div>

        {/* Card — unchanged */}
        <div className="relative w-full max-w-md">
          <div
            aria-hidden="true"
            className="absolute -inset-6 rounded-[2rem] bg-brass/5 blur-2xl motion-reduce:hidden"
          />
          <div className="relative overflow-hidden rounded-2xl border border-border bg-surface/90 px-10 pb-10 pt-12 text-center shadow-[0_1px_0_0_rgba(255,255,255,0.6)_inset,0_24px_60px_-24px_rgba(0,0,0,0.25)] backdrop-blur-md">
            <div
              aria-hidden="true"
              className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-brass/50 to-transparent"
            />
            <div className="relative mx-auto h-20 w-20">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-brass/15 blur-md"
              />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-brass/25 bg-gradient-to-b from-brass/15 to-brass/[0.03] shadow-inner">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-8 w-8 text-brass"
                  aria-hidden="true"
                >
                  <rect x="4" y="10" width="16" height="10" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  <circle cx="12" cy="15" r="1.25" />
                </svg>
              </div>
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-brass ring-4 ring-surface"
              />
            </div>
            <p className="mt-7 flex items-center justify-center gap-2 text-micro uppercase tracking-[0.22em] text-ink-muted">
              <span aria-hidden="true" className="h-px w-4 bg-border" />
              403 · Forbidden
              <span aria-hidden="true" className="h-px w-4 bg-border" />
            </p>
            <h1 className="mt-3 font-display text-h2 text-ink">Access denied</h1>
            <p className="mx-auto mt-3 max-w-[26ch] text-small leading-relaxed text-ink-muted">
              You don&rsquo;t have permission to view this page. If you believe this is an
              error, contact your administrator.
            </p>
            <div
              aria-hidden="true"
              className="mx-auto my-7 h-px w-16 bg-gradient-to-r from-transparent via-border to-transparent"
            />
            <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center sm:justify-center">
              <Link
                to="/"
                className="group inline-flex items-center justify-center gap-2 rounded-lg bg-brass px-5 py-2.5 text-small font-medium text-white shadow-[0_1px_0_0_rgba(255,255,255,0.15)_inset,0_2px_6px_-1px_rgba(0,0,0,0.15)] transition-all duration-200 hover:bg-brass-hover hover:shadow-[0_1px_0_0_rgba(255,255,255,0.2)_inset,0_6px_16px_-4px_rgba(0,0,0,0.25)] focus:outline-none focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-reduce:transition-none"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transition-none"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
                Return home
              </Link>
              <button
                type="button"
                onClick={() => window.history.back()}
                className="inline-flex items-center justify-center rounded-lg border border-border bg-transparent px-5 py-2.5 text-small font-medium text-ink-muted transition-colors duration-200 hover:border-ink-muted/40 hover:bg-ink/[0.03] hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-reduce:transition-none"
              >
                Go back
              </button>
            </div>
            <div
              className="mt-8 flex items-center justify-center gap-1.5"
              aria-hidden="true"
            >
              <span className="h-1 w-1 rounded-full bg-brass/40" />
              <span className="h-1 w-1 rounded-full bg-brass/70" />
              <span className="h-1 w-1 rounded-full bg-brass/40" />
            </div>
            <p className="mt-3 text-micro uppercase tracking-[0.14em] text-ink-muted/70">
              Need help? Contact your administrator
            </p>
          </div>
        </div>
      </div>
    </>
  );
}