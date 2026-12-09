import { useState } from 'react';
import { Warning, CheckCircle } from '@phosphor-icons/react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { usePublishExam } from '../hooks';

export interface PublishDrawerProps {
  open: boolean;
  onClose: () => void;
  examId: string;
  examName: string;
  submittedCount: number;
  reviewedCount: number;
  onPublished: () => void;
}

export function PublishDrawer({
  open,
  onClose,
  examId,
  examName,
  submittedCount,
  reviewedCount,
  onPublished,
}: PublishDrawerProps) {
  const toast = useToast();
  const publish = usePublishExam();
  const [confirmText, setConfirmText] = useState('');
  const [notes, setNotes] = useState('');

  const canPublish = submittedCount === 0 && reviewedCount > 0;
  const confirmed = confirmText.trim().toLowerCase() === examName.trim().toLowerCase();

  const run = () => {
    publish.mutate(
      { examId, notes: notes.trim() || null },
      {
        onSuccess: (res) => {
          toast.success(
            `Published v${res.version_number}`,
            `${res.streams_snapshotted} classes snapshotted · ${res.report_cards_created} report cards created`,
          );
          onPublished();
          onClose();
        },
        onError: (err) => toast.error('Publish failed', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={`Publish ${examName}`}
      description="Freezes all marks, generates snapshots and report cards, and makes results visible."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            size="md"
            disabled={!canPublish || !confirmed}
            loading={publish.isPending}
            onClick={run}
          >
            Publish exam
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {!canPublish ? (
          <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-3 flex items-start gap-2 text-small">
            <Warning size={16} weight="fill" className="text-state-danger shrink-0 mt-0.5" />
            <span>
              <strong className="font-medium text-ink">
                {submittedCount > 0 ? `${submittedCount} still awaiting review` : 'No reviewed submissions'}
              </strong>
              <p className="text-caption text-ink-muted mt-1">
                All submissions must be reviewed before publishing.
              </p>
            </span>
          </div>
        ) : (
          <div className="rounded-md bg-state-ok/5 border border-state-ok/30 p-3 flex items-start gap-2 text-small">
            <CheckCircle size={16} weight="fill" className="text-state-ok shrink-0 mt-0.5" />
            <span>
              <strong className="font-medium text-ink">Ready to publish</strong>
              <p className="text-caption text-ink-muted mt-1">
                {reviewedCount} submission{reviewedCount === 1 ? '' : 's'} reviewed.
              </p>
            </span>
          </div>
        )}

        <div className="rounded-md border border-line bg-paper-sunk/40 p-3 text-caption text-ink-muted">
          <strong className="text-ink font-medium block mb-2">This action will:</strong>
          <ul className="list-disc list-inside space-y-1">
            <li>Freeze all marks as an immutable version</li>
            <li>Compute per-student ranks, means, and grades</li>
            <li>Build per-class snapshots for reporting and analytics</li>
            <li>Generate report card records with verification codes</li>
            <li>Notify teachers and administrators</li>
            <li>Make results visible to students and guardians</li>
          </ul>
        </div>

        <Separator />

        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Type the exam name to confirm:
          </label>
          <div className="text-caption text-ink mb-1">{examName}</div>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Exam name"
            className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
          />
        </div>

        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="e.g. Final term results after corrections"
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
          />
        </div>
      </div>
    </FormDrawer>
  );
}