/* global window, document, console, process, Buffer */
// Fotos das peças 3D da identidade visual: node scripts/prototipos/identidade3d/pecas3d.mjs <pasta>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const web = path.join(aqui, '../../../apps/web');
const s = spawn(
  path.join(web, 'node_modules/.bin/vite'),
  ['--config', path.join(aqui, '../vite.config.mjs')],
  {
    cwd: web,
    detached: true,
  },
);
s.stderr.on('data', (d) => console.error(String(d)));
await new Promise((ok) => s.stdout.on('data', (d) => /Local/.test(String(d)) && ok()));
try {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const abre = async () => {
    const p = await b.newPage();
    p.on('pageerror', (e) => console.log('ERRO', e.message));
    p.on('console', (m) => m.type() === 'error' && console.log('ERRO', m.text()));
    await p.goto('http://localhost:5190/identidade3d/pecas3d.html');
    await p.waitForFunction(() => document.title === 'pronto', null, { timeout: 15000 });
    return p;
  };
  const grava = (n, url) => fs.writeFileSync(path.join(out, n), Buffer.from(url.split(',')[1], 'base64'));
  const folha = async (p, nome, l) => {
    // Uma folha só, em prateleiras: o celular baixa um arquivo.
    const W = nome === 'folha' ? 2048 : 1400;
    let x = 0;
    let y = 0;
    let alto = 0;
    const lugar = {};
    for (const [n, q] of Object.entries(l).sort((a, z) => z[1].h - a[1].h)) {
      const [w, h] = [Math.ceil(q.w * 2), Math.ceil(q.h * 2)];
      if (x + w + 4 > W) [x, y, alto] = [0, y + alto + 4, 0];
      lugar[n] = { x: x / 2, y: y / 2, w: q.w, h: q.h };
      x += w + 4;
      alto = Math.max(alto, h);
    }
    const img = await p.evaluate(
      async ([itens, lug, w, h]) => {
        const c = document.createElement('canvas');
        [c.width, c.height] = [w, h];
        const g = c.getContext('2d');
        for (const [n, q] of Object.entries(itens)) {
          const i = new window.Image();
          i.src = q.url;
          await i.decode();
          g.drawImage(i, lug[n].x * 2, lug[n].y * 2);
        }
        return c.toDataURL('image/webp', 0.86);
      },
      [l, lugar, W, y + alto],
    );
    grava(`${nome}.webp`, img);
    fs.writeFileSync(path.join(out, `${nome}.json`), JSON.stringify({ w: W / 2, h: (y + alto) / 2, lugar }));
  };
  const cenas = async (vez) => {
    const p = await abre();
    const l = process.argv[4]?.split(',') ?? (await p.evaluate(() => Object.keys(window.cenas)));
    for (const [i, n] of l.entries()) {
      if (i % 2 !== vez) continue;
      const { img, ...dados } = await p.evaluate((x) => window.cenas[x](), n);
      for (const [k, u] of Object.entries(img)) grava(`c_${n}_${k}.webp`, u);
      fs.writeFileSync(path.join(out, `c_${n}.json`), JSON.stringify(dados));
    }
  };
  const avulsas = async () => {
    const p = await abre();
    await folha(p, 'e_avulsas', await p.evaluate(() => window.avulsas()));
  };
  const estilos = async (vez) => {
    const p = await abre();
    const l = await p.evaluate(() => window.estilos);
    for (const [i, n] of l.entries())
      if (i % 2 === vez) await folha(p, `e_${n}`, await p.evaluate((x) => window.estilo(x), n));
  };
  const pecas = async () => {
    const p = await abre();
    await folha(p, 'folha', await p.evaluate(() => window.sprites()));
  };
  const fundos = async () => {
    const p = await abre();
    for (const n of await p.evaluate(() => window.fundos))
      grava(`f_${n}.webp`, await p.evaluate((x) => window.land(x), n));
  };
  await Promise.all(
    process.argv[3] === 'cenas'
      ? [cenas(0), cenas(1), avulsas()]
      : [pecas(), fundos(), estilos(0), estilos(1)],
  );
  await b.close();
} finally {
  process.kill(-s.pid);
}
