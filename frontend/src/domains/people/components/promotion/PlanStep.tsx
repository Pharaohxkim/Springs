import { useEffect, useMemo, useState } from 'react';
import { CheckCircle, Warning, XCircle, ArrowRight } from '@phosphor-icons/react';
import { Button, Avatar, ErrorState, Select, Skeleton } from '@/foundation/design';
import { useGrades, useStreams, useYears } from '@/domains/academic';
import type { PromotionCandidate, PromotionPlanInput } from '../../types';
import { suggestPlan } from './suggest';

export interface PlanStepProps {
  toYearId: string;
  candidates: PromotionCandidate[];
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  onBack: () => void;
  onSave: (rows: PromotionPlanInput[]) => void;
  isSaving: boolean;
}

interface Row {
  candidate: PromotionCandidate;
  to_stream_id: string | null;
  notes: string | null;
}

export function PlanStep({
  toYearId,
  candidates,
  isLoading,
  error,
  onRetry,
  onBack,
  onSave,
  isSaving,
}: PlanStepProps) {
  const grades = useGrades();
  const years = useYears();
  const targetStreams = useStreams({ year_id: toYearId, active: true });

  const [rows, setRows] = useState<Row[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);

  const toYearName = years.data?.find((y) => y.id === toYearId)?.name ?? '';
  const loadError = error ?? targetStreams.error ?? grades.error ?? years.error;

  useEffect(() => {
    if (!initialized && candidates.length > 0 && targetStreams.data && grades.data) {
      const suggestions = suggestPlan(candidates, targetStreams.data, grades.data);
      const merged: Row[] = candidates.map((c) => {
        const s = suggestions.find((x) => x.student_id === c.student_id);
        return {
          candidate: c,
          to_stream_id: s?.to_stream_id ?? null,
          notes: s?.notes ?? null,
        };
      });
      setRows(merged);
      setInitialized(true);
    }
  }, [candidates, targetStreams.data, grades.data, initialized]);

  const targetStreamOptions = useMemo(() => {
    const streams = targetStreams.data ?? [];
    return [
      { value: '__graduate__', label: 'Graduate (no target stream)' },
      ...streams.map((s) => ({
        value: s.id,
        label: `${s.grade_name} · ${s.name.replace(s.grade_name, '').replace(/^[\s·\-_]+/, '') || s.name}`,
      })),
    ];
  }, [targetStreams.data]);

  const updateRow = (studentId: string, toStreamId: string | null) => {
    setRows((prev) =>
      prev.map((r) =>
        r.candidate.student_id === studentId
          ? { ...r, to_stream_id: toStreamId, notes: null }
          : r,
      ),
    );
  };

  const bulkGraduateGrade9 = () => {
    if (!grades.data) return;
    const grade9 = grades.data.find((g) => g.name === 'Grade 9');
    if (!grade9) return;
    setRows((prev) =>
      prev.map((r) =>
        r.candidate.current_grade_id === grade9.id
          ? { ...r, to_stream_id: null, notes: 'Graduate' }
          : r,
      ),
    );
  };

  const graduates = rows.filter((r) => r.to_stream_id === null).length;
  const unmapped = rows.filter((r) => {
    if (r.to_stream_id !== null) return false;
    const seq = r.candidate.current_grade_sequence;
    const maxSeq = Math.max(...(grades.data ?? []).map((g) => g.sequence));
    return seq < maxSeq;
  }).length;

  const visibleRows = onlyUnmapped
    ? rows.filter((r) => {
        if (r.to_stream_id !== null) return false;
        const maxSeq = Math.max(...(grades.data ?? []).map((g) => g.sequence));
        return r.candidate.current_grade_sequence < maxSeq;
      })
    : rows;

  if (loadError) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorState
          title="Couldn't load promotion data"
          message={loadError.message || 'Check your connection and try again.'}
          onRetry={() => {
            onRetry();
            void targetStreams.refetch();
            void grades.refetch();
            void years.refetch();
          }}
        />
        <div className="flex justify-end">
          <Button variant="secondary" size="md" onClick={onBack}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading || targetStreams.isLoading || grades.isLoading || years.isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-20 w-full rounded-md" />
        <Skeleton className="h-96 w-full rounded-md" />
      </div>
    );
  }

  if (candidates.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-paper-sunk border border-line p-6 text-center">
          <p className="text-small text-ink">No active students in the source year.</p>
          <p className="text-caption text-ink-muted mt-1">
            Students must have an active stream to be promoted.
          </p>
        </div>
        <div className="flex justify-end">
          <Button variant="secondary" size="md" onClick={onBack}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  if (!initialized) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-20 w-full rounded-md" />
        <Skeleton className="h-96 w-full rounded-md" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-caption text-ink-muted">
          <strong className="text-ink tabular-nums">{rows.length}</strong> candidates ·{' '}
          <strong className="text-state-ok tabular-nums">
            {rows.length - graduates}
          </strong>{' '}
          promoted · <strong className="text-ink-muted tabular-nums">{graduates}</strong>{' '}
          graduating
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyUnmapped((v) => !v)}
            className={`rounded-md border px-2 py-1 text-caption transition-colors duration-fast press whitespace-nowrap ${
              onlyUnmapped
                ? 'border-state-warn/40 bg-state-warn/10 text-state-warn'
                : 'border-line text-ink-muted hover:text-ink'
            }`}
          >
            Only unmapped {unmapped > 0 ? `(${unmapped})` : ''}
          </button>
          <button
            type="button"
            onClick={bulkGraduateGrade9}
            className="rounded-md border border-line px-2 py-1 text-caption text-ink-muted hover:text-ink"
          >
            Graduate Grade 9
          </button>
        </div>
      </div>

      <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk text-left">
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Student
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium hidden md:table-cell">
                Current
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-64">
                Target in {toYearName}
              </th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => {
              const hasIssue =
                r.notes !== null && r.to_stream_id === null &&
                r.candidate.current_grade_sequence < Math.max(...(grades.data ?? []).map((g) => g.sequence));
              return (
                <tr key={r.candidate.student_id} className="border-t border-line">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar
                        name={r.candidate.full_name}
                        seed={r.candidate.student_id}
                        src={r.candidate.photo_url}
                        size={32}
                      />
                      <div className="min-w-0">
                        <div className="text-small text-ink truncate">{r.candidate.full_name}</div>
                        <div className="text-caption text-ink-muted tabular-nums truncate">
                          {r.candidate.admission_number}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-caption text-ink-muted hidden md:table-cell">
                    {r.candidate.current_stream_name}
                  </td>
                  <td className="px-4 py-2.5">
                    <Select
                      value={r.to_stream_id ?? '__graduate__'}
                      onValueChange={(v) =>
                        updateRow(
                          r.candidate.student_id,
                          v === '__graduate__' ? null : v,
                        )
                      }
                      options={targetStreamOptions}
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    {hasIssue ? (
                      <span title={r.notes ?? ''} className="text-state-warn">
                        <Warning size={16} weight="fill" />
                      </span>
                    ) : r.to_stream_id ? (
                      <span className="text-state-ok">
                        <CheckCircle size={16} weight="fill" />
                      </span>
                    ) : (
                      <span className="text-ink-muted">
                        <XCircle size={16} weight="fill" />
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {unmapped > 0 ? (
        <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 text-small">
          <strong className="font-medium text-ink">
            {unmapped} student{unmapped === 1 ? '' : 's'} without a target
          </strong>{' '}
          at a non-terminal grade. These will be treated as "graduate" — set an explicit
          target or bulk-graduate them if intended.
        </div>
      ) : null}

      <div className="flex justify-between gap-2">
        <Button variant="secondary" size="md" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="primary"
          size="md"
          onClick={() =>
            onSave(
              rows.map((r) => ({
                student_id: r.candidate.student_id,
                from_stream_id: r.candidate.current_stream_id,
                to_stream_id: r.to_stream_id,
                notes: r.notes,
              })),
            )
          }
          loading={isSaving}
        >
          Save plan & review
          <ArrowRight size={16} weight="bold" />
        </Button>
      </div>
    </div>
  );
}