import { useMemo } from 'react';
import type { TimetableSlotItem } from '../../types';

export interface StreamTeacherWorkloadSummaryProps {
  slots: TimetableSlotItem[];
}

export function StreamTeacherWorkloadSummary({ slots }: StreamTeacherWorkloadSummaryProps) {
  const teacherLoads = useMemo(() => {
    const loads = new Map<string, { profileId: string; name: string; periods: number }>();
    for (const slot of slots) {
      const current = loads.get(slot.teacher_profile_id);
      if (current) {
        current.periods += 1;
      } else {
        loads.set(slot.teacher_profile_id, {
          profileId: slot.teacher_profile_id,
          name: slot.teacher_name,
          periods: 1,
        });
      }
    }

    return Array.from(loads.values()).sort(
      (a, b) => b.periods - a.periods || a.name.localeCompare(b.name),
    );
  }, [slots]);

  return (
    <aside className="rounded-md border border-line bg-paper-raised p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-small font-semibold text-ink">Teacher workload</h2>
          <p className="mt-0.5 text-caption text-ink-muted">Scheduled in this stream, per week</p>
        </div>
        <span className="shrink-0 rounded-pill bg-paper-sunk px-2 py-1 text-caption tabular-nums text-ink-muted">
          {slots.length} periods
        </span>
      </div>

      {teacherLoads.length > 0 ? (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {teacherLoads.map((teacher) => (
            <li
              key={teacher.profileId}
              className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
            >
              <span className="min-w-0 truncate text-small text-ink">{teacher.name}</span>
              <span className="shrink-0 text-caption font-medium tabular-nums text-ink-muted">
                {teacher.periods} {teacher.periods === 1 ? 'period' : 'periods'}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-caption text-ink-muted">No periods are scheduled yet.</p>
      )}
    </aside>
  );
}
