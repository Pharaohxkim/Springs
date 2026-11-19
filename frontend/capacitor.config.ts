import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.suzzie.springsconnect',
  appName: 'Springs Connect',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: false,
      backgroundColor: '#F5EFE3',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      // Encryption requires a key derived from the OS keystore before the
      // database opens (Phase E). Leaving the flags on without a secret makes
      // the plugin refuse every request, so they stay off until then.
      iosIsEncryption: false,
      androidIsEncryption: false,
    },
  },
};

export default config;