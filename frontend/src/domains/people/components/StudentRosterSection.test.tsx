import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { StudentRosterSection } from './StudentRosterSection';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));

vi.mock('@/foundation/permissions', () => ({
  useCan: (permission: string) => ({
    allowed: permissions.has(permission),
    loading: false,
  }),
}));

vi.mock('../hooks', () => ({
  useStreamRoster: () => ({
    data: [
      {
        student_id: 'student-1',
        full_name: 'Angel Wanjeri',
        admission_number: 'SSA-2026-001',
        photo_url: null,
        status: 'active',
        medical_alert: true,
      },
    ],
    isLoading: false,
  }),
}));

describe('StudentRosterSection', () => {
  it('keeps the basic roster visible but hides medical alerts and profile links without grants', () => {
    permissions.clear();
    render(
      <MemoryRouter>
        <StudentRosterSection entityId="stream-1" />
      </MemoryRouter>,
    );

    expect(screen.getByText('Angel Wanjeri')).toBeInTheDocument();
    expect(screen.queryByTitle('Medical alert on file')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getAllByRole('link')[0]).toHaveTextContent('View all students');
  });

  it('shows a student profile link and medical indicator only with their respective grants', () => {
    permissions.clear();
    permissions.add('people.student.profile.read');
    const view = render(
      <MemoryRouter>
        <StudentRosterSection entityId="stream-1" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Angel Wanjeri/ })).toHaveAttribute(
      'href',
      '/people/students/student-1',
    );
    expect(screen.queryByTitle('Medical alert on file')).not.toBeInTheDocument();

    permissions.add('people.student.medical.read');
    view.rerender(
      <MemoryRouter>
        <StudentRosterSection entityId="stream-1" />
      </MemoryRouter>,
    );
    expect(screen.getByTitle('Medical alert on file')).toBeInTheDocument();
  });
});
