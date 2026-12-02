import { useEffect, useMemo, useState } from 'react';
import { Button, Skeleton, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useStreamAllocationSummary, useBulkAllocate } from '../../hooks';
import { AllocationTeacherPicker } from './AllocationTeacherPicker';

export interface BulkAllocateDrawerProps {
  open: boolean;
  onClose: () => void;
  streamId: string | null;
  onSaved?: () => void;
}

interface DraftRow {
  subjectId: string;
  subjectName: string;
  suggested: number;
  periods: number;
  teacherId: string | null;
}

export function BulkAllocateDrawer({
  open,
  onClose,
  streamId,
  onSaved,
}: BulkAllocateDrawerProps) {
  const toast = useToast();
  const summary = useStreamAllocationSummary(open ? streamId ?? undefined : undefined);
  const bulk = useBulkAllocate();
  const [rows, setRows] = useState<DraftRow[]>([]);

  useEffect(() => {
    if (open && summary.data) {
      setRows(
        summary.data.subjects.map((s) => ({
          subjectId: s.subject_id,
          subjectName: s.name,
          suggested: s.suggested_periods,
          periods: s.periods_per_week ?? s.suggested_periods,
          teacherId: s.teacher_profile_id,
        })),
      );
    }
  }, [open, summary.data]);

  const assigned = useMemo(() => rows.filter((r) => r.teacherId !== null).length, [rows]);
  const unassigned = rows.length - assigned;

  const submit = () => {
    if (!streamId) return;
    const payload = rows
      .filter((r) => r.teacherId !== null)
      .map((r) => ({
        subject_id: r.subjectId,
        teacher_profile_id: r.teacherId!,
        periods_per_week: r.periods,
      }));
    if (payload.length === 0) {
      toast.error('Nothing to save', 'Assign at least one teacher.');
      return;
    }
    bulk.mutate(
      { streamId, rows: payload },
      {
        onSuccess: (res) => {
          if (res.failed.length > 0) {
            toast.error(
              `${res.failed.length} row(s) failed`,
              'See console for details.',
            );
            console.error('Bulk allocate failures:', res.failed);
          } else {
            toast.success(
              'Allocations saved',
              `${res.created} created, ${res.updated} updated`,
            );
          }
          onSaved?.();
          onClose();
        },
        onError: (err) => toast.error('Save failed', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Bulk allocate"
      description={summary.data ? `${summary.data.stream.name} · ${summary.data.stream.grade_name}` : undefined}
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={bulk.isPending}
            onClick={submit}
            disabled={assigned === 0}
          >
            Save {assigned} allocation{assigned === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      {summary.isLoading || !summary.data ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-md border border-line bg-paper-sunk/40 p-3 text-caption text-ink-muted">
            <strong className="text-ink font-medium">{rows.length}</strong> subjects in curriculum ·{' '}
            <strong className="text-ink font-medium">{assigned}</strong> will be assigned ·{' '}
            {unassigned} will remain unassigned
          </div>

          <div className="flex flex-col gap-2 max-h-[55vh] overflow-y-auto pr-1">
            {rows.map((r, idx) => (
              <div
                key={r.subjectId}
                className="rounded-md border border-line bg-paper-raised p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-small font-medium text-ink">{r.subjectName}</div>
                  <div className="text-caption text-ink-muted">
                    suggested {r.suggested}/week
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_100px] gap-2">
                  <AllocationTeacherPicker
                    value={r.teacherId}
                    onChange={(profileId) =>
                      setRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, teacherId: profileId } : x)),
                      )
                    }
                    projectedAdditionalPeriods={r.periods}
                  />
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={r.periods}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, periods: Math.max(1, Math.min(40, Number(e.target.value) || 1)) }
                            : x,
                        ),
                      )
                    }
                    className="h-9 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small tabular-nums text-ink"
                    aria-label={`Periods per week for ${r.subjectName}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </FormDrawer>
  );
}