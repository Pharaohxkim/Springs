import type { ReactNode } from 'react';
import { useCan } from './useMyPermissions';
import { PERMISSIONS, type Permission } from './catalog';

interface CanProps {
  permission: Permission;
  scope?: Record<string, unknown>;
  /** Rendered when the caller lacks the permission. Default: nothing. */
  fallback?: ReactNode;
  /** Rendered while the permission set is still loading. Default: nothing. */
  loadingFallback?: ReactNode;
  children: ReactNode;
}

export function Can({
  permission,
  scope,
  fallback = null,
  loadingFallback = null,
  children,
}: CanProps) {
  if (import.meta.env.DEV && !(permission in PERMISSIONS)) {
    console.warn(
      `[Can] Permission "${permission}" is not in the catalog. ` +
        `Add it to frontend/src/foundation/permissions/catalog.ts, ` +
        `then run \`npm run gen:permission-seed\` and apply the migration.`,
    );
  }

  const { allowed, loading } = useCan(permission, scope);
  if (loading) return <>{loadingFallback}</>;
  return allowed ? <>{children}</> : <>{fallback}</>;
}