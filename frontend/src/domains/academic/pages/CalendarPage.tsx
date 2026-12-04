import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CaretLeftIcon, CaretRightIcon, PlusIcon, CalendarBlankIcon } from '@phosphor-icons/react';
import { PageHeader, Button, EmptyState, ErrorState, Skeleton, StampBadge } from '@/foundation/design';
import { ActionButton, Can, useCan } from '@/foundation/permissions';
import { PageWrapper, MobileFAB, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useCurrentAcademicContext, useYears, useCalendarEvents } from '../hooks';
import { CalendarGrid } from '../components/CalendarGrid';
import { CalendarEventDialog } from '../components/CalendarEventDialog';
import { SchoolDayOverrideDialog } from '../components/SchoolDayOverrideDialog';
import type { CalendarEvent } from '../types';
import { formatAcademicDate, formatLocalDateKey } from '../formatters';

function monthRange(y: number, m: number): { from: string; to: string } {
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  return { from: formatLocalDateKey(first), to: formatLocalDateKey(last) };
}

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

export default function CalendarPage() {
  const navigate = useNavigate();
  const current = useCurrentAcademicContext();
  const { allowed: canReadYears } = useCan('academic.year.read');
  const { allowed: canManageCalendar } = useCan('academic.calendar.manage');
  const years = useYears(canReadYears);
  const queryClient = useQueryClient();

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDefaultDate, setDialogDefaultDate] = useState<string | undefined>();
  const [dialogExisting, setDialogExisting] = useState<CalendarEvent | null>(null);
  const [overrideDate, setOverrideDate] = useState('');

  const yearId = current.year?.id ?? years.data?.[0]?.id ?? '';
  const range = useMemo(() => monthRange(viewYear, viewMonth), [viewYear, viewMonth]);
  const events = useCalendarEvents({ year_id: yearId, from_date: range.from, to_date: range.to });
  const yearLocked = !!years.data?.find((y) => y.id === yearId)?.locked_at;
  const dataError = current.error ?? (canReadYears ? years.error : null) ?? events.error;

  const goPrev = () => {
    setSelectedDate('');
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((year) => year - 1);
      return;
    }
    setViewMonth((month) => month - 1);
  };
  const goNext = () => {
    setSelectedDate('');
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((year) => year + 1);
      return;
    }
    setViewMonth((month) => month + 1);
  };
  const goToday = () => {
    const now = new Date();
    const today = formatLocalDateKey(now);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(today);
  };
  const goToDate = (date: string) => {
    if (!date) {
      setSelectedDate('');
      return;
    }
    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return;
    setSelectedDate(date);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
  };
  const openNewEvent = () => {
    if (!canManageCalendar) return;
    setDialogExisting(null);
    setDialogDefaultDate(selectedDate || undefined);
    setDialogOpen(true);
  };

  useKeyboardShortcuts({
    n: () => { if (canManageCalendar) openNewEvent(); },
    t: goToday,
    ArrowLeft: goPrev,
    ArrowRight: goNext,
  });

  if (current.isLoading || (canReadYears && years.isLoading)) {
    return (
      <PageWrapper>
        <PageHeader title="Calendar" subtitle="Loading the academic calendar…" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }

  if (dataError) {
    return (
      <PageWrapper>
        <PageHeader title="Calendar" />
        <ErrorState
          title="Couldn't load the academic calendar"
          message={dataError.message}
          onRetry={() => { void queryClient.invalidateQueries({ queryKey: ['academic'] }); }}
        />
      </PageWrapper>
    );
  }

  if (!yearId) {
    return (
      <PageWrapper>
        <PageHeader title="Calendar" subtitle="The school calendar starts with an academic year." />
        <EmptyState
          title="No academic year available"
          description="Create an academic year before adding calendar events."
          action={
            <ActionButton
              permission="academic.year.manage"
              deniedFallback={null}
              loadingFallback={null}
              variant="primary"
              size="md"
              onClick={() => {
                navigate('/academic/years');
              }}
            >
              Create academic year
            </ActionButton>
          }
        />
      </PageWrapper>
    );
  }

  if (events.isLoading) {
    return (
      <PageWrapper>
        <PageHeader title="Calendar" subtitle={`Events for ${current.year?.name ?? 'this year'}.`} />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }

  const sorted = (events.data ?? []).slice().sort((a, b) => a.start_date.localeCompare(b.start_date));
  const mobileEvents = selectedDate
    ? sorted.filter((event) => event.start_date <= selectedDate && event.end_date >= selectedDate)
    : sorted;

  return (
    <PageWrapper>
      <PageHeader
        title="Calendar"
        subtitle={`Events for ${current.year?.name ?? 'this year'}.`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          ...(canReadYears ? [{ label: 'Academic', to: '/academic' }] : [{ label: 'Academic' }]),
          { label: 'Calendar' },
        ]}
        actions={
          <ActionButton
            permission="academic.calendar.manage"
            deniedFallback={null}
            loadingFallback={null}
            variant="primary"
            size="md"
            disabled={yearLocked}
            onClick={openNewEvent}
          >
            <PlusIcon size={16} weight="bold" />
            New event
          </ActionButton>
        }
      />

      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous month"
            className="rounded-md border border-line p-2 text-ink-muted hover:bg-paper-sunk transition-colors duration-fast press"
          >
            <CaretLeftIcon size={16} weight="bold" />
          </button>
          <h2 className="text-h3 font-display text-ink tabular-nums min-w-[180px] text-center">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h2>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next month"
            className="rounded-md border border-line p-2 text-ink-muted hover:bg-paper-sunk transition-colors duration-fast press"
          >
            <CaretRightIcon size={16} weight="bold" />
          </button>
          <Button variant="ghost" size="sm" onClick={goToday}>Today</Button>
        </div>
        <label className="flex items-center gap-2 text-caption text-ink-muted">
          <span>Go to date</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(event) => {
              goToDate(event.target.value);
            }}
            className="h-10 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          />
        </label>
      </div>

      <div className="hidden md:block">
        <CalendarGrid
          year={viewYear}
          month={viewMonth}
          events={events.data ?? []}
          {...(selectedDate ? { selectedDate } : {})}
          dayClickDisabled={!canManageCalendar || yearLocked}
          onDayClick={(iso) => {
            goToDate(iso);
            setDialogExisting(null);
            setDialogDefaultDate(iso);
            setDialogOpen(true);
          }}
          onEventClick={(e) => {
            goToDate(e.start_date);
            setDialogExisting(e);
            setDialogDefaultDate(undefined);
            setDialogOpen(true);
          }}
        />
      </div>

      <ul className="md:hidden flex flex-col gap-2">
        {mobileEvents.map((evt) => (
          <li key={evt.id}>
            <button
              type="button"
              onClick={() => {
                goToDate(evt.start_date);
                setDialogExisting(evt);
                setDialogDefaultDate(undefined);
                setDialogOpen(true);
              }}
              className="w-full bg-paper-raised border border-line rounded-md p-4 text-left press"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-caption tabular-nums text-ink-muted">
                    {formatAcademicDate(evt.start_date)}
                    {evt.end_date !== evt.start_date ? ` – ${formatAcademicDate(evt.end_date)}` : ''}
                  </div>
                  <div className="text-body font-medium text-ink mt-1 truncate">{evt.title}</div>
                  <div className="text-caption text-ink-muted mt-1">{evt.event_type_label}</div>
                </div>
                <StampBadge tone={evt.visibility === 'admin' ? 'danger' : evt.visibility === 'staff' ? 'warning' : 'draft'}>
                  {evt.visibility}
                </StampBadge>
              </div>
            </button>
          </li>
        ))}
        {mobileEvents.length === 0 ? (
          <li className="bg-paper-raised border border-line rounded-md p-6 text-center text-caption text-ink-muted">
            {selectedDate
              ? `No events on ${formatAcademicDate(selectedDate)}.`
              : 'No events this month.'}
          </li>
        ) : null}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <ActionButton
          permission="academic.calendar.manage"
          deniedFallback={null}
          loadingFallback={null}
          variant="secondary"
          size="md"
          disabled={yearLocked}
          onClick={() => {
            setOverrideDate(formatLocalDateKey(new Date()));
          }}
        >
          <CalendarBlankIcon size={16} weight="bold" />
          School day override
        </ActionButton>
        <p className="text-caption text-ink-muted">
          Shortcuts: <kbd className="rounded-sm border border-line px-1 font-mono">n</kbd> new ·{' '}
          <kbd className="rounded-sm border border-line px-1 font-mono">←</kbd>{' '}
          <kbd className="rounded-sm border border-line px-1 font-mono">→</kbd> navigate ·{' '}
          <kbd className="rounded-sm border border-line px-1 font-mono">t</kbd> today
        </p>
      </div>

      {!yearLocked ? (
        <Can permission="academic.calendar.manage">
          <MobileFAB
            onClick={openNewEvent}
            icon={<PlusIcon size={22} weight="bold" />}
            label="New event"
          />
        </Can>
      ) : null}

      <CalendarEventDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
        }}
        yearId={yearId}
        yearLocked={yearLocked}
        {...(dialogDefaultDate ? { defaultDate: dialogDefaultDate } : {})}
        existing={dialogExisting}
      />

      <SchoolDayOverrideDialog
        open={!!overrideDate}
        onClose={() => {
          setOverrideDate('');
        }}
        date={overrideDate}
        existing={null}
      />
    </PageWrapper>
  );
}