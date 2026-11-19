import { Capacitor } from '@capacitor/core';
import { isTauri } from '@tauri-apps/api/core';

const DEVICE_ID_KEY = 'ssa.device.id';

export function getOrCreateDeviceId(): string {
  const existing = localStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(DEVICE_ID_KEY, id);
  return id;
}

export function detectDeviceKind(): 'phone' | 'tablet' | 'desktop' {
  if (isTauri()) return 'desktop';
  if (Capacitor.isNativePlatform()) {
    return window.innerWidth >= 768 ? 'tablet' : 'phone';
  }
  return window.innerWidth >= 1024 ? 'desktop' : 'phone';
}