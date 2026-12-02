import { Link } from 'react-router-dom';
import { ArrowSquareOut, UserSwitch } from '@phosphor-icons/react';
import { Button, StampBadge, Separator, Skeleton } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useAllocation } from '../../hooks';
import { WorkloadPill } from './WorkloadPill';

export interface AllocationDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  allocationId: string | null;
}

export function AllocationDetailDrawer({ open, onClose, allocationId }: AllocationDetailDrawerProps) {
  const { data, isLoading } = useAllocation(open ? allocationId ?? undefined : undefined);

  return (
    <FormDrawer open={open} onClose={onClose} title="Allocation detail" size="md">
      {isLoading || !data ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <span
              className="h-10 w-10 rounded-md shrink-0"
              style={{ backgroundColor: data.subject_color }}
              aria-hidden
            />
            <div className="flex-1 min-w-0">
              <div className="text-h4 font-display text-ink truncate">
                {data.subject_name}
              </div>
              <div className="text-caption text-ink-muted mt-0.5 font-mono">
                {data.subject_code} · {data.grade_name} · {data.stream_name}
              </div>
            </div>
            {data.is_active ? (
              <StampBadge tone="success">Active</StampBadge>
            ) : (
              <StampBadge tone="draft">Inactive</StampBadge>
            )}
          </div>

          <Separator />

          <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-small">
            <div>
              <dt className="text-caption text-ink-muted">Teacher</dt>
              <dd className="text-ink mt-0.5">{data.teacher_name}</dd>
            </div>
            <div>
              <dt className="text-caption text-ink-muted">Position</dt>
              <dd className="text-ink mt-0.5">{data.teacher_position}</dd>
            </div>
            <div>
              <dt className="text-caption text-ink-muted">Periods per week</dt>
              <dd className="text-ink mt-0.5 tabular-nums">{data.periods_per_week}</dd>
            </div>
            <div>
              <dt className="text-caption text-ink-muted">Teacher total load</dt>
              <dd className="mt-0.5"><WorkloadPill periods={data.teacher_total_periods} /></dd>
            </div>
            <div className="col-span-2">
              <dt className="text-caption text-ink-muted">Year</dt>
              <dd className="text-ink mt-0.5">
                {data.year_name}
                {data.year_locked_at ? <span className="ml-1.5 text-state-warn">· locked</span> : null}
              </dd>
            </div>
          </dl>

          <Separator />

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Substitutes ({data.substitutes.length})
              </h3>
            </div>
            {data.substitutes.length === 0 ? (
              <p className="text-small text-ink-muted">No substitutes recorded.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.substitutes.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-md border border-line bg-paper px-3 py-2"
                  >
                    <div className="flex items-start gap-2">
                      <UserSwitch size={14} weight="bold" className="text-ink-muted shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="text-small text-ink">{s.substitute_name}</div>
                        <div className="text-caption text-ink-muted tabular-nums mt-0.5">
                          {s.from_date} → {s.to_date}
                          {s.skip_periods.length > 0
                            ? ` · skips periods ${s.skip_periods.join(', ')}`
                            : ''}
                        </div>
                        {s.reason ? (
                          <div className="text-caption text-ink-muted italic mt-0.5">{s.reason}</div>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Separator />

          <div className="flex flex-wrap gap-2">
            <Link to={`/teaching/allocations/stream/${data.stream_id}`}>
              <Button variant="secondary" size="sm">
                Open stream
                <ArrowSquareOut size={12} weight="bold" />
              </Button>
            </Link>
            <Link to={`/teaching/allocations/teacher/${data.teacher_profile_id}`}>
              <Button variant="secondary" size="sm">
                View teacher
                <ArrowSquareOut size={12} weight="bold" />
              </Button>
            </Link>
          </div>
        </div>
      )}
    </FormDrawer>
  );
}