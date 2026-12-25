/* global document, console, process */
// Telas do plano das empresas (doc 47): node scripts/prototipos/empresas.mjs <pasta> [tela…].
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...only] = process.argv.slice(2);
const cenas = ['3d-1', '3d-3', '3d-5', '3d-0'];
const telas = 'encomendas metas painel evolucao contratos ordens vitrine cadeia emprego encerrar'.split(' ');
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
  // As cenas vêm antes: duas telas usam as imagens delas.
  for (const t of only.length ? only : [...cenas, ...telas]) {
    const viewport =
      t === '3d-0' ? { width: 1200, height: 520 } : { width: 390, height: t.startsWith('3d') ? 300 : 844 };
    const p = await b.newPage({ viewport, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log(t, 'ERRO', e.message));
    await p.goto(`http://localhost:5190/empresas.html?tela=${t}&imgs=${path.resolve(out)}`);
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 30000 })
      .catch(() => console.log(t, 'não terminou'));
    const sobra = await p.evaluate(() => {
      const m = document.querySelector('main');
      return m ? m.scrollHeight - m.clientHeight : 0;
    });
    if (sobra > 0) console.log(t, 'passa', sobra, 'px');
    await p.screenshot({ path: path.join(out, `${t}.png`) });
    await p.close();
  }
  await b.close();
} finally {
  process.kill(-s.pid);
}
