import { useEffect, useState } from 'react';

export function BootSplash({ fading = false }: { fading?: boolean }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!fading) return;
    const t = setTimeout(() => setHidden(true), 240);
    return () => clearTimeout(t);
  }, [fading]);

  if (hidden) return null;

  return (
    <div
      aria-hidden
      className={[
        'fixed inset-0 z-50 flex items-center justify-center',
        'bg-paper transition-opacity duration-200 ease-standard',
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100',
      ].join(' ')}
    >
      <div className="flex flex-col items-center gap-6">
        <svg
          width={64}
          height={64}
          viewBox="0 0 48 48"
          className="text-petrol"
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
        <div className="h-px w-16 bg-petrol" />
        <p className="font-display text-h4 text-ink">Springs Connect</p>
      </div>
    </div>
  );
}