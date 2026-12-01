import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import GuardianEditPage from './GuardianEditPage';

const mocks = vi.hoisted(() => ({
  refetch: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock('../hooks', () => ({
  useGuardian: () => ({
    data: undefined,
    isLoading: false,
    error: new Error('Guardian service unavailable'),
    refetch: mocks.refetch,
  }),
  useUpdateGuardian: () => ({ mutateAsync: mocks.mutateAsync }),
}));

describe('GuardianEditPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('distinguishes a failed guardian load from a missing guardian and allows retry', () => {
    render(
      <ToastProvider>
        <MemoryRouter>
          <GuardianEditPage />
        </MemoryRouter>
      </ToastProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Guardian service unavailable');
    expect(screen.queryByText('Guardian not found')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});
