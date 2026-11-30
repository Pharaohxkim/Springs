import { Badge, cn } from '@/foundation/design';
import { STATUS_LABELS } from '../constants';
import type { StudentStatus } from '../types';

const STATUS_BADGE_TONES: Record<StudentStatus, 'neutral' | 'success' | 'warning' | 'danger'> = {
  active: 'success',
  suspended: 'warning',
  graduated: 'neutral',
  transferred: 'neutral',
  withdrawn: 'neutral',
  expelled: 'danger',
};

const DARK_SURFACE_TEXT: Record<StudentStatus, string> = {
  active: 'text-state-ok',
  suspended: 'text-state-warn',
  graduated: 'text-ink-muted',
  transferred: 'text-ink-muted',
  withdrawn: 'text-ink-muted',
  expelled: 'text-state-danger',
};

export function StudentStatusBadge({
  status,
  onDarkSurface = false,
}: {
  status: StudentStatus;
  onDarkSurface?: boolean;
}) {
  if (onDarkSurface) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-sm bg-paper-raised px-2 py-0.5',
          'text-micro font-medium uppercase tracking-[0.06em]',
          DARK_SURFACE_TEXT[status],
        )}
      >
        {STATUS_LABELS[status]}
      </span>
    );
  }

  return <Badge tone={STATUS_BADGE_TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}
