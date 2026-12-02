import { Link } from 'react-router-dom';
import { ArrowRight, UsersThree, BookOpen } from '@phosphor-icons/react';
import { useMyScope } from '@/foundation/session/useMyScope';
import { useStreams } from '@/domains/academic';
import { useStreamAllocationSummary } from '../../hooks';
import { Skeleton } from '@/foundation/design';

export function ClassTeacherHomeSection() {
  const scope = useMyScope();
  const streams = useStreams({ active: true });

  // Filter to streams where I'm the class teacher
  const myStreams = (streams.data ?? []).filter(
    (s) => scope.scope && scope.scope.stream_ids.includes(s.id),
  );

  if (myStreams.length === 0) return null;

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
        <div>
          <h2 className="text-h3 font-display text-ink">My class{myStreams.length > 1 ? 'es' : ''}</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {myStreams.length} stream{myStreams.length === 1 ? '' : 's'} where you are the class teacher
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {myStreams.slice(0, 4).map((s) => (
          <ClassTeacherStreamCard key={s.id} streamId={s.id} streamName={s.name} gradeName={s.grade_name} />
        ))}
      </div>
    </div>
  );
}

function ClassTeacherStreamCard({
  streamId,
  streamName,
  gradeName,
}: {
  streamId: string;
  streamName: string;
  gradeName: string;
}) {
  const allocs = useStreamAllocationSummary(streamId);

  return (
    <Link
      to={`/teaching/allocations/stream/${streamId}`}
      className="rounded-md border border-line bg-paper p-3 flex flex-col gap-2 hover:bg-paper-sunk transition-colors duration-fast press"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-small font-medium text-ink">{streamName}</div>
          <div className="text-caption text-ink-muted">{gradeName}</div>
        </div>
        <ArrowRight size={14} className="text-ink-muted shrink-0 mt-0.5" weight="bold" />
      </div>
      {allocs.isLoading || !allocs.data ? (
        <Skeleton className="h-6 w-32" />
      ) : (
        <div className="flex items-center gap-3 text-caption text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <BookOpen size={11} weight="bold" />
            {allocs.data.summary.assigned_count}/{allocs.data.summary.total_subjects} subjects
          </span>
          <span className="inline-flex items-center gap-1">
            <UsersThree size={11} weight="bold" />
            {allocs.data.subjects.filter((s) => s.allocation_id).length} teachers
          </span>
        </div>
      )}
    </Link>
  );
}