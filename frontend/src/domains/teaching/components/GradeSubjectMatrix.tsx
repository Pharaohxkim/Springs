import { useMemo, useState } from 'react';
import { Check } from '@phosphor-icons/react';
import { Skeleton, cn } from '@/foundation/design';
import type { GradeSubjectMatrix as GradeSubjectMatrixData } from '../types';
import { bandForSequence, GRADE_BANDS } from '../constants';

export interface GradeSubjectMatrixProps {
  matrix: GradeSubjectMatrixData | undefined;
  loading: boolean;
  editable: boolean;
  onToggle: (subjectId: string, gradeId: string, assigned: boolean) => void;
  onOpenAssignment: (subjectId: string, gradeId: string) => void;
}

const ASSIGNMENT_INDEX_KEY = (subjectId: string, gradeId: string) => `${subjectId}::${gradeId}`;

export function GradeSubjectMatrix({
  matrix,
  loading,
  editable,
  onToggle,
  onOpenAssignment,
}: GradeSubjectMatrixProps) {
  const [search, setSearch] = useState('');

  const grades = matrix?.grades ?? [];
  const subjects = useMemo(() => {
    const list = matrix?.subjects ?? [];
    if (!search.trim()) return list;
    const lower = search.toLowerCase();
    return list.filter(
      (s) => s.name.toLowerCase().includes(lower) || s.code.toLowerCase().includes(lower),
    );
  }, [matrix?.subjects, search]);

  const assignments = useMemo(() => {
    const map = new Map<string, { periods: number; is_optional: boolean }>();
    for (const a of matrix?.assignments ?? []) {
      map.set(ASSIGNMENT_INDEX_KEY(a.subject_id, a.grade_id), {
        periods: a.periods_per_week_suggested,
        is_optional: a.is_optional,
      });
    }
    return map;
  }, [matrix?.assignments]);

  // Group grade columns by band for header styling
  const gradeHeaderByBand = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of grades) {
      const band = bandForSequence(g.sequence);
      if (band) map.set(g.id, band);
    }
    return map;
  }, [grades]);

  if (loading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-4">
        <Skeleton className="h-10 w-full mb-2" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (grades.length === 0 || (matrix?.subjects ?? []).length === 0) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-8 text-center text-small text-ink-muted">
        No subjects or grades yet. Create a subject to begin.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 flex-wrap">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter subjects…"
          className="h-9 w-64 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
        />
        <div className="flex items-center gap-2 text-caption text-ink-muted">
          {GRADE_BANDS.map((b) => (
            <span key={b.code} className="inline-flex items-center gap-1">
              <span
                className={cn(
                  'inline-block h-2 w-2 rounded-pill',
                  b.code === 'pre_primary' ? 'bg-brass' :
                  b.code === 'lower_primary' ? 'bg-petrol' :
                  b.code === 'upper_primary' ? 'bg-state-info' :
                  'bg-state-ok',
                )}
              />
              {b.label}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-paper-raised border border-line rounded-md overflow-auto">
        <table className="w-full text-caption">
          <thead className="sticky top-0 z-10">
            <tr className="bg-paper-sunk border-b border-line">
              <th className="sticky left-0 z-20 bg-paper-sunk text-left px-3 py-2.5 font-medium text-micro uppercase tracking-[0.08em] text-ink-muted min-w-[220px]">
                Subject
              </th>
              {grades.map((g) => {
                const band = gradeHeaderByBand.get(g.id);
                const bandColor =
                  band === 'pre_primary' ? 'bg-brass/15' :
                  band === 'lower_primary' ? 'bg-petrol/10' :
                  band === 'upper_primary' ? 'bg-state-info/10' :
                  'bg-state-ok/10';
                return (
                  <th
                    key={g.id}
                    className={cn(
                      'px-1 py-2.5 text-center font-medium text-micro uppercase tracking-[0.06em] text-ink-muted min-w-[68px]',
                      bandColor,
                    )}
                  >
                    {g.name.replace('Pre-Primary ', 'PP').replace('Grade ', 'G')}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {subjects.map((s, idx) => (
              <tr
                key={s.id}
                className={cn(
                  'border-t border-line',
                  idx % 2 === 1 ? 'bg-paper-sunk/20' : '',
                )}
              >
                <td className="sticky left-0 bg-paper-raised z-10 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: s.color }}
                      aria-hidden
                    />
                    <span className="text-small text-ink font-medium truncate">{s.name}</span>
                    <span className="text-caption text-ink-muted font-mono">{s.code}</span>
                    {!s.is_academic ? (
                      <span className="text-caption text-ink-muted italic">(non-academic)</span>
                    ) : null}
                  </div>
                </td>
                {grades.map((g) => {
                  const key = ASSIGNMENT_INDEX_KEY(s.id, g.id);
                  const a = assignments.get(key);
                  const assigned = !!a;
                  return (
                    <td key={g.id} className="px-1 py-1.5 text-center">
                      <button
                        type="button"
                        disabled={!editable}
                        onClick={() => {
                          if (!editable) return;
                          if (assigned) onOpenAssignment(s.id, g.id);
                          else onToggle(s.id, g.id, true);
                        }}
                        className={cn(
                          'w-full h-8 rounded-sm flex items-center justify-center text-caption transition-colors duration-fast press',
                          assigned
                            ? 'text-ink-inverse font-medium'
                            : 'border border-line text-ink-muted hover:border-petrol',
                          !editable && 'cursor-default',
                        )}
                        style={assigned ? { backgroundColor: s.color } : undefined}
                        aria-label={`${s.name} in ${g.name} — ${assigned ? 'assigned' : 'not assigned'}`}
                      >
                        {assigned ? (
                          <span className="flex items-center gap-1">
                            <Check size={12} weight="bold" />
                            <span className="text-[10px] tabular-nums">{a.periods}</span>
                          </span>
                        ) : (
                          <span className="text-[10px]">·</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-caption text-ink-muted">
        Each cell shows whether the subject is taught in that grade and the suggested periods per week. Click a filled cell to adjust periods or mark as optional.
      </p>
    </div>
  );
}