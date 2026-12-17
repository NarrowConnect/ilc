import type { CapacitorConfig } from '@capacitor/cli';

/**
 * APK Android (mesmo appId e mesma keystore do app antigo).
 * O app abre o site de produção: atualizações da web chegam sem novo APK e o cookie de sessão é do próprio domínio.
 * `CAP_SERVER_URL` permite apontar para outro ambiente no build (ex.: homologação).
 */
const url = process.env.CAP_SERVER_URL ?? 'https://ilc.narrowconnect.com.br';

const config: CapacitorConfig = {
  appId: 'com.ilc.cidadao',
  appName: 'Nação Digital',
  webDir: 'dist',
  server: {
    url,
    androidScheme: 'https',
    allowNavigation: [new URL(url).host],
  },
  android: { backgroundColor: '#050B14' },
};

export default config;
