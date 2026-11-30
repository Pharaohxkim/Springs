import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import YearsPage from './YearsPage';

vi.mock('../hooks', () => ({
  useYears: () => ({
    data: [
      {
        id: 'year-2025',
        name: 'Academic Year 2025',
        start_date: '2025-01-06',
        end_date: '2025-12-05',
        is_current: true,
        locked_at: null,
        notes: null,
        term_count: 3,
        stream_count: 4,
      },
    ],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useCreateYear: () => ({ mutate: vi.fn(), isPending: false }),
  useSetCurrentYear: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/foundation/permissions', () => ({
  ActionButton: ({
    children,
    onClick,
  }: {
    children: ReactNode;
    onClick: () => void;
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

describe('YearsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('surfaces the current year with its date range and structure counts', () => {
    render(
      <ToastProvider>
        <MemoryRouter>
          <YearsPage />
        </MemoryRouter>
      </ToastProvider>,
    );

    const currentYear = screen.getByRole('region', { name: 'Current academic year' });
    expect(within(currentYear).getByRole('link', { name: 'Academic Year 2025' })).toHaveAttribute(
      'href',
      '/academic/years/year-2025',
    );
    expect(within(currentYear).getByText('06 Jan 2025 – 05 Dec 2025')).toBeInTheDocument();
    expect(within(currentYear).getByText('3 terms · 4 streams')).toBeInTheDocument();
  });
});
