import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Nação Digital',
        short_name: 'Nação Digital',
        description: 'Simulação cívica gamificada — ILC',
        lang: 'pt-BR',
        theme_color: '#0B1018',
        background_color: '#0B1018',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        // Permite à tela de login perguntar "quer baixar o app?" só a quem ainda não tem:
        // o Chrome no Android consulta estes apps em navigator.getInstalledRelatedApps().
        related_applications: [
          {
            platform: 'play',
            id: 'com.ilc.cidadao',
            url: 'https://play.google.com/store/apps/details?id=com.ilc.cidadao',
          },
          { platform: 'webapp', url: '/manifest.webmanifest' },
        ],
        prefer_related_applications: false,
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Avisos do navegador e do iPhone (doc 36).
        importScripts: ['/push-sw.js'],
        navigateFallbackDenylist: [/^\/api\//, /^\/downloads\//],
        runtimeCaching: [{ urlPattern: /^\/api\//, handler: 'NetworkOnly' }],
      },
    }),
  ],
  // O Mundo (three.js) fica num pacote próprio, baixado só ao abrir o mapa.
  build: { chunkSizeWarningLimit: 700 },
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/salas/saude': { target: 'http://localhost:3100', rewrite: () => '/health' },
      '/salas': { target: 'ws://localhost:3100', ws: true },
    },
  },
});
