import { forwardRef, type MouseEvent, type ReactNode } from 'react';
import { Button, type ButtonProps } from '@/foundation/design/primitives/Button';
import { useCan } from './useMyPermissions';
import type { Permission } from './catalog';

export interface ActionButtonProps extends Omit<ButtonProps, 'onClick'> {
  /** The permission required to enable this button. */
  permission: Permission;
  /** Optional scope for scoped permissions (e.g. `{ stream: id }`). */
  scope?: Record<string, unknown>;
  /** Fires only when the caller has the permission. */
  onClick: (event: MouseEvent<HTMLButtonElement>) => void | Promise<void>;
  /**
   * Rendered when the caller lacks permission. If omitted, the button
   * renders disabled with a `title` explaining why.
   * Pass `null` to render nothing when denied.
   */
  deniedFallback?: ReactNode;
  /** Rendered while the permission set is loading. Default: disabled button. */
  loadingFallback?: ReactNode;
  /** The `title` shown on the disabled denied state. */
  denyTitle?: string;
}

export const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(
  (
    {
      permission,
      scope,
      onClick,
      deniedFallback,
      loadingFallback,
      denyTitle = 'You do not have permission to perform this action',
      ...rest
    },
    ref,
  ) => {
    const { allowed, loading } = useCan(permission, scope);

    if (loading) {
      return loadingFallback ? <>{loadingFallback}</> : <Button ref={ref} {...rest} disabled />;
    }
    if (!allowed) {
      if (deniedFallback !== undefined) return <>{deniedFallback}</>;
      return <Button ref={ref} {...rest} disabled title={denyTitle} />;
    }
    return <Button ref={ref} {...rest} onClick={onClick} />;
  },
);
ActionButton.displayName = 'ActionButton';