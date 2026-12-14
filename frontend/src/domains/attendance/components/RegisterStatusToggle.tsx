import { cn } from '@/foundation/design';
import type { AttendanceStatus } from '../types';

export interface RegisterStatusToggleProps {
  value: AttendanceStatus | null;
  onChange: (next: AttendanceStatus) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  focused?: boolean;
}

const STATUSES: AttendanceStatus[] = ['present', 'absent', 'late'];

const LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
};

const ACTIVE_TONE: Record<AttendanceStatus, string> = {
  present: 'border-state-ok bg-state-ok/15 text-state-ok',
  absent: 'border-state-danger bg-state-danger/15 text-state-danger',
  late: 'border-state-warn bg-state-warn/15 text-state-warn',
};

export function RegisterStatusToggle({
  value,
  onChange,
  disabled,
  size = 'md',
  focused,
}: RegisterStatusToggleProps) {
  return (
    <div
      className={cn(
        'flex gap-1',
        focused && 'ring-2 ring-petrol ring-offset-1 rounded-sm',
      )}
    >
      {STATUSES.map((s) => {
        const active = value === s;
        return (
          <button
            key={s}
            type="button"
            onClick={() => !disabled && onChange(s)}
            disabled={disabled}
            className={cn(
              'rounded-sm border font-medium transition-colors duration-fast',
              size === 'sm' ? 'h-7 px-2 text-caption' : 'h-9 px-3 text-small',
              active
                ? ACTIVE_TONE[s]
                : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
              disabled && 'opacity-60 cursor-not-allowed',
            )}
            aria-pressed={active}
          >
            {size === 'sm' ? LABELS[s][0] : LABELS[s]}
          </button>
        );
      })}
    </div>
  );
}