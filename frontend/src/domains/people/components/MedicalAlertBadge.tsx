import { Warning } from '@phosphor-icons/react';

export function MedicalAlertBadge({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span
        className="inline-flex items-center justify-center h-5 w-5 rounded-pill bg-state-danger/10 text-state-danger"
        title="Medical alert on file"
        aria-label="Medical alert on file"
      >
        <Warning size={12} weight="fill" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-state-danger/10 text-state-danger px-2 py-0.5 text-caption font-medium">
      <Warning size={12} weight="fill" />
      Medical alert
    </span>
  );
}