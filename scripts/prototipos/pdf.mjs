/* global document */
// Monta o PDF de aprovação: node scripts/prototipos/pdf.mjs (depois de cenas.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// O Playwright vem do ambiente, não do projeto.
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const raiz = path.join(aqui, '../..');
const img = `${raiz}/docs/assets/mini-jogos-novos/`;
const b64 = (f) => fs.readFileSync(f).toString('base64');
const font = fs
  .readdirSync(`${raiz}/apps/web/node_modules/@fontsource-variable/archivo/files`)
  .filter((f) => /latin(-ext)?-wdth-normal/.test(f));
const foto = (j, c = '') =>
  `<img class="tela ${c}" alt="" src="data:image/png;base64,${b64(`${img}${j}.png`)}">`;
const J = [
  {
    id: 'fronteira',
    nome: 'Posto de Fronteira',
    pedido: 'Aprovar passaportes',
    grau: 1,
    predio: 'Ministério',
    tempo: '90 segundos',
    joga: 'O viajante entrega os documentos. A pessoa compara nome, foto e validade com a regra do dia e escolhe Aprovar ou Recusar.',
    cena: 'O passaporte diz Téo Marin e o pedido diz Téo Martins. A regra pede nomes iguais, então a resposta certa é Recusar.',
    sobe: 'Primeiro só a validade; depois nome e foto; por fim, a regra muda no meio do turno.',
    nota: 'Acertos sobre o total de viajantes.',
    atencao: 'Países fictícios. O que reprova é sempre o documento, nunca a pessoa.',
  },
  {
    id: 'obras',
    nome: 'Mestre de Obras',
    pedido: 'Empilhar blocos',
    grau: 2,
    predio: 'Edifício residencial',
    tempo: 'Até errar',
    joga: 'O guindaste balança o andar de um lado ao outro. Um toque solta. O que ficar para fora cai, e o próximo andar vem mais estreito.',
    cena: 'O nono andar encaixou perfeito. A marca clara no topo mostra onde o próximo vai cair, e o pedaço que sobrou antes está caindo.',
    sobe: 'O balanço acelera. Três encaixes perfeitos seguidos devolvem largura.',
    nota: 'Andares empilhados e encaixes perfeitos.',
    atencao: 'A altura para chegar a 100% precisa ser medida em teste.',
  },
  {
    id: 'feira',
    nome: 'Feira Nacional',
    pedido: 'Combinar três',
    grau: 3,
    predio: 'Mercado Nacional',
    tempo: '25 jogadas',
    joga: 'Trocar dois produtos vizinhos para juntar três iguais e cumprir os pedidos do topo antes de acabarem as jogadas.',
    cena: 'Três aços acabaram de se juntar. O carrinho com o anel branco nasceu de uma combinação de quatro e limpa a linha inteira.',
    sobe: 'Entram mais tipos de produto, caixas presas e pedidos maiores.',
    nota: 'Pedidos cumpridos, com bônus pelas jogadas que sobraram.',
    atencao: 'As peças são os produtos das empresas do jogo, mas não mexem no estoque de ninguém.',
  },
  {
    id: 'baloes',
    nome: 'Balões da Praça',
    pedido: 'Estilo bolhas',
    grau: 3,
    predio: 'Praça Cívica',
    tempo: '30 balões',
    joga: 'Arrastar para mirar e soltar o balão. Três iguais juntos estouram, e os que ficarem soltos caem junto.',
    cena: 'O balão verde vai parar no anel branco, ao lado de dois verdes, e os três estouram. Os próximos esperam no banco.',
    sobe: 'A cada seis erros o teto desce uma linha. Alguns balões só estouram com o vizinho.',
    nota: 'Parte do mural que foi limpa.',
    atencao: 'Cada cor tem um símbolo, para quem não distingue cores.',
  },
  {
    id: 'corrida',
    nome: 'Entrega do Diário',
    pedido: 'Corrida infinita (runner)',
    grau: 4,
    predio: 'Diário Oficial',
    tempo: '60 a 90 segundos',
    joga: 'O personagem corre sozinho. Deslizar para os lados troca de faixa; para cima, pula; para baixo, abaixa.',
    cena: 'Cones à frente: dá para pular ou ir à esquerda, juntar os jornais e entregar na caixa de correio marcada.',
    sobe: 'A velocidade cresce com a distância e os obstáculos vêm combinados.',
    nota: 'Distância percorrida e jornais entregues.',
    atencao: 'Precisa rodar liso em celular fraco. É o maior risco técnico deste jogo.',
  },
  {
    id: 'caminhao',
    nome: 'Rota da Carga',
    pedido: 'Dirigir o caminhão',
    grau: 5,
    predio: 'Fábrica',
    tempo: '2 a 3 minutos',
    deitado: true,
    joga: 'Com o celular deitado, girar o volante e usar os pedais para seguir a rota e parar na área dourada, na frente da fábrica.',
    cena: 'Carga de tábuas com 96% inteira. As setas mostram o caminho, e o mapa resume o trajeto.',
    sobe: 'Cargas mais frágeis, mais trânsito e vagas mais apertadas.',
    nota: 'Carga que chegou inteira e tempo da entrega.',
    atencao: 'Primeira versão só com entrega avulsa. Levar a carga das empresas fica para outra aprovação.',
  },
];
const grau = (n) =>
  `<span class="grau">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const voto = `<div class="voto"><b>Sua resposta</b><span><i></i>Aprovar</span><span><i></i>Aprovar com ajuste</span><span><i></i>Deixar fora</span></div><div class="linha">Ajustes:</div>`;
const texto = (j) =>
  `<p class="joga">${j.joga}</p><dl><dt>Nesta imagem</dt><dd>${j.cena}</dd><dt>Como fica mais difícil</dt><dd>${j.sobe}</dd><dt>O que conta na nota</dt><dd>${j.nota}</dd><dt>Atenção</dt><dd>${j.atencao}</dd></dl>`;
const cab = (j) =>
  `<header><h2>${j.nome}</h2><p>${j.pedido}</p><div class="fatos"><span>Grau ${j.grau} de 5 ${grau(j.grau)}</span><span>${j.predio}</span><span>${j.tempo}</span></div></header>`;
const pe = (n) => `<footer><span>Nação Digital · Novos mini jogos</span><span>${n} de 8</span></footer>`;
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Novos mini jogos: protótipos para aprovar</title><style>
${font.map((f) => `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${b64(`${raiz}/apps/web/node_modules/@fontsource-variable/archivo/files/${f}`)}) format('woff2');${/ext/.test(f) ? 'unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`).join('')}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 11.5pt/1.45 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:14mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
h1{font-size:33pt;line-height:1.05;font-weight:800;font-stretch:112%;letter-spacing:-.01em}h2{font-size:26pt;line-height:1.1;font-weight:800;font-stretch:110%}
footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
.tela{display:block;border-radius:5mm}.jogo{display:grid;grid-template-columns:82mm 1fr;gap:14mm}.jogo .tela{height:177mm;width:auto}
header>p{color:#566174;font-size:13pt}.fatos{display:flex;gap:7mm;margin-top:3mm;font-weight:650;font-size:11pt}.fatos span{display:flex;align-items:center;gap:2mm}
.grau{display:inline-flex;gap:1mm}.grau i{width:2.6mm;height:2.6mm;border-radius:50%;background:#d5dae2}.grau i.on{background:#1f3a68}
.joga{margin-top:6mm;font-size:14pt;line-height:1.4;font-weight:500}dl{margin-top:5mm}dt{font-weight:750;margin-top:3mm}dd{margin:0}
.voto{display:flex;align-items:center;gap:7mm;font-size:11.5pt}.voto span{display:flex;align-items:center;gap:2mm}.voto i{width:4.6mm;height:4.6mm;border:.45mm solid #1b2230;border-radius:1mm}
.linha{margin-top:5mm;padding-bottom:1.5mm;border-bottom:.3mm solid #98a2b3;color:#566174;font-size:10pt}
.lado{display:flex;flex-direction:column;height:177mm}.lado .resp{margin-top:auto;padding-bottom:2mm}
.deitado .tela{width:204mm;margin:5mm 0 0}.deitado header{display:flex;align-items:baseline;gap:5mm}.deitado .fatos{margin:0 0 0 auto}
.deitado .corpo{display:grid;grid-template-columns:1fr 1fr;gap:3mm 12mm;margin-top:4mm;font-size:10.3pt;line-height:1.35}.deitado b.t{display:block}.deitado .topo{display:grid;grid-template-columns:204mm 1fr;gap:8mm}.deitado .topo .joga{margin-top:5mm;font-size:12pt}.deitado .resp{margin-top:4mm}
.capa{background:#0b1018;color:#fff}.capa p.sub{margin-top:3mm;max-width:190mm;color:#c3cbd8;font-size:13.5pt}.capa .fila{display:flex;gap:5mm;margin-top:9mm}.capa .fila div{width:39.5mm}.capa .fila .tela{width:39.5mm;border-radius:3mm}.capa .fila b{display:block;margin-top:2.5mm;font-size:11pt;line-height:1.2}.capa .fila small{color:#a3aebe;font-size:9.5pt}
.capa .larga{flex:1;width:auto!important}.capa .larga .tela{width:100%;height:85.5mm;object-fit:cover;object-position:52% 50%}.capa footer{color:#a3aebe}.capa .nota{margin-top:8mm;max-width:215mm;color:#c3cbd8;font-size:11.5pt}
table{width:100%;margin-top:5mm;border-collapse:collapse}td,th{padding:3mm 4mm 3mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10pt;color:#566174;font-weight:650}td:first-child{font-weight:700;width:76mm}td:last-child{width:62mm}.fim p{margin-top:4mm;max-width:235mm}.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}
</style><body>
<section class="capa"><h1>Novos mini jogos</h1><p class="sub">Protótipos dos seis jogos para sua aprovação, do mais simples ao mais complexo de construir.</p>
<div class="fila">${J.map((j) => `<div class="${j.deitado ? 'larga' : ''}">${foto(j.id)}<b>${j.nome}</b><small>Grau ${j.grau}</small></div>`).join('')}</div>
<p class="nota">As imagens são protótipos modelados em 3D com os prédios, ruas e árvores que já existem no Mundo. Nenhum jogo foi programado ainda. Nomes, números e detalhes podem mudar.</p>${pe(1)}</section>
${J.map((j, i) =>
  j.deitado
    ? `<section class="deitado">${cab(j)}<div class="topo">${foto(j.id)}<p class="joga">${j.joga}</p></div><div class="corpo"><div><b class="t">Nesta imagem</b>${j.cena}</div><div><b class="t">Como fica mais difícil</b>${j.sobe}</div><div><b class="t">O que conta na nota</b>${j.nota}</div><div><b class="t">Atenção</b>${j.atencao}</div></div><div class="resp">${voto}</div>${pe(i + 2)}</section>`
    : `<section><div class="jogo">${foto(j.id)}<div class="lado">${cab(j)}${texto(j)}<div class="resp">${voto}</div></div></div>${pe(i + 2)}</section>`,
).join('')}
<section class="fim"><h2>O que vale para todos</h2><p>As recomendações abaixo mantêm os jogos novos dentro da economia atual. Marque se concorda ou escreva o que muda.</p>
<table><tr><th>Decisão</th><th>Recomendação</th><th>Sua resposta</th></tr>
${[
  ['Quando começar', 'Depois da avaliação da Alpha.'],
  ['Por qual jogo', 'Posto de Fronteira, que aproveita boa parte do Despacho.'],
  ['Prêmio por partida', 'Đ20 × nota, com nota mínima de 60%, dentro do teto de Đ300 por dia.'],
  ['Partidas pagas', 'Três por dia, somando os seis jogos. Depois, treino livre.'],
  ['Bônus da semana', 'Uma parcela de acelerador na primeira vitória da semana em cada jogo.'],
  ['Vidas e espera', 'Sem compra de vidas, sem espera forçada e sem perda por não jogar.'],
  ['Caminhão e empresas', 'Sem ligação com as empresas na primeira versão.'],
]
  .map(
    ([a, b]) =>
      `<tr><td>${a}</td><td>${b}</td><td><span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar</td></tr>`,
  )
  .join('')}</table>
<div class="linha" style="margin-top:9mm">Observações:</div><div class="linha" style="margin-top:9mm">&nbsp;</div>${pe(8)}</section></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({
    path: `${raiz}/docs/prototipo/Novos_mini_jogos_para_aprovar.pdf`,
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  });
  await b.close();
})();
