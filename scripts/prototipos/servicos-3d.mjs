/* global Buffer, console, document, process */
// Cenas dos serviços militares (doc 49): node scripts/prototipos/servicos-3d.mjs <pasta> <quadros> [cena…].
// Com 1 quadro, grava uma foto grande de cada cena; com mais, os quadros do vídeo.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, qs, ...cenas] = process.argv.slice(2);
const n = Number(qs);
const FOTO = {
  reconhecimento: 0.2,
  cerimonia: 0.62,
  civis: 0.4,
  ajuda: 0.45,
  mapa: 0.28,
  fortificacao: 0.3,
  ponte: 0.58,
  acampamento: 0.18,
  recrutas: 0.1,
  mantimentos: 0.27,
  guarda: 0.3,
  revista: 0.52,
  trincheira: 0.42,
};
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
  const fila = [...cenas];
  const trabalha = async () => {
    for (let c = fila.shift(); c; c = fila.shift()) {
      const p = await b.newPage({
        viewport: n > 1 ? { width: 640, height: 360 } : { width: 640, height: 360 },
        deviceScaleFactor: n > 1 ? 1 : 2,
      });
      p.on('pageerror', (e) => console.log(c, 'ERRO', e.message));
      await p.goto(`http://localhost:5190/servicos-3d.html?cena=${c}&u=${FOTO[c] ?? 0.3}`);
      await p
        .waitForFunction(() => document.title === 'pronto', null, { timeout: 60000 })
        .catch(() => console.log(c, 'não terminou'));
      for (let i = 0; i < n; i++) {
        const j = await p.evaluate(
          ([i, n]) => {
            if (n > 1) globalThis.desenha(i / n);
            return document.getElementById('c').toDataURL('image/jpeg', 0.92);
          },
          [i, n],
        );
        fs.writeFileSync(
          path.join(out, n > 1 ? `${c}-${String(i).padStart(3, '0')}.jpg` : `${c}.jpg`),
          Buffer.from(j.split(',')[1], 'base64'),
        );
      }
      await p.close();
    }
  };
  await Promise.all([1, 2, 3].map(trabalha));
  await b.close();
} finally {
  process.kill(-s.pid);
}
