import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { StaffTeachingScheduleSection } from './StaffTeachingScheduleSection';
import { StaffWeeklyScheduleSection } from './StaffWeeklyScheduleSection';

const mocks = vi.hoisted(() => ({
  canReadAllWorkloads: false,
  useTeacherAllocations: vi.fn(),
  useTeacherTimetable: vi.fn(),
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({
    permission,
    children,
  }: {
    permission: string;
    children: ReactNode;
  }) => (permission === 'teaching.workload.read_all' && mocks.canReadAllWorkloads
    ? <>{children}</>
    : null),
}));

vi.mock('../../hooks', () => ({
  useTeacherAllocations: mocks.useTeacherAllocations,
  useTeacherTimetable: mocks.useTeacherTimetable,
}));

vi.mock('../timetable/TeacherWeekGrid', () => ({
  TeacherWeekGrid: () => <div>Teacher timetable grid</div>,
}));

function renderSections() {
  const context = {
    entity: 'staff',
    entityId: 'staff-1',
    entityData: { profile_id: 'teacher-1' },
  };

  return render(
    <MemoryRouter>
      <StaffTeachingScheduleSection {...context} />
      <StaffWeeklyScheduleSection {...context} />
    </MemoryRouter>,
  );
}

describe('staff schedule sections', () => {
  beforeEach(() => {
    mocks.canReadAllWorkloads = false;
    mocks.useTeacherAllocations.mockReset();
    mocks.useTeacherTimetable.mockReset();
    mocks.useTeacherAllocations.mockReturnValue({
      data: {
        allocations: [{
          id: 'allocation-1',
          subject_color: '#123456',
          subject_name: 'Mathematics',
          grade_name: 'Grade 1',
          stream_name: 'TEST A',
          periods_per_week: 6,
        }],
        summary: { total_periods: 6, stream_count: 1 },
      },
      isLoading: false,
      error: null,
    });
    mocks.useTeacherTimetable.mockReturnValue({
      data: { slots: [{ id: 'slot-1' }] },
      isLoading: false,
      error: null,
    });
  });

  it('hides full-view links when the caller lacks school-wide workload access', () => {
    renderSections();

    expect(screen.getAllByRole('heading', { name: /schedule/i })).toHaveLength(2);
    expect(screen.queryByRole('link', { name: 'Full view' })).not.toBeInTheDocument();
  });

  it('shows full-view links when the caller can read school-wide workloads', () => {
    mocks.canReadAllWorkloads = true;

    renderSections();

    const fullViewLinks = screen.getAllByRole('link', { name: 'Full view' });
    expect(fullViewLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/teaching/allocations/teacher/teacher-1',
      '/teaching/timetable/teacher/teacher-1',
    ]);
  });
});
