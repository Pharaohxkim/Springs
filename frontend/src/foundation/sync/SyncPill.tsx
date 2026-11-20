import { useState } from 'react';
import { useSyncStatus } from '@/foundation/offline/hooks/useSyncStatus';
import { SyncDetailSheet } from './SyncDetailSheet';

export function SyncPill() {
  const status = useSyncStatus();
  const [open, setOpen] = useState(false);

  // Offline is shown separately by OfflinePill in the shell, so this pill
  // only shows when there is sync work.
  const total = status.pending + status.blocked + status.dead;
  if (total === 0 && status.syncingDomains.size === 0) return null;

  let label = 'Syncing…';
  let tone: 'idle' | 'warn' | 'danger' = 'idle';

  if (status.dead > 0) {
    label = `${status.dead} failed`;
    tone = 'danger';
  } else if (status.blocked > 0) {
    label = `${status.blocked} need${status.blocked === 1 ? 's' : ''} attention`;
    tone = 'warn';
  } else if (status.pending > 0) {
    label = status.syncingDomains.size > 0 ? 'Syncing…' : `${status.pending} pending`;
    tone = 'idle';
  }

  const toneClass =
    tone === 'danger'
      ? 'border-state-danger text-state-danger'
      : tone === 'warn'
      ? 'border-state-warn text-state-warn'
      : 'border-line text-ink-muted';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`touch-target press max-w-28 sm:max-w-none truncate text-caption border rounded-md px-3 py-1.5 hover:border-line-strong transition-colors duration-fast ${toneClass}`}
        aria-label={`Open sync queue: ${label}`}
      >
        {label}
      </button>
      <SyncDetailSheet open={open} onOpenChange={setOpen} />
    </>
  );
}