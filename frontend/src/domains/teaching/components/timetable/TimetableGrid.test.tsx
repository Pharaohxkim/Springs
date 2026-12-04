import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TimetableGrid } from './TimetableGrid';

const periods = [
  {
    id: 'monday-period-1',
    day_of_week: 1,
    index: 1,
    name: 'Period 1',
    start_time: '08:00',
    end_time: '08:40',
    is_break: false,
  },
  {
    id: 'tuesday-period-1',
    day_of_week: 2,
    index: 1,
    name: 'Period 1',
    start_time: '08:00',
    end_time: '08:40',
    is_break: false,
  },
];

describe('TimetableGrid', () => {
  it('switches between a single weekday and the full week', () => {
    render(<TimetableGrid periods={periods} slots={[]} editable />);

    const table = screen.getByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'Mon' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Tue' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show Tue' }));

    expect(within(table).queryByRole('columnheader', { name: 'Mon' })).not.toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Tue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empty slot Tue period 1' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Week' }));

    expect(within(table).getByRole('columnheader', { name: 'Mon' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Tue' })).toBeInTheDocument();
  });

  it('keeps scheduled cells visible while de-emphasizing non-matching focus filters', () => {
    const slots = [
      {
        id: 'monday-slot',
        day_of_week: 1,
        period_index: 1,
        allocation_id: 'allocation-1',
        subject_id: 'subject-1',
        subject_name: 'Mathematics',
        subject_code: 'MAT',
        subject_color: '#4A6FA5',
        teacher_profile_id: 'teacher-1',
        teacher_name: 'Taylor Reed',
        room_id: null,
        room_name: null,
      },
      {
        id: 'tuesday-slot',
        day_of_week: 2,
        period_index: 1,
        allocation_id: 'allocation-2',
        subject_id: 'subject-2',
        subject_name: 'English',
        subject_code: 'ENG',
        subject_color: '#5C9E8F',
        teacher_profile_id: 'teacher-2',
        teacher_name: 'Alex Morgan',
        room_id: null,
        room_name: null,
      },
    ];

    render(
      <TimetableGrid
        periods={periods}
        slots={slots}
        editable
        focusTeacherId="teacher-1"
      />,
    );

    expect(screen.getByRole('button', { name: /Taylor Reed/ })).not.toHaveClass('opacity-25');
    expect(screen.getByRole('button', { name: /Alex Morgan/ })).toHaveClass('opacity-25');
  });
});
