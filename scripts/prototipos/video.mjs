/* global document, window, console, process, Buffer */
// Vídeos de explicação do Conflito (docs 59 e 66):
//   node scripts/prototipos/video.mjs <CONFLITO|CONCEITO> <pasta da voz> <pasta das fotos> [prova | números dos cortes…]
// A pasta da voz tem falas.json e os .wav (video-voz.py). Cada corte vira um .mp4; video-som.py junta tudo.
// `prova` grava só uma foto do meio de cada corte, para olhar antes.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as ROTEIROS from './video-roteiros.mjs';
import { tam } from './conflito-tamanhos.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const FPS = 24;
const aqui = import.meta.dirname;
const [qual, voz, fotos, ...resto] = process.argv.slice(2);
const porta = qual === 'CONFLITO' ? 5190 : 5191;
const TITULO = { CONFLITO: 'O Conflito, explicado', CONCEITO: 'O novo conceito' }[qual];
const prova = resto[0] === 'prova';
const falas = JSON.parse(readFileSync(path.join(voz, 'falas.json'), 'utf8'));
const capitulos = ROTEIROS[qual];

// A linha do tempo: cada fala ganha um respiro, e o começo de capítulo um pouco mais.
const quadros = (s) => Math.round(s * FPS) / FPS;
const cortes = [];
const sons = [];
let agora = 0;
let f = 0;
for (const [ci, cap] of capitulos.entries()) {
  const ini = agora;
  const meus = [];
  cap.cenas.forEach(([imgs, , rotulos = '', toques], j) => {
    const fala = falas[f];
    const abre = !!cap.n && j === 0;
    const antes = abre ? 0.3 : 0.08;
    const fim = f === falas.length - 1;
    const total = quadros(antes + fala.dur + (fim ? 1.6 : j === cap.cenas.length - 1 ? 0.35 : 0.16));
    const ent = [0, ...fala.cortes.map((c) => quadros(c + antes - 0.06)), total];
    imgs.split(' ').forEach((cena, k) => {
      const [w, h] = tam(cena);
      meus.push({
        cena,
        // As ideias foram fotografadas bem largas, com folga dos lados.
        asp: (w / h) * (cena.startsWith('i-') && cena !== 'i-23' ? 0.75 : 1),
        foto: cena.startsWith('s-') ? `/@fs${path.resolve(fotos)}/${cena}.jpg` : undefined,
        i: cortes.length + meus.length,
        dur: ent[k + 1] - ent[k],
        de: ent[k] - antes,
        palavras: fala.palavras,
        etiqueta: rotulos.split('|')[k] || undefined,
        toques: k ? undefined : toques,
        capitulo: { n: cap.n, nome: cap.nome, de: agora + ent[k] - ini, abre: abre && k === 0 },
        capitulos: capitulos.filter((c) => c.n).length,
        titulo: TITULO,
        inicio: agora + ent[k],
      });
    });
    sons.push({ arquivo: `${String(f).padStart(2, '0')}.wav`, t: agora + antes });
    agora += total;
    f++;
  });
  for (const c of meus) {
    c.capitulo.total = agora - ini;
    if (!cap.n && ci === 0) c.capitulo.de = -1;
  }
  cortes.push(...meus);
}
mkdirSync(path.join(voz, 'cortes'), { recursive: true });
writeFileSync(
  path.join(voz, 'linha.json'),
  JSON.stringify({
    fps: FPS,
    total: agora,
    sons,
    cortes: cortes.map((c) => ({ t: c.inicio, cena: c.cena, etiqueta: !!c.etiqueta, abre: c.capitulo.abre })),
  }),
);
console.log(qual, cortes.length, 'cortes,', agora.toFixed(1), 's');

const web = path.join(aqui, '../../apps/web');
const s = spawn(
  path.join(web, 'node_modules/.bin/vite'),
  ['--config', path.join(aqui, 'vite.config.mjs'), '--port', String(porta), '--strictPort'],
  { cwd: web, detached: true },
);
s.stderr.on('data', (d) => console.error(String(d)));
await new Promise((ok) => s.stdout.on('data', (d) => /Local/.test(String(d)) && ok()));
try {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const grava = async (c) => {
    const nome = path.join(voz, 'cortes', String(c.i).padStart(2, '0'));
    if (!prova && !resto.length && existsSync(nome + '.mp4')) return;
    const p = await b.newPage({ viewport: { width: 1080, height: 1240 }, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => console.log(c.i, c.cena, 'ERRO', e.message));
    const site = `http://localhost:${porta}`;
    await p.goto(c.foto ? `${site}/video.html` : `${site}/conflito-3d.html?cena=${c.cena}&video=1`);
    if (!c.foto) {
      await p.waitForFunction(() => document.title === 'pronto', null, { timeout: 60000 });
      await p.addScriptTag({ type: 'module', url: '/video-quadro.ts' });
    }
    await p.waitForFunction(() => window.videoQuadro);
    await p.evaluate((k) => window.videoQuadro.prepara(k), c);
    const foto = async (t) =>
      Buffer.from((await p.evaluate((k) => window.videoQuadro.quadro(k), t)).split(',')[1], 'base64');
    if (prova) writeFileSync(nome + '.jpg', await foto(Math.min(c.dur * 0.7, 2.4)));
    else {
      const ff = spawn(
        'ffmpeg',
        `-y -loglevel error -f image2pipe -c:v mjpeg -framerate ${FPS} -i - -c:v libx264 -preset veryfast -crf 19 -pix_fmt yuv420p -threads 1`
          .split(' ')
          .concat(nome + '.parte.mp4'),
        { stdio: ['pipe', 'inherit', 'inherit'] },
      );
      const fim = new Promise((ok, erro) =>
        ff.on('close', (k) => (k ? erro(new Error('ffmpeg ' + k)) : ok())),
      );
      for (let i = 0; i < Math.round(c.dur * FPS); i++) {
        const q = await foto(i / FPS);
        if (!ff.stdin.write(q)) await new Promise((ok) => ff.stdin.once('drain', ok));
      }
      ff.stdin.end();
      await fim;
      renameSync(nome + '.parte.mp4', nome + '.mp4');
    }
    await p.close();
  };
  const fila = cortes.filter((c) => prova || !resto.length || resto.includes(String(c.i)));
  const t0 = Date.now();
  await Promise.all(
    [1, 2].map(async () => {
      for (let c = fila.shift(); c; c = fila.shift()) await grava(c);
    }),
  );
  console.log(((Date.now() - t0) / 1000).toFixed(0), 's para gravar');
  await b.close();
} finally {
  process.kill(-s.pid);
}
