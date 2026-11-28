import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api/students';
import AlumniPage from './AlumniPage';

vi.mock('../api/students', () => ({
  listAlumni: vi.fn(),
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
    placeholder: string;
  }) => (
    <input
      aria-label={placeholder}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  ),
}));

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AlumniPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AlumniPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.listAlumni)
      .mockRejectedValueOnce(new Error('Alumni query unavailable'))
      .mockResolvedValueOnce({ items: [], total: 0, limit: 50, offset: 0 });
  });

  it('shows a retryable load error instead of an empty alumni state', async () => {
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Alumni query unavailable');
    expect(screen.queryByText('No alumni records')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('No alumni records')).toBeInTheDocument();
    await waitFor(() => {
      expect(api.listAlumni).toHaveBeenCalledTimes(2);
    });
  });
});
