// the calender view for ease of identification of events in a month ot term
import { useMemo } from 'react';
import type { CalendarEvent } from '../types';
import { addDateDays } from '../formatters';

export interface CalendarGridProps {
  year: number;
  month: number; // 0-11
  events: CalendarEvent[];
  selectedDate?: string;
  dayClickDisabled?: boolean;
  onDayClick: (isoDate: string) => void;
  onEventClick: (event: CalendarEvent) => void;
}

function isoDate(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${String(year)}-${mm}-${dd}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function firstMondayOffset(year: number, month: number): number {
  // 0 = Monday ... 6 = Sunday, per ISO
  const dow = new Date(year, month, 1).getDay(); // 0=Sun
  return (dow + 6) % 7;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarGrid({
  year,
  month,
  events,
  selectedDate,
  dayClickDisabled = false,
  onDayClick,
  onEventClick,
}: CalendarGridProps) {
  const grid = useMemo(() => {
    const lead = firstMondayOffset(year, month);
    const total = daysInMonth(year, month);
    const cells: { iso: string; day: number; inMonth: boolean }[] = [];

    // Lead days (previous month)
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    const prevTotal = daysInMonth(prevYear, prevMonth);
    for (let i = lead - 1; i >= 0; i--) {
      const d = prevTotal - i;
      cells.push({ iso: isoDate(prevYear, prevMonth, d), day: d, inMonth: false });
    }
    for (let d = 1; d <= total; d++) {
      cells.push({ iso: isoDate(year, month, d), day: d, inMonth: true });
    }
    const trailing = (7 - (cells.length % 7)) % 7;
    const nextMonth = month === 11 ? 0 : month + 1;
    const nextYear = month === 11 ? year + 1 : year;
    for (let d = 1; d <= trailing; d++) {
      cells.push({ iso: isoDate(nextYear, nextMonth, d), day: d, inMonth: false });
    }
    return cells;
  }, [year, month]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const evt of events) {
      for (let date = evt.start_date; date <= evt.end_date; date = addDateDays(date, 1)) {
        const arr = map.get(date) ?? [];
        arr.push(evt);
        map.set(date, arr);
      }
    }
    return map;
  }, [events]);

  return (
    <div className="grid grid-cols-7 gap-1 rounded-md border p-2 text-sm">
      {WEEKDAY_LABELS.map((w) => (
        <div key={w} className="py-1 text-center text-xs font-medium opacity-70">
          {w}
        </div>
      ))}
      {grid.map((cell) => {
        const dayEvents = eventsByDay.get(cell.iso) ?? [];
        return (
          <div
            key={cell.iso}
            className={`flex min-h-[5rem] flex-col items-stretch gap-1 rounded-md border p-1 hover:border-current ${
              cell.iso === selectedDate ? 'border-petrol bg-petrol/5' : 'border-line'
            }`}
            data-in-month={cell.inMonth}
          >
            <button
              type="button"
              onClick={() => {
                onDayClick(cell.iso);
              }}
              disabled={dayClickDisabled}
              aria-current={cell.iso === selectedDate ? 'date' : undefined}
              className="w-full rounded-sm text-left disabled:cursor-not-allowed disabled:opacity-60"
              aria-label={`${cell.iso}, ${String(dayEvents.length)} event${dayEvents.length === 1 ? '' : 's'}`}
            >
              <span className={cell.inMonth ? 'text-xs font-medium' : 'text-xs opacity-40'}>
                {cell.day}
              </span>
            </button>
            {dayEvents.slice(0, 3).map((evt) => (
              <button
                key={`${evt.id}-${cell.iso}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEventClick(evt);
                }}
                className="truncate rounded-sm border-l-2 px-1 py-0.5 text-left text-[11px]"
                data-visibility={evt.visibility}
                title={`${evt.event_type_label}: ${evt.title}`}
                aria-label={`Open ${evt.event_type_label}: ${evt.title} on ${cell.iso}`}
              >
                {evt.title}
              </button>
            ))}
            {dayEvents.length > 3 ? (
              <span className="text-[10px] opacity-60">+{dayEvents.length - 3} more</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}