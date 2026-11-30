import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PeopleHomePage from './PeopleHomePage';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(({ queryKey }: { queryKey: string[] }) => {
    const dataByKey: Record<string, unknown> = {
      'count-current': 13,
      count: 3,
      'count-active': { total: 4 },
      'count-alerts': 2,
    };

    return {
      data: dataByKey[queryKey[2] ?? ''],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
  }),
}));

vi.mock('@/lib/supabase', () => ({ supabase: { from: vi.fn() } }));
vi.mock('../api/staff', () => ({ listStaff: vi.fn() }));
vi.mock('@/foundation/permissions', () => ({
  Can: ({ children, permission }: { children: ReactNode; permission: string }) =>
    permissions.has(permission) ? <>{children}</> : null,
  useCan: (permission: string) => ({ allowed: permissions.has(permission) }),
}));
vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

function renderPeopleHome() {
  return render(
    <MemoryRouter>
      <PeopleHomePage />
    </MemoryRouter>,
  );
}

describe('PeopleHomePage', () => {
  beforeEach(() => {
    permissions.clear();
    permissions.add('people.student.create');
    permissions.add('people.student.import');
    permissions.add('people.staff.read');
    permissions.add('academic.promotion.plan');
  });

  it('uses a compact two-column metric grid and provides student actions', () => {
    renderPeopleHome();

    const studentsCard = screen.getByRole('link', { name: /Current students/ });
    expect(studentsCard).toHaveTextContent('Active and suspended');
    expect(studentsCard.closest('div.grid')).toHaveClass('grid-cols-2');
    expect(screen.getByRole('link', { name: 'Add student' })).toHaveAttribute(
      'href',
      '/people/students/new',
    );
    expect(screen.getByRole('link', { name: 'Import students' })).toHaveAttribute(
      'href',
      '/people/students/import',
    );
  });

  it('only shows the import action when the user has import permission', () => {
    permissions.delete('people.student.import');

    renderPeopleHome();

    expect(screen.queryByRole('link', { name: 'Import students' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add student' })).toBeInTheDocument();
  });
});
