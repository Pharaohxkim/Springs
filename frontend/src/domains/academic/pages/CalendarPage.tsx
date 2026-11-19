// Caleder page for the events, dates and school days
import { useMemo, useState } from 'react';
import { Can } from '@/foundation/permissions';
import { useYears, useCurrentAcademicContext, useCalendarEvents } from '../hooks';
import { CalendarGrid } from '../components/CalendarGrid';
import { CalendarEventDialog } from '../components/CalendarEventDialog';
import { SchoolDayOverrideDialog } from '../components/SchoolDayOverrideDialog';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useIsDesktop } from '../hooks/useMediaQuery';
import type { CalendarEvent } from '../types';

function monthRange(year: number, month: number): { from: string; to: string } {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(first), to: iso(last) };
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function CalendarPage() {
  const isDesktop = useIsDesktop();
  const current = useCurrentAcademicContext();
  const years = useYears();

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDefaultDate, setDialogDefaultDate] = useState<string | undefined>();
  const [dialogExisting, setDialogExisting] = useState<CalendarEvent | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideDate, setOverrideDate] = useState<string>('');

  const yearForEvents = current.year?.id ?? years.data?.[0]?.id ?? '';
  const range = useMemo(() => monthRange(viewYear, viewMonth), [viewYear, viewMonth]);
  const events = useCalendarEvents({
    year_id: yearForEvents,
    from_date: range.from,
    to_date: range.to,
  });

  const yearLocked = !!years.data?.find((y) => y.id === yearForEvents)?.locked_at;

  const goPrev = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };
  const goNext = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };
  const goToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  useKeyboardShortcuts({
    n: () => { setDialogExisting(null); setDialogDefaultDate(undefined); setDialogOpen(true); },
    t: goToday,
    ArrowLeft: goPrev,
    ArrowRight: goNext,
  });

  const openNewOnDate = (iso: string) => {
    setDialogExisting(null);
    setDialogDefaultDate(iso);
    setDialogOpen(true);
  };

  const openExisting = (evt: CalendarEvent) => {
    setDialogExisting(evt);
    setDialogDefaultDate(undefined);
    setDialogOpen(true);
  };

  const openOverride = (iso: string) => {
    setOverrideDate(iso);
    setOverrideOpen(true);
  };

  if (!yearForEvents) {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <h1 className="text-xl font-semibold">Calendar</h1>
        <p className="mt-2 text-sm opacity-70">
          Create an academic year first.
        </p>
      </div>
    );
  }

  const sortedEvents = (events.data ?? []).slice().sort((a, b) => a.start_date.localeCompare(b.start_date));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={goPrev} className="rounded-md border px-2 py-1 text-sm">
            ←
          </button>
          <h1 className="text-xl font-semibold">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h1>
          <button type="button" onClick={goNext} className="rounded-md border px-2 py-1 text-sm">
            →
          </button>
          <button type="button" onClick={goToday} className="rounded-md border px-2 py-1 text-xs">
            Today <span className="opacity-60">(t)</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Can permission="academic.calendar.manage">
            <button
              type="button"
              onClick={() => { setDialogExisting(null); setDialogDefaultDate(undefined); setDialogOpen(true); }}
              className="rounded-md border px-3 py-1.5 text-sm font-medium"
            >
              New event <span className="opacity-60">(n)</span>
            </button>
          </Can>
        </div>
      </header>

      {events.isLoading ? <p className="text-sm opacity-70">Loading…</p> : null}
      {events.error ? <p className="text-sm">Failed to load calendar.</p> : null}

      {isDesktop ? (
        <CalendarGrid
          year={viewYear}
          month={viewMonth}
          events={events.data ?? []}
          onDayClick={(iso) => {
            if (!yearLocked) openNewOnDate(iso);
          }}
          onEventClick={openExisting}
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {sortedEvents.map((evt) => (
            <li key={evt.id}>
              <button
                type="button"
                onClick={() => openExisting(evt)}
                className="flex w-full flex-col items-stretch gap-1 rounded-md border p-3 text-left text-sm"
              >
                <div className="text-xs opacity-70">{evt.start_date} – {evt.end_date}</div>
                <div className="font-medium">{evt.title}</div>
                <div className="text-xs opacity-70">{evt.event_type_label}{evt.all_day ? '' : ` · ${evt.start_time ?? ''}–${evt.end_time ?? ''}`}</div>
              </button>
            </li>
          ))}
          {sortedEvents.length === 0 ? (
            <li className="rounded-md border p-6 text-center opacity-70">No events this month.</li>
          ) : null}
        </ul>
      )}

      <Can permission="academic.calendar.manage">
        <button
          type="button"
          onClick={() => openOverride(new Date().toISOString().slice(0, 10))}
          className="self-start rounded-md border px-3 py-1.5 text-xs"
        >
          School day override…
        </button>
      </Can>

      <CalendarEventDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        yearId={yearForEvents}
        yearLocked={yearLocked}
        defaultDate={dialogDefaultDate}
        existing={dialogExisting}
      />

      <SchoolDayOverrideDialog
        open={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        date={overrideDate}
        existing={null}
      />
    </div>
  );
}