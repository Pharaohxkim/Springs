import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClassTeacherPicker } from './ClassTeacherPicker';

const mocks = vi.hoisted(() => ({
  useUsers: vi.fn(),
}));

vi.mock('@/domains/identity', () => ({
  useUsers: mocks.useUsers,
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('ClassTeacherPicker', () => {
  beforeEach(() => {
    mocks.useUsers.mockReturnValue({
      data: { items: [] },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('loads only active users with the class_teacher role', () => {
    render(
      <MemoryRouter>
        <ClassTeacherPicker value={null} onChange={vi.fn()} />
      </MemoryRouter>,
    );

    expect(mocks.useUsers).toHaveBeenCalledWith({
      role_code: 'class_teacher',
      status: 'active',
      limit: 200,
    });
  });

  it('links admins to invite a class teacher when none are available', () => {
    render(
      <MemoryRouter>
        <ClassTeacherPicker value={null} onChange={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Invite one in Identity & Access' })).toHaveAttribute(
      'href',
      '/identity/users/invite',
    );
  });
});
