import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export async function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.impact({
      style:
        style === 'light' ? ImpactStyle.Light : style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Heavy,
    });
  } catch {
    // Non-fatal; web and unsupported devices
  }
}

export async function hapticNotification(type: 'success' | 'warning' | 'error'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.notification({
      type:
        type === 'success'
          ? NotificationType.Success
          : type === 'warning'
          ? NotificationType.Warning
          : NotificationType.Error,
    });
  } catch {
    // Non-fatal
  }
}