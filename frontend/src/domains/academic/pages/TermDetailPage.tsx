import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader, Button, StampBadge, Skeleton, EmptyState, ErrorState, Separator, RuledRule, useToast } from '@/foundation/design';
import { ActionButton } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import { useTerm, useSetCurrentTerm, useTermReadiness } from '../hooks';
import { TermCloseDialog } from '../components/TermCloseDialog';
import { TermReopenDialog } from '../components/TermReopenDialog';
import { ReadinessCheckList } from '../components/ReadinessCheckList';
import { TERM_EDITING_WINDOW_LABELS } from '../constants';
import { formatAcademicDateRange } from '../formatters';
import type { ReadinessPhase } from '../types';

function ReadinessPanel({
  phase,
  query,
}: {
  phase: ReadinessPhase;
  query: ReturnType<typeof useTermReadiness>;
}) {
  const heading = phase === 'open' ? 'Open readiness' : 'Close readiness';
  const purpose =
    phase === 'open'
      ? 'Checks that must pass before this term can be set current.'
      : 'Checks that must pass before this term can be closed.';
  const { data, error, isLoading, refetch } = query;

  return (
    <section
      aria-labelledby={`${phase}-readiness-heading`}
      className="rounded-md border border-line bg-paper-raised p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${phase}-readiness-heading`} className="text-h4 font-display text-ink">
            {heading}
          </h2>
          <p className="mt-1 text-caption text-ink-muted">{purpose}</p>
        </div>
        {data ? (
          <StampBadge tone={data.all_blocking_pass ? 'success' : 'warning'}>
            {data.all_blocking_pass ? 'ready' : 'action needed'}
          </StampBadge>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-state-danger/30 bg-state-danger/5 p-3"
        >
          <p className="min-w-0 flex-1 text-caption text-ink">
            Could not refresh readiness: {error.message}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void refetch();
            }}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : data ? (
        <>
          <p className="mb-3 text-caption text-ink-muted">
            {data.checks.filter((check) => check.ok).length} of {data.checks.length} checks passed
          </p>
          <ReadinessCheckList checks={data.checks} />
        </>
      ) : (
        <p role="status" className="rounded-sm border border-dashed border-line px-4 py-5 text-center text-small text-ink-muted">
          No readiness results are available yet.
        </p>
      )}
    </section>
  );
}

export default function TermDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data, isLoading, error, refetch } = useTerm(id);
  const setCurrent = useSetCurrentTerm();
  const openReadiness = useTermReadiness(id, 'open');
  const closeReadiness = useTermReadiness(id, 'close');
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load this term"
          message={error.message}
          onRetry={() => { void refetch(); }}
        />
      </PageWrapper>
    );
  }
  if (!data) {
    return (
      <PageWrapper>
        <EmptyState title="Term not found" />
      </PageWrapper>
    );
  }

  const isClosed = !!data.closed_at;
  const isLocked = !!data.year_locked_at;

  return (
    <PageWrapper>
      <PageHeader
        title={data.name}
        subtitle={`${data.year_name} · ${formatAcademicDateRange(data.start_date, data.end_date)}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Academic', to: '/academic' },
          { label: 'Years', to: '/academic/years' },
          { label: data.year_name, to: `/academic/years/${data.year_id}` },
          { label: data.name },
        ]}
        actions={
          <>
            {!data.is_current && !isClosed ? (
              <ActionButton
                permission="academic.term.manage"
                deniedFallback={null}
                loadingFallback={null}
                variant="secondary"
                size="md"
                onClick={() => {
                    setCurrent.mutate(data.id, {
                      onSuccess: () => {
                        toast.success('Current term set', data.name);
                        void refetch();
                      },
                      onError: (err) => {
                        toast.error('Cannot set current', err.message);
                      },
                    });
                }}
              >
                Set current
              </ActionButton>
            ) : null}
            {isClosed ? (
              <ActionButton
                permission="academic.term.close"
                deniedFallback={null}
                loadingFallback={null}
                variant="secondary"
                size="md"
                onClick={() => {
                    setReopenOpen(true);
                }}
              >
                  Reopen
              </ActionButton>
            ) : (
              <ActionButton
                permission="academic.term.close"
                deniedFallback={null}
                loadingFallback={null}
                variant="primary"
                size="md"
                onClick={() => {
                    setCloseOpen(true);
                }}
              >
                  Close term
              </ActionButton>
            )}
          </>
        }
      />

      <DetailLayout
        main={
          <>
            <ReadinessPanel phase="open" query={openReadiness} />
            <ReadinessPanel phase="close" query={closeReadiness} />

            <DetailSlots entity="term" entityId={data.id} entityData={data} />
          </>
        }
        sidebar={
          <section className="bg-paper-raised border border-line rounded-md p-4">
            <dl className="flex flex-col gap-3 text-small">
              <div className="flex items-center justify-between">
                <dt className="text-caption text-ink-muted">Status</dt>
                <dd className="flex gap-1">
                  {data.is_current ? <StampBadge tone="success">current</StampBadge> : null}
                  {isClosed ? <StampBadge tone="warning">closed</StampBadge> : null}
                  {isLocked ? <StampBadge tone="danger">year locked</StampBadge> : null}
                  {!data.is_current && !isClosed && !isLocked ? <span className="text-caption text-ink-muted">—</span> : null}
                </dd>
              </div>
              <Separator />
              <div>
                <dt className="text-caption text-ink-muted">Editing window</dt>
                <dd className="text-small text-ink mt-1">
                  {TERM_EDITING_WINDOW_LABELS[data.editing_window]}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Sequence</dt>
                <dd className="text-small text-ink tabular-nums mt-1">Term {data.sequence}</dd>
              </div>
              {data.closed_at ? (
                <div>
                  <dt className="text-caption text-ink-muted">Closed</dt>
                  <dd className="text-small text-ink mt-1">
                    {new Date(data.closed_at).toLocaleString()}
                  </dd>
                </div>
              ) : null}
              {data.reopened_at ? (
                <div>
                  <dt className="text-caption text-ink-muted">Reopened</dt>
                  <dd className="text-small text-ink mt-1">
                    {new Date(data.reopened_at).toLocaleString()}
                  </dd>
                </div>
              ) : null}
            </dl>
            <RuledRule className="my-3" />
            <Link to={`/academic/years/${data.year_id}`} className="text-caption text-petrol hover:underline">
              View {data.year_name}
            </Link>
          </section>
        }
      />

      <TermCloseDialog
        open={closeOpen}
        onClose={() => {
          setCloseOpen(false);
        }}
        termId={data.id}
        termName={data.name}
        onClosed={() => {
          setCloseOpen(false);
          void refetch();
        }}
      />
      <TermReopenDialog
        open={reopenOpen}
        onClose={() => {
          setReopenOpen(false);
        }}
        termId={data.id}
        termName={data.name}
        onReopened={() => {
          setReopenOpen(false);
          void refetch();
        }}
      />
    </PageWrapper>
  );
}