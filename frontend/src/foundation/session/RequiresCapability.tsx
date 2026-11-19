import { Capacitor } from '@capacitor/core';
import type { ReactNode } from 'react';

export type Capability = 'camera' | 'scanner' | 'printer' | 'biometric';

function deviceHas(capability: Capability): boolean {
  const native = Capacitor.isNativePlatform();
  switch (capability) {
    case 'camera':
      return native;
    case 'scanner':
      return native;
    case 'printer':
      return !native;
    case 'biometric':
      return native;
  }
}

/**
 * Renders children only when the current device declares the capability.
 * Used to gate "Scan with camera" buttons: on a laptop without a camera,
 * the button hides and a message points the user at their phone.
 *
 * For v1, capability is heuristic per platform. Once user_devices rows
 * carry real capabilities from the client, this switches to a lookup.
 */
export function RequiresCapability({
  capability,
  children,
  fallback = null,
}: {
  capability: Capability;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return <>{deviceHas(capability) ? children : fallback}</>;
}

export function useHasCapability(capability: Capability): boolean {
  return deviceHas(capability);
}