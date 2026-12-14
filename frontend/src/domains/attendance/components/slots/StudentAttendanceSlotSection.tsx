import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle, WarningCircle, Clock } from '@phosphor-icons/react';
import { Skeleton, StampBadge, cn } from '@/foundation/design';
import type { SlotContext } from '@/foundation/slots';
import { useCurrentTermId, useStudentSummary } from '../../hooks';

export function StudentAttendanceSlotSection({ entityId }: SlotContext) {
  const termId = useCurrentTermId();
  const summary = useStudentSummary(entityId, termId.data ?? undefined);

  if (summary.isLoading || termId.isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </section>
    );
  }

  if (summary.error || !summary.data) return null;

  const s = summary.data;
  if (s.total_days === 0) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-h4 font-display text-ink">Attendance</h2>
          <StampBadge tone="draft">No data</StampBadge>
        </div>
        <p className="text-small text-ink-muted">
          No attendance registers submitted yet for this term.
        </p>
      </section>
    );
  }

  const pct = s.percentage ?? 0;
  const pctTone =
    pct >= 90 ? 'text-state-ok' :
    pct >= 75 ? 'text-ink' :
    pct >= 60 ? 'text-state-warn' :
    'text-state-danger';

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="text-h4 font-display text-ink">Attendance</h2>
        <Link
          to={`/attendance/students/${entityId}`}
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Full record
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <div className="grid grid-cols-4 gap-2 text-small">
        <div>
          <div className="text-caption text-ink-muted">Percentage</div>
          <div className={cn('text-h3 font-display tabular-nums', pctTone)}>{pct.toFixed(1)}%</div>
        </div>
        <div>
          <div className="text-caption text-ink-muted flex items-center gap-1">
            <CheckCircle size={10} weight="fill" className="text-state-ok" />
            Present
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{s.present_days}</div>
        </div>
        <div>
          <div className="text-caption text-ink-muted flex items-center gap-1">
            <WarningCircle size={10} weight="fill" className="text-state-danger" />
            Absent
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{s.absent_days}</div>
        </div>
        <div>
          <div className="text-caption text-ink-muted flex items-center gap-1">
            <Clock size={10} weight="fill" className="text-state-warn" />
            Late
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{s.late_days}</div>
        </div>
      </div>
    </section>
  );
}