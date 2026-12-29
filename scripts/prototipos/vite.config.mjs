/* global URL */
import { fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: web + 'public',
  cacheDir: '/tmp/vite-prototipos',
  resolve: {
    alias: ['three', 'react', 'react-dom', 'lucide-react', '@fontsource-variable/archivo', '@nd/shared'].map(
      (m) => ({
        find: new RegExp(`^${m}(?=/|$)`),
        replacement: `${web}node_modules/${m}`,
      }),
    ),
  },
  server: { port: 5190, fs: { allow: [web, web + '../..', '/tmp'] } },
};
