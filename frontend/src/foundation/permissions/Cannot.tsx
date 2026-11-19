import type { ReactNode } from 'react';
import { useCan } from './useMyPermissions';
import type { Permission } from './catalog';

interface CannotProps {
  permission: Permission;
  scope?: Record<string, unknown>;
  /** Rendered while the permission set is still loading. Default: nothing. */
  loadingFallback?: ReactNode;
  children: ReactNode;
}

export function Cannot({
  permission,
  scope,
  loadingFallback = null,
  children,
}: CannotProps) {
  const { allowed, loading } = useCan(permission, scope);
  if (loading) return <>{loadingFallback}</>;
  return allowed ? null : <>{children}</>;
}