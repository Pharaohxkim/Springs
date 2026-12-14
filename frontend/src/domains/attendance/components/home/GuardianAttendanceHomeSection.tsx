import { Link } from 'react-router-dom';
import { ArrowRight, Users } from '@phosphor-icons/react';
import { Avatar, Skeleton, cn } from '@/foundation/design';
import { useCurrentTermId, useMyChildrenAttendance } from '../../hooks';

export function GuardianAttendanceHomeSection() {
  const termId = useCurrentTermId();
  const children = useMyChildrenAttendance(termId.data ?? undefined);

  if (children.isLoading || termId.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if ((children.data ?? []).length === 0) return null;

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-h3 font-display text-ink">Children's attendance</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {children.data!.length} child{children.data!.length === 1 ? '' : 'ren'} linked
          </p>
        </div>
        <Link to="/attendance/children" className="text-caption text-petrol hover:underline inline-flex items-center gap-1">
          All
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <ul className="flex flex-col gap-2">
        {children.data!.slice(0, 3).map((c) => {
          const pct = c.summary?.percentage ?? null;
          const tone =
            pct == null ? 'text-ink-muted' :
            pct >= 90 ? 'text-state-ok' :
            pct >= 75 ? 'text-ink' :
            pct >= 60 ? 'text-state-warn' :
            'text-state-danger';
          return (
            <li key={c.student_id}>
              <Link
                to={`/attendance/students/${c.student_id}`}
                className="flex items-center gap-2 rounded-md border border-line bg-paper p-2 hover:bg-paper-sunk transition-colors duration-fast"
              >
                <Avatar name={c.full_name} seed={c.student_id} src={c.photo_url} size={28} />
                <div className="flex-1 min-w-0">
                  <div className="text-caption font-medium text-ink truncate">{c.full_name}</div>
                  <div className="text-caption text-ink-muted truncate">{c.grade_name ?? ''}</div>
                </div>
                <span className={cn('text-caption font-medium tabular-nums shrink-0', tone)}>
                  {pct != null ? `${pct.toFixed(1)}%` : '—'}
                </span>
              </Link>
            </li>
          );
        })}
        {children.data!.length > 3 ? (
          <li className="text-caption text-ink-muted pt-1">
            +{children.data!.length - 3} more
          </li>
        ) : null}
      </ul>
    </div>
  );
}