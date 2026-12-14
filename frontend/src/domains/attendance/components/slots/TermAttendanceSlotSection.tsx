import { Link } from 'react-router-dom';
import { ArrowRight, ChartBar } from '@phosphor-icons/react';
import { Skeleton, StampBadge } from '@/foundation/design';
import type { SlotContext } from '@/domains/../foundation/slots';
import { useRegisters } from '../../hooks';

export function TermAttendanceSlotSection({ entityId }: SlotContext) {
  const registers = useRegisters({
    from_date: null,
    to_date: null,
    limit: 500,
  });

  const items = (registers.data?.items ?? []).filter((r) => r.term_id === entityId);
  const submitted = items.filter((r) => r.status === 'submitted').length;
  const inProgress = items.filter((r) => r.status === 'in_progress').length;
  const reopened = items.filter((r) => r.status === 'reopened').length;

  if (registers.isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center gap-2 mb-2">
          <ChartBar size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">Attendance</h2>
        </div>
        <p className="text-small text-ink-muted">
          No attendance registers submitted for this term yet.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <ChartBar size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">Attendance</h2>
        </div>
                <div className="flex items-center gap-3">
          <Link
            to={`/attendance/snapshots/${entityId}`}
            className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
          >
            Snapshots
            <ArrowRight size={11} weight="bold" />
          </Link>
          <Link
            to="/attendance"
            className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
          >
            View
            <ArrowRight size={11} weight="bold" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-small">
        <div>
          <div className="text-caption text-ink-muted mb-1">Submitted</div>
          <div className="text-h3 font-display tabular-nums text-state-ok">{submitted}</div>
        </div>
        <div>
          <div className="text-caption text-ink-muted mb-1">In progress</div>
          <div className="text-h3 font-display tabular-nums text-state-warn">{inProgress}</div>
        </div>
        <div>
          <div className="text-caption text-ink-muted mb-1">Reopened</div>
          <div className="text-h3 font-display tabular-nums text-state-info">{reopened}</div>
        </div>
      </div>

      <div className="mt-3">
        <StampBadge tone="neutral">
          {items.length} register{items.length === 1 ? '' : 's'} this term
        </StampBadge>
      </div>
    </section>
  );
}