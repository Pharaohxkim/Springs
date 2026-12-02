import { useEffect, useReducer, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { supabase } from '@/lib/supabase';
import { isBiometricAvailable } from '@/foundation/auth/biometric';
import { getLastActivityAt, isIdle } from '@/foundation/auth/idle';
import { signOut as performSignOut } from '@/foundation/auth/signOut';
import { getOrCreateDeviceId } from '@/foundation/session/device';
import type { BootInit, BootState, SessionInfo } from './types';

const SESSION_MARKER_KEY = 'ssa.auth.hadSession';

type Action =
  | { type: 'INIT_DONE'; result: BootInit }
  | { type: 'SIGNED_IN'; session: SessionInfo }
  | { type: 'SIGNED_OUT' }
  | { type: 'SIGNED_OUT_EXPIRED'; expired: boolean }
  | { type: 'SESSION_REVOKED' }
  | { type: 'IDLE_DETECTED' }
  | { type: 'UNLOCK_SUCCESS' }
  | { type: 'UNLOCK_FAILED_LIMIT' }
  | { type: 'NETWORK_CHANGE'; online: boolean }
  | { type: 'LOCK_MANUALLY' }
  | { type: 'FATAL'; message: string };

function toSessionInfo(session: { user: { id: string; email?: string | null } }): SessionInfo {
  return {
    userId: session.user.id,
    email: session.user.email ?? '',
    deviceId: getOrCreateDeviceId(),
  };
}

function reducer(state: BootState, action: Action): BootState {
  switch (action.type) {
    case 'INIT_DONE':
      return action.result;

    case 'SIGNED_IN':
      return { kind: 'home', session: action.session, online: navigator.onLine };

    case 'SIGNED_OUT':
      return { kind: 'login', reason: 'signed-out' };

    case 'SIGNED_OUT_EXPIRED':
      return { kind: 'login', reason: action.expired ? 'expired' : 'signed-out' };

    case 'SESSION_REVOKED':
      return { kind: 'login', reason: 'signed-out' };

    case 'IDLE_DETECTED':
      return state.kind === 'home'
        ? { kind: 'locked', session: state.session, reason: 'idle' }
        : state;

    case 'UNLOCK_SUCCESS':
      return state.kind === 'locked'
        ? { kind: 'home', session: state.session, online: navigator.onLine }
        : state;

    case 'UNLOCK_FAILED_LIMIT':
      return { kind: 'login', reason: 'signed-out' };

    case 'NETWORK_CHANGE':
      return state.kind === 'home' ? { ...state, online: action.online } : state;

    case 'LOCK_MANUALLY':
      return state.kind === 'home'
        ? { kind: 'locked', session: state.session, reason: 'manual' }
        : state;

    case 'FATAL':
      return { kind: 'error', message: action.message };

    default:
      return state;
  }
}

async function hideNativeSplash(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Non-fatal; web and Tauri have no native splash.
  }
}

async function runInit(): Promise<BootInit> {
  const { data, error } = await supabase.auth.getSession();
  const hadSession = localStorage.getItem(SESSION_MARKER_KEY) === '1';

  if (error || !data.session) {
    // If we had a session marker but getSession returned nothing, the
    // refresh token expired or was revoked. That's 'expired', not 'first'.
    return { kind: 'login', reason: hadSession ? 'expired' : 'first' };
  }

  localStorage.setItem(SESSION_MARKER_KEY, '1');
  const session = toSessionInfo(data.session);

  const biometricOk = await isBiometricAvailable();
  if (biometricOk && isIdle()) {
    return { kind: 'locked', session, reason: 'idle' };
  }

  return { kind: 'home', session, online: navigator.onLine };
}

export function useBootState(): {
  state: BootState;
  unlockSuccess: () => void;
  unlockFailedLimit: () => void;
  lockNow: () => void;
  signOut: () => Promise<void>;
} {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(reducer, { kind: 'splash' });
  const initialized = useRef(false);

  // Boot pipeline: hide native splash after paint, run init, dispatch.
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    // Two rAFs ensures the React tree has painted before hiding native splash.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        void hideNativeSplash();
      });
    });

    void runInit()
      .then((result) => dispatch({ type: 'INIT_DONE', result }))
      .catch((err: unknown) =>
        dispatch({
          type: 'FATAL',
          message: err instanceof Error ? err.message : 'Boot failed',
        }),
      );
  }, []);

  // Auth state changes.
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        queryClient.clear();
        localStorage.setItem(SESSION_MARKER_KEY, '1');
        dispatch({ type: 'SIGNED_IN', session: toSessionInfo(session) });
      } else if (event === 'SIGNED_OUT') {
        queryClient.clear();
        const hadSession = localStorage.getItem(SESSION_MARKER_KEY) === '1';
        localStorage.removeItem(SESSION_MARKER_KEY);
        dispatch({ type: 'SIGNED_OUT_EXPIRED', expired: hadSession });
      }
      // TOKEN_REFRESHED and USER_UPDATED are handled by Supabase internally;
      // no state change needed unless we want to update session info.
    });
    return () => subscription.unsubscribe();
  }, [queryClient]);

  // Network changes.
  useEffect(() => {
    const update = () => dispatch({ type: 'NETWORK_CHANGE', online: navigator.onLine });
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // Idle check — runs every 15s while signed in.
  useEffect(() => {
    if (state.kind !== 'home') return;
    const interval = setInterval(() => {
      if (isIdle()) {
        void isBiometricAvailable().then((available) => {
          if (available) {
            dispatch({ type: 'IDLE_DETECTED' });
          }
          // Without biometric, we don't auto-lock. The user opted out.
        });
      }
    }, 15_000);
    return () => clearInterval(interval);
  }, [state.kind]);

  // Periodically update the last-activity timestamp while signed in.
  useEffect(() => {
    if (state.kind !== 'home' && state.kind !== 'locked') return;

    let lastWrite = 0;
    const update = () => {
      const now = Date.now();
      if (now - lastWrite < 5_000) return;
      lastWrite = now;
      try {
        localStorage.setItem('ssa.auth.lastActivity', String(now));
      } catch {
        // ignore
      }
    };
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'] as const;
    for (const e of events) window.addEventListener(e, update, { passive: true });
    update();
    return () => {
      for (const e of events) window.removeEventListener(e, update);
    };
  }, [state.kind]);

  return {
    state,
    unlockSuccess: () => dispatch({ type: 'UNLOCK_SUCCESS' }),
    unlockFailedLimit: () => dispatch({ type: 'UNLOCK_FAILED_LIMIT' }),
    lockNow: () => dispatch({ type: 'LOCK_MANUALLY' }),
    signOut: performSignOut,
  };
}

// Keep the import referenced — used by idle detection in BootProvider consumers.
export { getLastActivityAt };