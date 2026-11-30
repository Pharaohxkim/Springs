import { WarningIcon } from '@phosphor-icons/react';
import { Badge } from '@/foundation/design';

export function MedicalAlertBadge({
  compact = false,
  onDarkSurface = false,
}: {
  compact?: boolean;
  onDarkSurface?: boolean;
}) {
  if (compact) {
    return (
      <span
        role="img"
        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill ${
          onDarkSurface
            ? 'bg-paper-raised text-state-danger'
            : 'bg-state-danger/10 text-state-danger'
        }`}
        title="Medical alert on file"
        aria-label="Medical alert on file"
      >
        <WarningIcon size={12} weight="fill" />
      </span>
    );
  }

  if (onDarkSurface) {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm bg-paper-raised px-2 py-0.5 text-micro font-medium uppercase tracking-[0.06em] text-state-danger">
        <WarningIcon size={12} weight="fill" />
        Medical alert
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
