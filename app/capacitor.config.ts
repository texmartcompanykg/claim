import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'kg.redexpress.specifikator',
  appName: 'Спецификатор',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
