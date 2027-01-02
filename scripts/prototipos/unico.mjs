/* global Image, document, console, process */
// Imagens novas do plano único (doc 67): node scripts/prototipos/unico.mjs <pasta> [nome…].
// As fotos reaproveitadas dos planos anteriores já precisam estar na mesma pasta (veja pdf-unico.mjs).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...so] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const quer = (t) => t.split(' ').filter((x) => !so.length || so.includes(x));
const CENAS = quer(
  'min-economia min-defesa min-ciencia min-infra min-educacao min-saude min-exterior min-verdade h-1 h-2 h-3 h-4 h-5 h-6 ac-1 ac-2 ac-3 ac-4 sq-praca sq-obra sq-bloco',
);
const PATIO = quer('l-0 l-1 l-2 l-3 l-4');
const TELAS = quer(
  'n-treino n-cheio n-painel n-pedido n-conversa n-prioridade n-proposta n-nomear n-eleicao n-candidato n-conversas n-amigo n-pedidos n-sqchat n-esquadrao n-sqobra n-esquadroes',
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
  const foto = async (url, nome, width, height, tela) => {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log(nome, 'ERRO', e.message));
    p.on('console', (m) => /imagem/.test(m.text()) && console.log(nome, m.text()));
    await p.goto(`http://localhost:5190/${url}`);
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 60000 })
      .catch(() => console.log(nome, 'não terminou'));
    if (tela) {
      const sobra = await p.evaluate(() => {
        const m = document.querySelector('main');
        return [m.scrollHeight - m.clientHeight, m.scrollWidth - m.clientWidth];
      });
      if (sobra.some((n) => n > 0)) console.log(nome, 'passa', sobra.join(' e '), 'px');
    } else
      // A foto do canvas 3D pelo navegador é muito lenta sem placa de vídeo: vira imagem antes.
      await p.evaluate(async () => {
        const c = document.querySelector('canvas');
        const i = new Image();
        i.src = c.toDataURL('image/jpeg', 0.93);
        await i.decode();
        i.style.cssText = 'display:block;width:100vw;height:100vh';
        c.replaceWith(i);
      });
    await p.screenshot({ path: path.join(out, `${nome}.jpg`), type: 'jpeg', quality: 88 });
    await p.close();
  };
  const fila = [
    ...CENAS.map((c) => [`unico-3d.html?cena=${c}`, c, 640, 400]),
    ...PATIO.map((c) => [`conflito-3d.html?cena=${c}`, c, 800, 500]),
  ];
  await Promise.all(
    [1, 2, 3, 4].map(async () => {
      for (let f = fila.shift(); f; f = fila.shift()) await foto(...f);
    }),
  );
  for (const t of TELAS)
    await foto(`unico.html?tela=${t.slice(2)}&imgs=${path.resolve(out)}`, t, 390, 844, true);
  await b.close();
} finally {
  process.kill(-s.pid);
}
