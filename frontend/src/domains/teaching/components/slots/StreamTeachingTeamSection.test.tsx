import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { StreamTeachingTeamSection } from './StreamTeachingTeamSection';

const permissionState = vi.hoisted(() => ({ canManage: false }));

vi.mock('@/foundation/permissions', () => ({
  useCan: () => ({ allowed: permissionState.canManage, loading: false }),
}));

vi.mock('../../hooks', () => ({
  useStreamAllocationSummary: () => ({
    data: {
      subjects: [
        {
          subject_id: 'subject-1',
          allocation_id: 'allocation-1',
          teacher_profile_id: 'teacher-1',
          name: 'Environmental Activities',
          code: 'ENV',
          color: '#123456',
          is_optional: false,
          periods_per_week: 3,
          teacher_name: 'Victor Teacher',
          teacher_position: 'Teacher',
        },
      ],
      summary: { assigned_count: 1, total_subjects: 1 },
    },
    isLoading: false,
    error: null,
  }),
}));

describe('StreamTeachingTeamSection', () => {
  it('labels allocation navigation as view-only without allocation management permission', () => {
    permissionState.canManage = false;
    render(
      <MemoryRouter>
        <StreamTeachingTeamSection entityId="stream-1" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'View' })).toHaveAttribute(
      'href',
      '/teaching/allocations/stream/stream-1',
    );
    expect(screen.queryByRole('link', { name: 'Manage' })).not.toBeInTheDocument();
  });
});
