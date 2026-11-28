import { WarningIcon } from '@phosphor-icons/react';
import { Badge } from '@/foundation/design';

export function MedicalAlertBadge({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span
        role="img"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-state-danger/10 text-state-danger"
        title="Medical alert on file"
        aria-label="Medical alert on file"
      >
        <WarningIcon size={12} weight="fill" />
      </span>
    );
  }
  return (
    <Badge tone="danger">
      <WarningIcon size={12} weight="fill" />
      Medical alert
    </Badge>
  );
}