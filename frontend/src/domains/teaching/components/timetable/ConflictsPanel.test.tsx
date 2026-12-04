import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConflictsPanel } from './ConflictsPanel';

describe('ConflictsPanel', () => {
  it('shows readable conflict context and opens the affected slot', () => {
    const onJumpToSlot = vi.fn();
    render(
      <ConflictsPanel
        blocking={[
          {
            kind: 'teacher_double_book',
            message: 'A teacher is already scheduled elsewhere.',
            day_of_week: 2,
            period_index: 3,
            teacher_name: 'Taylor Reed',
            subject_name: 'English',
          },
        ]}
        warnings={[
          {
            kind: 'under_scheduled',
            message: 'Mathematics: 3 of 6 periods scheduled',
            subject_name: 'Mathematics',
            scheduled: 3,
            target: 6,
          },
        ]}
        onJumpToSlot={onJumpToSlot}
      />,
    );

    expect(screen.getByText('Teacher double-booking')).toBeInTheDocument();
    expect(screen.getByText(/Tuesday · Period 3 · Subject: English · Teacher: Taylor Reed/)).toBeInTheDocument();
    expect(screen.getByText('Below allocated periods').closest('p')).toHaveTextContent(
      'Mathematics: 3 of 6 periods scheduled',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open slot' }));
    expect(onJumpToSlot).toHaveBeenCalledWith(2, 3);
  });
});
