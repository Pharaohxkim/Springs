import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle, Clock, WarningCircle } from '@phosphor-icons/react';
import { Skeleton, StampBadge } from '@/foundation/design';
import { useCurrentTermId, useMyToday, useStreamSummary } from '../../hooks';
import { RegisterStatusBadge } from '../RegisterStatusBadge';
import { todayIso } from '../../constants';

export function ClassTeacherAttendanceHomeSection() {
  const today = todayIso();
  const myToday = useMyToday();
  const termId = useCurrentTermId();
  const streams = myToday.data?.streams ?? [];
  const firstStream = streams[0];

  const summary = useStreamSummary(firstStream?.stream_id, termId.data ?? undefined);
  const avgPct = (() => {
    const rows = (summary.data ?? []).filter((r) => r.percentage != null);
    if (rows.length === 0) return null;
    return rows.reduce((s, r) => s + (r.percentage ?? 0), 0) / rows.length;
  })();

  if (myToday.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (streams.length === 0) return null;

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-h3 font-display text-ink">Attendance</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {myToday.data?.is_school_day ? 'Today' : 'Not a school day'}
          </p>
        </div>
        <Link to="/attendance" className="text-caption text-petrol hover:underline inline-flex items-center gap-1">
          Open
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <div className="flex flex-col gap-2">
        {streams.slice(0, 3).map((s) => (
          <Link
            key={s.stream_id}
            to={`/attendance/register/${s.stream_id}/${today}`}
            className="flex items-center justify-between gap-2 rounded-md border border-line bg-paper p-2.5 hover:bg-paper-sunk transition-colors duration-fast"
          >
            <div className="min-w-0">
              <div className="text-small font-medium text-ink truncate">{s.stream_name}</div>
              <div className="text-caption text-ink-muted">{s.grade_name}</div>
            </div>
            {s.register_status ? (
              <RegisterStatusBadge status={s.register_status} />
            ) : s.is_school_day ? (
              <StampBadge tone="warning">Open needed</StampBadge>
            ) : (
              <StampBadge tone="draft">No school</StampBadge>
            )}
          </Link>
        ))}
      </div>

      {avgPct != null ? (
        <div className="mt-3 flex items-center gap-3 text-caption text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <CheckCircle size={11} weight="fill" className="text-state-ok" />
            Term avg {avgPct.toFixed(1)}%
          </span>
        </div>
      ) : null}
    </div>
  );
}