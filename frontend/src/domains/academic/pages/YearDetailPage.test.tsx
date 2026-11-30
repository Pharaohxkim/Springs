import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import YearDetailPage from './YearDetailPage';

const mocks = vi.hoisted(() => ({
  createTerm: vi.fn(),
  refetch: vi.fn(),
  thirdTermEndDate: '2025-12-31',
}));

vi.mock('../hooks', () => ({
  useYear: () => ({
    data: {
      id: 'year-1',
      name: 'Academic Year 2025',
      start_date: '2025-01-01',
      end_date: '2025-12-31',
      is_current: true,
      locked_at: null,
      locked_by: null,
      notes: null,
      created_at: '2024-12-01T10:00:00Z',
      updated_at: '2025-01-01T10:00:00Z',
      terms: [
        {
          id: 'term-3',
          name: 'Third Term',
          sequence: 3,
          start_date: '2025-09-01',
          end_date: mocks.thirdTermEndDate,
          is_current: false,
          closed_at: null,
          reopened_at: null,
        },
        {
          id: 'term-1',
          name: 'First Term',
          sequence: 1,
          start_date: '2025-01-01',
          end_date: '2025-04-10',
          is_current: true,
          closed_at: null,
          reopened_at: null,
        },
        {
          id: 'term-2',
          name: 'Second Term',
          sequence: 2,
          start_date: '2025-05-01',
          end_date: '2025-08-10',
          is_current: false,
          closed_at: '2025-08-11T09:00:00Z',
          reopened_at: null,
        },
      ],
    },
    isLoading: false,
    error: null,
    refetch: mocks.refetch,
  }),
  useUpdateYear: () => ({ mutate: vi.fn(), isPending: false }),
  useSetCurrentYear: () => ({ mutate: vi.fn(), isPending: false }),
  useLockYear: () => ({ mutate: vi.fn(), isPending: false }),
  useUnlockYear: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateTerm: () => ({ mutate: mocks.createTerm, isPending: false }),
}));

vi.mock('@/foundation/permissions', () => ({
  ActionButton: ({ children }: { children: ReactNode }) => <>{children}</>,
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
  DetailLayout: ({ main, sidebar }: { main: ReactNode; sidebar: ReactNode }) => (
    <div>
      {main}
      <aside>{sidebar}</aside>
    </div>
  ),
  FormDrawer: ({
    open,
    title,
    description,
    children,
    footer,
  }: {
    open: boolean;
    title: string;
    description: string;
    children: ReactNode;
    footer: ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <p>{description}</p>
        {children}
        {footer}
      </div>
    ) : null,
}));

function renderYearDetail() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/academic/years/year-1']}>
        <Routes>
          <Route path="/academic/years/:id" element={<YearDetailPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('YearDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.thirdTermEndDate = '2025-12-31';
  });

  it('orders terms and links each row without nesting interactive links', () => {
    renderYearDetail();

    const termLinks = screen.getAllByRole('link').filter((link) =>
      link.getAttribute('href')?.startsWith('/academic/terms/'),
    );
    expect(termLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/academic/terms/term-1',
      '/academic/terms/term-2',
      '/academic/terms/term-3',
    ]);
    expect(termLinks.every((link) => link.querySelector('a') === null)).toBe(true);
    expect(screen.queryByRole('link', { name: /manage terms/i })).not.toBeInTheDocument();
  });

  it('creates a term with the next sequence from the year details', async () => {
    const user = userEvent.setup();
    renderYearDetail();

    await user.click(screen.getByRole('button', { name: 'Add term' }));

    const dialog = screen.getByRole('dialog', { name: 'Add academic term' });
    expect(within(dialog).getByText('Sequence 4 · added after the existing terms')).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Start date/), {
      target: { value: '2025-08-15' },
    });
    fireEvent.change(within(dialog).getByLabelText(/End date/), {
      target: { value: '2025-08-25' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Add term' }));

    expect(mocks.createTerm).toHaveBeenCalledWith(
      {
        year_id: 'year-1',
        name: 'Term 4',
        sequence: 4,
        start_date: '2025-08-15',
        end_date: '2025-08-25',
      },
      expect.any(Object),
    );
  });

  it('flags term dates that exceed the academic-year range', () => {
    mocks.thirdTermEndDate = '2026-01-16';
    renderYearDetail();

    const warning = screen.getByRole('status', { name: 'Term date warning' });
    expect(warning).toHaveTextContent(
      'Third Term ends 16 Jan 2026, after the year ends',
    );
    expect(within(warning).getByRole('link', { name: 'Review term' })).toHaveAttribute(
      'href',
      '/academic/terms/term-3',
    );
  });
});
