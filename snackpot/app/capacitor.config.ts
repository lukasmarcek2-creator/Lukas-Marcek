import type { CapacitorConfig } from '@capacitor/cli';

// Natívne aplikácie (Google Play / App Store) obaľujú zostavený frontend z dist/.
// appId sa po zverejnení už NEDÁ zmeniť – pred prvým nahratím potvrdiť.
const config: CapacitorConfig = {
  appId: 'eu.snackpot.app',
  appName: 'Snackpot',
  webDir: 'dist',
  android: { allowMixedContent: false },
  ios: { contentInset: 'automatic' }
};

export default config;
