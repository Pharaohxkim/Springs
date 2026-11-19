import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { getOrCreateDeviceId } from './device';


interface SessionRow {
    id: string;
    device_id: string;
    status: 'active' | 'idle' | 'background' | 'revoked';
}

/**
 * Subscribes to the current device's user_session row. When the status
 * flips to 'revoked' (via sign_out_everywhere, revoke_other_sessions, or
 * an admin action), onRevoked fires. The app shel should call onRevoked
 * to clear the local session and return to login.
 * 
 * Belt-and-braces against the JWT still being valid until expiry: the
 * server-side session is authoritative for UX, and the client self-signs
 * out on the realtime event.
 */

export function useSessionGuard(onRevoked: () => void): void {
  useEffect(() => {
    const deviceId = getOrCreateDeviceId();

    const channel = supabase
      .channel(`session:${deviceId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_sessions',
          filter: `device_id=eq.${deviceId}`,
        },
        (payload) => {
          const next = payload.new as SessionRow | null;
          if (next?.status === 'revoked') {
            onRevoked();
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [onRevoked]);
}