import { useEffect, useRef } from 'react';
import { Avatar, cn } from '@/foundation/design';
import { RegisterStatusToggle } from './RegisterStatusToggle';
import type { AttendanceRosterEntry, AttendanceStatus } from '../types';

export interface LocalRosterRow extends AttendanceRosterEntry {
  _dirty: boolean;
}

export interface RegisterRosterDesktopProps {
  rows: LocalRosterRow[];
  editable: boolean;
  focusedIndex: number;
  onFocus: (idx: number) => void;
  onSetStatus: (studentId: string, status: AttendanceStatus) => void;
  onReasonChange: (studentId: string, reason: string | null) => void;
  onFlush: () => void;
  requireReason: boolean;
}

export function RegisterRosterDesktop({
  rows,
  editable,
  focusedIndex,
  onFocus,
  onSetStatus,
  onReasonChange,
  onFlush,
  requireReason,
}: RegisterRosterDesktopProps) {
  const rowRefs = useRef<Map<number, HTMLTableRowElement>>(new Map());

  useEffect(() => {
    rowRefs.current.forEach((el, idx) => {
      if (idx === focusedIndex) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }, [focusedIndex]);

  return (
    <div className="bg-paper-raised border border-line rounded-md overflow-auto max-h-[calc(100vh-320px)]">
      <table className="w-full text-small border-collapse">
        <thead className="sticky top-0 z-10 bg-paper-sunk">
          <tr>
            <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left w-10">#</th>
            <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left w-20 hidden md:table-cell">Adm</th>
            <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left">Student</th>
            <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-64">Status</th>
            <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Comment</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => {
            const focused = idx === focusedIndex;
            const reasonMissing = requireReason && r.mark_status === 'absent' && !r.mark_reason;
            return (
              <tr
                key={r.student_id}
                ref={(el) => {
                  if (el) rowRefs.current.set(idx, el);
                  else rowRefs.current.delete(idx);
                }}
                onClick={() => onFocus(idx)}
                className={cn(
                  'border-t border-line transition-colors duration-fast cursor-pointer',
                  focused && 'bg-petrol/5',
                  r._dirty && 'bg-brass-soft/10',
                  reasonMissing && 'bg-state-danger/5',
                )}
              >
                <td className="px-3 py-2 text-caption tabular-nums text-ink-muted">
                  {String(idx + 1).padStart(3, '0')}
                </td>
                <td className="px-3 py-2 text-caption tabular-nums text-ink-muted font-mono hidden md:table-cell">
                  {r.admission_number}
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={r.full_name} seed={r.student_id} src={r.photo_url} size={24} />
                    <span className="text-small text-ink truncate">{r.full_name}</span>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <RegisterStatusToggle
                    value={r.mark_status}
                    onChange={(s) => onSetStatus(r.student_id, s)}
                    disabled={!editable}
                    size="sm"
                    focused={focused}
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    value={r.mark_reason ?? ''}
                    onChange={(e) => onReasonChange(r.student_id, e.target.value || null)}
                    onBlur={onFlush}
                    disabled={!editable || r.mark_status !== 'absent'}
                    placeholder={r.mark_status === 'absent' ? 'Reason (optional)' : ''}
                    className={cn(
                      'h-8 w-full rounded-sm border px-2 text-caption',
                      !editable || r.mark_status !== 'absent'
                        ? 'bg-paper-sunk/40 text-ink-muted border-line'
                        : reasonMissing
                          ? 'border-state-danger bg-state-danger/5 text-ink'
                          : 'border-line-input bg-paper-raised text-ink',
                    )}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}