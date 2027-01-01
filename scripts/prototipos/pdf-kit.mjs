/* global console, document, process */
// Peças comuns dos PDFs do Conflito (docs 59 e 66): página, tabela, cartões e impressão.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as T from './textos-conflito.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [pasta, saida] = process.argv.slice(2);
const fontes = path.join(
  import.meta.dirname,
  '../../apps/web/node_modules/@fontsource-variable/archivo/files',
);
const font = fs
  .readdirSync(fontes)
  .filter((f) => /latin(-ext)?-wdth-normal/.test(f))
  .map(
    (f) =>
      `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fs.readFileSync(`${fontes}/${f}`).toString('base64')}) format('woff2');${/ext/.test(f) ? 'unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`,
  )
  .join('');
export const img = (n, alt = '', c = '') =>
  `<img class="${c}" src="data:image/jpeg;base64,${fs.readFileSync(`${pasta}/${n}.jpg`).toString('base64')}" alt="${alt}">`;
export const topo = (t, sub) => `<h2>${t}</h2><p class="sub">${sub}</p>`;
export const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
export const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
export const cartoes = (l, c) =>
  `<div class="g ${c}">${l.map(([n, t, d]) => `<div>${img(n, t)}<h3>${t}</h3><p>${d}</p></div>`).join('')}</div>`;
/** Página com texto à esquerda e um ou dois celulares à direita. */
export const fones = (t, sub, corpo, ...telas) =>
  `<div class="item f${telas.length}"><div>${topo(t, sub)}${corpo}</div>${telas.map(([n, a]) => `<figure>${img(n, a, 'fone')}</figure>`).join('')}</div>`;
export const larga = (t, sub, n, corpo, c = '') => `${topo(t, sub)}${img(n, '', `larga ${c}`)}${corpo}`;
export const conf = '<span class="selo">a confirmar</span>';
export const D = (c) => T.reais(c);
export const parte = (n, t, sub, i) =>
  `<div class="capa parte">${img(i)}<div><p>Parte ${n}</p><h1>${t}</h1><p class="sub">${sub}</p></div></div>`;

