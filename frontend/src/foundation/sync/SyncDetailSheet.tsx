import { useEffect, useState } from 'react';
import { Sheet } from '@/foundation/ui/Sheet';
import { getOfflineStore } from '@/foundation/offline/factory';
import { discard, confirmCritical } from '@/foundation/offline/outbox';
import type { OutboxItem } from '@/foundation/offline/types';
import { syncEngine } from '@/foundation/offline/engine';

function mapRow(row: Record<string, unknown>): OutboxItem {
  return {
    id: row.id as string,
    domain: row.domain as string,
    action: row.action as string,
    scope: row.scope ? JSON.parse(row.scope as string) : null,
    payload: JSON.parse(row.payload as string),
    sensitivity: row.sensitivity as OutboxItem['sensitivity'],
    retry_class: row.retry_class as OutboxItem['retry_class'],
    created_at: row.created_at as string,
    attempts: row.attempts as number,
    last_error: row.last_error as string | null,
    next_attempt_at: row.next_attempt_at as string,
    status: row.status as OutboxItem['status'],
    confirmed_at: row.confirmed_at as string | null,
  };
}

export function SyncDetailSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [items, setItems] = useState<OutboxItem[]>([]);

  const refresh = async () => {
    const store = await getOfflineStore();
    const rows = await store.query<Record<string, unknown>>(
      `select * from outbox where status in ('pending', 'blocked', 'dead') order by created_at asc`,
    );
    setItems(rows.map(mapRow));
  };

  useEffect(() => {
    if (!open) return;
    void refresh();
    const unsub = syncEngine.subscribe(() => void refresh());
    return () => unsub();
  }, [open]);

  const handleConfirm = async (id: string, domain: string) => {
    await confirmCritical(id);
    void syncEngine.drainDomain(domain);
    void refresh();
  };

  const handleDiscard = async (id: string) => {
    await discard(id);
    void refresh();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Sync queue">
      {items.length === 0 ? (
        <p className="text-small text-ink-muted py-4">Nothing pending. Everything is in sync.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <div key={item.id} className="border border-line rounded-md px-4 py-3">
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-small text-ink">
                  {item.domain}.{item.action}
                </span>
                <span className="text-micro uppercase tracking-[0.08em] text-ink-muted">
                  {item.sensitivity === 'critical' ? 'Needs confirmation' : item.status}
                </span>
              </div>
              {item.last_error && (
                <p className="text-caption text-state-danger mt-1">{item.last_error}</p>
              )}
              <div className="flex gap-3 mt-2">
                {item.sensitivity === 'critical' && item.confirmed_at === null && (
                  <button
                    type="button"
                    onClick={() => void handleConfirm(item.id, item.domain)}
                    className="text-caption text-brass hover:underline"
                  >
                    Confirm and send
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDiscard(item.id)}
                  className="text-caption text-ink-muted hover:text-ink"
                >
                  Discard
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}