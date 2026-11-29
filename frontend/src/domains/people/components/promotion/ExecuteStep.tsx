import { Link } from 'react-router-dom';
import { CheckCircle, XCircle, ArrowRight, Warning } from '@phosphor-icons/react';
import { Button, Separator } from '@/foundation/design';
import type { PromotionExecuteResult } from '../../types';

export interface ExecuteStepProps {
  result: PromotionExecuteResult | null;
  error: Error | null;
  onReset: () => void;
  onRetryFailed: () => void;
}

export function ExecuteStep({ result, error, onReset, onRetryFailed }: ExecuteStepProps) {
  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-4">
          <strong className="text-small font-medium text-ink block mb-1">Execution failed</strong>
          <p className="text-caption text-ink-muted">{error.message}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="md" onClick={onReset}>
            Start over
          </Button>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4">
        <div className="h-10 w-10 rounded-full border-2 border-petrol border-t-transparent animate-spin" />
        <p className="text-small text-ink-muted">Executing promotion…</p>
        <p className="text-caption text-ink-muted">
          This may take up to 60 seconds for large batches.
        </p>
      </div>
    );
  }

  const hasFailures = result.failed.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-md bg-paper-raised border border-line p-4">
          <div className="flex items-center gap-1.5 text-caption text-ink-muted mb-1">
            <CheckCircle size={14} weight="fill" className="text-state-ok" />
            Executed
          </div>
          <div className="text-h2 font-display tabular-nums text-state-ok">
            {result.executed}
          </div>
        </div>
        <div className="rounded-md bg-paper-raised border border-line p-4">
          <div className="flex items-center gap-1.5 text-caption text-ink-muted mb-1">
            <XCircle size={14} weight="fill" className="text-state-danger" />
            Failed
          </div>
          <div className="text-h2 font-display tabular-nums text-state-danger">
            {result.failed.length}
          </div>
        </div>
      </div>

      {hasFailures ? (
        <>
          <Separator />
          <div>
            <strong className="text-small font-medium text-ink mb-2 block">
              Failed rows
            </strong>
            <ul className="flex flex-col gap-1">
              {result.failed.map((f, i) => (
                <li
                  key={`${f.student_id}-${i}`}
                  className="text-caption px-2 py-1 rounded bg-state-danger/5 text-state-danger flex items-start gap-2"
                >
                  <Warning size={12} weight="bold" className="mt-0.5 shrink-0" />
                  <span className="font-mono text-caption">{f.student_id.slice(0, 8)}</span>
                  <span>— {f.error}</span>
                </li>
              ))}
            </ul>
            <p className="text-caption text-ink-muted mt-2">
              Failed rows remain in the plan and can be retried. Fix the underlying issue
              (missing streams, drift, etc.) and re-execute.
            </p>
          </div>
        </>
      ) : null}

      <div className="flex justify-end gap-2 flex-wrap">
        <Button variant="secondary" size="md" onClick={onReset}>
          Done
        </Button>
        {hasFailures ? (
          <Button variant="primary" size="md" onClick={onRetryFailed}>
            Retry failed rows
          </Button>
        ) : (
          <Link to="/people/students">
            <Button variant="primary" size="md">
              View students
              <ArrowRight size={16} weight="bold" />
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}