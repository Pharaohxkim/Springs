import { useMemo } from 'react';
import { CalendarBlankIcon } from '@phosphor-icons/react';
import { ErrorState, Skeleton } from '@/foundation/design';
import { useMyStudentScheduleContext } from '@/domains/people';
import { useStreamTimetable } from '../../hooks';
import { TodayTimeline } from '../timetable/TodayTimeline';

export function StudentHomeSection() {
  const student = useMyStudentScheduleContext();
  const timetable = useStreamTimetable(student.data?.stream_id ?? undefined);

  const todaySlots = useMemo(() => timetable.data?.slots ?? [], [timetable.data]);

  if (student.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (student.error) {
    return (
      <ErrorState
        title="Could not load your student record"
        message={student.error.message}
        onRetry={() => {
          void student.refetch();
        }}
      />
    );
  }

  if (!student.data) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h3 font-display text-ink">Student timetable</h2>
        <p className="mt-2 text-small text-ink-muted">
          This account is not linked to a student record yet. Ask the school administrator to
          complete the account link.
        </p>
      </div>
    );
  }

  if (!student.data.stream_id) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h3 font-display text-ink">Student timetable</h2>
        <p className="mt-2 text-small text-ink-muted">
          Your student record does not have a current stream. Ask the school administrator to
          complete your enrolment.
        </p>
      </div>
    );
  }

  if (timetable.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (timetable.error) {
    return (
      <ErrorState
        title="Could not load today's timetable"
        message={timetable.error.message}
        onRetry={() => {
          void timetable.refetch();
        }}
      />
    );
  }

  if (!timetable.data?.version) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center gap-2 mb-3">
          <CalendarBlankIcon size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h3 font-display text-ink">Today&apos;s timetable</h2>
        </div>
        <p className="text-small text-ink-muted">
          Your timetable will appear here once published.
        </p>
      </div>
    );
  }

  return (
    <TodayTimeline
      slots={todaySlots}
      title="Today's timetable"
      linkTo={`/teaching/timetable/view/${student.data.stream_id}`}
      linkLabel="Full week"
    />
  );
}