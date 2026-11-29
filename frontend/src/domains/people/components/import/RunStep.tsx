import { Link } from 'react-router-dom';
import { ArrowRight, DownloadSimple, CheckCircle, XCircle } from '@phosphor-icons/react';
import { Button, Separator } from '@/foundation/design';
import { downloadErrorReport, type ImportBatch } from '../../hooks/import';

export interface RunStepProps {
  batch: ImportBatch | undefined;
  isCommitting: boolean;
  commitError: Error | null;
  onReset: () => void;
}

export function RunStep({ batch, isCommitting, commitError, onReset }: RunStepProps) {
  if (isCommitting && !batch) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4">
        <div className="h-10 w-10 rounded-full border-2 border-petrol border-t-transparent animate-spin" />
        <p className="text-small text-ink-muted">Uploading…</p>
      </div>
    );
  }

  if (commitError) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-4">
          <strong className="text-small font-medium text-ink block mb-1">Import failed to start</strong>
          <p className="text-caption text-ink-muted">{commitError.message}</p>
        </div>
        <div className="flex justify-end">
          <Button variant="secondary" size="md" onClick={onReset}>
            Start over
          </Button>
        </div>
      </div>
    );
  }

  if (!batch) return null;

  const total = batch.rows_total || batch.rows_committed + batch.rows_failed || 0;
  const processed = batch.rows_committed + batch.rows_failed;
  const pct = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
  const isDone = ['committed', 'failed', 'discarded'].includes(batch.status);
  const isFailed = batch.status === 'failed';

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-small font-medium text-ink">
            {isDone ? 'Import complete' : 'Importing…'}
          </span>
          <span className="text-caption tabular-nums text-ink-muted">
            {processed} / {total || '?'}
          </span>
        </div>
        <div className="h-2 w-full rounded-pill bg-paper-sunk overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              isFailed ? 'bg-state-danger' : isDone ? 'bg-state-ok' : 'bg-petrol'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {isDone ? (
        <>
          <Separator />
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-md bg-paper-raised border border-line p-4">
              <div className="flex items-center gap-1.5 text-caption text-ink-muted mb-1">
                <CheckCircle size={14} weight="fill" className="text-state-ok" />
                Imported
              </div>
              <div className="text-h2 font-display tabular-nums text-state-ok">
                {batch.rows_committed}
              </div>
            </div>
            <div className="rounded-md bg-paper-raised border border-line p-4">
              <div className="flex items-center gap-1.5 text-caption text-ink-muted mb-1">
                <XCircle size={14} weight="fill" className="text-state-danger" />
                Failed
              </div>
              <div className="text-h2 font-display tabular-nums text-state-danger">
                {batch.rows_failed}
              </div>
            </div>
          </div>

          {batch.rows_failed > 0 && batch.errors ? (
            <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3">
              <p className="text-caption text-ink-muted mb-2">
                {batch.rows_failed} row{batch.rows_failed === 1 ? '' : 's'} could not be imported.
                Download the error report and fix the affected rows.
              </p>
              <Button variant="secondary" size="sm" onClick={() => downloadErrorReport(batch)}>
                <DownloadSimple size={14} weight="bold" />
                Download error report
              </Button>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 flex-wrap">
            <Button variant="secondary" size="md" onClick={onReset}>
              Import another
            </Button>
            <Link to="/people/students">
              <Button variant="primary" size="md">
                View students
                <ArrowRight size={16} weight="bold" />
              </Button>
            </Link>
          </div>
        </>
      ) : (
        <p className="text-caption text-ink-muted">
          The import runs in the background. You can leave this page and return later — the batch appears in your import history.
        </p>
      )}
    </div>
  );
}