import { useState } from 'react';
import { Warning, CheckCircle, CalendarBlank } from '@phosphor-icons/react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { usePublishSnapshot } from '../hooks';
import type { SnapshotReadiness } from '../types';

export interface PublishSnapshotDrawerProps {
  open: boolean;
  onClose: () => void;
  termId: string;
  termName: string;
  readiness: SnapshotReadiness | undefined;
  onPublished?: () => void;
}

export function PublishSnapshotDrawer({
  open,
  onClose,
  termId,
  termName,
  readiness,
  onPublished,
}: PublishSnapshotDrawerProps) {
  const toast = useToast();
  const publish = usePublishSnapshot();
  const [confirming, setConfirming] = useState(false);

  const canPublish =
    !!readiness &&
    readiness.has_registers &&
    readiness.submitted_registers > 0;

  const nextVersion = readiness?.next_version_number ?? 1;

  const run = () => {
    publish.mutate(termId, {
      onSuccess: (res) => {
        toast.success(
          `Snapshot v${res.version_number} published`,
          `${res.student_count} student${res.student_count === 1 ? '' : 's'} snapshotted`,
        );
        setConfirming(false);
        onPublished?.();
        onClose();
      },
      onError: (err) => {
        toast.error('Publish failed', err.message);
        setConfirming(false);
      },
    });
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={`Publish term snapshot`}
      description={termName}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={!canPublish}
            loading={publish.isPending}
            onClick={() => (confirming ? run() : setConfirming(true))}
          >
            {publish.isPending
              ? 'Publishing…'
              : confirming
                ? `Confirm v${nextVersion}`
                : `Publish v${nextVersion}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {!canPublish ? (
          <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-3 flex items-start gap-2 text-small">
            <Warning size={16} weight="fill" className="text-state-danger shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-ink">Not ready to publish</div>
              <p className="text-caption text-ink-muted mt-0.5">
                {readiness?.has_registers === false
                  ? 'No registers exist for this term yet.'
                  : 'No submitted registers exist. Submit at least one register first.'}
              </p>
            </div>
          </div>
        ) : !readiness?.all_submitted ? (
          <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 flex items-start gap-2 text-small">
            <Warning size={16} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-ink">
                {readiness?.total_registers - readiness?.submitted_registers} register(s) not yet submitted
              </div>
              <p className="text-caption text-ink-muted mt-0.5">
                Only submitted registers count toward the snapshot. You can publish now
                and re-publish later when all registers are in.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-md bg-state-ok/5 border border-state-ok/30 p-3 flex items-start gap-2 text-small">
            <CheckCircle size={16} weight="fill" className="text-state-ok shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-ink">All {readiness?.total_registers} registers submitted</div>
              <p className="text-caption text-ink-muted mt-0.5">
                Publishing will snapshot all students with attendance records in this term.
              </p>
            </div>
          </div>
        )}

        {readiness ? (
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Registers" value={readiness.total_registers} />
            <Stat label="Submitted" value={readiness.submitted_registers} tone="success" />
            <Stat
              label="Pending"
              value={readiness.total_registers - readiness.submitted_registers}
              tone={readiness.total_registers - readiness.submitted_registers > 0 ? 'warn' : 'neutral'}
            />
          </div>
        ) : null}

        {readiness?.current_version ? (
          <>
            <Separator />
            <div className="text-small text-ink">
              <strong className="font-medium">Current version:</strong> v
              {readiness.current_version} ({readiness.current_version_student_count}{' '}
              students)
            </div>
            <p className="text-caption text-ink-muted">
              Publishing creates v{nextVersion}. The previous version stays available in the
              history — historical snapshots are never altered.
            </p>
          </>
        ) : (
          <p className="text-caption text-ink-muted">
            This is the first snapshot for this term. Version {nextVersion} will be created.
          </p>
        )}

        {confirming ? (
          <div className="rounded-md border border-petrol/40 bg-petrol/5 p-3 text-small text-ink">
            Click <strong className="font-medium">Confirm v{nextVersion}</strong> again to publish.
          </div>
        ) : null}
      </div>
    </FormDrawer>
  );
}

function Stat({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: number;
  tone?: 'neutral' | 'success' | 'warn';
}) {
  const cls =
    tone === 'success' ? 'text-state-ok' :
    tone === 'warn' ? 'text-state-warn' :
    'text-ink';
  return (
    <div className="rounded-md border border-line bg-paper p-2 text-center">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
        {label}
      </div>
      <div className={`text-h3 font-display tabular-nums ${cls}`}>{value}</div>
    </div>
  );
}