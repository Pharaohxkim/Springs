import { Warning } from '@phosphor-icons/react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useSubmitSubject } from '../../hooks';
import type { EntryData } from '../../types';

export interface SubmitConfirmDrawerProps {
  open: boolean;
  onClose: () => void;
  data: EntryData;
  onSubmitted: () => void;
}

export function SubmitConfirmDrawer({
  open,
  onClose,
  data,
  onSubmitted,
}: SubmitConfirmDrawerProps) {
  const toast = useToast();
  const submit = useSubmitSubject();

  const run = () => {
    submit.mutate(
      { examId: data.exam.id, streamId: data.stream.id, subjectId: data.subject.id },
      {
        onSuccess: () => {
          toast.success('Submitted for review', `${data.stream.name} · ${data.subject.name}`);
          onSubmitted();
          onClose();
        },
        onError: (err) => toast.error('Could not submit', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={`Submit ${data.subject.name}`}
      description={`${data.stream.name} · ${data.exam.name}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="md" loading={submit.isPending} onClick={run}>
            Submit for review
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-state-info/5 border border-state-info/30 p-3 text-small flex items-start gap-2">
          <Warning size={16} weight="bold" className="text-state-info shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-ink">Submitting locks this entry</div>
            <p className="text-caption text-ink-muted mt-1">
              Marks are frozen until the reviewer returns them or the window reopens.
              All {data.stats.total} students have marks or are marked absent.
            </p>
          </div>
        </div>

        <Separator />

        <dl className="grid grid-cols-2 gap-3 text-small">
          <div>
            <dt className="text-caption text-ink-muted">Entered</dt>
            <dd className="text-ink tabular-nums font-medium">{data.stats.entered}</dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">Absent</dt>
            <dd className="text-ink tabular-nums font-medium">{data.stats.absent}</dd>
          </div>
          {data.stats.mean != null ? (
            <>
              <div>
                <dt className="text-caption text-ink-muted">Mean</dt>
                <dd className="text-ink tabular-nums">{data.stats.mean}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Range</dt>
                <dd className="text-ink tabular-nums">{data.stats.low}–{data.stats.high}</dd>
              </div>
            </>
          ) : null}
        </dl>
      </div>
    </FormDrawer>
  );
}