/** Monta as páginas, avisa a folga de cada uma e grava o PDF. */
export async function grava(paginas, titulo, pe) {
  const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${titulo}</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 13pt/1.42 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:13mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
img{display:block;object-fit:cover}h1{font-size:36pt;line-height:1.08;font-weight:800;font-stretch:112%}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13.5pt;line-height:1.25;margin:5mm 0 1mm}
.sub{margin-top:2.5mm;color:#475467;font-size:14pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
section:has(.capa){padding:0;background:#0b1018;color:#fff}.capa img{width:100%;height:130mm}.capa>div{padding:11mm 16mm}.capa .sub{color:#c3cbd8;max-width:235mm}section:has(.capa) footer{color:#a3aebe}
ul{padding-left:5mm;margin-top:4mm}li{margin-top:1.8mm}h3+ul{margin-top:1mm}.linhas,.nota{margin-top:4mm;color:#344054}.nota{margin-top:7mm}
.item{display:grid;gap:9mm}.f1{grid-template-columns:1fr 80mm}.f2{grid-template-columns:1fr 74mm 74mm;gap:7mm}.f0{grid-template-columns:1fr 125mm;margin-top:3mm}.fone{width:100%;border-radius:6mm}.lado{width:100%;height:87.5mm;border-radius:4mm;margin-top:4mm}
.g{display:grid;gap:7mm;margin-top:6mm}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr);gap:6mm}.g img{width:100%;border-radius:4mm}.g h3{margin:2.5mm 0 .5mm}.g p{font-size:12pt;line-height:1.36}
.passos img{height:62mm}.passos>div:nth-child(2) img{object-position:50% 40%}.altos img{height:70mm}.tropas{gap:5mm 6mm;margin-top:5mm}.tropas img{height:35mm}.tropas p{font-size:11pt}.tropas .fr{margin-top:1mm;color:#344054}.dois img{height:90mm}.objetivos{gap:4mm 7mm;margin-top:5mm}.objetivos img{height:51mm}.objetivos p,.coronel p{font-size:11.5pt}.coronel{gap:5mm 7mm;margin-top:5mm}.coronel>div{display:grid;grid-template-columns:86mm 1fr;grid-template-rows:auto 1fr;column-gap:4mm}.coronel img{grid-row:1/3;height:54mm}.coronel h3{margin-top:0}
.larga{width:100%;height:112mm;margin-top:5mm;border-radius:4mm}.larga.alta{height:128mm}.larga.tela{width:242mm;height:112mm;margin-left:auto;margin-right:auto}.arvorona{width:auto;height:139mm;margin-left:auto;margin-right:auto;margin-top:5mm;border-radius:4mm}
table{width:100%;margin-top:6mm;border-collapse:collapse}td,th{padding:3.6mm 6mm 3.6mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.curta{margin-top:4mm;font-size:12pt}.curta td,.curta th{padding-top:1.8mm;padding-bottom:1.8mm}.igual,.seis{table-layout:fixed}.igual td,.seis td{border:0;line-height:1.35}.igual th,.seis th{font-size:12pt;color:#1b2230}.seis{font-size:11.5pt}
.tres td:first-child{width:62mm;font-weight:700}.tres td:nth-child(2){width:84mm}.hoje td{padding-top:3.1mm;padding-bottom:3.1mm}.hoje td:nth-child(2){color:#475467}.custos td{padding-top:2.9mm;padding-bottom:2.9mm}.custos td:first-child{font-weight:700}.custos td:nth-child(n+5){white-space:nowrap}.result td:first-child{width:38mm;font-weight:700}
.cadeia{display:grid;grid-template-columns:repeat(4,1fr);gap:8mm;margin-top:6mm}.cadeia h3{margin:2mm 0 .5mm}.cadeia p{font-size:12pt;line-height:1.36}.num{display:grid;place-items:center;width:10mm;height:10mm;border-radius:50%;background:#1f3a68;color:#fff;font-size:14pt}
.terr{display:grid;gap:5mm;margin-top:5mm}.terr>div{display:grid;grid-template-columns:86mm 1fr;gap:9mm;align-items:center}.terr img{width:86mm;height:47mm;border-radius:4mm;object-position:50% 55%}.terr h3{margin:0 0 1mm;font-size:16pt}.terr p{font-size:12.5pt;margin-top:1mm}
.partes{display:grid;grid-template-columns:repeat(4,1fr);gap:2.5mm 7mm;margin-top:5mm;padding:0;list-style:none;counter-reset:n;font-size:11.5pt;line-height:1.3}.partes li{position:relative;margin:0;padding-left:8.5mm;counter-increment:n}.partes li::before{content:counter(n);position:absolute;left:0;top:.5mm;display:grid;place-items:center;width:6.2mm;height:6.2mm;border-radius:50%;background:#1f5fd0;color:#fff;font-size:10pt;font-weight:800}.partes b{display:block}
.patentes td{padding-top:5mm;padding-bottom:5mm;font-size:14pt}.patentes td:first-child{font-weight:700;width:40mm}.patentes td:nth-child(2){width:58mm;white-space:nowrap}.pts{display:inline-flex;gap:1.2mm;margin-right:1.5mm}.pts i{width:4.6mm;height:4.6mm;border-radius:1.2mm;background:#d99a1c}
.etapas td:first-child{width:12mm;font-size:17pt;font-weight:800;line-height:1}.etapas td:nth-child(2){width:52mm;font-weight:700}.etapas td:nth-child(4){width:76mm}
.dec{margin-top:4mm;font-size:12.3pt}.dec td,.dec th{padding-top:2.1mm;padding-bottom:2.1mm}.dec td:first-child{width:10mm;font-weight:800}.dec td:nth-child(2){width:46mm;font-weight:700}.dec td:last-child{width:54mm;white-space:nowrap;padding-right:0}
.parte img{height:146mm;object-position:50% 60%}.parte h1{margin-top:1mm}.parte>div{padding:9mm 16mm}.parte>div>p:first-child{font-size:14pt;font-weight:700;color:#f0c75a}
.partes3{display:grid;grid-template-columns:repeat(3,1fr);gap:8mm;margin-top:8mm}.partes3 img{width:100%;height:62mm;border-radius:4mm}.partes3 h3{margin-top:4mm;font-size:16pt}.partes3 .pag{margin-top:2mm;font-weight:700;color:#1f5fd0}.partes3+.linhas{margin-top:9mm}
.ideias{gap:5mm 9mm;margin-top:4.5mm}.ideias>div>img{height:49mm}.ideias h3{display:flex;align-items:center;gap:2.5mm;margin-top:2.2mm;font-size:15pt}.ideias h3 span{display:grid;place-items:center;width:7.5mm;height:7.5mm;border-radius:50%;background:#1f3a68;color:#fff;font-size:11pt}.ideias p{font-size:12pt}.ideias .sit{margin-top:1mm}
.sit{font-weight:700;font-size:11pt!important}.sit.ja{color:#1b7a4b}.sit.depois{color:#1f5fd0}.sit.talvez{color:#667085}
.passo4{margin-top:6mm;padding:0;list-style:none;counter-reset:n}.passo4 li{position:relative;margin-top:4.5mm;padding-left:13mm;counter-increment:n}.passo4 li::before{content:counter(n);position:absolute;left:0;top:.5mm;display:grid;place-items:center;width:9mm;height:9mm;border-radius:50%;background:#1f3a68;color:#fff;font-weight:800}.passo4 b{display:block}
.antes img{height:80mm!important}.jeitos td{padding-top:1mm!important;padding-bottom:1mm!important}
.folha{display:grid;grid-template-columns:1fr 1fr;gap:12mm}.folha table{margin-top:4mm}.folha{font-size:11.5pt;line-height:1.2}.folha td,.folha th{padding:1.45mm 2mm 1.45mm 0}.folha td:first-child{width:10mm;font-weight:800}.folha td:nth-child(n+3),.folha th:nth-child(n+3){width:15mm;text-align:center}.folha .ja td:nth-child(2){font-weight:700}.folha .ja td:nth-child(3) .cx{background:#cdebd9}
.destr{display:grid;gap:7mm;margin-top:5mm}.destr>div{display:grid;grid-template-columns:118mm 1fr;gap:8mm;padding-top:5mm;border-top:.25mm solid #d5dae2}.destr>div:first-child{border:0;padding-top:0}.destr img{width:118mm;height:50mm;border-radius:4mm}.destr h3{display:flex;align-items:center;gap:2.5mm;margin:0;font-size:16pt}.destr h3 span{display:grid;place-items:center;flex:none;width:8mm;height:8mm;border-radius:50%;background:#1f3a68;color:#fff;font-size:11pt}.destr p,.destr li{font-size:12.5pt;line-height:1.35}.destr ol{margin:1.5mm 0;padding-left:5.5mm}.destr li{margin-top:.6mm}.destr .sit{margin-top:2.5mm}.destr .et{margin-top:.5mm;color:#475467}
.partes4{grid-template-columns:repeat(4,1fr)!important;gap:6mm!important}.partes4 img{height:50mm!important}.seis6 img{height:42mm}.seis6{gap:4mm 7mm!important;margin-top:5mm}.seis6 p{font-size:11.5pt}.linha4 img{height:45mm}.dupla td:first-child{font-weight:700;width:52mm}
.custos2 td{padding-top:1.9mm!important;padding-bottom:1.9mm!important}.dec2 td{padding-top:3.4mm;padding-bottom:3.4mm}.larga.cena{height:118mm}.larga.media{height:106mm}.etapas td{padding-top:1.7mm!important;padding-bottom:1.7mm!important;font-size:12.3pt}.areas td:first-child{font-weight:700;width:48mm}.ciclo{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm 8mm;margin-top:5mm}.ciclo img{width:100%;height:50mm;border-radius:4mm}.ciclo h3{display:flex;gap:2.5mm;align-items:center;margin:2mm 0 .5mm}.ciclo h3 b{display:grid;place-items:center;flex:none;width:7.5mm;height:7.5mm;border-radius:50%;background:#1f3a68;color:#fff;font-size:11pt}.ciclo p{font-size:12pt;line-height:1.35}.fases{gap:4mm 7mm!important;margin-top:5mm!important}.fases img{height:59mm!important}.selo{display:inline-block;padding:.2mm 2.2mm;border-radius:2mm;background:#ffe9b8;color:#5c3d00;font-size:10pt;font-weight:700;white-space:nowrap}.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}</style><body>${paginas
    .map(
      (p, i) =>
        `<section>${p}<footer><span>${pe}</span><span>${i + 1} de ${paginas.length}</span></footer></section>`,
    )
    .join('')}</body></html>`;

  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  const sobra = await p.evaluate(() =>
    [...document.querySelectorAll('section')].map((s) => {
      const baixo = [...s.querySelectorAll(':scope > :not(footer), :scope > :not(footer) *')].map(
        (c) => c.getBoundingClientRect().bottom,
      );
      return Math.round(s.querySelector('footer').getBoundingClientRect().top - Math.max(...baixo));
    }),
  );
  console.log('Folga acima do rodapé, em px:', sobra.map((x, i) => `${i + 1}:${x}`).join(' '));
  await p.pdf({ path: saida, preferCSSPageSize: true, printBackground: true, tagged: true });
  await b.close();
  if (sobra.some((s) => s < 0)) process.exitCode = 1;
}
