import { useEffect, useMemo, useState } from 'react';
import { Info, WarningCircle } from '@phosphor-icons/react';
import {
  Button, Select, Separator, Skeleton, StampBadge, useToast, cn,
} from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import {
  useCreateSubstitute,
  useSubstituteCandidates,
} from '../../hooks';
import { WorkloadPill } from '../allocation/WorkloadPill';
import type { AllocationDetail } from '../../types';

export interface SubstituteFormDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The allocation being substituted — pass the detail so we can display context */
  allocation: AllocationDetail | null;
  onCreated?: () => void;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function plusDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function SubstituteFormDrawer({
  open,
  onClose,
  allocation,
  onCreated,
}: SubstituteFormDrawerProps) {
  const toast = useToast();
  const candidates = useSubstituteCandidates(open ? allocation?.id ?? null : null);
  const create = useCreateSubstitute();

  const [substituteId, setSubstituteId] = useState('');
  const [fromDate, setFromDate] = useState(todayIso());
  const [toDate, setToDate] = useState(plusDays(todayIso(), 0));
  const [skipPeriods, setSkipPeriods] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) {
      setSubstituteId('');
      setFromDate(todayIso());
      setToDate(plusDays(todayIso(), 0));
      setSkipPeriods('');
      setReason('');
    }
  }, [open]);

  const parsedSkipPeriods = useMemo(() => {
    if (!skipPeriods.trim()) return [];
    return skipPeriods
      .split(/[,\s]+/)
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 40);
  }, [skipPeriods]);

  const selectedCandidate = candidates.data?.find((c) => c.profile_id === substituteId);

  const canSubmit =
    !!substituteId &&
    !!allocation &&
    fromDate &&
    toDate &&
    fromDate <= toDate;

  const submit = () => {
    if (!allocation || !canSubmit) return;
    create.mutate(
      {
        allocation_id: allocation.id,
        substitute_profile_id: substituteId,
        from_date: fromDate,
        to_date: toDate,
        skip_periods: parsedSkipPeriods,
        reason: reason.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success('Substitute assigned', selectedCandidate?.full_name ?? '');
          onCreated?.();
          onClose();
        },
        onError: (err) => toast.error('Could not create substitute', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Assign substitute"
      description={
        allocation
          ? `${allocation.subject_name} · ${allocation.grade_name} · ${allocation.stream_name}`
          : undefined
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={create.isPending}
            disabled={!canSubmit}
            onClick={submit}
          >
            Assign substitute
          </Button>
        </>
      }
    >
      {!allocation ? (
        <p className="text-small text-ink-muted">No allocation selected.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-md border border-line bg-paper-sunk/40 p-3 text-small">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <strong className="text-ink font-medium">Primary teacher</strong>
                <div className="text-caption text-ink-muted mt-0.5">
                  {allocation.teacher_name} · {allocation.teacher_position}
                </div>
              </div>
              <WorkloadPill periods={allocation.teacher_total_periods} />
            </div>
          </div>

          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Substitute teacher *
            </label>
            {candidates.isLoading ? (
              <Skeleton className="h-10 w-full rounded-md" />
            ) : (candidates.data ?? []).length === 0 ? (
              <p className="text-small text-ink-muted">
                No eligible substitutes available. Add staff with teaching roles first.
              </p>
            ) : (
              <Select
                value={substituteId}
                onValueChange={setSubstituteId}
                options={[
                  { value: '', label: 'Choose substitute…' },
                  ...(candidates.data ?? []).map((c) => ({
                    value: c.profile_id,
                    label: `${c.full_name} · ${c.position}`,
                  })),
                ]}
              />
            )}
            {selectedCandidate ? (
              <div className="mt-2 flex items-center gap-2 text-caption text-ink-muted">
                Current load: <WorkloadPill periods={selectedCandidate.total_periods} />
                <span>· {selectedCandidate.allocations_count} allocations</span>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                From date *
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setFromDate(v);
                  if (toDate < v) setToDate(v);
                }}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>
            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                To date *
              </label>
              <input
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(e) => setToDate(e.target.value)}
                className={cn(
                  'h-10 w-full rounded-md border bg-paper-raised px-3 text-small text-ink',
                  toDate < fromDate ? 'border-state-danger' : 'border-line-input',
                )}
              />
            </div>
          </div>

          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Skip periods (optional)
            </label>
            <input
              value={skipPeriods}
              onChange={(e) => setSkipPeriods(e.target.value)}
              placeholder="e.g. 1, 4, 8"
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono"
            />
            <p className="text-caption text-ink-muted mt-1">
              Comma-separated period indexes the substitute will <strong className="text-ink">not</strong> cover. Leave empty to cover all periods.
            </p>
          </div>

          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Reason
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              placeholder="e.g. Sick leave, personal day, professional development"
              className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
            />
          </div>

          <Separator />

          <div className="rounded-md bg-paper-sunk/60 border border-line p-3 text-caption text-ink-muted flex items-start gap-2">
            <Info size={14} weight="bold" className="shrink-0 mt-0.5" />
            <div>
              The substitute is an overlay on the schedule. When the timetable is
              published, students and guardians see the substitute's name for the
              affected dates.
            </div>
          </div>
        </div>
      )}
    </FormDrawer>
  );
}