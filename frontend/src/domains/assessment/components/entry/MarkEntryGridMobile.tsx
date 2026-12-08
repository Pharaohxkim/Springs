import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import type { EntryData } from '../../types';
import type { EditableRow } from './MarkEntryGrid';

export interface MarkEntryGridMobileProps {
  data: EntryData;
  rows: EditableRow[];
  showComments: boolean;
  onChangeRow: (studentId: string, patch: Partial<EditableRow>) => void;
  onCommit: () => void;
  canEdit: boolean;
}

export function MarkEntryGridMobile({
  data,
  rows,
  showComments,
  onChangeRow,
  onCommit,
  canEdit,
}: MarkEntryGridMobileProps) {
  const hasSections = data.subject.has_sections && data.subject.sections.length > 0;

  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, idx) => {
        const total = hasSections
          ? row.sections.reduce((s, x) => s + (x.marks ?? 0), 0) || null
          : row.raw_marks;

        return (
          <div
            key={row.student_id}
            className={cn(
              'bg-paper-raised border border-line rounded-md p-3',
              row.is_absent && 'bg-paper-sunk/40',
              row._error && 'border-state-danger/40',
            )}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-caption text-ink-muted tabular-nums">
                    {String(idx + 1).padStart(3, '0')}
                  </span>
                  <span className="text-small font-medium text-ink truncate">{row.full_name}</span>
                </div>
                <div className="text-caption text-ink-muted font-mono truncate">
                  {row.admission_number}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!canEdit) return;
                  onChangeRow(row.student_id, {
                    is_absent: !row.is_absent,
                    raw_marks: !row.is_absent ? null : row.raw_marks,
                    sections: !row.is_absent ? [] : row.sections,
                    _dirty: true,
                  });
                }}
                disabled={!canEdit}
                className={cn(
                  'rounded-md border px-2 py-1 text-caption shrink-0',
                  row.is_absent
                    ? 'border-state-danger bg-state-danger/10 text-state-danger font-medium'
                    : 'border-line text-ink-muted',
                  !canEdit && 'opacity-40',
                )}
              >
                {row.is_absent ? 'ABSENT' : 'Absent'}
              </button>
            </div>

            {hasSections ? (
              <div className="flex flex-col gap-2">
                {data.subject.sections.map((s, sIdx) => (
                  <div key={sIdx} className="flex items-center gap-2">
                    <span className="text-caption text-ink-muted min-w-[100px]">
                      {s.label}
                      <span className="text-[10px] opacity-60 ml-1">/{s.max_marks}</span>
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={row.sections[sIdx]?.marks ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const num = raw === '' ? null : Number(raw);
                        if (num !== null && (isNaN(num) || num < 0 || num > s.max_marks)) return;
                        const next = [...row.sections];
                        next[sIdx] = { ...next[sIdx], marks: num };
                        onChangeRow(row.student_id, { sections: next, _dirty: true, _error: null });
                      }}
                      onBlur={onCommit}
                      disabled={!canEdit || row.is_absent}
                      className={cn(
                        'h-10 flex-1 rounded-md border text-base tabular-nums text-right px-3',
                        'focus:outline-2 focus:outline-offset-1 focus:outline-petrol',
                        row.is_absent ? 'bg-paper-sunk/40 text-ink-muted' : 'border-line-input bg-paper-raised text-ink',
                      )}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={row.raw_marks ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const num = raw === '' ? null : Number(raw);
                    if (num !== null && (isNaN(num) || num < 0 || num > data.subject.max_marks)) return;
                    onChangeRow(row.student_id, { raw_marks: num, _dirty: true, _error: null });
                  }}
                  onBlur={onCommit}
                  disabled={!canEdit || row.is_absent}
                  className={cn(
                    'h-10 flex-1 rounded-md border text-base tabular-nums text-right px-3',
                    'focus:outline-2 focus:outline-offset-1 focus:outline-petrol',
                    row.is_absent ? 'bg-paper-sunk/40 text-ink-muted' : 'border-line-input bg-paper-raised text-ink',
                  )}
                  placeholder={`0–${data.subject.max_marks}`}
                />
                <span className="text-caption text-ink-muted tabular-nums shrink-0">
                  /{data.subject.max_marks}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between mt-2 text-caption">
              <div className="flex items-center gap-2 text-ink-muted">
                <span>Total: {row.is_absent ? '—' : total ?? '—'}</span>
                <span>Grade: {row.is_absent ? '—' : row.grade ?? '—'}</span>
              </div>
              {row._error ? (
                <span className="text-state-danger inline-flex items-center gap-1">
                  <WarningCircle size={12} weight="fill" />
                  {row._error}
                </span>
              ) : row._dirty ? (
                <span className="text-brass-ink">Unsaved</span>
              ) : row.total_marks != null || row.is_absent ? (
                <span className="text-state-ok inline-flex items-center gap-1">
                  <CheckCircle size={12} weight="fill" />
                  Saved
                </span>
              ) : null}
            </div>

            {showComments ? (
              <div className="mt-2">
                <textarea
                  value={row.subject_comment ?? ''}
                  onChange={(e) =>
                    onChangeRow(row.student_id, {
                      subject_comment: e.target.value,
                      _dirty: true,
                      _error: null,
                    })
                  }
                  onBlur={onCommit}
                  disabled={!canEdit}
                  rows={2}
                  placeholder="Comment for this student on this subject…"
                  className={cn(
                    'w-full rounded-md border px-3 py-2 text-caption',
                    !canEdit ? 'bg-paper-sunk/40 text-ink-muted' : 'border-line-input bg-paper-raised text-ink',
                  )}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}