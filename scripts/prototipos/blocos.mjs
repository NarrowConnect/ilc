/* global Image, document, console, process */
// Imagens do plano da cidade com um bloco por cidadão (doc 58): node scripts/prototipos/blocos.mjs <pasta> [cena…].
// `t-…` são telas (blocos.tsx) e precisam das fotos já gravadas na mesma pasta.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, ...pedidas] = process.argv.slice(2);
const todas = (
  'capa planta centro vida tamanhos tam-p tam-m tam-g partes-1 partes-2 partes-3 partes-4 quadra-p quadra-m quadra-g troca-1 troca-2 perto-1 perto-2 perto-3 m-forte m-leve costa costa-1 costa-2 costa-3 costa-4 cresce-1 cresce-2 cresce-3 bloco-1 bloco-2 bloco-3 bloco-4 parcelas bonito feio visita coleta ' +
  'm-bloco m-visita m-mudanca e-classico e-colonial e-campo e-praia e-moderno e-futuro ' +
  'p-casa p-empresa p-horta p-olaria p-atelie p-lojinha p-postinho p-pracinha p-escolinha p-pomar p-jardim p-lago ' +
  's-primavera s-junina s-inverno s-patria ' +
  'u-povoado u-vila u-cidade u-metropole nacao a-casas a-predio a-torre ' +
  'silhueta m-silhueta mistura o-classico o-colonial o-campo o-praia o-moderno o-futuro ' +
  'tprimavera tjunina tinverno tpatria cprimavera cjunina cinverno cpatria ' +
  'j-bandeirinhas j-fogueirinha j-balaozinho j-chapeu j-milho j-pipoca j-doces j-quitutes j-lampiao j-feno j-pescaria j-argolas j-palhaco j-sebo j-saco j-sanfona j-zabumba j-palquinho j-som j-quadrilha j-carroca j-espantalho j-cerquinha j-pocofesta j-chita j-carrossel j-rodagigante j-fogueirona j-mastro j-coretofesta ' +
  'l-classico l-colonial l-campo l-praia l-moderno l-futuro ' +
  'f-arco f-girassol f-coelho f-cacto f-bambu f-labirinto f-poco f-churrasqueira f-ponte f-portal f-casinha f-espelho f-mural f-amarelinha f-guardasol f-correio f-bicicleta f-passarinho f-trofeu f-livro f-telescopio f-xadrez f-trigo f-robo f-aviaozinho f-barco f-ancora f-trenzinho f-balao f-neve ' +
  't-bloco t-construir t-tamanho t-troca t-area t-cidade t-auto t-indices t-visita t-estilo t-enfeites t-seguir t-forte t-leve t-ajuste t-metas t-mudanca'
).split(' ');
const TAM = {
  capa: [1188, 520],
  planta: [1188, 596],
  tamanhos: [1188, 560],
  nacao: [1188, 600],
  vida: [1188, 560],
  ...Object.fromEntries(
    [1, 2, 3].flatMap((i) => [
      [`abre-${i}`, [1000, 700]],
      [`perto-${i}`, [1000, 820]],
    ]),
  ),
  centro: [1188, 560],
  costa: [1188, 430],
  ...Object.fromEntries([1, 2, 3, 4].map((i) => [`costa-${i}`, [1290, 204]])),
  'cresce-1': [1000, 420],
  'cresce-2': [1000, 420],
  'cresce-3': [1000, 420],
  parcelas: [700, 700],
  visita: [1000, 420],
  mistura: [1000, 560],
  silhueta: [1188, 480],
  coleta: [1000, 420],
  'm-mudanca': [700, 480],
};
const tam = (c) =>
  c.startsWith('t-') || c === 'm-bloco' || /^m-(visita|silhueta|forte|leve)$/.test(c)
    ? [390, 844]
    : (TAM[c] ??
      (/^(l-|t[pji])/.test(c)
        ? [1200, 190]
        : c.startsWith('j-')
          ? [480, 220]
          : c.startsWith('f-')
            ? [480, 300]
            : /^[psoa]-/.test(c)
              ? [480, 340]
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
  const fila = pedidas.length ? [...pedidas] : todas;
  const trabalha = async () => {
    for (let c = fila.shift(); c; c = fila.shift()) await foto(c);
  };
  const foto = async (c) => {
    const [width, height] = tam(c);
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log(c, 'ERRO', e.message));
    p.on('console', (m) => /triângulos/.test(m.text()) && console.log(c, m.text()));
    const tela = c.startsWith('t-');
    await p.goto(
      `http://localhost:5190/${tela ? `blocos.html?tela=${c.slice(2)}&imgs=${path.resolve(out)}` : `blocos-3d.html?cena=${c}`}`,
    );
    await p
      .waitForFunction(() => document.title === 'pronto', null, { timeout: 90000 })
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
