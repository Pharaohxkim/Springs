import { useMemo } from 'react';
import { CalendarBlankIcon } from '@phosphor-icons/react';
import { ErrorState, Skeleton } from '@/foundation/design';
import { useMyGuardianScheduleContexts, type StudentScheduleContext } from '@/domains/people';
import { useStreamTimetable } from '../../hooks';
import { TodayTimeline } from '../timetable/TodayTimeline';

export function GuardianHomeSection() {
  const children = useMyGuardianScheduleContexts();

  if (children.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (children.error) {
    return (
      <ErrorState
        title="Could not load your linked students"
        message={children.error.message}
        onRetry={() => {
          void children.refetch();
        }}
      />
    );
  }

  if (!children.data || children.data.length === 0) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h3 font-display text-ink">Children&apos;s timetables</h2>
        <p className="mt-2 text-small text-ink-muted">
          No linked student records are available. Ask the school to verify your guardian account
          link and student records.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center gap-2 mb-4">
        <CalendarBlankIcon size={16} weight="bold" className="text-ink-muted" />
        <h2 className="text-h3 font-display text-ink">Today for your children</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {children.data.map((c) => (
          <ChildTimelineCard key={c.student_id} child={c} />
        ))}
      </div>
    </div>
  );
}

function ChildTimelineCard({ child }: { child: StudentScheduleContext }) {
  const timetable = useStreamTimetable(child.stream_id ?? undefined);
  const todaySlots = useMemo(() => timetable.data?.slots ?? [], [timetable.data]);

  if (!child.stream_id) {
    return (
      <div className="rounded-md border border-line bg-paper p-3 text-small text-ink-muted">
        <div className="text-small font-medium text-ink">{child.student_name}</div>
        <div className="mt-1 text-caption">
          No current stream is assigned. Contact the school office for enrolment information.
        </div>
      </div>
    );
  }

  if (timetable.isLoading) return <Skeleton className="h-32 w-full rounded-md" />;
  if (timetable.error) {
    return (
      <ErrorState
        title={`Could not load ${child.student_name}'s timetable`}
        message={timetable.error.message}
        onRetry={() => {
          void timetable.refetch();
        }}
      />
    );
  }

  if (!timetable.data?.version || todaySlots.length === 0) {
    return (
      <div className="rounded-md border border-line bg-paper p-3 text-small text-ink-muted">
        <div className="text-small font-medium text-ink">{child.student_name}</div>
        <div className="text-caption text-ink-muted mt-0.5 mb-2">
          {child.grade_name} · {child.stream_name}
        </div>
        <div className="text-caption">
          {timetable.data?.version
            ? 'No classes scheduled today.'
            : 'Timetable not yet published.'}
        </div>
      </div>
    );
  }

  return (
    <TodayTimeline
      slots={todaySlots}
      title={child.student_name}
      linkTo={`/teaching/timetable/view/${child.stream_id}`}
      linkLabel="Full week"
      compact
    />
  );
}