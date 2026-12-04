import { Link } from 'react-router-dom';
import { ArrowSquareOut, CalendarBlank } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import type { SlotContext } from '@/foundation/slots';
import { useStreamTimetable } from '../../hooks';
import { TimetableGrid } from '../timetable/TimetableGrid';
import type { PublishedTimetableSlot, TimetableSlotItem } from '../../types';

interface StudentCurrentStream {
  id: string;
}

function toGridSlots(slots: PublishedTimetableSlot[]): TimetableSlotItem[] {
  return slots.map((s) => ({
    id: s.slot_id,
    day_of_week: s.day_of_week,
    period_index: s.period_index,
    allocation_id: s.slot_id,
    subject_id: s.subject_id,
    subject_name: s.subject_name,
    subject_code: s.subject_code,
    subject_color: s.subject_color,
    teacher_profile_id: s.teacher_profile_id,
    teacher_name: s.substitute
      ? `${s.teacher_name} (sub: ${s.substitute.name.split(' ')[0]})`
      : s.teacher_name,
    room_id: null,
    room_name: s.room_name,
  }));
}

export function StudentTimetableSection({ entityData }: SlotContext) {
  const studentData = entityData as { current_stream?: StudentCurrentStream | null } | undefined;
  const streamId = studentData?.current_stream?.id;
  const { data, isLoading } = useStreamTimetable(streamId);

  if (!streamId) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center gap-2 mb-3">
          <CalendarBlank size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">Timetable</h2>
        </div>
        <p className="text-small text-ink-muted">
          Student is not enrolled in a stream.
        </p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-64 w-full" />
      </section>
    );
  }

  if (!data || !data.version) {
    return null;
  }

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CalendarBlank size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">
            Weekly timetable
            <span className="ml-2 text-caption font-sans font-normal text-ink-muted">
              {data.stream.name}
            </span>
          </h2>
        </div>
        <Link
          to={`/teaching/timetable/view/${streamId}`}
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Full view
          <ArrowSquareOut size={11} weight="bold" />
        </Link>
      </div>
      <TimetableGrid
        periods={data.template?.periods ?? []}
        slots={toGridSlots(data.slots)}
        editable={false}
      />
    </section>
  );
}