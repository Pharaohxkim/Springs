import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TimetableLandingPage from './TimetableLandingPage';

const mocks = vi.hoisted(() => ({
  canReadAll: false,
  canAmend: false,
  overviewError: false,
  refetch: vi.fn(),
}));

vi.mock('@/foundation/permissions', () => ({
  useCan: (permission: string) => ({
    allowed: permission === 'teaching.timetable.read_all'
      ? mocks.canReadAll
      : permission === 'teaching.timetable.amend' && mocks.canAmend,
    loading: false,
  }),
}));

vi.mock('@/domains/academic', () => ({
  useGrades: () => ({ data: [] }),
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
  SearchInput: () => null,
  useDebounced: (value: string) => value,
}));

vi.mock('../../hooks', () => ({
  useTimetableOverview: () => ({
    data: mocks.overviewError ? undefined : {
      streams: [{
        stream_id: 'stream-1',
        stream_name: 'Grade 1 · A',
        grade_id: 'grade-1',
        grade_name: 'Grade 1',
        grade_sequence: 1,
        year_id: 'year-1',
        year_name: 'Academic Year 2025',
        has_draft: false,
        published_version: null,
        stale_slot_count: 0,
      }],
    },
    isLoading: false,
    isError: mocks.overviewError,
    error: mocks.overviewError ? new Error('Missing teaching.timetable.read_all') : null,
    refetch: mocks.refetch,
  }),
}));

function LocationDisplay() {
  const location = useLocation();
  return <output aria-label="Current route">{location.pathname}</output>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/teaching/timetable']}>
      <TimetableLandingPage />
      <LocationDisplay />
    </MemoryRouter>,
  );
}

describe('TimetableLandingPage', () => {
  beforeEach(() => {
    mocks.canReadAll = false;
    mocks.canAmend = false;
    mocks.overviewError = false;
    mocks.refetch.mockReset();
  });

  it('keeps admin links hidden and opens a read-only stream view for readers', () => {
    renderPage();

    expect(screen.queryByRole('link', { name: 'Templates' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Rooms' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Grade 1 · A'));

    expect(screen.getByLabelText('Current route')).toHaveTextContent(
      '/teaching/timetable/view/stream-1',
    );
  });

  it('shows admin navigation and opens the editor for timetable administrators', () => {
    mocks.canReadAll = true;
    mocks.canAmend = true;
    renderPage();

    expect(screen.getByRole('link', { name: 'Templates' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rooms' })).toBeInTheDocument();

    fireEvent.click(screen.getByText('Grade 1 · A'));

    expect(screen.getByLabelText('Current route')).toHaveTextContent(
      '/teaching/timetable/stream/stream-1',
    );
  });

  it('shows and retries an overview error instead of reporting no streams', () => {
    mocks.overviewError = true;
    renderPage();

    expect(screen.getByText('Could not load timetable')).toBeInTheDocument();
    expect(screen.getByText('Missing teaching.timetable.read_all')).toBeInTheDocument();
    expect(screen.queryByText('No active streams found for the current year.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});
