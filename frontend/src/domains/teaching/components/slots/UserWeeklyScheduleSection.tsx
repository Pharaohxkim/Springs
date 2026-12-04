import { Link } from 'react-router-dom';
import { ArrowSquareOut, CalendarBlank } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import type { SlotContext } from '@/foundation/slots';
import { useProfileIsTeaching, useTeacherTimetable } from '../../hooks';
import { TeacherWeekGrid } from '../timetable/TeacherWeekGrid';

export function UserWeeklyScheduleSection({ entityId }: SlotContext) {
  const isTeaching = useProfileIsTeaching(entityId);

  if (isTeaching.isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </section>
    );
  }

  if (!isTeaching.data) return null;

  return <WeeklyScheduleBody profileId={entityId} />;
}

function WeeklyScheduleBody({ profileId }: { profileId: string }) {
  const { data, isLoading, error } = useTeacherTimetable(profileId);

  if (isLoading || !data) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-64 w-full" />
      </section>
    );
  }

  if (error || data.slots.length === 0) return null;

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CalendarBlank size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">Weekly schedule</h2>
        </div>
        <Link
          to={`/teaching/timetable/teacher/${profileId}`}
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Full view
          <ArrowSquareOut size={11} weight="bold" />
        </Link>
      </div>
      <TeacherWeekGrid timetable={data} />
    </section>
  );
}