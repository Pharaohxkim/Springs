import { useMemo } from 'react';
import { getNavigationGroups, getVisibleRoutes } from '@/foundation/routing/routes';
import { permissionIsGranted, useMyPermissions } from '@/foundation/permissions/useMyPermissions';

export function useVisibleNavigation() {
  const { data: permissions } = useMyPermissions();

  return useMemo(() => {
    const routes = getVisibleRoutes().filter((route) => {
      const hasSinglePermission =
        route.permission === null ||
        permissionIsGranted(permissions, route.permission, route.scope);
      const hasAnyPermission =
        route.permissionsAnyOf === undefined ||
        route.permissionsAnyOf.some((permission) =>
          permissionIsGranted(permissions, permission, route.scope),
        );
      return hasSinglePermission && hasAnyPermission;
    });
    const visiblePaths = new Set(routes.map((route) => route.path));
    const groups = getNavigationGroups()
      .map((group) => ({
        ...group,
        routes: group.routes.filter((route) => visiblePaths.has(route.path)),
      }))
      .filter((group) => group.routes.length > 0);

    return {
      tabs: routes.filter((route) => route.nav === 'tab'),
      groups,
    };
  }, [permissions]);
}
