import { Link } from 'react-router-dom';
import { ArrowSquareOut, BookOpen } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import type { SlotContext } from '@/foundation/slots';
import { useProfileIsTeaching, useTeacherAllocations } from '../../hooks';
import { WorkloadPill } from '../allocation/WorkloadPill';

export function UserTeachingScheduleSection({ entityId }: SlotContext) {
  const isTeaching = useProfileIsTeaching(entityId);

  if (isTeaching.isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </section>
    );
  }

  if (!isTeaching.data) return null; // Not a teacher

  return <TeachingScheduleBody profileId={entityId} />;
}

function TeachingScheduleBody({ profileId }: { profileId: string }) {
  const { data, isLoading, error } = useTeacherAllocations(profileId);

  if (isLoading || !data) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </section>
    );
  }

  if (error || data.allocations.length === 0) return null;

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <BookOpen size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">
            Teaching schedule
            <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
              ({data.allocations.length})
            </span>
          </h2>
        </div>
        <Link
          to={`/teaching/allocations/teacher/${profileId}`}
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Full view
          <ArrowSquareOut size={11} weight="bold" />
        </Link>
      </div>

      <div className="flex items-center gap-3 mb-3 text-small">
        <span className="text-ink-muted">Load:</span>
        <WorkloadPill periods={data.summary.total_periods} />
        <span className="text-caption text-ink-muted">
          across {data.summary.stream_count} stream{data.summary.stream_count === 1 ? '' : 's'}
        </span>
      </div>

      <ul className="flex flex-col">
        {data.allocations.slice(0, 6).map((a, idx, arr) => (
          <li
            key={a.id}
            className={idx < arr.length - 1 ? 'border-b border-line py-2' : 'pt-2'}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: a.subject_color }}
                  aria-hidden
                />
                <div className="min-w-0">
                  <div className="text-small text-ink truncate">{a.subject_name}</div>
                  <div className="text-caption text-ink-muted">
                    {a.grade_name} · {a.stream_name}
                  </div>
                </div>
              </div>
              <span className="text-caption tabular-nums text-ink-muted shrink-0">
                {a.periods_per_week}/wk
              </span>
            </div>
          </li>
        ))}
      </ul>
      {data.allocations.length > 6 ? (
        <p className="text-caption text-ink-muted mt-2">
          +{data.allocations.length - 6} more allocation
          {data.allocations.length - 6 === 1 ? '' : 's'}
        </p>
      ) : null}
    </section>
  );
}