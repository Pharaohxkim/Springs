import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import StreamsPage from './StreamsPage';

const mocks = vi.hoisted(() => ({
  useStreams: vi.fn(),
}));

vi.mock('../hooks', () => ({
  useYears: () => ({
    data: [
      {
        id: 'year-1',
        name: 'Academic Year 2025',
        start_date: '2025-01-01',
        end_date: '2025-12-31',
        is_current: true,
        locked_at: null,
      },
    ],
    error: null,
    refetch: vi.fn(),
  }),
  useGrades: () => ({
    data: [{ id: 'grade-1', name: 'Grade 1', is_active: true }],
    error: null,
    refetch: vi.fn(),
  }),
  useStreams: mocks.useStreams,
  useCreateStream: () => ({ mutate: vi.fn(), isPending: false }),
  useCloneStreams: () => ({ mutate: vi.fn(), isPending: false }),
  useSuggestStreamName: () => ({ mutate: vi.fn() }),
}));

vi.mock('@/foundation/permissions', () => ({
  useCan: (permission: string) => ({
    allowed: permission === 'academic.year.read' || permission === 'academic.stream.manage',
    loading: false,
  }),
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
  ActionButton: ({
    children,
    disabled,
    onClick,
  }: {
    children: ReactNode;
    disabled?: boolean;
    onClick?: () => void;
  }) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

describe('StreamsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useStreams.mockReturnValue({
      data: [
        {
          id: 'stream-active',
          year_id: 'year-1',
          year_name: 'Academic Year 2025',
          grade_id: 'grade-1',
          grade_name: 'Grade 1',
          name: 'Grade 1 · A',
          capacity: 30,
          class_teacher_id: null,
          class_teacher_name: null,
          is_active: true,
        },
        {
          id: 'stream-inactive',
          year_id: 'year-1',
          year_name: 'Academic Year 2025',
          grade_id: 'grade-1',
          grade_name: 'Grade 1',
          name: 'Grade 1 · B',
          capacity: 30,
          class_teacher_id: null,
          class_teacher_name: null,
          is_active: false,
        },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('includes inactive streams by default and offers an explicit status filter', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MemoryRouter>
          <StreamsPage />
        </MemoryRouter>
      </ToastProvider>,
    );

    expect(mocks.useStreams).toHaveBeenLastCalledWith({
      year_id: 'year-1',
      grade_id: null,
      active: null,
    });
    expect(screen.getAllByText('inactive').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(screen.getByRole('option', { name: 'Active' }));

    expect(mocks.useStreams).toHaveBeenLastCalledWith({
      year_id: 'year-1',
      grade_id: null,
      active: true,
    });
  });
});
