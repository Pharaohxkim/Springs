import { describe, expect, it } from 'vitest';
import { matchBreadcrumbRoute, useBreadcrumbs } from './useBreadcrumbs';
import { MemoryRouter } from 'react-router-dom';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';

describe('breadcrumb route matching', () => {
  it.each([
    ['/people/students/student-123', '/people/students/:id', 'student-123'],
    ['/people/guardians/guardian-123', '/people/guardians/:id', 'guardian-123'],
    ['/identity/users/user-123', '/identity/users/:id', 'user-123'],
  ])('resolves %s to its dynamic record route', (pathname, routePath, id) => {
    const match = matchBreadcrumbRoute(pathname);
    expect(match?.route.path).toBe(routePath);
    expect(match?.params.id).toBe(id);
  });

  it('uses the loaded record name for the current breadcrumb', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={['/people/students/student-123']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(() => useBreadcrumbs('Avery Taylor'), { wrapper });

    expect(result.current.at(-1)).toEqual({ label: 'Avery Taylor' });
  });
});
