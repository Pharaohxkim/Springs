import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';
import { getOrCreateDeviceId } from './device';

/**
 * Registers the device's FCM/APNs token with the server on login.
 *
 * Native only. On web and Tauri, this is a no-op — push arrives via the
 * in-app notification feed through realtime instead.
 *
 * The token is stored on user_devices.push_token. The Phase J worker reads
 * it when it fans out notifications to FCM.
 *
 * FCM/APNs credentials are configured per-platform in the native project;
 * none of that is client code. If push isn't set up, registration fails
 * silently and the in-app feed still works.
 */
export function useRegisterPushToken(): void {
  const { state } = useBoot();
  const userId =
    state.kind === 'home' || state.kind === 'locked' ? state.session.userId : null;

  useEffect(() => {
    if (!userId) return;
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;
    const listeners: { remove: () => Promise<void> }[] = [];

    void (async () => {
      try {
        const { PushNotifications } = await import('@capacitor/push-notifications');

        const perm = await PushNotifications.requestPermissions();
        if (perm.receive !== 'granted' || cancelled) return;

        await PushNotifications.register();
        if (cancelled) return;

        const regListener = await PushNotifications.addListener('registration', async (token) => {
          const deviceId = getOrCreateDeviceId();
          const platform = Capacitor.getPlatform() === 'ios' ? 'apns' : 'fcm';
          await supabase.rpc('set_push_token', {
            p_device_id: deviceId,
            p_push_token: token.value,
            p_push_platform: platform,
          });
        });

        const errListener = await PushNotifications.addListener('registrationError', (err) => {
          console.warn('Push registration failed', err);
        });

        listeners.push(regListener, errListener);
      } catch (err) {
        console.warn('Push notifications not available', err);
      }
    })();

    return () => {
      cancelled = true;
      for (const l of listeners) void l.remove();
    };
  }, [userId]);
}