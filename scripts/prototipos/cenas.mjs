/* global document, console, process */
// Gera as imagens: node scripts/prototipos/cenas.mjs <pasta> [jogos|carreiras|nome…]. Sobe o próprio servidor.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

// O Playwright vem do ambiente, não do projeto.
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...only] = process.argv.slice(2);
const grupos = {
  jogos: ['fronteira', 'obras', 'feira', 'baloes', 'corrida', 'caminhao'],
  carreiras: [
    'dados',
    'mistura',
    'rede',
    'ponte',
    'carga',
    'linha',
    'preco',
    'banco',
    'contradicao',
    'acordo',
    'campo',
    'radar',
  ],
};
const todos = only.length ? only.flatMap((n) => grupos[n] ?? n) : Object.values(grupos).flat();
(async () => {
  const web = path.join(aqui, '../../apps/web');
  const s = spawn(
    path.join(web, 'node_modules/.bin/vite'),
    ['--config', path.join(aqui, 'vite.config.mjs')],
    { cwd: web, detached: true },
  );
  s.stderr.on('data', (d) => console.error(String(d)));
  await new Promise((ok) => s.stdout.on('data', (d) => /Local/.test(String(d)) && ok()));
  try {
    const b = await chromium.launch({
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    for (const j of todos) {
      const deitado = ['caminhao', 'ponte'].includes(j);
      const p = await b.newPage({
        viewport: deitado ? { width: 844, height: 390 } : { width: 390, height: 844 },
        deviceScaleFactor: 2,
      });
      p.on('pageerror', (e) => console.log(j, 'ERRO', e.message));
      p.on('console', (m) => m.type() === 'error' && console.log(j, m.text()));
      await p.goto(`http://localhost:5190/?jogo=${j}`);
      await p
        .waitForFunction(() => document.title === 'pronto', null, { timeout: 60000 })
        .catch(() => console.log(j, 'não terminou'));
      await p.screenshot({ path: path.join(out, `${j}.png`) });
      await p.close();
    }
    await b.close();
  } finally {
    process.kill(-s.pid);
  }
})();
