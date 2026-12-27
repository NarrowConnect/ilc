/* global document, console, process */
// Telas do bairro que evolui (doc 52): node scripts/prototipos/evolucao.mjs <pasta> [tela…].
// A pasta já precisa ter as fotos de evolucao-3d.mjs.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...only] = process.argv.slice(2);
const telas =
  'bairro votacao obra ampliar configurar porto navio trem aeroporto mundo pesquisa trocar mudar policia ocorrencia escola peca bloqueio avisos'.split(
    ' ',
  );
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
  for (const t of only.length ? only : telas) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log(t, 'ERRO', e.message));
    await p.goto(`http://localhost:5190/evolucao.html?tela=${t}&imgs=${path.resolve(out)}`);
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 30000 })
      .catch(() => console.log(t, 'não terminou'));
    const sobra = await p.evaluate(() => {
      const m = document.querySelector('main');
      return m ? m.scrollHeight - m.clientHeight : 0;
    });
    if (sobra > 0) console.log(t, 'passa', sobra, 'px');
    await p.screenshot({ path: path.join(out, `tela-${t}.png`) });
    await p.close();
  }
  await b.close();
} finally {
  process.kill(-s.pid);
}
