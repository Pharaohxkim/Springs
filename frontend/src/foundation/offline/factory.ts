import { Capacitor } from '@capacitor/core';
import type { OfflineStore } from './types';

let storePromise: Promise<OfflineStore> | null = null;

export function getOfflineStore(): Promise<OfflineStore> {
  if (!storePromise) {
    storePromise = createStore();
  }
  return storePromise;
}

async function isTauri(): Promise<boolean> {
  try {
    const { isTauri: fn } = await import('@tauri-apps/api/core');
    return fn();
  } catch {
    return false;
  }
}

async function createStore(): Promise<OfflineStore> {
  if (await isTauri()) {
    const { createTauriStore } = await import('./backends/tauri');
    return createTauriStore();
  }
  if (Capacitor.isNativePlatform()) {
    const { createCapacitorStore } = await import('./backends/capacitor');
    return createCapacitorStore();
  }
  const { createWasmStore } = await import('./backends/wasm');
  return createWasmStore();
}