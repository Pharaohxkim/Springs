import { CheckCircle, CloudArrowUp, WarningCircle } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';

export interface RegisterSaveIndicatorProps {
  saving: boolean;
  lastSavedAt: Date | null;
  dirtyCount: number;
  hasError: boolean;
}

export function RegisterSaveIndicator({
  saving,
  lastSavedAt,
  dirtyCount,
  hasError,
}: RegisterSaveIndicatorProps) {
  if (hasError) {
    return (
      <span className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-state-danger/30 bg-state-danger/5 px-2 py-0.5 text-caption text-state-danger',
      )}>
        <WarningCircle size={11} weight="fill" />
        Save failed
      </span>
    );
  }
  if (saving) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-paper-sunk/50 px-2 py-0.5 text-caption text-ink-muted">
        <CloudArrowUp size={11} weight="bold" />
        Saving…
      </span>
    );
  }
  if (dirtyCount > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-state-warn/30 bg-state-warn/5 px-2 py-0.5 text-caption text-state-warn">
        {dirtyCount} unsaved
      </span>
    );
  }
  if (lastSavedAt) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-paper-sunk/50 px-2 py-0.5 text-caption text-ink-muted">
        <CheckCircle size={11} weight="fill" className="text-state-ok" />
        Saved {Math.round((Date.now() - lastSavedAt.getTime()) / 1000)}s ago
      </span>
    );
  }
  return null;
}