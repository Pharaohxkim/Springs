import { useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { usePublishTimetable } from '../../hooks';
import type { PublishResult } from '../../types';

export interface PublishDrawerProps {
  open: boolean;
  onClose: () => void;
  streamId: string;
  streamName: string;
  nextVersionNumber: number;
  blockingCount: number;
  warningCount: number;
  slotCount: number;
  onPublished?: (result: PublishResult) => void;
}

export function PublishDrawer({
  open,
  onClose,
  streamId,
  streamName,
  nextVersionNumber,
  blockingCount,
  warningCount,
  slotCount,
  onPublished,
}: PublishDrawerProps) {
  const toast = useToast();
  const publish = usePublishTimetable();
  const [notes, setNotes] = useState('');

  const canPublish = blockingCount === 0 && slotCount > 0;

  const run = () => {
    publish.mutate(
      { streamId, notes: notes.trim() || null },
      {
        onSuccess: (result) => {
          toast.success(
            `Published v${result.version_number}`,
            `${streamName} · ${result.slot_count} slots live`,
          );
          onPublished?.(result);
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
      title={`Publish ${streamName}`}
      description={`Creates version ${nextVersionNumber}. Students and guardians will see it immediately.`}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={publish.isPending}
            disabled={!canPublish}
            onClick={run}
          >
            Publish v{nextVersionNumber}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {blockingCount > 0 ? (
          <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-3 text-small flex items-start gap-2">
            <Warning size={14} weight="fill" className="text-state-danger shrink-0 mt-0.5" />
            <span className="text-ink">
              <strong className="font-medium">{blockingCount} blocking conflict{blockingCount === 1 ? '' : 's'}</strong> must be resolved before publishing.
            </span>
          </div>
        ) : warningCount > 0 ? (
          <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 text-small flex items-start gap-2">
            <Warning size={14} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
            <span className="text-ink">
              <strong className="font-medium">{warningCount} warning{warningCount === 1 ? '' : 's'}</strong> — publishing with warnings is allowed. Review the warnings panel first.
            </span>
          </div>
        ) : null}

        <div className="rounded-md border border-line bg-paper-sunk/40 p-3 text-small">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Slots to publish</span>
            <span className="text-ink font-medium tabular-nums">{slotCount}</span>
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-ink-muted">Version</span>
            <span className="text-ink font-medium tabular-nums">v{nextVersionNumber}</span>
          </div>
        </div>

        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="e.g. Term 1 schedule, final version after rebalancing"
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
          />
        </div>

        <Separator />

        <p className="text-caption text-ink-muted">
          Publishing freezes the current draft. Subsequent changes to allocations
          will not alter this version — amend and republish to create a new one.
        </p>
      </div>
    </FormDrawer>
  );
}