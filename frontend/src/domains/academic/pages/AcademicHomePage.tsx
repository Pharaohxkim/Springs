import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRightIcon,
  CalendarDotsIcon,
  CalendarIcon,
  GraduationCapIcon,
  ListBulletsIcon,
  StackIcon,
} from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { ErrorState, PageHeader, RuledRule, Skeleton, StampBadge } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { formatAcademicDateRange } from '../formatters';
import { useCurrentAcademicContext, useYears, useStreams, useGrades } from '../hooks';

export default function AcademicHomePage() {
  const nav = useNavigate();
  const queryClient = useQueryClient();
  const current = useCurrentAcademicContext();
  const years = useYears();
  const streams = useStreams({ year_id: current.year?.id ?? null, active: true });
  const grades = useGrades();

  useKeyboardShortcuts({
    n: () => {
      nav('/academic/years');
    },
    s: () => {
      nav('/academic/streams');
    },
    c: () => {
      nav('/academic/calendar');
    },
  });

  const setupSteps = [
    { done: !!current.year, label: 'Create an academic year', link: '/academic/years' },
    {
      done: !!current.term,
      label: 'Set the current term',
      link: current.year ? `/academic/years/${current.year.id}` : '/academic/years',
    },
    { done: (streams.data?.length ?? 0) > 0, label: 'Create streams', link: '/academic/streams' },
  ];
  const hasDataError = !!(current.error ?? years.error ?? streams.error ?? grades.error);
  const dashboardLoading = current.isLoading || years.isLoading || streams.isLoading || grades.isLoading;
  const needsSetup = !dashboardLoading && !hasDataError && setupSteps.some((s) => !s.done);

  const stats = [
    {
      label: 'Academic years',
      value: years.data?.length ?? 0,
      description: 'Manage school years',
      unavailable: !!years.error,
      icon: CalendarIcon,
      link: '/academic/years',
    },
    {
      label: 'Active streams',
      value: streams.data?.length ?? 0,
      description: 'In the current year',
      unavailable: !!streams.error,
      icon: StackIcon,
      link: '/academic/streams',
    },
    {
      label: 'Active grades',
      value: (grades.data ?? []).filter((g) => g.is_active).length,
      description: 'In the grade ladder',
      unavailable: !!grades.error,
      icon: GraduationCapIcon,
      link: '/academic/grades',
    },
  ];

  return (
    <PageWrapper>
      <PageHeader
        title="Academic"
        subtitle="Years, terms, streams, and the calendar that frame the school year."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Academic' }]}
      />

      {hasDataError ? (
        <ErrorState
          title="Some academic data could not be loaded"
          message="Counts below may be unavailable. Retry the request or check your connection."
          onRetry={() => { void queryClient.invalidateQueries({ queryKey: ['academic'] }); }}
        />
      ) : null}

      {current.year || current.term ? (
        <section
          aria-labelledby="current-academic-heading"
          className="mb-8 rounded-md border border-line bg-paper-raised p-4 shadow-elev1 sm:p-5"
        >
          <div className="mb-4">
            <p className="text-micro font-medium uppercase tracking-[0.08em] text-ink-muted">
              School context
            </p>
            <h2 id="current-academic-heading" className="mt-1 font-display text-h3 text-ink">
              Current academic frame
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {current.year ? (
              <Link
                to={`/academic/years/${current.year.id}`}
                className="group flex min-h-24 min-w-0 items-center gap-3 rounded-md border border-line bg-paper p-4 transition-colors duration-fast hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-paper-sunk text-petrol">
                  <CalendarIcon size={20} weight="bold" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-caption text-ink-muted">Academic year</span>
                  <span className="mt-0.5 block truncate text-body font-semibold text-ink">
                    {current.year.name}
                  </span>
                  <span className="mt-1 block text-caption tabular-nums text-ink-muted">
                    {formatAcademicDateRange(current.year.start_date, current.year.end_date)}
                  </span>
                </span>
                <ArrowRightIcon
                  size={16}
                  weight="bold"
                  className="shrink-0 text-ink-muted transition-transform duration-fast group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </Link>
            ) : (
              <Link
                to="/academic/years"
                className="flex min-h-24 items-center justify-between gap-3 rounded-md border border-dashed border-line-strong bg-paper p-4 text-small text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span>No current academic year set. Choose a year to continue.</span>
                <ArrowRightIcon size={16} weight="bold" className="shrink-0" />
              </Link>
            )}

            {current.term ? (
              <Link
                to={`/academic/terms/${current.term.id}`}
                className="group flex min-h-24 min-w-0 items-center gap-3 rounded-md border border-line bg-paper p-4 transition-colors duration-fast hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-paper-sunk text-petrol">
                  <CalendarDotsIcon size={20} weight="bold" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-caption text-ink-muted">Current term</span>
                  <span className="mt-0.5 block truncate text-body font-semibold text-ink">
                    {current.term.name}
                  </span>
                  <span className="mt-1 block text-caption tabular-nums text-ink-muted">
                    {formatAcademicDateRange(current.term.start_date, current.term.end_date)}
                  </span>
                </span>
                <StampBadge tone={current.term.closed_at ? 'warning' : 'success'}>
                  {current.term.closed_at ? 'closed' : 'current'}
                </StampBadge>
              </Link>
            ) : (
              <Link
                to={current.year ? `/academic/years/${current.year.id}` : '/academic/years'}
                className="flex min-h-24 items-center justify-between gap-3 rounded-md border border-dashed border-line-strong bg-paper p-4 text-small text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span>
                  <span className="block font-medium">No current term set</span>
                  <span className="mt-1 block text-caption text-ink-muted">
                    Choose a term in the current year.
                  </span>
                </span>
                <ArrowRightIcon size={16} weight="bold" className="shrink-0" />
              </Link>
            )}
          </div>
        </section>
      ) : null}

      {needsSetup ? (
        <section className="bg-paper-raised border border-line rounded-md p-6 mb-8">
          <h2 className="text-h4 font-display text-ink mb-1">Getting started</h2>
          <p className="text-caption text-ink-muted mb-4">
            Three steps to a working academic frame. Each unlocks the next.
          </p>
          <ol className="flex flex-col gap-2">
            {setupSteps.map((step, i) => (
              <li key={step.label}>
                <Link
                  to={step.link}
                  className="flex items-center gap-3 rounded-md border border-line bg-paper px-4 py-3 hover:bg-paper-sunk transition-colors duration-fast press"
                >
                  <span
                    className={`inline-flex items-center justify-center h-6 w-6 rounded-pill text-caption font-medium ${step.done ? 'bg-state-ok text-ink-inverse' : 'bg-paper-sunk text-ink-muted'}`}
                  >
                    {step.done ? '✓' : String(i + 1)}
                  </span>
                  <span
                    className={`text-small ${step.done ? 'text-ink-muted line-through' : 'text-ink font-medium'}`}
                  >
                    {step.label}
                  </span>
                  <ArrowRightIcon size={14} className="ml-auto text-ink-muted" weight="bold" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-label="Academic structure" className="mb-8">
        <h2 className="mb-3 text-h4 font-display text-ink">Academic structure</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <Link
                key={s.label}
                to={s.link}
                className="group flex min-w-0 flex-col gap-2 rounded-md border border-line bg-paper-raised p-4 transition-colors duration-fast press hover:bg-paper-sunk sm:gap-3 sm:p-5"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    {s.label}
                  </span>
                  <Icon size={16} className="text-ink-muted" />
                </div>
                {dashboardLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : s.unavailable ? (
                  <div
                    className="text-h2 font-display text-ink-muted"
                    aria-label={`${s.label} unavailable`}
                  >
                    —
                  </div>
                ) : (
                  <div className="text-h2 font-display text-ink tabular-nums">{s.value}</div>
                )}
                <span className="text-caption text-ink-muted">{s.description}</span>
                <ArrowRightIcon
                  size={14}
                  className="self-end text-ink-muted transition-transform duration-fast group-hover:translate-x-0.5 motion-reduce:transition-none"
                  weight="bold"
                />
              </Link>
            );
          })}
        </div>
      </section>

      <Can permission="academic.calendar.read">
        <section aria-labelledby="academic-tools-heading" className="mb-8">
          <h2 id="academic-tools-heading" className="mb-3 text-h4 font-display text-ink">
            Planning tools
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <Link
              to="/academic/calendar"
              className="group flex min-h-24 items-center gap-3 rounded-md border border-line bg-paper-raised p-4 transition-colors duration-fast press hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-paper-sunk text-petrol">
                <CalendarDotsIcon size={20} weight="bold" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-small font-semibold text-ink">School calendar</span>
                <span className="mt-1 block text-caption text-ink-muted">
                  Review key dates, events, and school days.
                </span>
              </span>
              <ArrowRightIcon
                size={16}
                weight="bold"
                className="shrink-0 text-ink-muted transition-transform duration-fast group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </Link>
            <Link
              to="/academic/event-types"
              className="group flex min-h-24 items-center gap-3 rounded-md border border-line bg-paper-raised p-4 transition-colors duration-fast press hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-paper-sunk text-petrol">
                <ListBulletsIcon size={20} weight="bold" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-small font-semibold text-ink">Event types</span>
                <span className="mt-1 block text-caption text-ink-muted">
                  Manage the categories used by calendar events.
                </span>
              </span>
              <ArrowRightIcon
                size={16}
                weight="bold"
                className="shrink-0 text-ink-muted transition-transform duration-fast group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </Link>
          </div>
        </section>
      </Can>

      <RuledRule className="mb-4" />
      <p className="text-caption text-ink-muted">
        Shortcuts: <kbd className="rounded-sm border border-line px-1 font-mono">n</kbd> years ·{' '}
        <kbd className="rounded-sm border border-line px-1 font-mono">s</kbd> streams ·{' '}
        <kbd className="rounded-sm border border-line px-1 font-mono">c</kbd> calendar
      </p>
    </PageWrapper>
  );
}