import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api/students';
import type { HistoryEntry } from '../types';
import { StreamHistoryTimeline } from './StreamHistoryTimeline';

vi.mock('../api/students', () => ({
  getStudentHistory: vi.fn(),
}));

function renderTimeline() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StreamHistoryTimeline studentId="student-1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('StreamHistoryTimeline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows a reverse-chronological timeline with stream and status details', async () => {
    const history: HistoryEntry[] = [
      {
        kind: 'stream',
        occurred_at: '2026-01-03T00:00:00Z',
        occurred_on: '2026-01-03',
        stream_id: 'stream-1',
        stream_name: 'A',
        grade_name: 'Grade 1',
        reason: 'Initial enrolment',
        ended_on: '2026-03-31',
      },
      {
        kind: 'stream',
        occurred_at: '2026-04-01T00:00:00Z',
        occurred_on: '2026-04-01',
        stream_id: 'stream-2',
        stream_name: 'B',
        grade_name: 'Grade 2',
        reason: 'Promoted to next grade',
        ended_on: null,
      },
      {
        kind: 'audit',
        occurred_at: '2026-04-01T09:00:00Z',
        event_type: 'people.student.transferred',
        target_ref: 'student:student-1',
        payload: {
          to_stream_id: 'stream-2',
          effective_date: '2026-04-01',
          reason: 'Promoted to next grade',
        },
      },
      {
        kind: 'audit',
        occurred_at: '2026-05-10T12:00:00Z',
        event_type: 'people.student.status_changed',
        target_ref: 'student:student-1',
        payload: {
          from_status: 'active',
          to_status: 'suspended',
          reason: 'Pending review',
        },
      },
    ];
    vi.mocked(api.getStudentHistory).mockResolvedValue(history);

    renderTimeline();

    const timeline = await screen.findByRole('list');
    const events = within(timeline).getAllByRole('listitem');
    expect(events).toHaveLength(3);
    expect(events[0]).toHaveTextContent('Status changed');
    expect(events[0]).toHaveTextContent('Active → Suspended');
    expect(events[0]).toHaveTextContent('Reason: Pending review');
    expect(events[1]).toHaveTextContent('Transferred');
    expect(events[1]).toHaveTextContent('Grade 2 · B');
    expect(events[1]).toHaveTextContent('Reason: Promoted to next grade');
    expect(events[2]).toHaveTextContent('Enrolled');
    expect(within(events[1]).getByRole('link', { name: 'Grade 2 · B' })).toHaveAttribute(
      'href',
      '/academic/streams/stream-2',
    );
    expect(screen.getByText('3 events')).toBeInTheDocument();
  });

  it('shows a retryable error instead of treating a failed request as an empty history', async () => {
    vi.mocked(api.getStudentHistory)
      .mockRejectedValueOnce(new Error('Permission denied'))
      .mockResolvedValueOnce([]);

    renderTimeline();

    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied');
    expect(screen.queryByText('No history yet')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No history yet')).toBeInTheDocument();
    expect(api.getStudentHistory).toHaveBeenCalledTimes(2);
  });
});
