import { useNetworkStatus } from '@/foundation/session/useNetworkStatus';

export function OfflinePill() {
  const online = useNetworkStatus();
  if (online) return null;
  return (
    <span className="text-micro uppercase tracking-[0.08em] text-state-warn border border-state-warn rounded px-2 py-1">
      Offline
    </span>
  );
}