import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import { LoadingState } from '@/foundation/design/feedback/LoadingState';
import type { Permission } from '@/foundation/permissions/catalog';

interface RouteGuardProps {
  permission: Permission | null;
  scope?: Record<string, unknown>;
  children: ReactNode;
}

export function RouteGuard({ permission, scope, children }: RouteGuardProps) {
  // Hooks must run unconditionally; useCan handles null permission internally
  // by checking only global scope, so we only need to enforce null here.
  if (permission === null) {
    return <>{children}</>
  }
  return (
    <GuardedRoute permission={permission} scope={scope}>
      {children}
    </GuardedRoute>
  );
}

function GuardedRoute({
  permission,
  scope,
  children,
}: {
  permission: Permission;
  scope?: Record<string, unknown>;
  children: ReactNode;
}) {
  const {allowed, loading } = useCan(permission, scope);

  if (loading) {
    return (
      <div className="p-6 lg:p-10 max-w-4xl">
        <LoadingState rows={4}/>
      </div>
    );
  }

  if (!allowed) {
    return <Navigate to="/403" replace/>;
  }
  return <>{children}</>
}