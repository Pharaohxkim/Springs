import { CheckCircle, Warning, LockKey } from '@phosphor-icons/react';
import { Button, Separator } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import type { AttendanceRegisterDetail } from '../types';

export interface RegisterSubmitDrawerProps {
  open: boolean;
  onClose: () => void;
  data: AttendanceRegisterDetail;
  submitting: boolean;
  onConfirm: () => void;
}

export function RegisterSubmitDrawer({
  open,
  onClose,
  data,
  submitting,
  onConfirm,
}: RegisterSubmitDrawerProps) {
  const absentees = data.roster.filter((r) => r.mark_status === 'absent');
  const late = data.roster.filter((r) => r.mark_status === 'late');
  const present = data.roster.filter((r) => r.mark_status === 'present');
  const canSubmit = data.stats.unmarked === 0;

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Submit register"
      description={`${data.stream.name} · ${data.date}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={!canSubmit}
            loading={submitting}
            onClick={onConfirm}
          >
            <LockKey size={14} weight="bold" />
            Submit & lock
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {canSubmit ? (
          <div className="rounded-md bg-state-ok/5 border border-state-ok/30 p-3 flex items-start gap-2 text-small">
            <CheckCircle size={16} weight="fill" className="text-state-ok shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-ink">All students marked</div>
              <p className="text-caption text-ink-muted mt-0.5">
                Once submitted, the register locks. Reopening requires admin action with a reason.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-3 flex items-start gap-2 text-small">
            <Warning size={16} weight="fill" className="text-state-danger shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-ink">
                {data.stats.unmarked} student(s) not yet marked
              </div>
              <p className="text-caption text-ink-muted mt-0.5">
                Every student must have a status before the register can be submitted.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Present" value={present.length} tone="success" />
          <Stat label="Absent" value={absentees.length} tone="danger" />
          <Stat label="Late" value={late.length} tone="warn" />
        </div>

        {absentees.length > 0 ? (
          <>
            <Separator />
            <div>
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-2">
                Absentees ({absentees.length})
              </div>
              <ul className="flex flex-col gap-1 max-h-[200px] overflow-y-auto">
                {absentees.map((s) => (
                  <li key={s.student_id} className="flex items-start justify-between gap-2 text-small py-1 border-b border-line last:border-b-0">
                    <div className="min-w-0">
                      <div className="text-ink truncate">{s.full_name}</div>
                      <div className="text-caption text-ink-muted font-mono">{s.admission_number}</div>
                    </div>
                    {s.mark_reason ? (
                      <div className="text-caption text-ink-muted italic shrink-0 max-w-[180px] truncate text-right">
                        {s.mark_reason}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : null}

        {late.length > 0 ? (
          <>
            <Separator />
            <div>
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-2">
                Late ({late.length})
              </div>
              <ul className="flex flex-col gap-1 max-h-[160px] overflow-y-auto">
                {late.map((s) => (
                  <li key={s.student_id} className="text-small text-ink py-1 border-b border-line last:border-b-0">
                    {s.full_name}
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : null}
      </div>
    </FormDrawer>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'success' | 'danger' | 'warn';
}) {
  const toneCls =
    tone === 'success' ? 'text-state-ok' :
    tone === 'danger' ? 'text-state-danger' :
    'text-state-warn';
  return (
    <div className="rounded-md border border-line bg-paper p-2 text-center">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
        {label}
      </div>
      <div className={`text-h3 font-display tabular-nums ${toneCls}`}>{value}</div>
    </div>
  );
}