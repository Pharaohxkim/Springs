import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api/guardians';
import GuardianListPage from './GuardianListPage';

vi.mock('../api/guardians', () => ({
  listGuardians: vi.fn(),
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  useMediaQuery: () => false,
  useKeyboardShortcuts: vi.fn(),
  MobileFAB: () => null,
}));

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <GuardianListPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('GuardianListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.listGuardians)
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce({ items: [], total: 0, limit: 50, offset: 0 });
  });

  it('distinguishes a failed request from an empty guardian list and can retry', async () => {
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
    expect(screen.queryByText('No guardians yet')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('No guardians yet')).toBeInTheDocument();
    await waitFor(() => {
      expect(api.listGuardians).toHaveBeenCalledTimes(2);
    });
  });
});
