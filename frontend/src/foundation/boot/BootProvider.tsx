import { createContext, useContext, type ReactNode } from 'react';
import type { BootState } from './types';
import { useBootState } from './useBootState';

interface BootContextValue {
  state: BootState;
  unlockSuccess: () => void;
  unlockFailedLimit: () => void;
  lockNow: () => void;
  signOut: () => Promise<void>;
}

const BootContext = createContext<BootContextValue | null>(null);

export function BootProvider({ children }: { children: ReactNode }) {
  const value = useBootState();
  return <BootContext.Provider value={value}>{children}</BootContext.Provider>;
}

export function useBoot(): BootContextValue {
  const ctx = useContext(BootContext);
  if (!ctx) throw new Error('useBoot must be used inside <BootProvider>');
  return ctx;
}