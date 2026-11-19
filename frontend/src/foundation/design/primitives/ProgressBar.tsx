import { cn } from '../cn';

export interface ProgressBarProps {
  value: number; // 0–100
  tone?: 'petrol' | 'brass' | 'success' | 'danger';
  label?: string;
  className?: string;
}

const TONE_COLORS: Record<NonNullable<ProgressBarProps['tone']>, string> = {
  petrol: 'bg-petrol',
  brass: 'bg-brass',
  success: 'bg-state-ok',
  danger: 'bg-state-danger',
};

export function ProgressBar({ value, tone = 'petrol', label, className }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={className}>
      {label && (
        <div className="flex items-baseline justify-between mb-1.5">
          <span className="text-caption text-ink-muted">{label}</span>
          <span className="text-caption tabular text-ink">{clamped.toFixed(0)}%</span>
        </div>
      )}
      <div
        className="h-1.5 w-full overflow-hidden rounded-pill bg-line"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn('h-full rounded-pill transition-[width] duration-base ease-standard', TONE_COLORS[tone])}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}