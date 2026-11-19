import { useEffect, useState } from 'react';
import { getOfflineStore } from '../factory';
import { syncEngine, type EngineEvent } from '../engine';

export interface SyncStatus {
  online: boolean;
  pending: number;
  blocked: number;
  dead: number;
  syncingDomains: Set<string>;
}

export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    pending: 0,
    blocked: 0,
    dead: 0,
    syncingDomains: new Set(),
  });

  useEffect(() => {
    const refreshCounts = async () => {
      const store = await getOfflineStore();
      const rows = await store.query<{ status: string; n: number }>(
        'select status, count(*) as n from outbox group by status',
      );
      const counts = Object.fromEntries(rows.map((r) => [r.status, r.n]));
      setStatus((prev) => ({
        ...prev,
        pending: (counts.pending ?? 0) + (counts.inflight ?? 0),
        blocked: counts.blocked ?? 0,
        dead: counts.dead ?? 0,
      }));
    };

    void refreshCounts();

    const unsub = syncEngine.subscribe((event: EngineEvent) => {
      if (event.type === 'queue:changed' || event.type === 'push:success' || event.type === 'push:dead') {
        void refreshCounts();
      }
      if (event.type === 'push:start') {
        setStatus((prev) => ({ ...prev, syncingDomains: new Set([...prev.syncingDomains, event.domain]) }));
      }
      if (event.type === 'push:success' || event.type === 'push:retry' || event.type === 'push:dead') {
        setStatus((prev) => {
          const next = new Set(prev.syncingDomains);
          next.delete(event.domain);
          return { ...prev, syncingDomains: next };
        });
      }
    });

    const onOnline = () => setStatus((p) => ({ ...p, online: true }));
    const onOffline = () => setStatus((p) => ({ ...p, online: false }));
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return status;
}