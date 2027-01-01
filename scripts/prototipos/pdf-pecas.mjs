/* global console, document, process */
// Peças comuns dos PDFs dos planos da cidade (docs 58 e 65): ajudantes de página, estilo e gravação.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.join(import.meta.dirname, '../..');
export const [pasta, saida] = process.argv.slice(2);
const fontes = `${raiz}/apps/web/node_modules/@fontsource-variable/archivo/files`;
const font = fs
  .readdirSync(fontes)
  .filter((f) => /latin(-ext)?-wdth-normal/.test(f))
  .map(
    (f) =>
      `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fs.readFileSync(`${fontes}/${f}`).toString('base64')}) format('woff2');${/ext/.test(f) ? 'unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`,
  )
  .join('');
export const img = (n, alt, c = '') =>
  `<img class="${c}" alt="${alt}" src="data:image/jpeg;base64,${fs.readFileSync(`${pasta}/${n}.jpg`).toString('base64')}">`;
export const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
export const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
export const topo = (t, s) => `<h2>${t}</h2><p class="sub">${s}</p>`;
export const dupla = (titulo, sub, corpo, ...t) =>
  `<div class="item f${t.length}"><div>${topo(titulo, sub)}${corpo}</div>${t.map(([n, a, l]) => `<figure>${img(n, a, 'fone')}${l ? `<figcaption>${l}</figcaption>` : ''}</figure>`).join('')}</div>`;
export const cartoes = (c, l) =>
  `<div class="${c}">${l.map(([f, n, t]) => `<div>${img(f, n)}<p><b>${n}</b>${t ? `<br>${t}` : ''}</p></div>`).join('')}</div>`;
export const N = (v) => v.toLocaleString('pt-BR', { useGrouping: 'always' });
export const lado = (a, b) => `<div class="g2 regras"><div>${a}</div><div>${b}</div></div>`;

/** Tiras largas com o nome ao lado. */
export const tiras = (l, c = '') =>
  `<div class="tiras ${c}">${l.map(([f, n, t]) => `<div><p><b>${n}</b>${t ? `<br>${t}` : ''}</p>${img(f, n)}</div>`).join('')}</div>`;
