import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useBoot } from '@/foundation/boot';
import { syncEngine, type EngineEvent } from '@/foundation/offline/engine';
import type { SyncAdapter } from '@/foundation/offline/types';

interface SyncContextValue {
  engine: typeof syncEngine;
}

const SyncContext = createContext<SyncContextValue | null>(null);

interface SyncProviderProps {
  adapters: SyncAdapter[];
  children: ReactNode;
}

export function SyncProvider({ adapters, children }: SyncProviderProps) {
  const queryClient = useQueryClient();
  const { state } = useBoot();
  const authenticated = state.kind === 'home' || state.kind === 'locked';

  useEffect(() => {
    if (!authenticated) return;

    for (const adapter of adapters) {
      syncEngine.register(adapter);
    }

    const unsub = syncEngine.subscribe((event: EngineEvent) => {
      if (event.type === 'pull:changed') {
        const adapter = adapters.find((a) => a.domain === event.domain);
        if (adapter) {
          for (const prefix of adapter.queryKeyPrefixes) {
            void queryClient.invalidateQueries({ queryKey: prefix });
          }
        }
      }
      if (event.type === 'push:success' || event.type === 'queue:changed') {
        const adapter = adapters.find((a) => a.domain === event.domain);
        if (adapter) {
          for (const prefix of adapter.queryKeyPrefixes) {
            void queryClient.invalidateQueries({ queryKey: prefix });
          }
        }
      }
    });

    syncEngine.start();

    return () => {
      unsub();
      syncEngine.stop();
    };
  }, [adapters, authenticated, queryClient]);

  return <SyncContext.Provider value={{ engine: syncEngine }}>{children}</SyncContext.Provider>;
}

export function useSyncEngine(): typeof syncEngine {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSyncEngine must be used inside <SyncProvider>');
  return ctx.engine;
}