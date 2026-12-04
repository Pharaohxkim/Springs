import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, UsersThree, BookOpen, CalendarBlank } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import { useMyScope } from '@/foundation/session/useMyScope';
import { useStreams } from '@/domains/academic';
import { useStreamAllocationSummary, useStreamTimetable } from '../../hooks';
import { TodayTimeline } from '../timetable/TodayTimeline';

export function ClassTeacherHomeSection() {
  const scope = useMyScope();
  const streams = useStreams({ active: true });
  const streamIds = scope.scope?.class_teacher_stream_ids ?? [];

  const myStreams = (streams.data ?? []).filter(
    (s) => streamIds.includes(s.id),
  );
  const firstStream = myStreams[0];

  if (myStreams.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      {firstStream ? (
        <ClassTeacherTodayTimeline streamId={firstStream.id} streamName={firstStream.name} />
      ) : null}

      <div className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <div>
            <h2 className="text-h3 font-display text-ink">
              My class{myStreams.length > 1 ? 'es' : ''}
            </h2>
            <p className="text-caption text-ink-muted mt-0.5">
              {myStreams.length} stream{myStreams.length === 1 ? '' : 's'} where you are the class teacher
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {myStreams.slice(0, 4).map((s) => (
            <ClassTeacherStreamCard
              key={s.id}
              streamId={s.id}
              streamName={s.name}
              gradeName={s.grade_name}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ClassTeacherTodayTimeline({
  streamId,
  streamName,
}: {
  streamId: string;
  streamName: string;
}) {
  const timetable = useStreamTimetable(streamId);

  const todaySlots = useMemo(() => timetable.data?.slots ?? [], [timetable.data]);

  if (timetable.isLoading) return null;

  if (!timetable.data?.version || todaySlots.length === 0) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center gap-2 mb-3">
          <CalendarBlank size={16} weight="bold" className="text-ink-muted" />
          <h3 className="text-h4 font-display text-ink">
            {streamName} today
          </h3>
        </div>
        <p className="text-small text-ink-muted">
          {timetable.data?.version
            ? 'No classes scheduled today.'
            : 'Timetable not yet published for this stream.'}
        </p>
      </div>
    );
  }

  return (
    <TodayTimeline
      slots={todaySlots}
      title={`${streamName} today`}
      linkTo={`/teaching/timetable/view/${streamId}`}
      linkLabel="Full week"
      compact
    />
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
      to={`/teaching/timetable/view/${streamId}`}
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