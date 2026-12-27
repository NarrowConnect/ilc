/* global console, document, process */
// Protótipo em PDF das miniaturas do bairro e dos serviços militares (doc 49): node scripts/prototipos/pdf-servicos.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { DECISOES, ETAPAS, HOJE, PATENTES } from './textos-servicos.mjs';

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
  `data:image/jpeg;base64,${fs.readFileSync(`${raiz}/docs/assets/servicos-militares/${n}.jpg`).toString('base64')}`;
const TOTAL = PATENTES.length + 7;
const pe = (n) =>
  `<footer><span>Nação Digital · Bairro e serviços militares · protótipo de 27/12/2026</span><span>${n} de ${TOTAL}</span></footer>`;
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const fones = (titulo, sub, textos, a, b, n) =>
  `<section><div class="item"><div><h2>${titulo}</h2><p class="sub">${sub}</p>${textos}</div><img class="fone" src="${img(a[0])}" alt="${a[1]}"><img class="fone" src="${img(b[0])}" alt="${b[1]}"></div>${pe(n)}</section>`;
const tempo = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`);
// Cenas com algo no alto (bandeira, torre, paraquedas): o corte tira o chão, não o céu.
const ALTAS = 'guarda radio socorros recrutas mapa fortificacao revista cerimonia ajuda'.split(' ');
const servico = (s) =>
  `<article><img class="${s.id === 'reconhecimento' || s.id === 'revista' ? 'topo' : ALTAS.includes(s.id) ? 'alta' : ''}" src="${img(s.id)}" alt=""><h3>${s.nome}${s.novo ? '<i>novo</i>' : ''}</h3><p>${s.cena}</p><p class="tq"><b>Seu toque:</b> ${s.toque.toLowerCase()}</p><p class="num">${tempo(s.min)} · ${s.xp} XP · ${s.mat} de material${s.risco ? ` · <b>risco:</b> ${s.risco[0]}% de chance, hospital ${s.risco[1]} h` : ''}</p></article>`;
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Protótipo: bairro e serviços militares</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 13pt/1.45 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:14mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
h1{font-size:34pt;line-height:1.08;font-weight:800;font-stretch:112%}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13.5pt;margin:6mm 0 1.5mm}
.sub{margin-top:3mm;color:#475467;font-size:14.5pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
.capa{padding:0;background:#0b1018;color:#fff}.capa .fotos{display:grid;grid-template-columns:repeat(3,1fr);gap:1mm}.capa img{display:block;width:100%;height:55mm;object-fit:cover}.capa .txt{padding:10mm 16mm}.capa .sub{color:#c3cbd8;max-width:235mm}.capa footer{color:#a3aebe}
.item{display:grid;grid-template-columns:1fr 76mm 76mm;gap:9mm}.fone{display:block;width:76mm;border-radius:6mm}ul{padding-left:5mm}li{margin-top:1.6mm}
.quatro{display:grid;grid-template-columns:1fr 1fr;gap:3mm 10mm;margin-top:3mm}.quatro img{display:block;width:100%;height:51mm;object-fit:cover;border-radius:4mm}.quatro .topo{object-position:50% 8%}.quatro .alta{object-position:50% 38%}.quatro h3{margin:2mm 0 .5mm;line-height:1.2}.quatro i{margin-left:2.5mm;padding:.3mm 2.2mm;border-radius:2mm;background:#1b2230;color:#fff;font-size:9pt;font-style:normal;font-weight:600;vertical-align:.4mm}.quatro p{font-size:11.5pt;line-height:1.35}.quatro .num{color:#475467}
table{width:100%;margin-top:7mm;border-collapse:collapse}td,th{padding:3.4mm 6mm 3.4mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.hoje td:first-child{width:62mm;font-weight:700}.hoje td:nth-child(2){width:88mm;color:#566174}.fases td:first-child{width:12mm;font-size:17pt;font-weight:800}.fases td:nth-child(2){font-weight:700;width:50mm}.fases td:nth-child(5){font-weight:700;white-space:nowrap}
.dec td{padding-top:2.9mm;padding-bottom:2.9mm}.dec td:first-child{width:62mm;font-weight:700}.dec td:last-child{width:62mm;white-space:nowrap}.nota{margin-top:7mm;color:#475467}
.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}
</style><body>
<section class="capa"><div class="fotos">${['mantimentos', 'radio', 'ponte', 'civis', 'revista', 'ajuda'].map((n) => `<img src="${img(n)}" alt="">`).join('')}</div><div class="txt"><h1>Bairro com miniaturas e serviços militares animados</h1><p class="sub">Como ficariam as mudanças que você pediu, com desenhos das telas e das cenas. Nada disto está no jogo ainda: é para você aprovar ou mudar.</p></div>${pe(1)}</section>
<section><h2>O que muda</h2><p class="sub">Conferi no jogo como cada parte está hoje.</p>${tab(['', 'Hoje', 'Como fica'], HOJE, 'hoje')}${pe(2)}</section>
${fones(
  'Miniaturas na edição do bairro',
  'Cada prédio aparece com a foto dele e o número que já existe.',
  `<h3>Como funciona</h3>${lista(['A miniatura é o mesmo prédio do mapa. Se o prédio mudar, a foto muda junto.', 'O número no canto conta os que já estão no bairro e se atualiza na hora.', 'Prédio único que já existe fica apagado e avisa, antes de você tentar colocar.', 'Em Lote, mostra quantos têm dono e quantos estão livres.'])}<p class="nota">Os números do desenho são os do bairro inicial. Os 3 lotes com dono são um exemplo.</p>`,
  ['tela-bairro', 'Construir, aba Instituições'],
  ['tela-lotes', 'Construir, aba Ruas e lotes'],
  3,
)}
${fones(
  'O serviço vira uma cena viva',
  'Enquanto o tempo corre, você vê seu soldado trabalhando.',
  `<h3>Como funciona</h3>${lista(['Cada serviço tem a própria animação, com o soldado que já é do jogo.', 'O botão Ajudar abre um toque de 10 segundos, uma vez por serviço.', 'Acertou, ganha 10% a mais de XP. Errou ou não quis, recebe o normal.', 'Nos de risco, o desafio final varia: rota, mensagem cifrada ou carga do comboio.'])}<p class="nota">O teto continua em 80 XP por dia, e serviço militar continua sem pagar Đ.</p>`,
  ['tela-servicos', 'Lista de serviços'],
  ['tela-toque', 'Toque no posto de rádio'],
  4,
)}
${PATENTES.map((p, i) => `<section><h2>${p.nome}</h2><p class="sub" style="margin-top:1mm">${p.frase}</p><div class="quatro">${p.servicos.map(servico).join('')}</div>${pe(i + 5)}</section>`).join('')}
${fones(
  'Horas que faltam e aviso para evoluir',
  'O tempo fica exato e o jogo chama você na hora certa.',
  `<h3>Tempo</h3>${lista(['Mostra dias e horas. No último dia, horas e minutos.', 'Diz o dia e a hora em que libera, e há quanto tempo você está na carreira.'])}<h3>Aviso</h3>${lista(['Quando tudo estiver cumprido: “Você já pode evoluir”.', 'Quando só o tempo terminar: diz o que ainda falta.', 'Quando abrir a vaga de quem espera na fila.', 'Cada aviso sai uma vez só e respeita o silêncio das 22h às 8h.'])}<p class="nota">No celular, o aviso depende das chaves de envio que você configura no Easypanel. Dentro do jogo, funciona sem elas.</p>`,
  ['tela-patente', 'Evolução com as horas que faltam'],
  ['tela-aviso', 'Avisos no celular e no jogo'],
  TOTAL - 2,
)}
<section><h2>A ordem que recomendo</h2><p class="sub">Primeiro o que é rápido e não muda o equilíbrio do jogo.</p>${tab(['Etapa', '', 'O que entra', 'Tamanho', 'Quando'], ETAPAS, 'fases')}<p class="nota">Os serviços ficam para depois porque a Alpha está nos 7 dias de teste. Se eles mudarem no meio, não dá para saber o que os jogadores estão avaliando.</p>${pe(TOTAL - 1)}</section>
<section><h2>O que preciso que você decida</h2><p class="sub">Se concordar com tudo, basta responder “pode seguir”.</p>${tab(
  ['Assunto', 'Minha recomendação', 'Sua resposta'],
  DECISOES.map((d) => [...d, '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar']),
  'dec',
)}${pe(TOTAL)}</section></body></html>`;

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
  path: `${raiz}/docs/prototipo/Bairro_e_servicos_militares.pdf`,
  preferCSSPageSize: true,
  printBackground: true,
  tagged: true,
});
await b.close();
if (sobra.some((s) => s < 0)) process.exit(1);
