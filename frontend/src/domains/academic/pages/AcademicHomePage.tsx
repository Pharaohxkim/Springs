import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, GraduationCap, Stack } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { ErrorState, PageHeader, RuledRule, Skeleton } from '@/foundation/design';
import { PageWrapper, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useCurrentAcademicContext, useYears, useStreams, useGrades } from '../hooks';
import { CurrentStateIndicator } from '../components/Badges';

export default function AcademicHomePage() {
  const nav = useNavigate();
  const queryClient = useQueryClient();
  const current = useCurrentAcademicContext();
  const years = useYears();
  const streams = useStreams({ year_id: current.year?.id ?? null, active: true });
  const grades = useGrades();

  useKeyboardShortcuts({
    n: () => nav('/academic/years'),
    s: () => nav('/academic/streams'),
    c: () => nav('/academic/calendar'),
  });

  const setupSteps = [
    { done: !!current.year, label: 'Create an academic year', link: '/academic/years' },
    { done: !!current.term, label: 'Set the current term', link: current.year ? `/academic/years/${current.year.id}` : '/academic/years' },
    { done: (streams.data?.length ?? 0) > 0, label: 'Create streams', link: '/academic/streams' },
  ];
  const hasDataError = !!(current.error || years.error || streams.error || grades.error);
  const dashboardLoading = current.isLoading || years.isLoading || streams.isLoading || grades.isLoading;
  const needsSetup = !dashboardLoading && !hasDataError && setupSteps.some((s) => !s.done);

  const stats = [
    { label: 'Years', value: years.data?.length ?? 0, unavailable: !!years.error, icon: Calendar, link: '/academic/years' },
    { label: 'Active streams', value: streams.data?.length ?? 0, unavailable: !!streams.error, icon: Stack, link: '/academic/streams' },
    { label: 'Grades active', value: (grades.data ?? []).filter((g) => g.is_active).length, unavailable: !!grades.error, icon: GraduationCap, link: '/academic/grades' },
  ];

  return (
    <PageWrapper>
      <PageHeader
        title="Academic"
        subtitle="Years, terms, streams, and the calendar that frame the school year."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Academic' }]}
        actions={
          current.year && current.term ? (
            <div className="text-caption text-ink-muted">
              <CurrentStateIndicator context={{ year: current.year, term: current.term }} />
            </div>
          ) : null
        }
      />

      {hasDataError ? (
        <ErrorState
          title="Some academic data could not be loaded"
          message="Counts below may be unavailable. Retry the request or check your connection."
          onRetry={() => { void queryClient.invalidateQueries({ queryKey: ['academic'] }); }}
        />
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
                    {step.done ? '✓' : i + 1}
                  </span>
                  <span className={`text-small ${step.done ? 'text-ink-muted line-through' : 'text-ink font-medium'}`}>
                    {step.label}
                  </span>
                  <ArrowRight size={14} className="ml-auto text-ink-muted" weight="bold" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.label}
              to={s.link}
              className="bg-paper-raised border border-line rounded-md p-5 hover:bg-paper-sunk transition-colors duration-fast press"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">{s.label}</span>
                <Icon size={16} className="text-ink-muted" />
              </div>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : s.unavailable ? (
                <div className="text-h2 font-display text-ink-muted" aria-label={`${s.label} unavailable`}>—</div>
              ) : (
                <div className="text-h2 font-display text-ink tabular-nums">{s.value}</div>
              )}
            </Link>
          );
        })}
      </div>

      <RuledRule className="mb-4" />
      <p className="text-caption text-ink-muted">
        Shortcuts: <kbd className="rounded-sm border border-line px-1 font-mono">n</kbd> years ·{' '}
        <kbd className="rounded-sm border border-line px-1 font-mono">s</kbd> streams ·{' '}
        <kbd className="rounded-sm border border-line px-1 font-mono">c</kbd> calendar
      </p>
    </PageWrapper>
  );
}