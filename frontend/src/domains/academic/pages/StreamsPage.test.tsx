import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import StreamsPage from './StreamsPage';

const mocks = vi.hoisted(() => ({
  useStreams: vi.fn(),
  canReadYears: true,
  canManageStreams: true,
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
    allowed:
      permission === 'academic.year.read'
        ? mocks.canReadYears
        : permission === 'academic.stream.manage' && mocks.canManageStreams,
    loading: false,
  }),
  Can: ({ permission, children }: { permission: string; children: ReactNode }) =>
    permission !== 'academic.stream.manage' || mocks.canManageStreams ? <>{children}</> : null,
  ActionButton: ({
    permission,
    children,
    disabled,
    onClick,
  }: {
    permission: string;
    children: ReactNode;
    disabled?: boolean;
    onClick?: () => void;
  }) =>
    permission !== 'academic.stream.manage' || mocks.canManageStreams ? (
      <button type="button" disabled={disabled} onClick={onClick}>
        {children}
      </button>
    ) : null,
}));

describe('StreamsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canReadYears = true;
    mocks.canManageStreams = true;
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

  it('uses a scope-aware empty state for read-only users', () => {
    mocks.canReadYears = false;
    mocks.canManageStreams = false;
    mocks.useStreams.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    render(
      <ToastProvider>
        <MemoryRouter>
          <StreamsPage />
        </MemoryRouter>
      </ToastProvider>,
    );

    expect(screen.getByRole('heading', { name: 'No streams available' })).toBeInTheDocument();
    expect(
      screen.getByText('No streams currently appear in your role scope.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Create the first stream for this year.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create stream' })).not.toBeInTheDocument();
  });
});
