/* global process, URL */
// Monta a página de ouvir os sons: node scripts/prototipos/sons.mjs <arquivo.html>
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
const here = fileURLToPath(new URL('.', import.meta.url));
const vite = createRequire(web + 'package.json').resolve('vite');
const { build } = createRequire(vite)('esbuild');
/** Última versão com os sons antigos. */
const BEFORE = '237f742';
const r = await build({
  entryPoints: [here + 'sons.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
  outdir: here,
  nodePaths: [web + 'node_modules'],
  loader: { '.mp3': 'empty', '.webm': 'empty', '.ogg': 'empty' },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'antes',
      setup(b) {
        b.onResolve({ filter: /sons-antes$/ }, () => ({ path: 'antes', namespace: 'antes' }));
        b.onLoad({ filter: /.*/, namespace: 'antes' }, () => ({
          loader: 'ts',
          resolveDir: web + 'src/sound',
          contents: execFileSync('git', ['show', `${BEFORE}:apps/web/src/sound/effects.ts`], {
            cwd: here,
            encoding: 'utf8',
          }),
        }));
      },
    },
  ],
});
const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text.replaceAll('</script', '<\\/script');
writeFileSync(
  process.argv[2],
  readFileSync(here + 'sons.html', 'utf8').replace('/*CODIGO*/', () => js),
);
