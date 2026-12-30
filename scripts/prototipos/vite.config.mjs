/* global URL */
import { fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: web + 'public',
  cacheDir: '/tmp/vite-prototipos',
  resolve: {
    alias: [
      // As regras vêm da fonte: mudou o jogo, a página já mostra, sem construir o pacote.
      { find: /^@nd\/shared$/, replacement: `${web}../../packages/shared/src/index.ts` },
      ...['three', 'react', 'react-dom', 'lucide-react', '@fontsource-variable/archivo'].map((m) => ({
        find: new RegExp(`^${m}(?=/|$)`),
        replacement: `${web}node_modules/${m}`,
      })),
    ],
  },
  server: { port: 5190, fs: { allow: [web, web + '../..', '/tmp'] } },
};
