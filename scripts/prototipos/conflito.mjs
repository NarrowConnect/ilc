/* global Image, document, console, process */
// Imagens do plano do Conflito (doc 59): node scripts/prototipos/conflito.mjs <pasta> [cena…].
// `s-…` são telas (conflito.tsx) e precisam das fotos já gravadas na mesma pasta.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...pedidas] = process.argv.slice(2);
const todas = (
  'capa campo h-batalha h-pausa h-dupla h-ordem h-feito h-treino o-destruir o-explodir o-coronel o-resgatar o-radio o-escoltar o-defender o-artilharia o-parar o-montar o-mapa o-moradores c-1 c-2 c-3 c-4 ' +
  't-planicie t-montanha t-floresta t-deserto t-cidade t-costa v-muro v-rio v-base v-bonecos v-balao v-tunel ' +
  'n-base n-campo a-base a-campo x-junto b-lancha b-transporte b-cacaminas b-fragata b-submarino b-portaavioes p-drone p-helicoptero p-cargueiro p-caca p-bombardeiro p-radar ' +
  'mn-1 mn-2 mn-3 mn-4 mn-5 mn-6 ma-1 ma-2 ma-3 ma-4 ma-5 ma-6 i-21 i-22 i-23 i-24 i-25 i-26 i-27 i-28 f-1 f-2 f-3 f-4 f-capa f-encomenda f-recruta f-defesa f-adesao f-enchente ' +
  'i-1 i-2 i-3 i-4 i-5 i-6 i-7 i-8 i-9 i-10 i-11 i-12 i-13 i-14 i-15 i-16 i-17 i-18 i-19 i-20 r-antes r-depois k-muralha k-neblina k-trovao k-ferrugem k-pressa k-espelho ' +
  'u-infantaria u-batedores u-socorristas u-engenheiros u-motorizada u-artilharia u-mecanizada u-blindada ' +
  'q-1 q-2 q-3 quartel m-quartel g-hoje g-novo m-mapa m-frente | ' +
  's-quartel s-treino s-comprar s-mobilizar s-convite s-aviso s-resultado s-arvore s-mapa s-batalha s-partes s-ordem s-feito s-pausa s-tutorial s-dupla s-arvorona s-cam-infantaria s-cam-blindados s-cam-engenharia s-cam-inteligencia s-cam-retaguarda s-cam-marinha s-cam-aeronautica s-estaleiro s-voo s-capacidade s-encomenda s-areas s-pelotao s-coronel s-operacao'
).split(' | ');
const tam = (c) =>
  /^(s-(batalha|partes|ordem|feito|pausa|tutorial|dupla)|h-)/.test(c)
    ? [844, 390]
    : /^s-(arvorona|cam)/.test(c)
      ? c === 's-arvorona'
        ? [1500, 850]
        : [1300, 682]
      : /^[sm]-/.test(c)
        ? [390, 844]
        : ({
            capa: [1188, 520],
            'f-capa': [1188, 520],
            'f-recruta': [1188, 475],
            'f-defesa': [1188, 475],
            campo: [1188, 580],
            quartel: [1188, 520],
            'g-hoje': [800, 560],
            'g-novo': [800, 560],
          }[c] ??
          (/^i-/.test(c)
            ? [1040, 400]
            : /^[ubp]-/.test(c)
              ? [480, 300]
              : /^([na]-|x-)/.test(c)
                ? [1188, 530]
                : /^t-/.test(c)
                  ? [1000, 600]
                  : [800, 500]));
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
  const foto = async (c) => {
    const [width, height] = tam(c);
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    p.on('console', (m) => m.type() === 'error' && console.log(c, m.text().slice(0, 300)));
    p.on('pageerror', (e) => console.log(c, 'ERRO', e.message));
    const tela = c.startsWith('s-');
    await p.goto(
      `http://localhost:5190/${tela ? `conflito.html?tela=${c.slice(2)}&imgs=${path.resolve(out)}` : `conflito-3d.html?cena=${c}`}`,
    );
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 40000 })
      .catch(() => console.log(c, 'não terminou'));
    if (tela) {
      const sobra = await p.evaluate(() =>
        Math.max(
          0,
          ...[...document.querySelectorAll('main,.cabe')].map((m) => m.scrollHeight - m.clientHeight),
        ),
      );
      if (sobra > 0) console.log(c, 'passa', sobra, 'px');
    } else
      // A foto do canvas 3D pelo navegador é muito lenta sem placa de vídeo: vira imagem antes.
      await p.evaluate(async () => {
        const c = document.querySelector('#palco canvas');
        const i = new Image();
        i.src = c.toDataURL('image/jpeg', 0.94);
        await i.decode();
        i.style.cssText = 'display:block;width:100vw;height:100vh';
        c.replaceWith(i);
      });
    await p.screenshot({ path: path.join(out, `${c}.jpg`), type: 'jpeg', quality: 88 });
    await p.close();
  };
  // As telas usam as fotos: vêm depois.
  for (const grupo of pedidas.length
    ? [pedidas.filter((c) => !c.startsWith('s-')), pedidas.filter((c) => c.startsWith('s-'))]
    : todas.map((g) => g.split(' '))) {
    const fila = [...grupo];
    await Promise.all(
      [1, 2, 3, 4].map(async () => {
        for (let c = fila.shift(); c; c = fila.shift()) await foto(c);
      }),
    );
  }
  await b.close();
} finally {
  process.kill(-s.pid);
}
