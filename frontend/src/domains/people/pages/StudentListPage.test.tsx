import { useEffect } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/foundation/design';
import StudentListPage from './StudentListPage';

const studentQueryState = vi.hoisted(() => ({
  hasNextPage: false,
  isFetchNextPageError: false,
  fetchNextPage: vi.fn(),
}));

vi.mock('@/domains/academic', () => ({
  useCurrentAcademicContext: () => ({ year: null }),
  useGrades: () => ({ data: [] }),
  useStreams: () => ({ data: [] }),
  useYears: () => ({ data: [] }),
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
  useMediaQuery: () => true,
  useKeyboardShortcuts: (shortcuts: Record<string, (event: KeyboardEvent) => void>) => {
    useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) => {
        shortcuts[event.key]?.(event);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [shortcuts]);
  },
  MobileFAB: () => null,
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/foundation/session/useMyScope', () => ({
  useMyScope: () => ({
    scope: {
      is_admin: true,
      is_scoped: false,
      is_self_only: false,
      stream_ids: [],
      student_ids: [],
      subject_ids: [],
      staff_record_id: null,
      role_labels: ['school admin'],
      display_name: 'School Admin',
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../hooks', () => ({
  useStudentOverviewCounts: () => ({
    data: { active: 1, suspended: 0 },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useStudentsInfinite: () => ({
    data: {
      pages: [
        {
          total: 1,
          items: [
            {
              id: 'student-1',
              admission_number: 'SSA-2026-001',
              full_name: 'Angel Wanjeri',
              first_name: 'Angel',
              last_name: 'Wanjeri',
              date_of_birth: '2013-09-05',
              age: 13,
              gender: 'female',
              photo_url: null,
              status: 'active',
              enrolled_on: '2026-01-01',
              exited_on: null,
              exit_reason: null,
              medical_alert: false,
              current_stream_id: null,
              stream_name: null,
              grade_name: null,
              created_at: '2026-01-01T00:00:00Z',
            },
          ],
        },
      ],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    hasNextPage: studentQueryState.hasNextPage,
    isFetchNextPageError: studentQueryState.isFetchNextPageError,
    refetch: vi.fn(),
    fetchNextPage: studentQueryState.fetchNextPage,
  }),
}));

vi.mock('../components/BulkActionBar', () => ({
  BulkActionBar: () => null,
}));

vi.mock('../components/TransferDrawer', () => ({
  TransferDrawer: () => null,
}));

vi.mock('../components/ChangeStatusDrawer', () => ({
  ChangeStatusDrawer: () => null,
}));

describe('StudentListPage desktop preview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    studentQueryState.hasNextPage = false;
    studentQueryState.isFetchNextPageError = false;
  });

  it('starts with the full table and returns focus to the row after closing the preview', async () => {
    render(
      <TooltipProvider>
        <MemoryRouter>
          <StudentListPage />
        </MemoryRouter>
      </TooltipProvider>,
    );

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Grade & stream' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close student preview' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preview Angel Wanjeri' }));

    expect(screen.getByRole('heading', { name: 'Angel Wanjeri' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close student preview' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close student preview' }));

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close student preview' })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Preview Angel Wanjeri' })).toHaveFocus();
    });
  });

  it('closes the preview before clearing bulk selection with Escape', async () => {
    render(
      <TooltipProvider>
        <MemoryRouter>
          <StudentListPage />
        </MemoryRouter>
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Angel Wanjeri' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview Angel Wanjeri' }));
    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.getByRole('table')).toBeInTheDocument();
    });
    expect(screen.getByRole('checkbox', { name: 'Select Angel Wanjeri' })).toBeChecked();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.getByRole('checkbox', { name: 'Select Angel Wanjeri' })).not.toBeChecked();
  });

  it('explains and retries a failed next-page request when the alert filter has no loaded matches', () => {
    studentQueryState.hasNextPage = true;
    studentQueryState.isFetchNextPageError = true;

    render(
      <TooltipProvider>
        <MemoryRouter>
          <StudentListPage />
        </MemoryRouter>
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Filter students with medical alerts/ }));

    expect(
      screen.getByText(
        'Could not load the next group of students. Retry to check for more matches.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry loading students' }));
    expect(studentQueryState.fetchNextPage).toHaveBeenCalledOnce();
  });
});
