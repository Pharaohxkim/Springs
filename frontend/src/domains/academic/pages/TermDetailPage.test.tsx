import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import TermDetailPage from './TermDetailPage';

const mocks = vi.hoisted(() => ({
  openRefetch: vi.fn(),
  closeRefetch: vi.fn(),
}));

vi.mock('../hooks', () => ({
  useTerm: () => ({
    data: {
      id: 'term-1',
      year_id: 'year-1',
      year_name: 'Academic Year 2025',
      year_locked_at: null,
      name: 'First Term',
      sequence: 1,
      start_date: '2025-01-06',
      end_date: '2025-04-11',
      is_current: true,
      closed_at: null,
      closed_by: null,
      reopened_at: null,
      reopened_by: null,
      editing_window: 'full',
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSetCurrentTerm: () => ({ mutate: vi.fn() }),
  useTermReadiness: (_termId: string | undefined, phase: 'open' | 'close') =>
    phase === 'open'
      ? {
          data: undefined,
          error: new Error('Network unavailable'),
          isLoading: false,
          refetch: mocks.openRefetch,
        }
      : {
          data: {
            term_id: 'term-1',
            phase,
            all_blocking_pass: true,
            checks: [],
          },
          error: null,
          isLoading: false,
          refetch: mocks.closeRefetch,
        },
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

vi.mock('@/foundation/slots', () => ({
  DetailSlots: () => null,
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
  DetailLayout: ({ main, sidebar }: { main: ReactNode; sidebar: ReactNode }) => (
    <div>
      {main}
      <aside>{sidebar}</aside>
    </div>
  ),
}));

vi.mock('../components/TermCloseDialog', () => ({
  TermCloseDialog: () => null,
}));

vi.mock('../components/TermReopenDialog', () => ({
  TermReopenDialog: () => null,
}));

function renderTermDetail() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/academic/terms/term-1']}>
        <Routes>
          <Route path="/academic/terms/:id" element={<TermDetailPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('TermDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('surfaces readiness failures with a retry action while keeping available results', async () => {
    const user = userEvent.setup();
    renderTermDetail();

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not refresh readiness: Network unavailable',
    );
    expect(screen.getByText('0 of 0 checks passed')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(mocks.openRefetch).toHaveBeenCalledOnce();
  });
});
