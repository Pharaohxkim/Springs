import { useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { getOrCreateDeviceId } from './device';

const HEARTBEAT_INTERVAL_MS = 30_000;

/**
 * Sends a heartbeat to the server every 30s while the tab is visible.
 * If the server reports the session is revoked, calls onRevoked.
 *
 * Paused while the tab is hidden or offline; resumes on return.
 */
export function useSessionHeartbeat(
  onRevoked: () => void,
  enabled = true,
): void {
  const onRevokedRef = useRef(onRevoked);
  onRevokedRef.current = onRevoked;

  useEffect(() => {
    if (!enabled) return;

    const deviceId = getOrCreateDeviceId();
    let interval: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      if (!navigator.onLine) return;
      if (document.visibilityState !== 'visible') return;

      const { data, error } = await supabase.rpc('heartbeat_session', {
        p_device_id: deviceId,
      });
      if (error) return; // network error, retry next tick
      if (data === false) {
        onRevokedRef.current();
      }
    };

    const start = () => {
      if (interval) return;
      void tick();
      interval = setInterval(() => {
        void tick();
      }, HEARTBEAT_INTERVAL_MS);
    };

    const stop = () => {
      if (!interval) return;
      clearInterval(interval);
      interval = null;
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', start);
    window.addEventListener('offline', stop);

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', start);
      window.removeEventListener('offline', stop);
    };
  }, [enabled]);
}