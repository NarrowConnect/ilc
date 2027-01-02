/* global document, console, process */
// Imagens do doc 61: node scripts/prototipos/governo.mjs <pasta> [nome…]. Cenas 3D primeiro, depois as telas.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...so] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const quer = (l) => (so.length ? l.filter((x) => so.includes(x)) : l);
const CENAS = quer(['esplanada', 'nivel1', 'nivel2', 'nivel3']);
const TELAS = quer(
  'hoje cedula ordem semana piloto ministerios saude contas resumo perfil ministro nomear'.split(' '),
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
  const foto = async (url, nome, viewport, escala, tela) => {
    const p = await b.newPage({ viewport, deviceScaleFactor: escala });
    p.on('pageerror', (e) => console.log(nome, 'ERRO', e.message));
    p.on('console', (m) => /imagem/.test(m.text()) && console.log(nome, m.text()));
    await p.goto(`http://localhost:5190/${url}`);
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 40000 })
      .catch(() => console.log(nome, 'não terminou'));
    if (tela) {
      const sobra = await p.evaluate(() => {
        const m = document.querySelector('main');
        return [m.scrollHeight - m.clientHeight, m.scrollWidth - m.clientWidth];
      });
      if (sobra.some((n) => n > 0)) console.log(nome, 'passa', sobra.join(' e '), 'px');
    }
    await p.screenshot({ path: path.join(out, `${nome}.jpg`), type: 'jpeg', quality: 88 });
    await p.close();
  };
  await Promise.all(
    CENAS.map((c) =>
      foto(
        `governo-3d.html?cena=${c}`,
        c,
        c === 'esplanada' ? { width: 1400, height: 660 } : { width: 640, height: 480 },
        1.5,
      ),
    ),
  );
  await Promise.all(
    TELAS.map((t) =>
      foto(
        `governo.html?tela=${t}&imgs=${path.resolve(out)}`,
        `tela-${t}`,
        { width: 390, height: 844 },
        2,
        true,
      ),
    ),
  );
  await b.close();
} finally {
  process.kill(-s.pid);
}
