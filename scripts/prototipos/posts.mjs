/* global window, document, console, process, Buffer */
// Fotos das publicações do governo: node scripts/prototipos/posts.mjs <pasta> [nome…]. Para o aplicativo, a
// pasta é apps/web/src/art/posts. Os nomes nivel-1..3, saida-1..3, cena-1..3 e faixa-1..3 são só para conferir os aviões.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...pedidas] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const web = path.join(aqui, '../../apps/web');
const s = spawn(path.join(web, 'node_modules/.bin/vite'), ['--config', path.join(aqui, 'vite.config.mjs')], {
  cwd: web,
  detached: true,
});
s.stderr.on('data', (d) => console.error(String(d)));
await new Promise((ok) => s.stdout.on('data', (d) => /Local/.test(String(d)) && ok()));
try {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const abre = async () => {
    const p = await b.newPage({ viewport: { width: 800, height: 600 } });
    p.on('pageerror', (e) => console.log('ERRO', e.message));
    await p.goto('http://localhost:5190/posts.html');
    await p.waitForFunction(() => document.title === 'pronto', null, { timeout: 40000 });
    return p;
  };
  const um = await abre();
  const fila = pedidas.length ? [...pedidas] : await um.evaluate(() => window.nomes);
  const trabalha = async (p) => {
    for (let n = fila.shift(); n; n = fila.shift()) {
      const url = await p.evaluate((x) => {
        const [k, i] = x.split('-');
        if (k === 'nivel') return window.nivel(+i);
        if (k === 'saida') return window.nivel(+i, 8);
        if (k === 'cena') return window.cena(+i);
        if (k === 'faixa') return window.faixa(+i);
        return window.tira(x);
      }, n);
      fs.writeFileSync(path.join(out, `${n}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    }
  };
  await Promise.all([trabalha(um), trabalha(await abre())]);
  await b.close();
} finally {
  process.kill(-s.pid);
}
