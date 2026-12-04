import { Capacitor } from '@capacitor/core';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';

export const authStorage = {
  async getItem(key: string): Promise<string | null> {
    if (!Capacitor.isNativePlatform()) {
      return localStorage.getItem(key);
    }

    const { value: keys } = await SecureStoragePlugin.keys();
    if (!keys.includes(key)) return null;
    return (await SecureStoragePlugin.get({ key })).value;
  },

  async setItem(key: string, value: string): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      localStorage.setItem(key, value);
      return;
    }

    const result = await SecureStoragePlugin.set({ key, value });
    if (!result.value) throw new Error('Secure session storage did not save the session.');
  },

  async removeItem(key: string): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      localStorage.removeItem(key);
      return;
    }

    const { value: keys } = await SecureStoragePlugin.keys();
    if (!keys.includes(key)) return;
    const result = await SecureStoragePlugin.remove({ key });
    if (!result.value) throw new Error('Secure session storage did not remove the session.');
  },
};
