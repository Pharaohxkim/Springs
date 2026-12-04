import { Link } from 'react-router-dom';
import { ArrowSquareOutIcon, UsersThreeIcon } from '@phosphor-icons/react';
import { Skeleton, StampBadge, Separator } from '@/foundation/design';
import { useCan } from '@/foundation/permissions';
import type { SlotContext } from '@/foundation/slots';
import { useStreamAllocationSummary } from '../../hooks';

export function StreamTeachingTeamSection({ entityId }: SlotContext) {
  const { allowed: canManageAllocations } = useCan('teaching.allocation.manage');
  const { data, isLoading, error } = useStreamAllocationSummary(entityId);

  if (isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-24 w-full" />
      </section>
    );
  }

  if (error || !data) return null;
  if (data.subjects.filter((s) => s.allocation_id).length === 0) return null;

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <UsersThreeIcon size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">
            Teaching team
            <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
              ({data.subjects.filter((s) => s.allocation_id).length})
            </span>
          </h2>
        </div>
        <Link
          to={`/teaching/allocations/stream/${entityId}`}
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          {canManageAllocations ? 'Manage' : 'View'}
          <ArrowSquareOutIcon size={11} weight="bold" />
        </Link>
      </div>

      <ul className="flex flex-col">
        {data.subjects
          .filter((s) => s.allocation_id && s.teacher_profile_id)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((s, idx, arr) => (
            <li
              key={s.subject_id}
              className={idx < arr.length - 1 ? 'border-b border-line py-2.5' : 'pt-2.5'}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <div className="text-small text-ink font-medium truncate">{s.name}</div>
                    <div className="text-caption text-ink-muted">
                      {s.teacher_name}
                      {s.teacher_position ? ` · ${s.teacher_position}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {s.is_optional ? <StampBadge tone="neutral">optional</StampBadge> : null}
                  <span className="text-caption tabular-nums text-ink-muted">
                    {s.periods_per_week} periods
                  </span>
                </div>
              </div>
            </li>
          ))}
      </ul>

      {data.summary.assigned_count < data.summary.total_subjects ? (
        <>
          <Separator className="my-3" />
          <p className="text-caption text-state-warn">
            {data.summary.total_subjects - data.summary.assigned_count} subject
            {data.summary.total_subjects - data.summary.assigned_count === 1 ? '' : 's'} still unassigned
          </p>
        </>
      ) : null}
    </section>
  );
}