/* global Buffer, process, window */
// Peças da Feira Nacional (doc 55): node scripts/prototipos/feira-pecas.mjs
// Desenha em 3D e grava cada uma em apps/web/src/art/feira/<nome>.webp, com fundo transparente.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const web = path.join(aqui, '../../apps/web');
const pasta = mkdtempSync(path.join(tmpdir(), 'feira-'));
const sai = path.join(web, 'src/art/feira');
mkdirSync(sai, { recursive: true });
const s = spawn(path.join(web, 'node_modules/.bin/vite'), ['--config', path.join(aqui, 'vite.config.mjs')], {
  cwd: web,
  detached: true,
});
await new Promise((ok) => s.stdout.on('data', (d) => /Local/.test(String(d)) && ok()));
try {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await b.newPage();
  await p.goto('http://localhost:5190/feira-pecas.html');
  await p.waitForFunction(() => window.pecas, null, { timeout: 60000 });
  const fotos = await p.evaluate(() => window.pecas);
  for (const [nome, url] of Object.entries(fotos))
    writeFileSync(path.join(pasta, `${nome}.png`), Buffer.from(url.split(',')[1], 'base64'));
  await b.close();
} finally {
  process.kill(-s.pid);
}
execFileSync('python3', [
  '-c',
  `import sys,pathlib
from PIL import Image
for f in pathlib.Path(sys.argv[1]).glob("*.png"):
    Image.open(f).save(pathlib.Path(sys.argv[2])/(f.stem+".webp"),quality=88,method=6)`,
  pasta,
  sai,
]);
