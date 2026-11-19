import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

/**
 * Cross-platform online status. On native, uses @capacitor/network for accuracy
 * (navigator.onLine lies on some Android devices). On web, uses navigator.onLine.
 */
export function useNetworkStatus(): boolean {
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      let handler: { remove: () => Promise<void> } | null = null;
      void Network.addListener('networkStatusChange', (status) => {
        setOnline(status.connected);
      }).then((h) => {
        handler = h;
      });
      void Network.getStatus().then((s) => setOnline(s.connected));
      return () => {
        void handler?.remove();
      };
    }

    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return online;
}