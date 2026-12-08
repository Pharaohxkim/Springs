import {
  forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState,
} from 'react';
import { CheckCircle, Circle, WarningCircle } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import type { EntryData, EntryStudentMark, SaveMarksPayloadRow } from '../../types';

export interface EditableRow extends EntryStudentMark {
  _dirty: boolean;
  _saving: boolean;
  _error: string | null;
}

export interface MarkEntryGridHandle {
  flush: () => void;
  focusFirstCell: () => void;
}

export interface MarkEntryGridProps {
  data: EntryData;
  rows: EditableRow[];
  showComments: boolean;
  onChangeRow: (studentId: string, patch: Partial<EditableRow>) => void;
  onCommit: () => void;
  canEdit: boolean;
}

const KEY_SEP = ':';

export const MarkEntryGrid = forwardRef<MarkEntryGridHandle, MarkEntryGridProps>(
  function MarkEntryGrid({ data, rows, showComments, onChangeRow, onCommit, canEdit }, ref) {
    const cellRefs = useRef(new Map<string, HTMLInputElement>());
    const commentRefs = useRef(new Map<string, HTMLTextAreaElement>());
    const containerRef = useRef<HTMLDivElement>(null);

    const sections = data.subject.has_sections ? data.subject.sections : [];
    const hasSections = sections.length > 0;
    const colCount = hasSections ? sections.length : 1;

    const setCellRef = (key: string, el: HTMLInputElement | null) => {
      if (el) cellRefs.current.set(key, el);
      else cellRefs.current.delete(key);
    };
    const setCommentRef = (key: string, el: HTMLTextAreaElement | null) => {
      if (el) commentRefs.current.set(key, el);
      else commentRefs.current.delete(key);
    };

    const focusCell = (rowIdx: number, colIdx: number) => {
      const el = cellRefs.current.get(`${rowIdx}${KEY_SEP}${colIdx}`);
      if (el) {
        el.focus();
        el.select();
      }
    };

    useImperativeHandle(ref, () => ({
      flush: () => onCommit(),
      focusFirstCell: () => focusCell(0, 0),
    }));

    const moveFocus = useCallback(
      (
        currentRow: number,
        currentCol: number,
        direction: 'next' | 'prev' | 'up' | 'down',
      ) => {
        const maxRow = rows.length - 1;
        const maxCol = colCount - 1;

        switch (direction) {
          case 'up':
            if (currentRow > 0) focusCell(currentRow - 1, currentCol);
            break;
          case 'down':
            if (currentRow < maxRow) focusCell(currentRow + 1, currentCol);
            else onCommit();
            break;
          case 'next': {
            if (currentCol < maxCol) {
              focusCell(currentRow, currentCol + 1);
            } else if (currentRow < maxRow) {
              focusCell(currentRow + 1, 0);
            } else {
              onCommit();
            }
            break;
          }
          case 'prev': {
            if (currentCol > 0) {
              focusCell(currentRow, currentCol - 1);
            } else if (currentRow > 0) {
              focusCell(currentRow - 1, maxCol);
            }
            break;
          }
        }
      },
      [rows.length, colCount, onCommit],
    );

    const onCellKeyDown = (
      e: React.KeyboardEvent<HTMLInputElement>,
      rowIdx: number,
      colIdx: number,
    ) => {
      if (e.key === 'ArrowDown' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        onCommit();
        moveFocus(rowIdx, colIdx, 'down');
        return;
      }
      if (e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey)) {
        e.preventDefault();
        moveFocus(rowIdx, colIdx, 'up');
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey) {
        // Let browser handle tab
        onCommit();
        return;
      }
      if (e.key === 'Escape') {
        (e.target as HTMLInputElement).blur();
        return;
      }
      if (e.key === 'ArrowRight' && (e.target as HTMLInputElement).selectionStart === (e.target as HTMLInputElement).value.length) {
        e.preventDefault();
        moveFocus(rowIdx, colIdx, 'next');
      }
      if (e.key === 'ArrowLeft' && (e.target as HTMLInputElement).selectionStart === 0) {
        e.preventDefault();
        moveFocus(rowIdx, colIdx, 'prev');
      }
    };

    const handleSectionChange = (
      row: EditableRow,
      sectionIdx: number,
      raw: string,
    ) => {
      const max = sections[sectionIdx].max_marks;
      const num = raw === '' ? null : Number(raw);
      if (num !== null && (isNaN(num) || num < 0 || num > max)) return;
      const nextSections = [...row.sections];
      nextSections[sectionIdx] = { ...nextSections[sectionIdx], marks: num };
      onChangeRow(row.student_id, { sections: nextSections, _dirty: true, _error: null });
    };

    const handleRawChange = (row: EditableRow, raw: string) => {
      const max = data.subject.max_marks;
      const num = raw === '' ? null : Number(raw);
      if (num !== null && (isNaN(num) || num < 0 || num > max)) return;
      onChangeRow(row.student_id, { raw_marks: num, _dirty: true, _error: null });
    };

    const handleToggleAbsent = (row: EditableRow) => {
      onChangeRow(row.student_id, {
        is_absent: !row.is_absent,
        raw_marks: !row.is_absent ? null : row.raw_marks,
        sections: !row.is_absent ? [] : row.sections,
        _dirty: true,
        _error: null,
      });
    };

    return (
      <div
        ref={containerRef}
        className="bg-paper-raised border border-line rounded-md overflow-auto max-h-[calc(100vh-320px)]"
      >
        <table className="w-full border-collapse text-small">
          <thead className="sticky top-0 z-20 bg-paper-sunk">
            <tr>
              <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left w-8 border-b border-line">
                #
              </th>
              <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left w-20 border-b border-line hidden md:table-cell">
                Adm
              </th>
              <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left border-b border-line">
                Name
              </th>
              {hasSections ? (
                sections.map((s, i) => (
                  <th
                    key={i}
                    className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right border-b border-line w-24"
                  >
                    {s.label}
                    <span className="block text-[9px] opacity-60 font-normal">/{s.max_marks}</span>
                  </th>
                ))
              ) : (
                <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right border-b border-line w-24">
                  Mark
                  <span className="block text-[9px] opacity-60 font-normal">/{data.subject.max_marks}</span>
                </th>
              )}
              <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right border-b border-line w-16">
                Total
              </th>
              <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-center border-b border-line w-12">
                Grd
              </th>
              <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-center border-b border-line w-14">
                Abs
              </th>
              {showComments ? (
                <th className="px-2 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left border-b border-line min-w-[180px]">
                  Comment
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIdx) => {
              const totalValue = hasSections
                ? row.sections.reduce((s, x) => s + (x.marks ?? 0), 0) || null
                : row.raw_marks;
              const pct = totalValue != null && data.subject.total_max_marks > 0
                ? (totalValue / data.subject.total_max_marks) * 100
                : null;
              return (
                <tr
                  key={row.student_id}
                  className={cn(
                    'border-b border-line last:border-b-0',
                    row.is_absent && 'bg-paper-sunk/50',
                    row._dirty && 'bg-brass-soft/10',
                    row._error && 'bg-state-danger/5',
                  )}
                >
                  <td className="px-2 py-1.5 text-caption tabular-nums text-ink-muted">
                    {rowIdx + 1}
                  </td>
                  <td className="px-2 py-1.5 text-caption tabular-nums text-ink-muted font-mono hidden md:table-cell">
                    {row.admission_number}
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-small text-ink truncate">{row.full_name}</span>
                      {row._error ? (
                        <span className="text-state-danger shrink-0" title={row._error}>
                          <WarningCircle size={12} weight="fill" />
                        </span>
                      ) : row._dirty ? (
                        <Circle size={8} weight="fill" className="text-brass-ink" title="Unsaved" />
                      ) : row.total_marks != null || row.is_absent ? (
                        <CheckCircle size={11} weight="fill" className="text-state-ok" title="Saved" />
                      ) : null}
                    </div>
                  </td>

                  {/* Section / mark inputs */}
                  {hasSections ? (
                    sections.map((s, sIdx) => (
                      <td key={sIdx} className="px-1 py-1.5 text-right">
                        <input
                          ref={(el) => setCellRef(`${rowIdx}${KEY_SEP}${sIdx}`, el)}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={row.sections[sIdx]?.marks ?? ''}
                          onChange={(e) => handleSectionChange(row, sIdx, e.target.value)}
                          onKeyDown={(e) => onCellKeyDown(e, rowIdx, sIdx)}
                          onBlur={onCommit}
                          disabled={!canEdit || row.is_absent || row._saving}
                          className={cn(
                            'h-8 w-20 rounded-sm border text-small tabular-nums text-right px-1.5',
                            'focus:outline-2 focus:outline-offset-1 focus:outline-petrol',
                            row.is_absent || !canEdit ? 'bg-paper-sunk/40 text-ink-muted' : 'border-line-input bg-paper-raised text-ink',
                          )}
                        />
                      </td>
                    ))
                  ) : (
                    <td className="px-1 py-1.5 text-right">
                      <input
                        ref={(el) => setCellRef(`${rowIdx}${KEY_SEP}0`, el)}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={row.raw_marks ?? ''}
                        onChange={(e) => handleRawChange(row, e.target.value)}
                        onKeyDown={(e) => onCellKeyDown(e, rowIdx, 0)}
                        onBlur={onCommit}
                        disabled={!canEdit || row.is_absent || row._saving}
                        className={cn(
                          'h-8 w-20 rounded-sm border text-small tabular-nums text-right px-1.5',
                          'focus:outline-2 focus:outline-offset-1 focus:outline-petrol',
                          row.is_absent || !canEdit ? 'bg-paper-sunk/40 text-ink-muted' : 'border-line-input bg-paper-raised text-ink',
                        )}
                      />
                    </td>
                  )}

                  <td className="px-2 py-1.5 text-right text-small tabular-nums text-ink-muted">
                    {row.is_absent ? '—' : totalValue ?? ''}
                  </td>
                  <td className="px-2 py-1.5 text-center text-small text-ink">
                    {row.is_absent ? '—' : row.grade ?? ''}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => canEdit && handleToggleAbsent(row)}
                      disabled={!canEdit}
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-sm border text-caption transition-colors duration-fast',
                        row.is_absent
                          ? 'border-state-danger bg-state-danger/10 text-state-danger font-medium'
                          : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
                        !canEdit && 'opacity-40 cursor-not-allowed',
                      )}
                      title={row.is_absent ? 'Unmark absent' : 'Mark absent'}
                    >
                      A
                    </button>
                  </td>

                  {showComments ? (
                    <td className="px-1 py-1.5">
                      <textarea
                        ref={(el) => setCommentRef(row.student_id, el)}
                        value={row.subject_comment ?? ''}
                        onChange={(e) =>
                          onChangeRow(row.student_id, {
                            subject_comment: e.target.value,
                            _dirty: true,
                            _error: null,
                          })
                        }
                        onBlur={onCommit}
                        disabled={!canEdit || row._saving}
                        rows={1}
                        className={cn(
                          'w-full min-h-[32px] max-h-[60px] rounded-sm border px-2 py-1 text-caption resize-none',
                          !canEdit ? 'bg-paper-sunk/40 text-ink-muted' : 'border-line-input bg-paper-raised text-ink',
                        )}
                      />
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  },
);