import type { ReactNode } from 'react';
import { cn } from '../cn';

// ---- Badge (soft rounded tag) ----------------------------------------------

type BadgeTone = 'neutral' | 'petrol' | 'brass' | 'success' | 'warning' | 'danger';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-paper-sunk text-ink-muted',
  petrol: 'bg-petrol/10 text-petrol',
  brass: 'bg-brass-soft text-brass-ink',
  success: 'bg-state-ok/10 text-state-ok',
  warning: 'bg-state-warn/10 text-state-warn',
  danger: 'bg-state-danger/10 text-state-danger',
};

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm px-2 py-0.5',
        'text-micro font-medium uppercase tracking-[0.06em]',
        BADGE_TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

// ---- StampBadge (The Register signature stamp) ------------------------------

type StampTone = 'draft' | 'info' | 'success' | 'warning' | 'danger';

const STAMP_TONES: Record<StampTone, string> = {
  draft: 'border-line-strong text-ink-muted',
  info: 'border-petrol text-petrol',
  success: 'border-state-ok text-state-ok',
  warning: 'border-brass text-brass-ink',
  danger: 'border-state-danger text-state-danger',
};

export interface StampBadgeProps {
  tone?: StampTone;
  rotate?: boolean;
  children: ReactNode;
}

export function StampBadge({ tone = 'info', rotate = false, children }: StampBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center',
        'border rounded-sm px-2.5 py-1',
        'text-stamp font-semibold uppercase tracking-[0.1em]',
        STAMP_TONES[tone],
        rotate && '-rotate-1',
      )}
    >
      {children}
    </span>
  );
}