import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import AllocationsListPage from './AllocationsListPage';

const mocks = vi.hoisted(() => ({
  allocations: {
    data: {
      items: [] as never[],
      streams_meta: [
        {
          stream_id: 'stream-test',
          stream_name: 'TEST A',
          grade_id: 'grade-1',
          grade_name: 'Grade 1',
          grade_sequence: 1,
          curriculum_subject_count: 8,
        },
      ],
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  },
}));

vi.mock('@/domains/academic', () => ({
  useCurrentAcademicContext: () => ({ year: { id: 'year-test' } }),
  useGrades: () => ({ data: [{ id: 'grade-1', name: 'Grade 1' }] }),
  useYears: () => ({ data: [{ id: 'year-test', name: 'TEST Year', is_current: false }] }),
}));

vi.mock('../../hooks', () => ({
  useAllocations: () => mocks.allocations,
  useEligibleTeachers: () => ({ data: [] }),
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
  useDebounced: (value: string) => value,
  useKeyboardShortcuts: () => undefined,
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../../components/allocation/AllocationDetailDrawer', () => ({
  AllocationDetailDrawer: () => null,
}));

vi.mock('../../components/allocation/CloneAllocationsDrawer', () => ({
  CloneAllocationsDrawer: () => null,
}));

describe('AllocationsListPage', () => {
  beforeEach(() => {
    mocks.allocations.data.items = [];
  });

  it('keeps stream editors reachable before the first allocation exists', () => {
    render(
      <MemoryRouter>
        <AllocationsListPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('0 of 8 subjects assigned')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open editor' })).toHaveAttribute(
      'href',
      '/teaching/allocations/stream/stream-test',
    );
  });
});
