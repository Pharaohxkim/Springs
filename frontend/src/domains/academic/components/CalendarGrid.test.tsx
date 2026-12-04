import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarGrid } from './CalendarGrid';
import type { CalendarEvent } from '../types';

const event: CalendarEvent = {
  id: 'event-1',
  year_id: 'year-1',
  event_type_id: 'type-1',
  event_type_code: 'assembly',
  event_type_label: 'Assembly',
  title: 'School assembly',
  description: null,
  start_date: '2025-01-02',
  end_date: '2025-01-03',
  all_day: true,
  start_time: null,
  end_time: null,
  grade_id: null,
  stream_id: null,
  visibility: 'all',
};

describe('CalendarGrid', () => {
  it('shows multi-day events on each date and keeps date and event actions separate', () => {
    const onDayClick = vi.fn();
    const onEventClick = vi.fn();
    render(
      <CalendarGrid
        year={2025}
        month={0}
        events={[event]}
        onDayClick={onDayClick}
        onEventClick={onEventClick}
      />,
    );

    expect(screen.getByRole('button', { name: '2025-01-02, 1 event' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2025-01-03, 1 event' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Assembly: School assembly on 2025-01-02' }));

    expect(onEventClick).toHaveBeenCalledWith(event);
    expect(onDayClick).not.toHaveBeenCalled();
  });

  it('disables day actions when the academic year is locked', () => {
    const onDayClick = vi.fn();
    render(
      <CalendarGrid
        year={2025}
        month={0}
        events={[]}
        dayClickDisabled
        onDayClick={onDayClick}
        onEventClick={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: '2025-01-01, 0 events' })).toBeDisabled();
  });

  it('marks the selected date in the calendar', () => {
    render(
      <CalendarGrid
        year={2025}
        month={0}
        events={[]}
        selectedDate="2025-01-15"
        onDayClick={vi.fn()}
        onEventClick={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: '2025-01-15, 0 events' })).toHaveAttribute(
      'aria-current',
      'date',
    );
  });
});
