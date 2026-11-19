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
            onChange={(e) => setReason(e.target.value)}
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
            onClick={handleClose}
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
      </div>
    </Dialog>
  );
}