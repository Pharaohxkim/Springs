import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TimetableSlotItem } from '../../types';
import { StreamTeacherWorkloadSummary } from './StreamTeacherWorkloadSummary';

function slot(id: string, teacherId: string, teacherName: string): TimetableSlotItem {
  return {
    id,
    day_of_week: 1,
    period_index: 1,
    allocation_id: `allocation-${id}`,
    subject_id: `subject-${id}`,
    subject_name: 'Mathematics',
    subject_code: 'MAT',
    subject_color: '#4A6FA5',
    teacher_profile_id: teacherId,
    teacher_name: teacherName,
    room_id: null,
    room_name: null,
  };
}

describe('StreamTeacherWorkloadSummary', () => {
  it('groups scheduled periods by teacher', () => {
    render(
      <StreamTeacherWorkloadSummary
        slots={[
          slot('slot-1', 'teacher-1', 'Taylor Reed'),
          slot('slot-2', 'teacher-1', 'Taylor Reed'),
          slot('slot-3', 'teacher-2', 'Alex Morgan'),
        ]}
      />,
    );

    expect(screen.getByText('3 periods')).toBeInTheDocument();
    expect(screen.getByText('Taylor Reed')).toBeInTheDocument();
    expect(screen.getByText('2 periods')).toBeInTheDocument();
    expect(screen.getByText('Alex Morgan')).toBeInTheDocument();
    expect(screen.getByText('1 period')).toBeInTheDocument();
  });
});
