import { WifiSlash } from '@phosphor-icons/react';
import { useNetworkStatus } from '@/foundation/session/useNetworkStatus';

export function OfflineBanner() {
  const online = useNetworkStatus();
  if (online) return null;

  return (
    <div className="flex items-center justify-center gap-2 bg-paper-sunk border-b border-line px-4 py-2">
      <WifiSlash size={14} className="text-state-warn" />
      <p className="text-caption text-ink-muted">
        You are offline. Changes you make will sync when you reconnect.
      </p>
    </div>
  );
}