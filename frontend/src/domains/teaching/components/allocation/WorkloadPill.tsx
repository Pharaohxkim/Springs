import { cn } from '@/foundation/design';

export interface WorkloadPillProps {
  periods: number;
  /** Typical expected range for context */
  softMin?: number;
  softMax?: number;
}

/**
 * Shows a teacher's current period load with color-coded status.
 * Under-loaded / balanced / over-loaded indicators help admins spot imbalance.
 */
export function WorkloadPill({ periods, softMin = 12, softMax = 30 }: WorkloadPillProps) {
  const status: 'under' | 'ok' | 'over' =
    periods < softMin ? 'under' : periods > softMax ? 'over' : 'ok';

  const tone =
    status === 'under'
      ? 'text-state-warn border-state-warn/30 bg-state-warn/5'
      : status === 'over'
        ? 'text-state-danger border-state-danger/30 bg-state-danger/5'
        : 'text-ink-muted border-line bg-paper-sunk/50';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-caption tabular-nums',
        tone,
      )}
      title={
        status === 'under'
          ? 'Under typical load'
          : status === 'over'
            ? 'Over typical load'
            : 'Balanced'
      }
    >
      {periods} {periods === 1 ? 'period' : 'periods'}
    </span>
  );
}