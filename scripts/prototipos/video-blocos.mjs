/* global document, window, console, process */
// Vídeos que explicam o bairro (doc 58) e o novo conceito (doc 65): node scripts/prototipos/video-blocos.mjs <bairro|conceito> <pasta> [cena…]
// Precisa de ffmpeg e da voz livre RHVoice (apt: rhvoice rhvoice-brazilian-portuguese).
// Cada cena vira <pasta>/<cena>.mp4; com todas prontas, `--monta` junta voz, legendas e música. `--amostra` grava só 4 quadros.
import { Buffer } from 'node:buffer';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROTEIROS } from './textos-video.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const args = process.argv.slice(2);
const [video, out, ...pedidas] = args.filter((a) => !a.startsWith('--'));
const [amostra, monta] = ['--amostra', '--monta'].map((a) => args.includes(a));
const FPS = 24;
const [W, H] = [720, 1280];
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const segundos = (f) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]));
fs.mkdirSync(out, { recursive: true });

// A voz manda no tempo: cada cena dura a fala mais uma folga.
const cenas = ROTEIROS[video].map((r) => {
  const wav = path.join(out, `${r.cena}.wav`);
  execFileSync('RHVoice-test', ['-p', 'leticia-f123', '-r', '104', '-o', wav], { input: r.fala });
  return { ...r, wav, dur: Math.ceil((segundos(wav) + 0.35 + (r.folga ?? 0.55)) * FPS) / FPS };
});
console.log(cenas.map((c) => `${c.cena} ${c.dur.toFixed(1)}`).join(' · '));

const vite = spawn(
  path.join(aqui, '../../apps/web/node_modules/.bin/vite'),
  ['--config', path.join(aqui, 'vite.config.mjs')],
  { cwd: path.join(aqui, '../../apps/web'), detached: true },
);
await new Promise((ok) => vite.stdout.on('data', (d) => /Local/.test(String(d)) && ok()));
const abre = () =>
  chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
try {
  if (!monta) {
    const fila = cenas.filter((c) => !pedidas.length || pedidas.includes(c.cena));
    // Um navegador por vez desenha num núcleo só: cada fila tem o seu.
    const grava = async () => {
      const b = await abre();
      for (let c = fila.shift(); c; c = fila.shift()) {
        const ini = Date.now();
        const p = await b.newPage({ viewport: { width: W, height: H } });
        p.on('pageerror', (e) => console.log(c.cena, 'ERRO', e.message));
        await p.goto(`http://localhost:5190/blocos-3d.html?cena=v-${c.cena}`);
        await p.waitForFunction(() => document.title === 'pronto', null, { timeout: 120000 });
        const foto = (s) =>
          p
            .evaluate(
              ([s, d]) => {
                window.quadro(s, d);
                return document.getElementById('c').toDataURL('image/jpeg', 0.92);
              },
              [s, c.dur],
            )
            .then((u) => Buffer.from(u.slice(23), 'base64'));
        if (amostra)
          for (const [i, u] of [0.12, 0.4, 0.68, 0.95].entries()) {
            await foto(u * c.dur);
            await foto(u * c.dur);
            fs.writeFileSync(path.join(out, `${c.cena}-${i}.jpg`), await foto(u * c.dur));
          }
        else {
          const arq = path.join(out, `${c.cena}.mp4`);
          const f = spawn('ffmpeg', [
            ...['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-'],
            ...['-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', arq],
          ]);
          const fim = new Promise((ok) => f.on('close', ok));
          for (let i = 0; i < Math.round(c.dur * FPS); i++)
            if (!f.stdin.write(await foto(i / FPS))) await new Promise((ok) => f.stdin.once('drain', ok));
          f.stdin.end();
          await fim;
        }
        await p.close();
        console.log(c.cena, 'pronta em', Math.round((Date.now() - ini) / 1000), 's');
      }
      await b.close();
    };
    await Promise.all([1, 2, 3, 4].map(grava));
  } else {
    // Legendas em PNG transparente, com a letra do jogo.
    const b = await abre();
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.goto('http://localhost:5190/video-legenda.html');
    for (const [i, c] of cenas.entries()) {
      await p.evaluate(
        async ([c, i, n]) => {
          document.body.className = /fim$/.test(c.cena) ? 'fim' : i ? '' : 'abre';
          document.getElementById('t').innerHTML = c.titulo;
          document.getElementById('s').innerHTML = c.sub;
          document.getElementById('n').textContent = c.nota ?? '';
          document.getElementById('p').innerHTML = Array.from(
            { length: n },
            (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`,
          ).join('');
          await document.fonts.ready;
        },
        [c, i, cenas.length],
      );
      await p.screenshot({ path: path.join(out, `${c.cena}.png`), omitBackground: true });
    }
    await b.close();
    execFileSync('python3', [
      path.join(aqui, 'video-musica.py'),
      path.join(out, 'musica.wav'),
      String(cenas.reduce((s, c) => s + c.dur, 0)),
    ]);
    // Cada cena com a própria legenda e voz; depois, uma atrás da outra, com a música baixa.
    await Promise.all(
      cenas.map(
        (c) =>
          new Promise((ok, mal) => {
            const d = c.dur.toFixed(3);
            const f = spawn('ffmpeg', [
              ...['-v', 'error', '-y', '-i', path.join(out, `${c.cena}.mp4`), '-loop', '1', '-t', d],
              ...['-i', path.join(out, `${c.cena}.png`), '-i', c.wav, '-filter_complex'],
              `[0:v]scale=1080:1920:flags=lanczos,unsharp=5:5:0.5[v];[1:v]format=rgba,fade=in:st=0:d=0.35:alpha=1,fade=out:st=${(c.dur - 0.3).toFixed(3)}:d=0.3:alpha=1[l];[v][l]overlay=0:0:format=auto,format=yuv420p[o];[2:a]aresample=48000,adelay=350,apad,atrim=0:${d},asetpts=N/SR/TB[a]`,
              ...['-map', '[o]', '-map', '[a]', '-t', d, '-r', String(FPS), '-threads', '2'],
              ...['-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-c:a', 'pcm_s16le'],
              path.join(out, `${c.cena}.mkv`),
            ]);
            f.stderr.on('data', (x) => console.error(c.cena, String(x)));
            f.on('close', (x) => (x ? mal(new Error(c.cena)) : ok()));
          }),
      ),
    );
    fs.writeFileSync(path.join(out, 'lista.txt'), cenas.map((c) => `file '${c.cena}.mkv'`).join('\n'));
    ff(
      ...[
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        path.join(out, 'lista.txt'),
        '-i',
        path.join(out, 'musica.wav'),
      ],
      '-filter_complex',
      '[0:a]highpass=f=90,acompressor=threshold=-20dB:ratio=3:makeup=2,loudnorm=I=-16:TP=-2,aresample=48000,asplit[z][k];[1:a]aresample=48000,volume=0.5[m];[m][k]sidechaincompress=threshold=0.03:ratio=5:attack=40:release=500[n];[z][n]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]',
      ...[
        '-map',
        '0:v',
        '-map',
        '[a]',
        '-c:v',
        'libx264',
        '-crf',
        '27',
        '-preset',
        'medium',
        '-pix_fmt',
        'yuv420p',
      ],
      ...['-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', path.join(out, 'video.mp4')],
    );
    console.log('vídeo', segundos(path.join(out, 'video.mp4')).toFixed(1), 's');
  }
} finally {
  process.kill(-vite.pid);
}
