import { useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useReopenExam } from '../hooks';

export interface ReopenDrawerProps {
  open: boolean;
  onClose: () => void;
  examId: string;
  examName: string;
  onReopened: () => void;
}

export function ReopenDrawer({ open, onClose, examId, examName, onReopened }: ReopenDrawerProps) {
  const toast = useToast();
  const reopen = useReopenExam();
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 10;

  const run = () => {
    reopen.mutate(
      { examId, reason: reason.trim() },
      {
        onSuccess: (res) => {
          toast.success('Exam reopened', `${res.marks_freed} marks returned to editable`);
          onReopened();
          onClose();
        },
        onError: (err) => toast.error('Reopen failed', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={`Reopen ${examName}`}
      description="Returns the exam to entry_open. Published versions remain in history."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            size="md"
            disabled={!valid}
            loading={reopen.isPending}
            onClick={run}
          >
            Reopen exam
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 flex items-start gap-2 text-small">
          <Warning size={16} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
          <span>
            <strong className="font-medium text-ink">Reopening:</strong>
            <ul className="list-disc list-inside text-caption text-ink-muted mt-1 space-y-0.5">
              <li>Marks revert to editable</li>
              <li>Markers are notified</li>
              <li>Report cards for the previous version remain</li>
              <li>Re-publishing creates a new version</li>
            </ul>
          </span>
        </div>

        <Separator />

        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Reason (≥ 10 chars)
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="e.g. Parent correction request for a specific mark"
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
          />
        </div>
      </div>
    </FormDrawer>
  );
}