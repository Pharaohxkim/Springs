// term details -> selected term
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Can } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import {
  useTerm,
  useSetCurrentTerm,
  useTermReadiness,
} from '../hooks';
import { TermCloseDialog } from '../components/TermCloseDialog';
import { TermReopenDialog } from '../components/TermReopenDialog';
import { ReadinessCheckList } from '../components/ReadinessCheckList';
import { TERM_EDITING_WINDOW_LABELS } from '../constants';

export default function TermDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useTerm(id);
  const setCurrent = useSetCurrentTerm();
  const openReadiness = useTermReadiness(id, 'open');
  const closeReadiness = useTermReadiness(id, 'close');
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [setCurrentError, setSetCurrentError] = useState<string | null>(null);

  if (isLoading) return <div className="p-6 text-sm opacity-70">Loading…</div>;
  if (error || !data) return <div className="p-6 text-sm">Term not found.</div>;

  const isClosed = !!data.closed_at;
  const isLocked = !!data.year_locked_at;

  const handleSetCurrent = async () => {
    setSetCurrentError(null);
    try {
      await setCurrent.mutateAsync(data.id);
      refetch();
    } catch (err) {
      setSetCurrentError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs opacity-70">
            <Link to={`/academic/years/${data.year_id}`} className="underline">
              {data.year_name}
            </Link>
          </div>
          <h1 className="text-xl font-semibold">{data.name}</h1>
          <div className="mt-1 text-sm opacity-70">
            {data.start_date} – {data.end_date}
          </div>
          <div className="mt-1 text-xs">
            {data.is_current ? 'Current term' : 'Not current'}
            {isClosed ? ' · closed' : ''}
            {isLocked ? ' · year locked' : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Can permission="academic.term.manage">
            {!data.is_current && !isClosed ? (
              <button
                type="button"
                onClick={handleSetCurrent}
                className="rounded-md border px-3 py-1.5 text-sm"
              >
                Set current
              </button>
            ) : null}
          </Can>
          <Can permission="academic.term.close">
            {isClosed ? (
              <button
                type="button"
                onClick={() => setReopenOpen(true)}
                className="rounded-md border px-3 py-1.5 text-sm"
              >
                Reopen
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCloseOpen(true)}
                className="rounded-md border px-3 py-1.5 text-sm"
              >
                Close term
              </button>
            )}
          </Can>
        </div>
      </header>

      {setCurrentError ? (
        <div className="rounded-md border p-3 text-sm">
          <strong className="font-medium">Cannot set current:</strong> {setCurrentError}
        </div>
      ) : null}

      <section className="rounded-md border p-4 text-sm">
        <div className="text-xs opacity-70">Editing window</div>
        <div className="mt-1 font-medium">
          {TERM_EDITING_WINDOW_LABELS[data.editing_window] ?? data.editing_window}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Open readiness</h2>
        {openReadiness.isLoading ? (
          <p className="text-sm opacity-70">Checking…</p>
        ) : openReadiness.data ? (
          <ReadinessCheckList checks={openReadiness.data.checks} />
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Close readiness</h2>
        {closeReadiness.isLoading ? (
          <p className="text-sm opacity-70">Checking…</p>
        ) : closeReadiness.data ? (
          <ReadinessCheckList checks={closeReadiness.data.checks} />
        ) : null}
      </section>

      <DetailSlots entity="term" entityId={data.id} entityData={data} />

      <TermCloseDialog
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        termId={data.id}
        termName={data.name}
        onClosed={() => {
          setCloseOpen(false);
          refetch();
        }}
      />
      <TermReopenDialog
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        termId={data.id}
        termName={data.name}
        onReopened={() => {
          setReopenOpen(false);
          refetch();
        }}
      />
    </div>
  );
}