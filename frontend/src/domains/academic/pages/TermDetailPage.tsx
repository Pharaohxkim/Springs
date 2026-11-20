import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader, Button, StampBadge, Skeleton, EmptyState, ErrorState, Separator, RuledRule, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import { useTerm, useSetCurrentTerm, useTermReadiness } from '../hooks';
import { TermCloseDialog } from '../components/TermCloseDialog';
import { TermReopenDialog } from '../components/TermReopenDialog';
import { ReadinessCheckList } from '../components/ReadinessCheckList';
import { TERM_EDITING_WINDOW_LABELS } from '../constants';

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
        subtitle={`${data.year_name} · ${data.start_date} → ${data.end_date}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Academic', to: '/academic' },
          { label: 'Years', to: '/academic/years' },
          { label: data.year_name, to: `/academic/years/${data.year_id}` },
          { label: data.name },
        ]}
        actions={
          <>
            <Can permission="academic.term.manage">
              {!data.is_current && !isClosed ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() =>
                    setCurrent.mutate(data.id, {
                      onSuccess: () => { toast.success('Current term set', data.name); refetch(); },
                      onError: (err) => toast.error('Cannot set current', (err as Error).message),
                    })
                  }
                >
                  Set current
                </Button>
              ) : null}
            </Can>
            <Can permission="academic.term.close">
              {isClosed ? (
                <Button variant="secondary" size="md" onClick={() => setReopenOpen(true)}>
                  Reopen
                </Button>
              ) : (
                <Button variant="primary" size="md" onClick={() => setCloseOpen(true)}>
                  Close term
                </Button>
              )}
            </Can>
          </>
        }
      />

      <DetailLayout
        main={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-5">
              <h2 className="text-h4 font-display text-ink mb-3">Open readiness</h2>
              <p className="text-caption text-ink-muted mb-4">
                Checks that must pass before this term can be set current.
              </p>
              {openReadiness.isLoading ? <Skeleton className="h-32 w-full" /> :
               openReadiness.data ? <ReadinessCheckList checks={openReadiness.data.checks} /> : null}
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-5">
              <h2 className="text-h4 font-display text-ink mb-3">Close readiness</h2>
              <p className="text-caption text-ink-muted mb-4">
                Checks that must pass before this term can be closed.
              </p>
              {closeReadiness.isLoading ? <Skeleton className="h-32 w-full" /> :
               closeReadiness.data ? <ReadinessCheckList checks={closeReadiness.data.checks} /> : null}
            </section>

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
        onClose={() => setCloseOpen(false)}
        termId={data.id}
        termName={data.name}
        onClosed={() => { setCloseOpen(false); refetch(); }}
      />
      <TermReopenDialog
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        termId={data.id}
        termName={data.name}
        onReopened={() => { setReopenOpen(false); refetch(); }}
      />
    </PageWrapper>
  );
}