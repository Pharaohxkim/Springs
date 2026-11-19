import { useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { ConnectionState } from './types';

export interface RealtimeChannelOptions {
  /** Called on every broadcast event. */
  onBroadcast?: (event: string, payload: unknown) => void;
  /** postgres_changes subscription config. */
  postgres?: {
    table: string;
    event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
    filter?: string;
    schema?: string;
    onChange: (payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) => void;
  };
}

/**
 * Opens a Supabase realtime channel with the given topic name, wires the
 * configured handlers, and returns the connection state plus a broadcast sender.
 * The channel is torn down on unmount.
 *
 * Topic naming convention (enforced by callers, not this hook):
 *   session:{userId}   — cross-device user events (managed by SessionChannelProvider)
 *   notifications:{userId} — notification inserts (managed by useNotificationsRealtime)
 *   domain:{domain}:{scope} — domain-specific streams
 */
export function useRealtimeChannel(
  topic: string,
  enabled: boolean,
  options: RealtimeChannelOptions,
) {
  const [state, setState] = useState<ConnectionState>('connecting');
  const channelRef = useRef<RealtimeChannel | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (!enabled) return;

    const channel = supabase.channel(topic);

    if (optionsRef.current.onBroadcast) {
      // Domains use event names of their choosing. This listener attaches
      // per event via the closed-over callback; the caller registers their
      // handlers by opening their own channel if they need multiple events.
      channel.on('broadcast', { event: '*' }, ({ event, payload }) => {
        optionsRef.current.onBroadcast?.(event, payload);
      });
    }

    if (optionsRef.current.postgres) {
      const pg = optionsRef.current.postgres;
      channel.on(
        'postgres_changes',
        {
          schema: pg.schema ?? 'public',
          table: pg.table,
          event: pg.event ?? '*',
          ...(pg.filter ? { filter: pg.filter } : {}),
        },
        (payload) => {
          optionsRef.current.postgres?.onChange({
            eventType: payload.eventType,
            new: payload.new as Record<string, unknown>,
            old: payload.old as Record<string, unknown>,
          });
        },
      );
    }

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') setState('connected');
      else if (status === 'CHANNEL_ERROR') setState('error');
      else if (status === 'CLOSED' || status === 'TIMED_OUT') setState('disconnected');
    });

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [topic, enabled]);

  const send = async (event: string, payload: unknown) => {
    if (!channelRef.current) return;
    await channelRef.current.send({ type: 'broadcast', event, payload });
  };

  return { state, send };
}