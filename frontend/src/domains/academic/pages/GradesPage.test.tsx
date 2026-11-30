import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import GradesPage from './GradesPage';

const mocks = vi.hoisted(() => ({
  grades: [
    { id: 'grade-1', name: 'Grade 1', sequence: 1, is_active: true, stream_count: 2 },
    { id: 'grade-2', name: 'Grade 2', sequence: 2, is_active: false, stream_count: 1 },
  ],
  error: null as Error | null,
  refetch: vi.fn(),
  toggle: vi.fn(),
}));

vi.mock('../hooks', () => ({
  useGrades: () => ({
    data: mocks.grades,
    isLoading: false,
    error: mocks.error,
    refetch: mocks.refetch,
  }),
  useToggleGrade: () => ({ mutate: mocks.toggle, isPending: false }),
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

describe('GradesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.error = null;
  });

  it('keeps cached grades visible when refresh fails and offers a retry', async () => {
    const user = userEvent.setup();
    mocks.error = new Error('The server could not be reached');

    render(
      <ToastProvider>
        <MemoryRouter>
          <GradesPage />
        </MemoryRouter>
      </ToastProvider>,
    );

    expect(screen.getByText('Grade 1')).toBeInTheDocument();
    expect(screen.getByText('Grade 2')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Showing saved grades. The latest refresh failed: The server could not be reached',
    );

    const summary = screen.getByRole('region', { name: 'Grade summary' });
    expect(within(summary).getByText('Total grades')).toBeInTheDocument();
    expect(within(summary).getByText('Active grades')).toBeInTheDocument();
    expect(within(summary).getByText('Streams across grades')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});
