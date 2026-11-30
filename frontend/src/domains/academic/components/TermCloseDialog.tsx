// closing a term
import { useState } from 'react';
import { Dialog } from './Dialog';
import { ReadinessCheckList } from './ReadinessCheckList';
import { useTermReadiness, useCloseTerm } from '../hooks';

export interface TermCloseDialogProps {
  open: boolean;
  onClose: () => void;
  termId: string;
  termName: string;
  onClosed?: () => void;
}

export function TermCloseDialog({ open, onClose, termId, termName, onClosed }: TermCloseDialogProps) {
  const readiness = useTermReadiness(open ? termId : undefined, 'close');
  const close = useCloseTerm();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canClose = !!readiness.data?.all_blocking_pass;

  const handleClose = async () => {
    setError(null);
    try {
      await close.mutateAsync({ termId, reason: reason.trim() || null });
      onClose();
      onClosed?.();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Close ${termName}`}
      description="Closing a term locks registers, marks, and downstream operations until reopened."
    >
      <div className="flex flex-col gap-4">
        {readiness.error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-state-danger/30 bg-state-danger/5 p-3"
          >
            <p className="min-w-0 flex-1 text-caption text-ink">
              Could not check close readiness: {readiness.error.message}
            </p>
            <button
              type="button"
              onClick={() => {
                void readiness.refetch();
              }}
              className="rounded-md border border-line bg-paper-raised px-3 py-2 text-caption font-medium text-ink hover:bg-paper-sunk"
            >
              Retry
            </button>
          </div>
        ) : null}

        {readiness.isLoading ? (
          <p className="text-sm opacity-70">Checking readiness…</p>
        ) : readiness.data ? (
          <>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Close readiness</h3>
              <ReadinessCheckList checks={readiness.data.checks} />
            </div>
          </>
        ) : null}

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Reason (optional)</span>
          <textarea
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
            }}
            rows={3}
            placeholder="e.g. Term completed normally"
            className="rounded-md border px-2 py-1.5"
          />
        </label>

        {error ? <p className="text-sm">{error}</p> : null}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border px-3 py-1.5 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              void handleClose();
            }}
            disabled={!canClose || close.isPending}
            className="rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50"
          >
            {close.isPending ? 'Closing…' : 'Close term'}
          </button>
        </div>
        {!canClose && readiness.data ? (
          <p className="text-xs opacity-70">
            Blocking checks must pass before the term can be closed.
          </p>
        ) : null}
        {readiness.error ? (
          <p className="text-caption text-state-danger">
            Resolve the readiness check before closing this term.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}