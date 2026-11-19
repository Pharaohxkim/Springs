import type { SyncAdapter } from './types';

const adapters = new Map<string, SyncAdapter>();

export function registerSyncAdapter(adapter: SyncAdapter): void {
  adapters.set(adapter.domain, adapter);
}

export function getSyncAdapters(): SyncAdapter[] {
  return Array.from(adapters.values());
}