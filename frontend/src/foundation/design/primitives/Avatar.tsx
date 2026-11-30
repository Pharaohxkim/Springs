import { useState } from 'react';
import { cn } from '../cn';

export interface AvatarProps {
  /** Display name for the fallback initials. Required for accessibility. */
  name: string;
  /** Stable seed (profile id) — falls back to name. */
  seed?: string;
  /** Photo URL — if provided and loads, overrides the geometric fallback. */
  src?: string | null;
  size?: 24 | 32 | 40 | 48 | 64 | 96;
  className?: string;
}

const PALETTES = [
  { bg: 'var(--paper-sunk)', fg: 'var(--petrol)', accent: 'var(--brass)' },
  { bg: 'var(--petrol)', fg: 'var(--paper-raised)', accent: 'var(--brass)' },
  { bg: 'var(--brass-soft)', fg: 'var(--ink)', accent: 'var(--petrol)' },
  { bg: 'var(--paper-raised)', fg: 'var(--ink)', accent: 'var(--brass)' },
  { bg: 'var(--state-info)', fg: 'var(--paper-raised)', accent: 'var(--brass)' },
] as const;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function fallbackParams(seed: string, name: string) {
  const h = hash(seed);
  const palette = PALETTES[h % PALETTES.length] ?? PALETTES[0];
  const nameParts = name.trim().split(/\s+/).filter(Boolean);
  const firstInitial = nameParts[0]?.[0] ?? '?';
  const lastInitial = nameParts.length > 1 ? nameParts[nameParts.length - 1]?.[0] : undefined;
  const initial = `${firstInitial}${lastInitial ?? ''}`.toUpperCase();
  // Accent dot position: one of 4 corners, offset inside the square.
  const corner = (h >> 4) % 4;
  const cx = corner === 0 || corner === 3 ? 78 : 22;
  const cy = corner === 0 || corner === 1 ? 22 : 78;
  return { palette, initial, cx, cy };
}

export function Avatar({ name, seed, src, size = 32, className }: AvatarProps) {
  const s = seed ?? name;
  const { palette, initial, cx, cy } = fallbackParams(s, name);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <div
      className={cn('relative inline-flex shrink-0 overflow-hidden rounded-md', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={name}
    >
      {showImage && src ? (
        <img
          key={src}
          src={src}
          alt=""
          className="h-full w-full object-cover"
          onError={() => {
            setFailedSrc(src);
          }}
        />
      ) : null}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0"
        aria-hidden
        style={{ display: showImage ? 'none' : 'block' }}
      >
        <rect width="100" height="100" fill={palette.bg} />
        <text
          x="50"
          y="58"
          textAnchor="middle"
          fontFamily="Fraunces Variable, Georgia, serif"
          fontWeight="500"
          fontSize={initial.length > 1 ? '30' : '38'}
          fill={palette.fg}
        >
          {initial}
        </text>
        <circle cx={cx} cy={cy} r="8" fill={palette.accent} opacity="0.9" />
      </svg>
    </div>
  );
}
