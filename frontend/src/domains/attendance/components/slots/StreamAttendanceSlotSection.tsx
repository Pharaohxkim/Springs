import { Link } from 'react-router-dom';
import { ArrowRight, CalendarBlank } from '@phosphor-icons/react';
import { Skeleton, StampBadge } from '@/foundation/design';
import type { SlotContext } from '@/foundation/slots';
import { useCurrentTermId, useRegister, useStreamSummary } from '../../hooks';
import { RegisterStatusBadge } from '../RegisterStatusBadge';
import { todayIso } from '../../constants';

export function StreamAttendanceSlotSection({ entityId }: SlotContext) {
  const today = todayIso();
  const termId = useCurrentTermId();
  const todayRegister = useRegister(entityId, today);
  const summary = useStreamSummary(entityId, termId.data ?? undefined);

  const rows = summary.data ?? [];
  const avgPct = (() => {
    const withPct = rows.filter((r) => r.percentage != null);
    if (withPct.length === 0) return null;
    const sum = withPct.reduce((s, r) => s + (r.percentage ?? 0), 0);
    return sum / withPct.length;
  })();

  if (todayRegister.isLoading || summary.isLoading || termId.isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </section>
    );
  }

  if (!todayRegister.data) return null;

  const reg = todayRegister.data.register;
  const canOpen = todayRegister.data.can_open;
  const streamLink = `/attendance/register/${entityId}/${today}`;

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CalendarBlank size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">Attendance</h2>
        </div>
        <Link to={streamLink} className="text-caption text-petrol hover:underline inline-flex items-center gap-1">
          {reg ? 'Open register' : canOpen ? 'Open today' : 'View'}
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 text-small">
        <div>
          <div className="text-caption text-ink-muted mb-1">Today</div>
          {reg ? (
            <RegisterStatusBadge status={reg.status} />
          ) : (
            <StampBadge tone="draft">{canOpen ? 'Not opened' : 'No register'}</StampBadge>
          )}
        </div>
        <div>
          <div className="text-caption text-ink-muted mb-1">Term average</div>
          <div className="text-h3 font-display tabular-nums text-ink">
            {avgPct != null ? `${avgPct.toFixed(1)}%` : '—'}
          </div>
          {rows.length > 0 ? (
            <div className="text-caption text-ink-muted mt-0.5">
              {rows.length} student{rows.length === 1 ? '' : 's'} tracked
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}