import { useMemo, useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import { DAY_SHORT } from '../../constants';
import type { TimetableConflict, TimetablePeriod, TimetableSlotItem } from '../../types';

export interface TimetableGridProps {
  periods: TimetablePeriod[] | Array<{
    day_of_week: number;
    index: number;
    name: string;
    start_time: string;
    end_time: string;
    is_break: boolean;
  }>;
  slots: TimetableSlotItem[];
  editable?: boolean;
  onCellClick?: (day: number, period: number, slot: TimetableSlotItem | null) => void;
  conflicts?: TimetableConflict[];
  staleIds?: Set<string>;
  substituteOverlay?: Map<string, string>;
  focusTeacherId?: string;
  focusSubjectId?: string;
}

const SLOT_CONFLICT_KINDS = new Set([
  'teacher_double_book',
  'room_double_book',
  'inactive_allocation',
  'stale_published_slot',
]);

export function TimetableGrid({
  periods,
  slots,
  editable = false,
  onCellClick,
  conflicts = [],
  staleIds,
  substituteOverlay,
  focusTeacherId = '',
  focusSubjectId = '',
}: TimetableGridProps) {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const slotMap = useMemo(() => {
    const m = new Map<string, TimetableSlotItem>();
    for (const s of slots) m.set(`${s.day_of_week}:${s.period_index}`, s);
    return m;
  }, [slots]);

  const conflictSlotIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of conflicts) {
      if (c.slot_id && SLOT_CONFLICT_KINDS.has(c.kind)) set.add(c.slot_id);
    }
    return set;
  }, [conflicts]);

  const days = useMemo(() => {
    const set = new Set<number>();
    for (const p of periods) set.add(p.day_of_week);
    return Array.from(set).sort((a, b) => a - b);
  }, [periods]);
  const activeDay = selectedDay !== null && days.includes(selectedDay) ? selectedDay : null;
  const visibleDays = activeDay === null ? days : [activeDay];

  const maxIndex = useMemo(() => {
    let max = 0;
    for (const p of periods) if (p.index > max) max = p.index;
    return max;
  }, [periods]);

  const periodsByDay = useMemo(() => {
    const m = new Map<string, typeof periods[number]>();
    for (const p of periods) m.set(`${p.day_of_week}:${p.index}`, p);
    return m;
  }, [periods]);

  if (days.length === 0) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-8 text-center text-small text-ink-muted">
        No periods defined. Configure the template first.
      </div>
    );
  }

  return (
    <div>
      <div
        className="mb-3 flex gap-1 overflow-x-auto"
        role="group"
        aria-label="Timetable day view"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedDay(null);
          }}
          aria-pressed={activeDay === null}
          className={`min-h-10 shrink-0 rounded-md border px-3 text-caption font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
            activeDay === null
              ? 'border-petrol bg-petrol text-ink-inverse'
              : 'border-line bg-paper-raised text-ink-muted hover:bg-paper-sunk'
          }`}
        >
          Week
        </button>
        {days.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => {
              setSelectedDay(day);
            }}
            aria-label={`Show ${DAY_SHORT[day]}`}
            aria-pressed={activeDay === day}
            className={`min-h-10 shrink-0 rounded-md border px-3 text-caption font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
              activeDay === day
                ? 'border-petrol bg-petrol text-ink-inverse'
                : 'border-line bg-paper-raised text-ink-muted hover:bg-paper-sunk'
            }`}
          >
            {DAY_SHORT[day]}
          </button>
        ))}
      </div>
      <div className="bg-paper-raised border border-line rounded-md overflow-auto">
      <table className="w-full border-collapse">
        <thead className="sticky top-0 z-20">
          <tr>
            <th className="sticky left-0 z-30 bg-paper-sunk px-3 py-2.5 text-left text-micro uppercase tracking-[0.08em] text-ink-muted font-medium border-b border-r border-line min-w-[100px]">
              Time
            </th>
            {visibleDays.map((d) => (
              <th
                key={d}
                className="bg-paper-sunk px-3 py-2.5 text-center text-micro uppercase tracking-[0.08em] text-ink-muted font-medium border-b border-line min-w-[140px]"
              >
                {DAY_SHORT[d]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: maxIndex }, (_, i) => i + 1).map((idx) => {
            // Detect if all days have the same break at this index
            const allBreaks = visibleDays.every((d) => {
              const p = periodsByDay.get(`${d}:${idx}`);
              return p && p.is_break;
            });

            if (allBreaks) {
              const p = periodsByDay.get(`${visibleDays[0]}:${idx}`)!;
              return (
                <tr key={idx}>
                  <td className="sticky left-0 z-10 bg-paper-sunk px-3 py-1.5 text-caption text-ink-muted border-b border-r border-line">
                    {p.name}
                  </td>
                  <td
                    colSpan={visibleDays.length}
                    className="bg-paper-sunk/50 px-3 py-1.5 text-center text-caption uppercase tracking-[0.08em] text-ink-muted border-b border-line"
                  >
                    {p.name} · {p.start_time.slice(0, 5)} – {p.end_time.slice(0, 5)}
                  </td>
                </tr>
              );
            }

            return (
              <tr key={idx}>
                <td className="sticky left-0 z-10 bg-paper px-3 py-2 text-caption border-b border-r border-line">
                  <div className="font-medium text-ink tabular-nums">{idx}</div>
                  {visibleDays.map((d) => {
                    const p = periodsByDay.get(`${d}:${idx}`);
                    return p ? (
                      <div key={d} className="text-caption text-ink-muted tabular-nums">
                        {p.start_time.slice(0, 5)}
                      </div>
                    ) : null;
                  }).filter((_, i) => i === 0)}
                </td>
                {visibleDays.map((d) => {
                  const period = periodsByDay.get(`${d}:${idx}`);
                  const slot = slotMap.get(`${d}:${idx}`);

                  // Day has no period at this index — render blank
                  if (!period) {
                    return <td key={d} className="border-b border-line bg-paper-sunk/30" />;
                  }

                  // Break on this specific day only
                  if (period.is_break) {
                    return (
                      <td key={d} className="border-b border-line bg-paper-sunk/50 px-3 py-1 text-center text-caption uppercase tracking-[0.08em] text-ink-muted">
                        {period.name}
                      </td>
                    );
                  }

                  // Empty lesson cell
                  if (!slot) {
                    return (
                      <td key={d} className="border-b border-line p-0.5">
                        <button
                          type="button"
                          onClick={() => editable && onCellClick?.(d, idx, null)}
                          disabled={!editable}
                          className={cn(
                            'w-full h-full min-h-[52px] rounded-sm border border-dashed flex items-center justify-center text-caption transition-colors duration-fast press',
                            editable
                              ? 'border-line text-ink-muted hover:border-petrol hover:text-petrol'
                              : 'border-transparent text-ink-faint',
                          )}
                          aria-label={`Empty slot ${DAY_SHORT[d]} period ${idx}`}
                        >
                          {editable ? (
                            <>
                              <Plus size={12} weight="bold" className="mr-0.5" />
                              add
                            </>
                          ) : null}
                        </button>
                      </td>
                    );
                  }

                  // Filled slot
                  const hasConflict = conflictSlotIds.has(slot.id);
                  const isStale = staleIds?.has(slot.id);
                  const substituteName = substituteOverlay?.get(slot.allocation_id);
                  const outsideFocus = Boolean(focusTeacherId || focusSubjectId) && (
                    (focusTeacherId !== '' && slot.teacher_profile_id !== focusTeacherId) ||
                    (focusSubjectId !== '' && slot.subject_id !== focusSubjectId)
                  );

                  return (
                    <td key={d} className="border-b border-line p-0.5">
                      <button
                        type="button"
                        onClick={() => editable && onCellClick?.(d, idx, slot)}
                        disabled={!editable}
                        className={cn(
                          'w-full h-full min-h-[52px] rounded-sm border-l-4 flex flex-col items-start justify-center px-2 py-1 text-left transition-colors duration-fast',
                          editable ? 'press hover:brightness-95' : 'cursor-default',
                          outsideFocus && 'opacity-25',
                          hasConflict
                            ? 'border-state-danger bg-state-danger/5'
                            : isStale
                              ? 'border-state-warn bg-state-warn/5'
                              : 'border-transparent',
                        )}
                        style={{
                          backgroundColor: hasConflict
                            ? undefined
                            : isStale
                              ? undefined
                              : `${slot.subject_color}20`,
                          borderLeftColor: hasConflict
                            ? undefined
                            : isStale
                              ? undefined
                              : slot.subject_color,
                        }}
                      >
                        <div className="flex items-center gap-1 w-full">
                          <span
                            className="inline-block h-1.5 w-1.5 rounded-sm shrink-0"
                            style={{ backgroundColor: slot.subject_color }}
                            aria-hidden
                          />
                          <span className="text-caption font-medium text-ink truncate">
                            {slot.subject_code}
                          </span>
                          {hasConflict ? (
                            <span className="ml-auto text-caption text-state-danger font-bold">!</span>
                          ) : isStale ? (
                            <span className="ml-auto text-caption text-state-warn font-bold">~</span>
                          ) : null}
                        </div>
                        <div className="text-[10px] text-ink-muted truncate mt-0.5 w-full">
                          {substituteName ? (
                            <>
                              <span className="line-through opacity-60">{slot.teacher_name.split(' ')[0]}</span>
                              {' '}
                              <span className="text-brass-ink font-medium">{substituteName.split(' ')[0]}</span>
                            </>
                          ) : (
                            slot.teacher_name
                          )}
                        </div>
                        {slot.room_name ? (
                          <div className="text-[10px] text-ink-muted truncate w-full">
                            {slot.room_name}
                          </div>
                        ) : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}