const CSS = `
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 12.5pt/1.42 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:13mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
img{display:block;object-fit:cover}h1{font-size:34pt;line-height:1.08;font-weight:800;font-stretch:112%}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13pt;margin:4.5mm 0 1mm}
.sub{margin-top:2.5mm;color:#475467;font-size:14pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
section:has(.capa){padding:0;background:#0b1018;color:#fff}.capa img{width:100%;height:130mm}.capa>div{padding:10mm 16mm}.capa .sub{color:#c3cbd8;max-width:235mm}section:has(.capa) footer{color:#a3aebe}
.item{display:grid;gap:9mm}.f1{grid-template-columns:1fr 78mm}.f2{grid-template-columns:1fr 72mm 72mm;gap:7mm}.fone{width:100%;border-radius:6mm}figcaption{margin-top:2mm;text-align:center;font-weight:700}ul{padding-left:5mm}li{margin-top:1mm}
.linhas{margin-top:4mm;color:#344054}.esp{margin-top:7mm}
.larg>img{width:100%;height:133mm;margin-top:4mm;border-radius:4mm;object-position:50% 40%}.c2>img{height:112mm}.costa>img{height:88mm}.baixa>img{height:86mm}
.g2,.g3,.g4,.g6{display:grid;gap:7mm;margin-top:6mm}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr);gap:6mm}.g6{grid-template-columns:repeat(6,1fr);gap:5mm 4mm}
.g2>div>img,.g3 img,.g4 img,.g6 img{width:100%;border-radius:4mm;margin-bottom:2.5mm}.altos img{height:58mm}.temp img{height:48mm}.cresce img{height:40mm;object-position:50% 100%}.fases{gap:4mm 7mm;margin-top:4mm}.fases img{height:58mm;object-position:50% 45%}.cuidado img{height:80mm}.estilos{gap:4mm 6mm;margin-top:5mm}.estilos img{height:56mm}.rota{gap:5mm 6mm}.rota img{height:42mm}.g6 img{height:34mm}.g6 p{font-size:11.5pt;line-height:1.35}
.regras{margin-top:3mm;gap:10mm}.regras .curta{margin-top:2mm}
.ciclo{display:flex;align-items:center;gap:4mm;margin:3mm 0 3mm;font-size:14pt}.ciclo i{flex:1;height:.6mm;background:#1f3a68;position:relative}.ciclo i::after{content:'';position:absolute;right:-.4mm;top:-1.2mm;border:1.5mm solid transparent;border-left:2.6mm solid #1f3a68;border-right:0}
table{width:100%;margin-top:6mm;border-collapse:collapse}td,th{padding:3.3mm 5mm 3.3mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.curta{margin-top:4mm}.curta td,.curta th{padding-top:1.5mm;padding-bottom:1.5mm}.f2 .curta{font-size:11.5pt}.f1 .curta td:last-child{white-space:nowrap}
.etapas td:first-child{width:12mm;font-size:17pt;font-weight:800;line-height:1}.etapas td:nth-child(2){width:50mm;font-weight:700}.etapas td:nth-child(3){width:30mm}.etapas td:nth-child(4){width:26mm}
.dec td,.dec th{padding-top:2.05mm;padding-bottom:2.05mm}.dec td:first-child{width:72mm;font-weight:700}.dec td:last-child{width:56mm;white-space:nowrap}.aperto{margin-top:4mm;font-size:11.8pt}.aperto td,.aperto th{padding-top:1.45mm;padding-bottom:1.45mm}.duas td:last-child{width:auto;white-space:normal}.duas{margin-top:4mm}.duas td,.duas th{padding-top:2.3mm;padding-bottom:2.3mm}
.min td:first-child{width:62mm}.min td:nth-child(2){width:98mm}.min td{padding-top:3mm;padding-bottom:3mm}.lim td:first-child{width:66mm}.lim td:nth-child(2){width:110mm}.jornada td:first-child{width:58mm}.jornada td:last-child{width:72mm}.risco td:first-child{width:92mm}
.dentro{display:grid;grid-template-columns:78mm 1fr;gap:7mm;margin-top:5mm}.dentro img{width:78mm;height:78mm;border-radius:4mm}.dentro table{margin:0}.dentro td,.dentro th{padding-top:1.1mm;padding-bottom:1.1mm;padding-right:3mm}.dentro+ul{margin-top:4mm}
.larga{width:100%;height:58mm;border-radius:4mm;margin-top:4mm}
.tiras{display:grid;gap:3.5mm;margin-top:5mm}.tiras>div{display:grid;grid-template-columns:42mm 1fr;gap:5mm;align-items:center}.tiras p{font-size:11.5pt;line-height:1.35}.tiras img{width:100%;border-radius:3mm;height:33.5mm}.mar img{height:29.5mm}.mar{gap:2.5mm;margin-top:4mm}.tres{gap:6mm;margin-top:8mm}.tres>div{grid-template-columns:27mm 1fr}.tres p{font-size:14pt}.tres img{height:36.5mm}
.quadro{display:grid;align-items:center;margin-top:4mm}.quadro h3{margin:0;font-size:12.5pt;line-height:1.25}.quadro img{width:100%;border-radius:2.5mm}.quadro figcaption{margin-top:.6mm;font-size:10.5pt;font-weight:500;line-height:1.2;text-align:left}.seisc{grid-template-columns:31mm repeat(6,1fr);gap:2.2mm 4mm}.seisc img{height:23.5mm}.cincoc{grid-template-columns:27mm repeat(5,1fr);gap:1.8mm 5mm}.cincoc img{height:19.5mm}
.barra{display:flex;height:15mm;margin-top:3mm;border-radius:3mm;overflow:hidden;color:#fff;font-weight:700}.barra span{display:grid;place-items:center;flex-basis:0!important}.cor{display:inline-block;width:3.6mm;height:3.6mm;margin-right:2.5mm;border-radius:1mm}.soma{margin-top:4mm}.soma td,.soma th{padding-top:2.2mm;padding-bottom:2.2mm}.trilhas{font-size:11.5pt;margin-top:4mm}.trilhas td,.trilhas th{padding-top:2.2mm;padding-bottom:2.2mm}.trilhas td:first-child{width:28mm;white-space:nowrap}
.selo{display:inline-block;margin-top:1mm;padding:.3mm 2.5mm;border-radius:2mm;background:#1f3a68;color:#fff;font-size:10pt;font-weight:700}.troca{margin-top:4mm;gap:5mm}.troca img{width:100%;height:50mm;border-radius:4mm}.quad img{height:62mm}.quatroc td:first-child{width:48mm}.quatroc td{width:72mm}.perto img{height:74mm}.mist{height:98mm}.silh{height:56mm}.item .silh~ul{margin-top:3mm}.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}`;

/** Grava o PDF e falha quando alguma página passa do rodapé. */
export async function grava(titulo, rodape, paginas, extra = '') {
  const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${titulo}</title><style>${font}${CSS}${extra}</style><body>${paginas
    .map(
      (p, i) =>
        `<section>${p}<footer><span>Nação Digital · ${rodape}</span><span>${i + 1} de ${paginas.length}</span></footer></section>`,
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
