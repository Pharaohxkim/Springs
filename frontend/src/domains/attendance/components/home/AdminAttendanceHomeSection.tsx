import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle, Clock, WarningCircle } from '@phosphor-icons/react';
import { Skeleton, StampBadge } from '@/foundation/design';
import { useRegisters } from '../../hooks';
import { RegisterStatusBadge } from '../RegisterStatusBadge';
import { todayIso } from '../../constants';

export function AdminAttendanceHomeSection() {
  const today = todayIso();
  const registers = useRegisters({ from_date: today, to_date: today, limit: 200 });
  const items = registers.data?.items ?? [];

  if (registers.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const submitted = items.filter((r) => r.status === 'submitted').length;
  const inProgress = items.filter((r) => r.status === 'in_progress').length;
  const reopened = items.filter((r) => r.status === 'reopened').length;

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-h3 font-display text-ink">Attendance today</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {items.length === 0 ? 'No registers opened yet' : `${items.length} register${items.length === 1 ? '' : 's'} touched today`}
          </p>
        </div>
        <Link to="/attendance" className="text-caption text-petrol hover:underline inline-flex items-center gap-1">
          Open
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <CheckCircle size={12} weight="fill" className="text-state-ok" />
            <span className="text-caption text-ink-muted">Submitted</span>
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{submitted}</div>
        </div>
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <Clock size={12} weight="fill" className="text-state-warn" />
            <span className="text-caption text-ink-muted">In progress</span>
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{inProgress}</div>
        </div>
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <WarningCircle size={12} weight="fill" className="text-state-info" />
            <span className="text-caption text-ink-muted">Reopened</span>
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{reopened}</div>
        </div>
      </div>
    </div>
  );
}