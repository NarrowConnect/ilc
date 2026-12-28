/* global document, console, process */
// Miniaturas dos jogos: node scripts/prototipos/capas.mjs <pasta> [jogo…]. Sai <jogo>.png em 800×600;
// o quadrado do meio vira a miniatura (scripts/prototipos/capas.py).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...only] = process.argv.slice(2);
const todos = only.length
  ? only
  : 'quiz_diario quiz despacho memoria infiltrados copa fronteira obras feira baloes corrida carga dados mistura rede ponte bau linha preco banco contradicao acordo campo radar coleta separacao plantao raiox trajeto ponto indicacao troco'.split(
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
  // Sem foto própria, a mesma cena vira também a capa larga, com mais respiro.
  const largas = ['quiz_diario', 'quiz', 'despacho', 'memoria'];
  const foto = async (j, larga = false) => {
    const p = await b.newPage({ viewport: { width: 800, height: 600 } });
    p.on('pageerror', (e) => console.log(j, 'ERRO', e.message));
    await p.goto(`http://localhost:5190/?capa=${j}${larga ? '&larga' : ''}`);
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 40000 })
      .catch(() => console.log(j, 'não terminou'));
    await p.screenshot({ path: path.join(out, `${j}${larga ? '-larga' : ''}.png`) });
    await p.close();
    if (!larga && largas.includes(j)) await foto(j, true);
  };
  await foto(todos[0]);
  for (let i = 1; i < todos.length; i += 3) await Promise.all(todos.slice(i, i + 3).map((j) => foto(j)));
  await b.close();
} finally {
  process.kill(-s.pid);
}
