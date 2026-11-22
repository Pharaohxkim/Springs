import { useEffect, useState } from 'react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { STUDENT_STATUSES, STATUS_LABELS, EXIT_STATUSES } from '../constants';
import { useChangeStudentStatus } from '../hooks';
import type { StudentStatus } from '../types';

export interface ChangeStatusDrawerProps {
  open: boolean;
  onClose: () => void;
  students: Array<{ id: string; name: string; status?: StudentStatus }>;
  onDone?: () => void;
}

type Phase = 'form' | 'running' | 'done';

interface StatusResult {
  id: string;
  name: string;
  ok: boolean;
  error?: string;
}

export function ChangeStatusDrawer({
  open,
  onClose,
  students,
  onDone,
}: ChangeStatusDrawerProps) {
  const toast = useToast();
  const change = useChangeStudentStatus();
  const [phase, setPhase] = useState<Phase>('form');
  const [newStatus, setNewStatus] = useState<StudentStatus>('active');
  const [effectiveDate, setEffectiveDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [reason, setReason] = useState('');
  const [results, setResults] = useState<StatusResult[]>([]);

  useEffect(() => {
    if (!open) {
      setPhase('form');
      setNewStatus('active');
      setEffectiveDate(new Date().toISOString().slice(0, 10));
      setReason('');
      setResults([]);
    }
  }, [open]);

  const isBulk = students.length > 1;
  const isExitTransition = EXIT_STATUSES.includes(newStatus);
  const hasExitStudents = students.some((s) => s.status && EXIT_STATUSES.includes(s.status));

  const run = async () => {
    if (reason.trim().length < 3) {
      toast.error('Reason required', 'Enter at least 3 characters.');
      return;
    }
    setPhase('running');
    const out: StatusResult[] = [];
    for (const s of students) {
      try {
        await change.mutateAsync({
          studentId: s.id,
          newStatus,
          effectiveDate,
          reason,
        });
        out.push({ id: s.id, name: s.name, ok: true });
      } catch (err) {
        out.push({ id: s.id, name: s.name, ok: false, error: (err as Error).message });
      }
    }
    setResults(out);
    setPhase('done');
    const failures = out.filter((r) => !r.ok).length;
    if (failures === 0) {
      toast.success(
        isBulk ? `${students.length} students updated` : 'Status changed',
        STATUS_LABELS[newStatus],
      );
    } else {
      toast.error(
        `${failures} of ${students.length} failed`,
        'See details in the drawer.',
      );
    }
    onDone?.();
  };

  return (
    <FormDrawer
      open={open}
      onClose={phase === 'running' ? () => {} : onClose}
      title={isBulk ? `Change status (${students.length} students)` : 'Change status'}
      description="Closing a student closes their stream history and clears their current stream."
      footer={
        phase === 'form' ? (
          <>
            <Button variant="secondary" size="md" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={run}>
              {isBulk ? `Change ${students.length} students` : 'Change status'}
            </Button>
          </>
        ) : phase === 'done' ? (
          <Button variant="primary" size="md" onClick={onClose}>
            Done
          </Button>
        ) : (
          <Button variant="secondary" size="md" disabled>
            Working…
          </Button>
        )
      }
    >
      {phase === 'form' ? (
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              New status
            </label>
            <div className="flex flex-wrap gap-2">
              {STUDENT_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNewStatus(s)}
                  className={`rounded-md border px-3 py-1.5 text-small transition-colors duration-fast press ${
                    newStatus === s
                      ? 'border-petrol bg-petrol/10 text-ink font-medium'
                      : 'border-line text-ink-muted hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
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
              placeholder={isExitTransition
                ? 'e.g. Transferred to another school, parent relocated'
                : 'e.g. Disciplinary suspension ends'}
              className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
            />
          </div>

          <Separator />

          <div className="rounded-md bg-paper-sunk p-3 text-caption text-ink-muted">
            <strong className="text-ink font-medium block mb-1">Preview</strong>
            {isBulk ? (
              <p>
                {students.length} students will move to <strong className="text-ink">{STATUS_LABELS[newStatus]}</strong> on{' '}
                <span className="tabular-nums">{effectiveDate}</span>.
              </p>
            ) : (
              <p>
                <strong className="text-ink">{students[0]?.name}</strong> will move to{' '}
                <strong className="text-ink">{STATUS_LABELS[newStatus]}</strong> on{' '}
                <span className="tabular-nums">{effectiveDate}</span>.
              </p>
            )}
            {isExitTransition ? (
              <p className="mt-2 text-state-danger">
                Exit statuses close the current stream enrolment and clear the current stream. The student will move to Alumni.
              </p>
            ) : hasExitStudents ? (
              <p className="mt-2 text-state-warn">
                Some selected students are already exited. Reactivating will not automatically re-assign a stream.
              </p>
            ) : null}
          </div>
        </div>
      ) : phase === 'running' ? (
        <p className="text-small text-ink-muted">Applying changes…</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-small text-ink">
            <strong className="tabular-nums text-state-ok">
              {results.filter((r) => r.ok).length}
            </strong>{' '}
            succeeded,{' '}
            <strong className="tabular-nums text-state-danger">
              {results.filter((r) => !r.ok).length}
            </strong>{' '}
            failed.
          </p>
          <ul className="flex flex-col gap-1">
            {results.map((r) => (
              <li
                key={r.id}
                className={`text-caption px-2 py-1 rounded ${
                  r.ok ? 'text-ink' : 'text-state-danger bg-state-danger/5'
                }`}
              >
                {r.ok ? '✓' : '✗'} {r.name}
                {r.error ? ` — ${r.error}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </FormDrawer>
  );
}