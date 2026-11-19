import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';
import type { ConnectionState } from './types';

type Handler = (payload: unknown) => void;

interface SessionChannelContextValue {
  /** Broadcast an event to the user's other open devices. */
  send: (event: string, payload: unknown) => void;
  /** Register a handler for a specific event. Returns an unsubscribe function. */
  register: (event: string, handler: Handler) => () => void;
  /** Channel connection state. */
  state: ConnectionState;
}

const SessionChannelContext = createContext<SessionChannelContextValue | null>(null);

/**
 * Mounts a single broadcast channel per signed-in user (`session:{userId}`).
 * Every cross-device event in the app flows through this one channel.
 * Handlers register dynamically; the channel itself doesn't churn.
 *
 * Broadcasts use a fixed 'cross-device' wire event with `{ event, data }`
 * in the payload. Supabase's broadcast API requires the listener to know
 * the event name in advance, so this single wire event + envelope pattern
 * lets domains register as many logical events as they need.
 */
export function SessionChannelProvider({ children }: { children: ReactNode }) {
  const { state: bootState } = useBoot();
  const channelRef = useRef<RealtimeChannel | null>(null);
  const handlersRef = useRef<Map<string, Set<Handler>>>(new Map());
  const connectionRef = useRef<ConnectionState>('connecting');

  const userId =
    bootState.kind === 'home' || bootState.kind === 'locked'
      ? bootState.session.userId
      : null;

  useEffect(() => {
    if (!userId) return;

    const channel = supabase.channel(`session:${userId}`, {
      config: { broadcast: { self: false } },
    });

    channel.on('broadcast', { event: 'cross-device' }, (msg) => {
      const { event, data } = (msg.payload ?? {}) as { event?: string; data?: unknown };
      if (!event) return;
      const set = handlersRef.current.get(event);
      if (!set) return;
      for (const handler of set) {
        try {
          handler(data);
        } catch (err) {
          console.warn(`Cross-device handler for "${event}" failed`, err);
        }
      }
    });

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') connectionRef.current = 'connected';
      else if (status === 'CHANNEL_ERROR') connectionRef.current = 'error';
      else if (status === 'CLOSED' || status === 'TIMED_OUT')
        connectionRef.current = 'disconnected';
    });

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [userId]);

  const value: SessionChannelContextValue = {
    send: (event, payload) => {
      const ch = channelRef.current;
      if (!ch) return;
      void ch.send({
        type: 'broadcast',
        event: 'cross-device',
        payload: { event, data: payload },
      });
    },
    register: (event, handler) => {
      if (!handlersRef.current.has(event)) {
        handlersRef.current.set(event, new Set());
      }
      handlersRef.current.get(event)!.add(handler);
      return () => {
        handlersRef.current.get(event)?.delete(handler);
      };
    },
    state: connectionRef.current,
  };

  return (
    <SessionChannelContext.Provider value={value}>{children}</SessionChannelContext.Provider>
  );
}

export function useSessionChannel(): SessionChannelContextValue {
  const ctx = useContext(SessionChannelContext);
  if (!ctx) {
    throw new Error('useSessionChannel must be used inside <SessionChannelProvider>');
  }
  return ctx;
}

/** Broadcast an event to the current user's other open devices. */
export function useCrossDeviceBroadcast(): (event: string, payload: unknown) => void {
  return useSessionChannel().send;
}

/**
 * Subscribe to a cross-device event from other devices of the same user.
 * The handler identity is tracked internally, so an inline arrow doesn't
 * cause re-subscriptions.
 */
export function useCrossDeviceEvent(event: string, handler: Handler): void {
  const { register } = useSessionChannel();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    return register(event, (payload) => handlerRef.current(payload));
  }, [event, register]);
}