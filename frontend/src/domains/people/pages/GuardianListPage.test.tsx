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
  SearchInput: ({
    value,
    onChange,
    placeholder,
  }: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  }) => (
    <input
      aria-label={placeholder}
      placeholder={placeholder}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  ),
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

  it('uses one mobile page heading and offers to clear filters when there are no matches', async () => {
    vi.mocked(api.listGuardians).mockReset().mockResolvedValue({
      items: [],
      total: 0,
      limit: 50,
      offset: 0,
    });

    renderPage();

    expect(screen.getAllByRole('heading', { level: 1, name: 'Guardians' })).toHaveLength(1);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search name, phone, email…' }), {
      target: { value: 'No match' },
    });

    expect(await screen.findByText('No guardians match your filters')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('No guardians yet')).toBeInTheDocument();
  });
});
