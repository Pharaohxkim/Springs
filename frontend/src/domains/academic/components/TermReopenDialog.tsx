// reopening a term dialog - admins only
import { useState } from 'react';
import { Dialog } from './Dialog';
import { useReopenTerm } from '../hooks';

export interface TermReopenDialogProps {
  open: boolean;
  onClose: () => void;
  termId: string;
  termName: string;
  onReopened?: () => void;
}

export function TermReopenDialog({
  open,
  onClose,
  termId,
  termName,
  onReopened,
}: TermReopenDialogProps) {
  const reopen = useReopenTerm();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleReopen = async () => {
    setError(null);
    if (reason.trim().length < 10) {
      setError('Reason is required (at least 10 characters).');
      return;
    }
    try {
      await reopen.mutateAsync({ termId, reason: reason.trim() });
      onClose();
      onReopened?.();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Reopen ${termName}`}
      description="Reopening unlocks downstream operations. Notifies administrators."
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Reason (required, ≥ 10 characters)</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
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
            onClick={handleReopen}
            disabled={reopen.isPending}
            className="rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            {reopen.isPending ? 'Reopening…' : 'Reopen term'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}