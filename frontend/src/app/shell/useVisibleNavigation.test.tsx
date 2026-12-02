import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RouteGuard } from '@/foundation/routing/RouteGuard';
import { useVisibleNavigation } from './useVisibleNavigation';

const mocks = vi.hoisted(() => ({
  permissions: [] as { permission_code: string }[],
}));

vi.mock('@/foundation/permissions/useMyPermissions', () => ({
  permissionIsGranted: (
    permissions: { permission_code: string }[] | undefined,
    permission: string,
  ) => permissions?.some((row) => row.permission_code === permission) ?? false,
  useMyPermissions: () => ({
    data: mocks.permissions,
    isLoading: false,
  }),
}));

function NavigationLinks() {
  const { groups } = useVisibleNavigation();
  return (
    <nav>
      {groups.map((group) => (
        <section key={group.label}>
          <h2>{group.label}</h2>
          {group.routes.map((route) => (
            <span key={route.path}>{route.path}</span>
          ))}
        </section>
      ))}
    </nav>
  );
}

describe('Route permissions and navigation', () => {
  beforeEach(() => {
    mocks.permissions = [];
  });

  it('lets guardian-only users discover and open the People landing page', () => {
    mocks.permissions = [{ permission_code: 'people.guardian.read' }];

    render(
      <>
        <NavigationLinks />
        <MemoryRouter initialEntries={['/people']}>
          <Routes>
            <Route
              path="/people"
              element={
                <RouteGuard
                  permission={null}
                  permissionsAnyOf={['people.student.read', 'people.guardian.read']}
                >
                  <p>People landing content</p>
                </RouteGuard>
              }
            />
            <Route path="/403" element={<p>Access denied</p>} />
          </Routes>
        </MemoryRouter>
      </>,
    );

    expect(screen.getByText('/people')).toBeInTheDocument();
    expect(screen.getByText('People landing content')).toBeInTheDocument();
    expect(screen.queryByText('Access denied')).not.toBeInTheDocument();
  });

  it('does not expose the People landing page without a matching permission', () => {
    render(
      <>
        <NavigationLinks />
        <MemoryRouter initialEntries={['/people']}>
          <Routes>
            <Route
              path="/people"
              element={
                <RouteGuard
                  permission={null}
                  permissionsAnyOf={['people.student.read', 'people.guardian.read']}
                >
                  <p>People landing content</p>
                </RouteGuard>
              }
            />
            <Route path="/403" element={<p>Access denied</p>} />
          </Routes>
        </MemoryRouter>
      </>,
    );

    expect(screen.queryByText('/people')).not.toBeInTheDocument();
    expect(screen.queryByText('People landing content')).not.toBeInTheDocument();
    expect(screen.getByText('Access denied')).toBeInTheDocument();
  });

  it('places Teaching routes in their own navigation group', () => {
    mocks.permissions = [{ permission_code: 'teaching.subject.read' }];

    render(<NavigationLinks />);

    expect(screen.getByRole('heading', { name: 'Teaching' })).toBeInTheDocument();
    expect(screen.getByText('/teaching/subjects')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Administration' })).not.toBeInTheDocument();
  });
});
