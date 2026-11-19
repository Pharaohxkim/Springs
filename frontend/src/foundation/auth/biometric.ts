import { Capacitor } from '@capacitor/core';

/**
 * Biometric is available only on native Capacitor platforms.
 * Web and Tauri fall through to password re-entry on idle lock.
 */
export async function isBiometricAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
    const result = await BiometricAuth.checkBiometry();
    return result.isAvailable;
  } catch {
    return false;
  }
}

export async function authenticateBiometric(reason: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
    await BiometricAuth.authenticate({
      reason,
      cancelTitle: 'Use password',
      allowDeviceCredential: true,
      androidTitle: 'Unlock Springs Connect',
      androidSubtitle: 'Verify to continue',
    });
    return true;
  } catch {
    return false;
  }
}