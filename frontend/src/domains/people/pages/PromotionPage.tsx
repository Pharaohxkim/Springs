import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, ErrorState, Skeleton, Button, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useYears } from '@/domains/academic';
import {
  usePromotionCandidates,
  usePromotionPlan,
  usePlanPromotion,
  useExecutePromotion,
} from '../hooks';
import { SetupStep } from '../components/promotion/SetupStep';
import { PlanStep } from '../components/promotion/PlanStep';
import { ReviewStep } from '../components/promotion/ReviewStep';
import { ExecuteStep } from '../components/promotion/ExecuteStep';
import type { PromotionPlanInput } from '../types';

type Phase = 'setup' | 'plan' | 'review' | 'execute';

const STEPS: Array<{ id: Phase; label: string }> = [
  { id: 'setup', label: 'Years' },
  { id: 'plan', label: 'Assign' },
  { id: 'review', label: 'Review' },
  { id: 'execute', label: 'Execute' },
];

export default function PromotionPage() {
  const nav = useNavigate();
  const toast = useToast();
  const years = useYears();

  const [phase, setPhase] = useState<Phase>('setup');
  const [fromYearId, setFromYearId] = useState('');
  const [toYearId, setToYearId] = useState('');

  const candidates = usePromotionCandidates(phase !== 'setup' ? fromYearId : null);
  const existingPlan = usePromotionPlan(fromYearId || null, toYearId || null);
  const planMutation = usePlanPromotion();
  const executeMutation = useExecutePromotion();

  const phaseIndex = STEPS.findIndex((s) => s.id === phase);

  const onSetupContinue = () => {
    if (!fromYearId || !toYearId || fromYearId === toYearId) return;
    setPhase('plan');
  };

  const onPlanSave = (rows: PromotionPlanInput[]) => {
    planMutation.mutate(
      { fromYearId, toYearId, rows },
      {
        onSuccess: (res) => {
          toast.success('Plan saved', `${res.planned} row${res.planned === 1 ? '' : 's'} planned`);
          setPhase('review');
        },
        onError: (err) => toast.error('Could not save plan', err.message),
      },
    );
  };

  const onExecute = () => {
    setPhase('execute');
    executeMutation.mutate(
      { fromYearId, toYearId },
      {
        onSuccess: (res) => {
          toast.success(
            'Promotion executed',
            `${res.executed} student${res.executed === 1 ? '' : 's'} promoted`,
          );
        },
        onError: (err) => toast.error('Execution failed', err.message),
      },
    );
  };

  const onRetryFailed = () => {
    executeMutation.mutate(
      { fromYearId, toYearId },
      {
        onSuccess: (res) => {
          toast.info('Retry complete', `${res.executed} additional student(s) promoted`);
        },
      },
    );
  };

  const reset = () => {
    setFromYearId('');
    setToYearId('');
    setPhase('setup');
    executeMutation.reset();
    planMutation.reset();
    nav('/people');
  };

  const subtitle = useMemo(() => {
    const fromName = years.data?.find((y) => y.id === fromYearId)?.name;
    const toName = years.data?.find((y) => y.id === toYearId)?.name;
    switch (phase) {
      case 'setup':
        return 'Move students from one academic year to the next.';
      case 'plan':
        return `Assign each student a target stream in ${toName}.`;
      case 'review':
        return `Confirm ${fromName} → ${toName}.`;
      case 'execute':
        return `Executing promotion to ${toName}.`;
    }
  }, [phase, fromYearId, toYearId, years.data]);

  return (
    <PageWrapper>
      <PageHeader
        title="Promote students"
        subtitle={subtitle}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Promotions' },
        ]}
      />

      <ol className="flex items-center gap-2 mb-8 flex-wrap">
        {STEPS.map((step, i) => {
          const isDone = i < phaseIndex;
          const isCurrent = i === phaseIndex;
          return (
            <li key={step.id} className="flex items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-pill text-caption font-medium ${
                  isDone
                    ? 'bg-petrol text-ink-inverse'
                    : isCurrent
                      ? 'bg-petrol/15 text-ink border border-petrol/40'
                      : 'bg-paper-sunk text-ink-muted'
                }`}
              >
                {isDone ? '✓' : i + 1}
              </span>
              <span
                className={`text-small ${isCurrent ? 'text-ink font-medium' : 'text-ink-muted'}`}
              >
                {step.label}
              </span>
              {i < STEPS.length - 1 ? (
                <span className="mx-1 text-ink-faint">/</span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <section className="bg-paper-raised border border-line rounded-md p-6">
        {phase === 'setup' ? (
          <SetupStep
            fromYearId={fromYearId}
            toYearId={toYearId}
            onFromChange={setFromYearId}
            onToChange={setToYearId}
            onContinue={onSetupContinue}
            existingPlanCount={existingPlan.data?.filter((r) => r.status === 'planned').length ?? 0}
            isCheckingPlan={existingPlan.isLoading}
            existingPlanError={existingPlan.error}
            onRetryExistingPlan={() => {
              void existingPlan.refetch();
            }}
          />
        ) : null}

        {phase === 'plan' ? (
          <PlanStep
            toYearId={toYearId}
            candidates={candidates.data ?? []}
            isLoading={candidates.isLoading}
            error={candidates.error}
            onRetry={() => {
              void candidates.refetch();
            }}
            onBack={() => setPhase('setup')}
            onSave={onPlanSave}
            isSaving={planMutation.isPending}
          />
        ) : null}

        {phase === 'review' && existingPlan.isFetching ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full rounded-md" />
            <Skeleton className="h-64 w-full rounded-md" />
          </div>
        ) : null}

        {phase === 'review' && existingPlan.isError ? (
          <div className="flex flex-col gap-4">
            <ErrorState
              title="Couldn't load the promotion plan"
              message={existingPlan.error.message || 'Check your connection and try again.'}
              onRetry={() => {
                void existingPlan.refetch();
              }}
            />
            <div className="flex justify-end">
              <Button variant="secondary" size="md" onClick={() => setPhase('plan')}>
                Back to planning
              </Button>
            </div>
          </div>
        ) : null}

        {phase === 'review' && !existingPlan.isFetching && !existingPlan.isError ? (
          <ReviewStep
            rows={existingPlan.data ?? []}
            onBack={() => setPhase('plan')}
            onExecute={onExecute}
            isExecuting={false}
          />
        ) : null}

        {phase === 'execute' ? (
          <ExecuteStep
            result={executeMutation.data ?? null}
            error={executeMutation.error}
            onReset={reset}
            onRetryFailed={onRetryFailed}
          />
        ) : null}
      </section>
    </PageWrapper>
  );
}