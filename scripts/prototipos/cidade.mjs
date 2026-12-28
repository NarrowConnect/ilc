/* global Image, document, console, process */
// Imagens do plano de serviços da cidade (doc 56): node scripts/prototipos/cidade.mjs <pasta> [cena…].
// `t-…` são telas (cidade.tsx) e precisam das fotos já gravadas na mesma pasta.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...pedidas] = process.argv.slice(2);
const todas = (
  'capa aeroporto-1 aeroporto-2 aeroporto-3 av-teco av-bimotor av-jato av-jatao av-cargueiro voo-1 voo-2 voo-3 ' +
  'p-reciclagem p-socorro p-terminal p-taxi p-irrigacao p-hospital ' +
  'j-coleta j-separacao j-plantao j-raiox j-linha j-ponto j-taxi j-troco ' +
  't-chamados t-carreira t-pesquisa t-obra'
).split(' ');
const tam = (c) =>
  /^[jt]-/.test(c)
    ? [390, 844]
    : c === 'capa'
      ? [1188, 520]
      : c.startsWith('aeroporto')
        ? [800, 440]
        : c.startsWith('voo')
          ? [800, 260]
          : c === 'p-irrigacao' || c === 'p-hospital'
            ? [600, 600]
            : [560, 340];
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
  const fila = pedidas.length ? [...pedidas] : todas;
  const trabalha = async () => {
    for (let c = fila.shift(); c; c = fila.shift()) await foto(c);
  };
  const foto = async (c) => {
    const [width, height] = tam(c);
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log(c, 'ERRO', e.message));
    const tela = c.startsWith('t-');
    await p.goto(
      `http://localhost:5190/${tela ? `cidade.html?tela=${c.slice(2)}&imgs=${path.resolve(out)}` : `cidade-3d.html?cena=${c}`}`,
    );
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 20000 })
      .catch(() => console.log(c, 'não terminou'));
    if (tela) {
      const sobra = await p.evaluate(() => {
        const m = document.querySelector('main');
        return m ? m.scrollHeight - m.clientHeight : 0;
      });
      if (sobra > 0) console.log(c, 'passa', sobra, 'px');
    }
    // A foto do canvas 3D pelo navegador é muito lenta sem placa de vídeo: vira imagem antes.
    if (!tela)
      await p.evaluate(async () => {
        const c = document.getElementById('c');
        const i = new Image();
        i.src = c.toDataURL('image/jpeg', 0.93);
        await i.decode();
        i.id = 'c';
        c.replaceWith(i);
      });
    await p.screenshot({ path: path.join(out, `${c}.jpg`), type: 'jpeg', quality: 88 });
    await p.close();
  };
  await Promise.all([1, 2, 3].map(trabalha));
  await b.close();
} finally {
  process.kill(-s.pid);
}
