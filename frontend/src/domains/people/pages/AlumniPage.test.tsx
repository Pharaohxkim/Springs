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
      placeholder={placeholder}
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

  it('lets users clear filters from the filtered empty state', async () => {
    vi.mocked(api.listAlumni).mockReset().mockResolvedValue({
      items: [],
      total: 0,
      limit: 50,
      offset: 0,
    });

    renderPage();

    expect(screen.getAllByRole('heading', { level: 1, name: 'Alumni' })).toHaveLength(1);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search name or admission…' }), {
      target: { value: 'No match' },
    });

    expect(await screen.findByText('No alumni match your filters')).toBeInTheDocument();
    const clearButton = screen.getAllByRole('button', { name: 'Clear filters' })[0];
    if (!clearButton) throw new Error('Expected the clear-filters button to be rendered.');
    fireEvent.click(clearButton);
    expect(await screen.findByText('No alumni records')).toBeInTheDocument();
  });

  it('shows a retry action when loading another page fails', async () => {
    const alumni = {
      id: 'student-1',
      admission_number: 'SSA-2026-001',
      full_name: 'Angel Wanjeri',
      photo_url: null,
      status: 'graduated' as const,
      enrolled_on: '2020-01-01',
      exited_on: '2026-11-30',
      exit_reason: null,
      last_stream_name: null,
      last_grade_name: 'Grade 9',
    };
    vi.mocked(api.listAlumni)
      .mockReset()
      .mockResolvedValueOnce({ items: [alumni], total: 2, limit: 50, offset: 0 })
      .mockRejectedValueOnce(new Error('Next page unavailable'))
      .mockResolvedValueOnce({ items: [], total: 2, limit: 50, offset: 50 });

    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByText('Couldn’t load more alumni.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(api.listAlumni).toHaveBeenCalledTimes(3);
    });
    expect(screen.queryByText('Couldn’t load more alumni.')).not.toBeInTheDocument();
  });
});
