import { useMemo } from 'react';
import { useMyDevices, type MyDevice } from './useMyDevices';
import { useMySessions } from './useMySessions';

export type Presence = 'online' | 'idle' | 'away' | 'offline';

export interface DeviceWithPresence extends MyDevice {
  presence: Presence;
}

function derivePresence(lastHeartbeat: string | null): Presence {
  if (!lastHeartbeat) return 'offline';
  const age = Date.now() - new Date(lastHeartbeat).getTime();
  if (age < 60_000) return 'online';
  if (age < 5 * 60_000) return 'idle';
  if (age < 15 * 60_000) return 'away';
  return 'offline';
}

/**
 * Combines the user's registered devices with their session heartbeats
 * to derive per-device presence. Presence is a client-side derivation
 * from `last_heartbeat_at` (updated every 30s while the tab is visible).
 *
 * Refetches every 30s so the UI updates as heartbeats age.
 */
export function useDevicesWithPresence(): {
  devices: DeviceWithPresence[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
} {
  const devicesQuery = useMyDevices();
  const sessionsQuery = useMySessions();

  const devicesWithPresence = useMemo<DeviceWithPresence[]>(() => {
    const devices = devicesQuery.data ?? [];
    const sessions = sessionsQuery.data ?? [];

    return devices.map((d) => {
      const session = sessions.find((s) => s.device_id === d.device_id && s.status !== 'revoked');
      return {
        ...d,
        presence: session ? derivePresence(session.last_heartbeat_at) : 'offline',
      };
    });
  }, [devicesQuery.data, sessionsQuery.data]);

  return {
    devices: devicesWithPresence,
    isLoading: devicesQuery.isLoading || sessionsQuery.isLoading,
    error: devicesQuery.error ?? sessionsQuery.error,
    refetch: async () => {
      await Promise.all([devicesQuery.refetch(), sessionsQuery.refetch()]);
    },
  };
}
