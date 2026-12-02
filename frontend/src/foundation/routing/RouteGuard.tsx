import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { permissionIsGranted, useMyPermissions } from '@/foundation/permissions/useMyPermissions';
import { LoadingState } from '@/foundation/design/feedback/LoadingState';
import type { Permission } from '@/foundation/permissions/catalog';

interface RouteGuardProps {
  permission: Permission | null;
  permissionsAnyOf?: readonly Permission[];
  scope?: Record<string, unknown>;
  children: ReactNode;
}

export function RouteGuard({ permission, permissionsAnyOf, scope, children }: RouteGuardProps) {
  if (permission === null && permissionsAnyOf === undefined) {
    return <>{children}</>;
  }
  return (
    <GuardedRoute
      permission={permission}
      {...(permissionsAnyOf !== undefined ? { permissionsAnyOf } : {})}
      {...(scope !== undefined ? { scope } : {})}
    >
      {children}
    </GuardedRoute>
  );
}

function GuardedRoute({
  permission,
  permissionsAnyOf,
  scope,
  children,
}: {
  permission: Permission | null;
  permissionsAnyOf?: readonly Permission[];
  scope?: Record<string, unknown>;
  children: ReactNode;
}) {
  const { data: permissions, isLoading } = useMyPermissions();
  const allowed =
    (permission === null || permissionIsGranted(permissions, permission, scope)) &&
    (permissionsAnyOf === undefined ||
      permissionsAnyOf.some((item) => permissionIsGranted(permissions, item, scope)));

  if (isLoading) {
    return (
      <div className="p-6 lg:p-10 max-w-4xl">
        <LoadingState rows={4} />
      </div>
    );
  }

  if (!allowed) {
    return <Navigate to="/403" replace />;
  }
  return <>{children}</>;
}
