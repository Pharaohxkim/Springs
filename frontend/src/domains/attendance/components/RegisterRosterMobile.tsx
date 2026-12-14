import { Avatar, cn } from '@/foundation/design';
import { RegisterStatusToggle } from './RegisterStatusToggle';
import type { AttendanceStatus } from '../types';
import type { LocalRosterRow } from './RegisterRosterDesktop';

export interface RegisterRosterMobileProps {
  rows: LocalRosterRow[];
  editable: boolean;
  onSetStatus: (studentId: string, status: AttendanceStatus) => void;
  onReasonChange: (studentId: string, reason: string | null) => void;
  onFlush: () => void;
  requireReason: boolean;
}

export function RegisterRosterMobile({
  rows,
  editable,
  onSetStatus,
  onReasonChange,
  onFlush,
  requireReason,
}: RegisterRosterMobileProps) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => {
        const reasonMissing = requireReason && r.mark_status === 'absent' && !r.mark_reason;
        return (
          <div
            key={r.student_id}
            className={cn(
              'bg-paper-raised border border-line rounded-md p-3',
              r._dirty && 'bg-brass-soft/10',
              reasonMissing && 'border-state-danger/40',
            )}
          >
            <div className="flex items-center gap-2 mb-2">
              <Avatar name={r.full_name} seed={r.student_id} src={r.photo_url} size={32} />
              <div className="min-w-0 flex-1">
                <div className="text-small font-medium text-ink truncate">{r.full_name}</div>
                <div className="text-caption text-ink-muted font-mono">{r.admission_number}</div>
              </div>
            </div>
            <RegisterStatusToggle
              value={r.mark_status}
              onChange={(s) => onSetStatus(r.student_id, s)}
              disabled={!editable}
              size="md"
            />
            {r.mark_status === 'absent' ? (
              <input
                value={r.mark_reason ?? ''}
                onChange={(e) => onReasonChange(r.student_id, e.target.value || null)}
                onBlur={onFlush}
                disabled={!editable}
                placeholder="Reason (optional)"
                className={cn(
                  'mt-2 h-10 w-full rounded-md border px-3 text-small',
                  !editable
                    ? 'bg-paper-sunk/40 text-ink-muted border-line'
                    : reasonMissing
                      ? 'border-state-danger bg-state-danger/5 text-ink'
                      : 'border-line-input bg-paper-raised text-ink',
                )}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}