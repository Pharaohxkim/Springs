import { ArrowRight, ArrowsLeftRight } from '@phosphor-icons/react';
import { Button, ErrorState, Select, Skeleton } from '@/foundation/design';
import { useYears } from '@/domains/academic';

export interface SetupStepProps {
  fromYearId: string;
  toYearId: string;
  onFromChange: (id: string) => void;
  onToChange: (id: string) => void;
  onContinue: () => void;
  existingPlanCount: number;
  isCheckingPlan: boolean;
  existingPlanError: Error | null;
  onRetryExistingPlan: () => void;
}

export function SetupStep({
  fromYearId,
  toYearId,
  onFromChange,
  onToChange,
  onContinue,
  existingPlanCount,
  isCheckingPlan,
  existingPlanError,
  onRetryExistingPlan,
}: SetupStepProps) {
  const years = useYears();
  const yearOptions = (years.data ?? []).map((y) => ({
    value: y.id,
    label: `${y.name}${y.is_current ? ' · current' : ''}${y.locked_at ? ' · locked' : ''}`,
  }));
  const loadError = years.error ?? existingPlanError;

  if (loadError) {
    return (
      <ErrorState
        title="Couldn't load promotion setup"
        message={loadError.message || 'Check your connection and try again.'}
        onRetry={() => {
          void years.refetch();
          onRetryExistingPlan();
        }}
      />
    );
  }

  const canContinue =
    !!fromYearId && !!toYearId && fromYearId !== toYearId && !isCheckingPlan;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-ink-muted">
        Promotion moves students from one academic year to the next. Pick a source year
        (students currently enrolled) and a target year (where they'll move).
      </p>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end">
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            From year
          </label>
          {years.isLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <Select
              value={fromYearId}
              onValueChange={onFromChange}
              options={[{ value: '', label: 'Choose…' }, ...yearOptions]}
            />
          )}
        </div>
        <div className="hidden md:flex items-center justify-center pb-2 text-ink-muted">
          <ArrowsLeftRight size={20} weight="bold" />
        </div>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            To year
          </label>
          {years.isLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <Select
              value={toYearId}
              onValueChange={onToChange}
              options={[{ value: '', label: 'Choose…' }, ...yearOptions]}
            />
          )}
        </div>
      </div>

      {existingPlanCount > 0 ? (
        <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 text-small">
          <strong className="font-medium text-ink">
            {existingPlanCount} planned row{existingPlanCount === 1 ? '' : 's'} exist
          </strong>{' '}
          for this year pair. Continuing will replace them.
        </div>
      ) : null}

      <div className="flex justify-end">
        <Button
          variant="primary"
          size="md"
          onClick={onContinue}
          disabled={!canContinue || isCheckingPlan}
        >
          Load students
          <ArrowRight size={16} weight="bold" />
        </Button>
      </div>
    </div>
  );
}