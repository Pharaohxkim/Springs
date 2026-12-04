import { useMemo } from 'react';
import { UserSwitch } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { cn } from '@/foundation/design';
import { DAY_SHORT } from '../../constants';
import type { TeacherTimetable, TeacherTimetableSlot } from '../../types';

export interface TeacherWeekGridProps {
  timetable: TeacherTimetable;
  /** When true, cells with is_substituting render an outline style */
  showSubBadges?: boolean;
}

export function TeacherWeekGrid({ timetable, showSubBadges = true }: TeacherWeekGridProps) {
  const slotMap = useMemo(() => {
    const m = new Map<string, TeacherTimetableSlot>();
    for (const s of timetable.slots) {
      const key = `${s.day_of_week}:${s.period_index}`;
      // Prefer non-substituting if both exist (shouldn't happen, defensive)
      if (!m.has(key) || !s.is_substituting) m.set(key, s);
    }
    return m;
  }, [timetable.slots]);

  const periodMap = useMemo(() => {
    const m = new Map<string, TimetableTimetablePeriod>();
    for (const p of timetable.periods) m.set(`${p.day_of_week}:${p.index}`, p);
    return m;
  }, [timetable.periods]);

  const days = useMemo(() => {
    const set = new Set<number>();
    for (const p of timetable.periods) set.add(p.day_of_week);
    for (const s of timetable.slots) set.add(s.day_of_week);
    return Array.from(set).sort((a, b) => a - b);
  }, [timetable.periods, timetable.slots]);

  const maxIndex = useMemo(() => {
    let max = 0;
    for (const p of timetable.periods) if (p.index > max) max = p.index;
    for (const s of timetable.slots) if (s.period_index > max) max = s.period_index;
    return max;
  }, [timetable.periods, timetable.slots]);

  return (
    <div className="bg-paper-raised border border-line rounded-md overflow-auto">
      <table className="w-full border-collapse">
        <thead className="sticky top-0 z-20">
          <tr>
            <th className="sticky left-0 z-30 bg-paper-sunk px-3 py-2.5 text-left text-micro uppercase tracking-[0.08em] text-ink-muted font-medium border-b border-r border-line min-w-[80px]">
              Period
            </th>
            {days.map((d) => (
              <th
                key={d}
                className="bg-paper-sunk px-3 py-2.5 text-center text-micro uppercase tracking-[0.08em] text-ink-muted font-medium border-b border-line min-w-[130px]"
              >
                {DAY_SHORT[d]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: maxIndex }, (_, i) => i + 1).map((idx) => (
            <tr key={idx}>
              <td className="sticky left-0 z-10 bg-paper px-2 py-2 border-b border-r border-line">
                <div className="text-caption font-medium text-ink tabular-nums">
                  P{idx}
                </div>
                {days[0] != null && periodMap.get(`${days[0]}:${idx}`) ? (
                  <div className="text-[10px] text-ink-muted tabular-nums">
                    {periodMap.get(`${days[0]}:${idx}`)!.start_time.slice(0, 5)}
                  </div>
                ) : null}
              </td>
              {days.map((d) => {
                const slot = slotMap.get(`${d}:${idx}`);
                if (!slot) {
                  return (
                    <td key={d} className="border-b border-line bg-paper-sunk/20">
                      <div className="h-[52px] flex items-center justify-center text-caption text-ink-faint">
                        —
                      </div>
                    </td>
                  );
                }
                const substituted = showSubBadges && slot.is_substituted;
                const substituting = showSubBadges && slot.is_substituting;
                return (
                  <td key={d} className="border-b border-line p-0.5">
                    <Link
                      to={`/teaching/timetable/view/${slot.stream_id}`}
                      className={cn(
                        'block w-full min-h-[52px] rounded-sm border-l-4 flex flex-col items-start justify-center px-2 py-1 text-left transition-colors duration-fast',
                        substituting ? 'border-dashed' : '',
                        substituted ? 'opacity-70' : '',
                      )}
                      style={{
                        backgroundColor: `${slot.subject_color}20`,
                        borderLeftColor: slot.subject_color,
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
                        {substituting ? (
                          <span title="You are substituting" className="ml-auto text-state-info">
                            <UserSwitch size={11} weight="bold" />
                          </span>
                        ) : substituted ? (
                          <span title={`Substitute: ${slot.substitute_name}`} className="ml-auto text-state-warn">
                            <UserSwitch size={11} weight="bold" />
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[10px] text-ink-muted truncate mt-0.5 w-full">
                        {slot.grade_name} · {slot.stream_name.replace(slot.grade_name, '').replace(/^[\s·\-_]+/, '') || slot.stream_name}
                      </div>
                      {substituting && slot.original_teacher_name ? (
                        <div className="text-[9px] text-state-info truncate w-full">
                          sub for {slot.original_teacher_name.split(' ')[0]}
                        </div>
                      ) : substituted && slot.substitute_name ? (
                        <div className="text-[9px] text-state-warn truncate w-full">
                          sub: {slot.substitute_name.split(' ')[0]}
                        </div>
                      ) : slot.room_name ? (
                        <div className="text-[9px] text-ink-muted truncate w-full">
                          {slot.room_name}
                        </div>
                      ) : null}
                    </Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type TimetableTimetablePeriod = {
  day_of_week: number;
  index: number;
  name: string;
  start_time: string;
  end_time: string;
  is_break: boolean;
};