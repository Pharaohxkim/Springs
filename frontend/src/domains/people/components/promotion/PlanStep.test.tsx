import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlanStep } from './PlanStep';

vi.mock('@/domains/academic', () => ({
  useGrades: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useYears: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useStreams: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
}));

function renderPlanStep({
  error = null,
  onRetry = vi.fn(),
}: {
  error?: Error | null;
  onRetry?: () => void;
} = {}) {
  return render(
    <PlanStep
      toYearId="target-year"
      candidates={[]}
      isLoading={false}
      error={error}
      onRetry={onRetry}
      onBack={vi.fn()}
      onSave={vi.fn()}
      isSaving={false}
    />,
  );
}

describe('PlanStep', () => {
  it('shows the empty-candidate state instead of loading forever', () => {
    renderPlanStep();

    expect(screen.getByText('No active students in the source year.')).toBeInTheDocument();
    expect(screen.queryByText('Executing promotion…')).not.toBeInTheDocument();
  });

  it('surfaces candidate-query failures and retries them', () => {
    const onRetry = vi.fn();
    renderPlanStep({ error: new Error('Candidates unavailable'), onRetry });

    expect(screen.getByRole('alert')).toHaveTextContent('Candidates unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
