import { useEffect, useMemo, useState } from 'react';
import { Button, Select, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useGrades, useStreams, useYears, useCurrentAcademicContext } from '@/domains/academic';
import { useBulkTransferStudents, useTransferStudent } from '../hooks';
import type { BulkTransferResult } from '../types';

export interface TransferDrawerProps {
  open: boolean;
  onClose: () => void;
  students: Array<{ id: string; name: string; current_stream_id?: string | null }>;
  onDone?: () => void;
}

type Phase = 'form' | 'running' | 'done';

export function TransferDrawer({ open, onClose, students, onDone }: TransferDrawerProps) {
  const toast = useToast();
  const current = useCurrentAcademicContext();
  const years = useYears();
  const grades = useGrades();

  const [phase, setPhase] = useState<Phase>('form');
  const [toGradeId, setToGradeId] = useState('');
  const [toStreamId, setToStreamId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<BulkTransferResult | null>(null);
  const [singleError, setSingleError] = useState<string | null>(null);

  const yearId = current.year?.id ?? years.data?.[0]?.id ?? '';
  const streams = useStreams({
    year_id: yearId || null,
    grade_id: toGradeId || null,
    active: true,
  });

  const transferOne = useTransferStudent();
  const transferBulk = useBulkTransferStudents();
  const singleStudent = students.length === 1 ? students[0] : undefined;

  useEffect(() => {
    if (!open) {
      setPhase('form');
      setToGradeId('');
      setToStreamId('');
      setEffectiveDate(new Date().toISOString().slice(0, 10));
      setReason('');
      setResult(null);
      setSingleError(null);
    }
  }, [open]);

  const isBulk = students.length > 1;
  const gradeOptions = useMemo(
    () => [
      { value: '', label: 'Choose grade…' },
      ...(grades.data ?? [])
        .filter((g) => g.is_active)
        .map((g) => ({
          value: g.id,
          label: g.name,
        })),
    ],
    [grades.data],
  );
  const streamOptions = useMemo(
    () => [
      { value: '', label: 'Choose stream…' },
      ...(streams.data ?? []).map((s) => ({
        value: s.id,
        label: `${s.name}${s.class_teacher_name ? ` · ${s.class_teacher_name}` : ''}`,
      })),
    ],
    [streams.data],
  );

  const targetStream = (streams.data ?? []).find((s) => s.id === toStreamId);
  const allSameStream = students.every(
    (s) => s.current_stream_id && s.current_stream_id === students[0]?.current_stream_id,
  );
  const currentStreamLabel =
    allSameStream && students[0]?.current_stream_id ? 'same stream' : 'different streams';

  const run = async () => {
    if (!toStreamId) {
      toast.error('Choose a stream', 'Target stream is required.');
      return;
    }
    if (reason.trim().length < 3) {
      toast.error('Reason required', 'Enter at least 3 characters.');
      return;
    }
    if (!isBulk && !singleStudent) {
      toast.error('No student selected', 'Select a student before starting the transfer.');
      return;
    }

    setPhase('running');
    setSingleError(null);
    if (isBulk) {
      try {
        const res = await transferBulk.mutateAsync({
          studentIds: students.map((s) => s.id),
          toStreamId,
          effectiveDate,
          reason,
        });
        setResult(res);
        setPhase('done');
        if (res.failed.length === 0) {
          toast.success(`${res.succeeded.length} students transferred`, targetStream?.name ?? '');
        } else {
          toast.error(
            `${res.failed.length} of ${students.length} failed`,
            'See details in the drawer.',
          );
        }
        onDone?.();
      } catch (err) {
        setSingleError(err instanceof Error ? err.message : 'The transfer could not be completed.');
        setPhase('form');
      }
    } else {
      if (!singleStudent) {
        setPhase('form');
        return;
      }

      try {
        await transferOne.mutateAsync({
          studentId: singleStudent.id,
          toStreamId,
          effectiveDate,
          reason,
        });
        toast.success('Transferred', targetStream?.name ?? '');
        setResult({
          succeeded: [{ id: singleStudent.id, name: singleStudent.name }],
          failed: [],
        });
        setPhase('done');
        onDone?.();
      } catch (err) {
        setSingleError(err instanceof Error ? err.message : 'The transfer could not be completed.');
        setPhase('form');
      }
    }
  };

  return (
    <FormDrawer
      open={open}
      onClose={phase === 'running' ? () => {} : onClose}
      title={isBulk ? `Transfer ${students.length} students` : 'Transfer student'}
      description="Moving a student closes the current stream history row and opens a new one on the effective date."
      footer={
        phase === 'form' ? (
          <>
            <Button variant="secondary" size="md" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={run}
              disabled={!toStreamId || reason.trim().length < 3}
            >
              {isBulk ? `Transfer ${students.length} students` : 'Transfer'}
            </Button>
          </>
        ) : phase === 'done' ? (
          <Button variant="primary" size="md" onClick={onClose}>
            Done
          </Button>
        ) : (
          <Button variant="secondary" size="md" disabled>
            Transferring…
          </Button>
        )
      }
    >
      {phase === 'form' ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-md bg-paper-sunk p-3 text-small text-ink">
            <strong className="font-medium">
              Moving {students.length} student{students.length === 1 ? '' : 's'}
            </strong>
            <p className="text-caption text-ink-muted mt-1">
              From {currentStreamLabel} to the target stream below.
            </p>
          </div>

          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Target grade
            </label>
            <Select
              value={toGradeId}
              onValueChange={(v) => {
                setToGradeId(v);
                setToStreamId('');
              }}
              options={gradeOptions}
            />
          </div>

          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Target stream
            </label>
            <Select value={toStreamId} onValueChange={setToStreamId} options={streamOptions} />
            {streams.isLoading ? (
              <p className="text-caption text-ink-muted mt-1">Loading streams…</p>
            ) : null}
          </div>

          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Effective date
            </label>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>

          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Reason
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="e.g. Capacity rebalancing for Term 2"
              className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
            />
          </div>

          <Separator />

          <div className="rounded-md bg-petrol/5 border border-petrol/20 p-3 text-caption text-ink">
            <strong className="text-ink font-medium block mb-1">Confirm transfer</strong>
            {singleStudent ? (
              <p>
                <strong>{singleStudent.name}</strong> will move to{' '}
                <strong>{targetStream?.name ?? '— (choose a stream)'}</strong> on{' '}
                <span className="tabular-nums">{effectiveDate}</span>.
              </p>
            ) : (
              <p>
                {students.length} students will move to{' '}
                <strong>{targetStream?.name ?? '— (choose a stream)'}</strong> on{' '}
                <span className="tabular-nums">{effectiveDate}</span>.
              </p>
            )}
            <p className="mt-1 text-ink-muted">
              Current stream history closes the day before. The new history row starts on the
              effective date.
            </p>
          </div>

          {singleError ? <p className="text-small text-state-danger">{singleError}</p> : null}
        </div>
      ) : phase === 'running' ? (
        <p className="text-small text-ink-muted">Transferring…</p>
      ) : result ? (
        <div className="flex flex-col gap-3">
          <p className="text-small text-ink">
            <strong className="text-state-ok tabular-nums">{result.succeeded.length}</strong>{' '}
            succeeded,{' '}
            <strong className="text-state-danger tabular-nums">{result.failed.length}</strong>{' '}
            failed.
          </p>
          {result.succeeded.length > 0 ? (
            <div>
              <p className="text-caption text-ink-muted mb-1">Succeeded</p>
              <ul className="flex flex-col gap-0.5">
                {result.succeeded.map((r) => (
                  <li key={r.id} className="text-caption px-2 py-1 rounded text-ink">
                    ✓ {r.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.failed.length > 0 ? (
            <div>
              <p className="text-caption text-ink-muted mb-1">Failed</p>
              <ul className="flex flex-col gap-0.5">
                {result.failed.map((r) => (
                  <li
                    key={r.id}
                    className="text-caption px-2 py-1 rounded text-state-danger bg-state-danger/5"
                  >
                    ✗ {r.name} — {r.error}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </FormDrawer>
  );
}
