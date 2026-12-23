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
  android: { backgroundColor: '#0B1018' },
  // O app é sempre escuro: ícones claros na barra de notificações, mesmo com o celular no tema claro.
  plugins: {
    SystemBars: { style: 'DARK', initialViewportFitValueHint: 'cover' },
    // Com o app aberto, o aviso também aparece (doc 36).
    PushNotifications: { presentationOptions: ['alert', 'sound'] },
  },
};

export default config;
