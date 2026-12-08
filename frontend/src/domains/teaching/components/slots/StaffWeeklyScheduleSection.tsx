import { Link } from 'react-router-dom';
import { ArrowSquareOut, CalendarBlank } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import type { SlotContext } from '@/foundation/slots';
import { useTeacherTimetable } from '../../hooks';
import { TeacherWeekGrid } from '../timetable/TeacherWeekGrid';

export function StaffWeeklyScheduleSection({ entityData }: SlotContext) {
  const staffData = entityData as { profile_id?: string } | undefined;
  const profileId = staffData?.profile_id;

  // Best-effort: fetch teacher timetable. If teacher isn't scheduled anywhere,
  // RPC still returns empty (no 403 for staff with read).
  const { data, isLoading, error } = useTeacherTimetable(
    profileId,
    // default week start = current week Monday (handled by backend default)
    undefined,
  );

  if (!profileId) return null;

  if (isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-64 w-full" />
      </section>
    );
  }

  if (error) return null; // not a teacher or not authorized — silent

  if (!data || data.slots.length === 0) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center gap-2 mb-3">
          <CalendarBlank size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">Weekly schedule</h2>
        </div>
        <p className="text-small text-ink-muted">
          No scheduled classes this week.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CalendarBlank size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">Weekly schedule</h2>
        </div>
        <Can permission="teaching.workload.read_all">
          <Link
            to={`/teaching/timetable/teacher/${profileId}`}
            className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
          >
            Full view
            <ArrowSquareOut size={11} weight="bold" />
          </Link>
        </Can>
      </div>
      <TeacherWeekGrid timetable={data} />
    </section>
  );
}