import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AcademicHomePage from './AcademicHomePage';

vi.mock('../hooks', () => ({
  useCurrentAcademicContext: () => ({
    year: {
      id: 'year-2025',
      name: 'Academic Year 2025',
      start_date: '2025-01-01',
      end_date: '2025-12-31',
      is_current: true,
    },
    term: {
      id: 'term-1',
      name: 'First Term',
      sequence: 1,
      start_date: '2025-01-01',
      end_date: '2025-04-10',
      is_current: true,
      closed_at: null,
    },
    isReady: true,
    isLoading: false,
    error: null,
  }),
  useYears: () => ({ data: [{ id: 'year-2025' }], isLoading: false, error: null }),
  useStreams: () => ({ data: [{ id: 'stream-1' }], isLoading: false, error: null }),
  useGrades: () => ({ data: [{ id: 'grade-1', is_active: true }], isLoading: false, error: null }),
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
  useKeyboardShortcuts: vi.fn(),
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

function renderAcademicHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AcademicHomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AcademicHomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('surfaces the current year and term with links and readable dates', () => {
    renderAcademicHome();

    const frame = screen.getByRole('region', { name: 'Current academic frame' });
    expect(within(frame).getByText('Academic Year 2025')).toBeInTheDocument();
    expect(within(frame).getByText('First Term')).toBeInTheDocument();
    expect(within(frame).getByText('01 Jan 2025 – 31 Dec 2025')).toBeInTheDocument();
    expect(within(frame).getByRole('link', { name: /Academic Year 2025/ })).toHaveAttribute(
      'href',
      '/academic/years/year-2025',
    );
    expect(within(frame).getByRole('link', { name: /First Term/ })).toHaveAttribute(
      'href',
      '/academic/terms/term-1',
    );
  });

  it('provides direct links to calendar planning and event types', () => {
    renderAcademicHome();

    expect(screen.getByRole('link', { name: /School calendar/ })).toHaveAttribute(
      'href',
      '/academic/calendar',
    );
    expect(screen.getByRole('link', { name: /Event types/ })).toHaveAttribute(
      'href',
      '/academic/event-types',
    );
  });
});
