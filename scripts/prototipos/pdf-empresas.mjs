/* global console, document, process */
// PDF em linguagem simples das melhorias das empresas (doc 47): node scripts/prototipos/pdf-empresas.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { decisoes, fases, melhorias } from './textos-empresas.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.join(import.meta.dirname, '../..');
const fontes = `${raiz}/apps/web/node_modules/@fontsource-variable/archivo/files`;
const font = fs
  .readdirSync(fontes)
  .filter((f) => /latin(-ext)?-wdth-normal/.test(f))
  .map(
    (f) =>
      `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fs.readFileSync(`${fontes}/${f}`).toString('base64')}) format('woff2');${/ext/.test(f) ? 'unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`,
  )
  .join('');
const img = (n) =>
  `data:image/jpeg;base64,${fs.readFileSync(`${raiz}/docs/assets/melhorias-empresas/${n}.jpg`).toString('base64')}`;
const TOTAL = melhorias.length + 3;
const pe = (n) =>
  `<footer><span>Nação Digital · Melhorias das empresas · 25/12/2026</span><span>${n} de ${TOTAL}</span></footer>`;
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Melhorias das empresas</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 13pt/1.45 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:14mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
h1{font-size:36pt;line-height:1.08;font-weight:800;font-stretch:112%;max-width:230mm}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13.5pt;margin:7mm 0 1.5mm}
.sub{margin-top:3mm;color:#475467;font-size:14.5pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
.capa{padding:0;background:#0b1018;color:#fff}.capa img{display:block;width:100%;height:112mm;object-fit:cover}.capa div{padding:11mm 16mm}.capa .sub{color:#c3cbd8;max-width:225mm}.capa footer{color:#a3aebe}
.item{display:grid;grid-template-columns:1fr 80mm;gap:14mm}.item .fone{display:block;width:80mm;border-radius:6mm}ul{padding-left:5mm}li{margin-top:1.3mm}.larga{display:block;width:100%;height:58mm;object-fit:cover;object-position:50% 40%;border-radius:4mm;margin-top:5mm}
.comlarga h3{margin-top:3mm}.comlarga .tam{margin-top:4mm}.tam{margin-top:7mm;color:#475467}
table{width:100%;margin-top:7mm;border-collapse:collapse}td,th{padding:3.2mm 5mm 3.2mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.fases td:first-child{width:12mm;font-size:17pt;font-weight:800}.fases td:nth-child(2){font-weight:700;width:55mm}.dec td{padding-top:2.7mm;padding-bottom:2.7mm}.dec td:first-child{width:58mm;font-weight:700}.dec td:last-child{width:60mm;white-space:nowrap}
.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}.linha{margin-top:9mm;padding-bottom:1.5mm;border-bottom:.3mm solid #98a2b3;color:#566174}
</style><body>
<section class="capa"><img src="${img('niveis-no-mapa')}" alt="A padaria nos níveis I, III e V"><div><h1>Dez melhorias para as empresas</h1><p class="sub">Cada página explica uma ideia, com um desenho de como ficaria no celular. Nada disto está no jogo ainda: é um plano para você aprovar ou mudar.</p></div>${pe(1)}</section>
<section><h2>A ordem que recomendo</h2><p class="sub">Primeiro o que é rápido e não mexe na economia. Depois o que precisa de simulação e da sua aprovação.</p>${tab(['Fase', '', 'O que entra', 'Por que nesta ordem'], fases, 'fases')}${pe(2)}</section>
${melhorias
  .map(
    (m, i) =>
      `<section class="${m.larga ? 'comlarga' : ''}"><div class="item"><div><h2>${m.nome}</h2><p class="sub">${m.frase}</p>${m.larga ? `<img class="larga" src="${img(m.larga)}" alt="Níveis I, III e V no mapa">` : ''}<h3>Como funciona</h3><ul>${m.como.map((x) => `<li>${x}</li>`).join('')}</ul><h3>Exemplo</h3><p>${m.exemplo}</p><h3>O cuidado</h3><p>${m.cuidado}</p><p class="tam">Tamanho do trabalho: <b>${m.tamanho.toLowerCase()}</b></p></div><img class="fone" src="${img(m.tela)}" alt="Desenho da tela: ${m.nome}"></div>${pe(i + 3)}</section>`,
  )
  .join('')}
<section><h2>O que preciso que você decida</h2><p class="sub">Se concordar com tudo, basta responder “pode seguir”.</p>${tab(
  ['Assunto', 'Minha recomendação', 'Sua resposta'],
  decisoes.map((d) => [...d, '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar']),
  'dec',
)}<div class="linha">Observações:</div>${pe(TOTAL)}</section></body></html>`;

const b = await chromium.launch();
const p = await b.newPage();
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
const sobra = await p.evaluate(() =>
  [...document.querySelectorAll('section')].map((s) =>
    Math.round(
      s.querySelector('footer').getBoundingClientRect().top -
        Math.max(
          ...[...s.children]
            .filter((c) => c.tagName !== 'FOOTER')
            .map((c) => c.getBoundingClientRect().bottom),
        ),
    ),
  ),
);
console.log('Folga acima do rodapé, em px:', sobra.join(' '));
await p.pdf({
  path: `${raiz}/docs/prototipo/Melhorias_das_empresas.pdf`,
  preferCSSPageSize: true,
  printBackground: true,
  tagged: true,
});
await b.close();
if (sobra.some((s) => s < 0)) process.exit(1);
