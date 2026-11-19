import { LockSimple } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

export interface PermissionDeniedProps {
  message?: string;
  action?: ReactNode;
}

export function PermissionDenied({
  message = 'You do not have permission to view this content.',
  action,
}: PermissionDeniedProps) {
  return (
    <div className="flex flex-col items-center text-center py-16 px-6">
      <LockSimple size={40} weight="regular" className="text-ink-faint" />
      <p className="text-small text-ink-muted mt-4 max-w-md">{message}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}