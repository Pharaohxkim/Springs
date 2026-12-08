import { useEffect, useState } from 'react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useTransitionExam, useExamReadiness } from '../hooks';
import { ReadinessCheckList } from './ReadinessCheckList';

export interface StateTransitionDrawerProps {
  open: boolean;
  onClose: () => void;
  examId: string;
  examName: string;
  toStatus: string;
  label: string;
  requiresReason?: boolean;
  requiresReadiness?: 'close' | 'open';
  onDone?: () => void;
}

export function StateTransitionDrawer({
  open,
  onClose,
  examId,
  examName,
  toStatus,
  label,
  requiresReason,
  requiresReadiness,
  onDone,
}: StateTransitionDrawerProps) {
  const toast = useToast();
  const transition = useTransitionExam();
  const readiness = useExamReadiness(
    open && requiresReadiness ? examId : undefined,
    requiresReadiness ?? 'close',
  );
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) setReason('');
  }, [open]);

  const canProceed = (() => {
    if (requiresReason && reason.trim().length < 10) return false;
    if (requiresReadiness && readiness.data && !readiness.data.all_blocking_pass) return false;
    return true;
  })();

  const run = () => {
    transition.mutate(
      { examId, toStatus, reason: reason.trim() || null },
      {
        onSuccess: (res) => {
          toast.success(`Exam moved to ${toStatus.replace('_', ' ')}`, examName);
          if (res.seed) {
            toast.info('Data seeded', `${res.seed.streams_added} classes · ${res.seed.status_rows_added} subject rows`);
          }
          onDone?.();
          onClose();
        },
        onError: (err) => toast.error('Transition failed', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={label}
      description={`${examName} → ${toStatus.replace('_', ' ')}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={transition.isPending}
            disabled={!canProceed}
            onClick={run}
          >
            {label}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {requiresReadiness ? (
          <div>
            <h3 className="text-small font-medium text-ink mb-2">
              {requiresReadiness === 'close' ? 'Readiness to open entry' : 'Readiness to publish'}
            </h3>
            {readiness.isLoading ? (
              <p className="text-caption text-ink-muted">Running checks…</p>
            ) : readiness.data ? (
              <ReadinessCheckList checks={readiness.data.checks} />
            ) : null}
            {requiresReadiness === 'open' ? (
              <p className="text-caption text-ink-muted mt-2">
                Publishing freezes the exam as an immutable version. Report cards will generate.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-small text-ink-muted">
            {toStatus === 'cancelled'
              ? 'Cancellation preserves all data but marks the exam cycle ended without publishing.'
              : toStatus === 'scheduled'
                ? 'Scheduling seeds all classes and subjects for this exam. You can then assign markers.'
                : `Moving to ${toStatus.replace('_', ' ')}.`}
          </p>
        )}

        {requiresReason ? (
          <>
            <Separator />
            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Reason (required, ≥10 chars)
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder={toStatus === 'cancelled' ? 'e.g. Cancelled due to school closure' : 'e.g. Correcting late marks entry'}
                className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
              />
            </div>
          </>
        ) : null}
      </div>
    </FormDrawer>
  );
}