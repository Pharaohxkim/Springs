import { useState } from 'react';
import { ArrowRight, Warning, GraduationCap, ArrowsLeftRight } from '@phosphor-icons/react';
import { Button, Avatar } from '@/foundation/design';
import type { PromotionPlanRow } from '../../types';

export interface ReviewStepProps {
  rows: PromotionPlanRow[];
  onBack: () => void;
  onExecute: () => void;
  isExecuting: boolean;
}

export function ReviewStep({ rows, onBack, onExecute, isExecuting }: ReviewStepProps) {
  const [confirmText, setConfirmText] = useState('');

  const promoted = rows.filter((r) => r.action === 'promote' || r.action === 'repeat').length;
  const graduated = rows.filter((r) => r.action === 'graduate').length;
  const requireConfirm = rows.length > 0;
  const confirmed = confirmText.trim().toUpperCase() === 'PROMOTE';

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-paper-raised border border-line rounded-md p-4">
          <div className="flex items-center gap-1.5 text-caption text-ink-muted mb-1">
            <ArrowsLeftRight size={14} weight="bold" />
            Moving to a new stream
          </div>
          <div className="text-h2 font-display text-ink tabular-nums">{promoted}</div>
        </div>
        <div className="bg-paper-raised border border-line rounded-md p-4">
          <div className="flex items-center gap-1.5 text-caption text-ink-muted mb-1">
            <GraduationCap size={14} weight="bold" />
            Graduating
          </div>
          <div className="text-h2 font-display text-ink tabular-nums">{graduated}</div>
        </div>
      </div>

      <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk text-left">
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Student
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                From
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                To
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={r.student_name} seed={r.student_id} src={r.photo_url} size={32} />
                    <div className="min-w-0">
                      <div className="text-small text-ink truncate">{r.student_name}</div>
                      <div className="text-caption text-ink-muted tabular-nums">
                        {r.admission_number}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-caption text-ink-muted">
                  {r.from_stream_name ?? '—'}
                </td>
                <td className="px-4 py-2.5 text-caption">
                  {r.action === 'graduate' ? (
                    <span className="text-brass-ink font-medium">Graduates</span>
                  ) : (
                    <span className="text-ink">{r.to_stream_name}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {requireConfirm ? (
        <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-4 flex items-start gap-3">
          <Warning size={18} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong className="text-small font-medium text-ink block">
              This will move {rows.length} student{rows.length === 1 ? '' : 's'}
            </strong>
            <p className="text-caption text-ink-muted mt-1">
              Stream history is closed for the source year and reopened in the target year.
              Graduates are removed from the current stream and moved to Alumni. This cannot
              be undone automatically — corrections require manual intervention.
            </p>
            <div className="mt-3">
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Type PROMOTE to confirm
              </label>
              <input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="PROMOTE"
                className="h-9 w-full sm:w-48 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono uppercase"
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex justify-between gap-2">
        <Button variant="secondary" size="md" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="destructive"
          size="md"
          onClick={onExecute}
          disabled={requireConfirm && !confirmed}
          loading={isExecuting}
        >
          Execute promotion
          <ArrowRight size={16} weight="bold" />
        </Button>
      </div>
    </div>
  );
}