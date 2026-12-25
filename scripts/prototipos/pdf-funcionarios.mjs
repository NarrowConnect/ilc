/* global console, document, process */
// PDF do plano de funcionários e preços (doc 46), a partir de docs/assets/funcionarios/contas.json.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.join(import.meta.dirname, '../..');
const C = JSON.parse(fs.readFileSync(`${raiz}/docs/assets/funcionarios/contas.json`, 'utf8'));
const S = JSON.parse(fs.readFileSync(`${raiz}/docs/assets/funcionarios/simulacao.json`, 'utf8'));
const fontes = `${raiz}/apps/web/node_modules/@fontsource-variable/archivo/files`;
const font = fs
  .readdirSync(fontes)
  .filter((f) => /latin(-ext)?-wdth-normal/.test(f))
  .map(
    (f) =>
      `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fs.readFileSync(`${fontes}/${f}`).toString('base64')}) format('woff2');${/ext/.test(f) ? 'unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`,
  )
  .join('');
const NOMES = {
  fazenda: 'Fazenda',
  moinho: 'Moinho',
  padaria: 'Padaria',
  madeireira: 'Madeireira',
  serraria: 'Serraria',
  mineradora: 'Mineradora',
  siderurgica: 'Siderúrgica',
};
const ids = Object.keys(NOMES);
const n0 = (v) => Math.round(v).toLocaleString('pt-BR');
const D = (c) => `Đ${n0(c / 100)}`;
const AZUL = '#2a78d6';
const CINZA = '#8b93a1';
const TOTAL = 9;
const tela = (n) =>
  `data:image/png;base64,${fs.readFileSync(`${raiz}/docs/assets/empresas/venda-${n}.png`).toString('base64')}`;
const pe = (n) =>
  `<footer><span>Nação Digital · Plano de funcionários e preços · 25/12/2026</span><span>${n} de ${TOTAL}</span></footer>`;
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;

/** Barras deitadas: sem equipe (cinza) e com dois funcionários (azul), na mesma escala dos dois lados. */
const barras = (q) => {
  const max = 13000;
  const esc = (v) => (v / max) * 300;
  return `<svg viewBox="0 0 440 330" role="img" aria-label="Lucro por dia, ${q}">${ids
    .map((a, i) => {
      const [z, , d] = C.nivel1[a][q];
      const y = i * 47;
      const b = (v, dy, cor) =>
        `<path d="M92 ${y + dy}h${Math.max(0, esc(v) - 4)}q4 0 4 4v8q0 4-4 4h-${Math.max(0, esc(v) - 4)}z" fill="${cor}"/><text x="${98 + esc(v)}" y="${y + dy + 13}" class="v">${D(v)}</text>`;
      return `<text x="84" y="${y + 23}" text-anchor="end" class="n">${NOMES[a]}</text>${b(z.dono, 0, CINZA)}${b(d.dono, 18, AZUL)}`;
    })
    .join('')}<path d="M92 0V318" stroke="#98a2b3"/></svg>`;
};

/** Em que dia cada empresa chega aos níveis II a V: uma linha por empresa. */
const trilha = () => {
  const x = (d) => 100 + (d / 720) * 780;
  const marcas = (j, y, cor) =>
    j.chegada
      .slice(1)
      .map((d, i) =>
        d && d <= 720
          ? `<circle cx="${x(d)}" cy="${y}" r="9" fill="${cor}" stroke="#fff" stroke-width="2"/><text x="${x(d)}" y="${y + 3.5}" text-anchor="middle" class="m">${['II', 'III', 'IV', 'V'][i]}</text>`
          : '',
      )
      .join('');
  const ult = (j) => Math.min(720, j.chegada[4] ?? 9999);
  return `<svg viewBox="0 0 915 372" role="img" aria-label="Dia em que a empresa chega a cada nível">${[
    0, 90, 180, 270, 360, 450, 540, 630, 720,
  ]
    .map(
      (d) =>
        `<path d="M${x(d)} 0V345" stroke="#e4e7ec"/><text x="${x(d)}" y="364" text-anchor="middle" class="e">${d ? `${d} dias` : 'Abertura'}</text>`,
    )
    .join('')}${ids
    .map((a, i) => {
      const y = 16 + i * 49;
      const { hoje, proposta } = C.jornadas[a];
      return `<text x="90" y="${y + 14}" text-anchor="end" class="n">${NOMES[a]}</text><path d="M${x(0)} ${y}H${x(ult(proposta))}" stroke="${AZUL}" stroke-width="2"/>${marcas(proposta, y, AZUL)}<path d="M${x(0)} ${y + 20}H${x(ult(hoje))}" stroke="${CINZA}" stroke-width="2"/>${marcas(hoje, y + 20, '#5f6878')}`;
    })
    .join('')}</svg>`;
};
const leg = (...x) =>
  `<p class="leg">${x.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</p>`;

const PROD = {
  trigo: 'Trigo',
  farinha: 'Farinha',
  pao: 'Pão',
  madeira: 'Madeira',
  tabua: 'Tábua',
  minerio: 'Minério',
  aco: 'Aço',
};
const cent = (c) => `Đ${(Math.round(c + 1e-6) / 100).toFixed(2).replace('.', ',')}`;
const decisoes = [
  ['Preços e demanda', 'Usar os valores da página 3.'],
  ['Equipe', 'Completa, produz +60% e recebe 20% do lucro.'],
  ['Níveis do funcionário', 'A cada 7 dias trabalhados, com treino de Đ60, Đ90 e Đ120.'],
  ['Habilidades', 'Automático, Produção e Rapidez, com os valores da página 5.'],
  ['Trocar uma habilidade', 'Pagando o último treino de novo.'],
  ['Salário', 'Vai para o fundo do Mercado Nacional, em vez do Tesouro.'],
  ['Quando começar', 'Preços e folha já. Níveis e habilidades depois dos 7 dias de teste.'],
];
const validar = [
  'O botão já diz quanto entra no caixa.',
  'O recibo conta o dinheiro e mostra quanto ficou, quanto foi imposto e quanto custa o insumo.',
  'Na primeira venda depois da atualização, a explicação vem aberta.',
  'Depois, qualquer venda da lista reabre o próprio recibo.',
  'Confete só na primeira venda, na maior venda e nos marcos.',
  'O próximo passo aparece no fim: produzir de novo ou comprar insumo.',
];
const f = C.nivel1.fazenda;
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Plano: funcionários e preços de venda</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 12pt/1.45 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:14mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
h1{font-size:36pt;line-height:1.08;font-weight:800;font-stretch:112%;max-width:220mm}h2{font-size:24pt;line-height:1.12;font-weight:800;font-stretch:108%;max-width:245mm}h3{font-size:13.5pt;margin-bottom:2mm}
.sub{margin-top:3mm;max-width:235mm;color:#475467;font-size:13pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
.capa{background:#0b1018;color:#fff}.capa .sub{color:#c3cbd8;font-size:14.5pt;max-width:210mm;margin-top:5mm}.capa footer{color:#a3aebe}
.nums{display:grid;grid-template-columns:repeat(3,1fr);gap:12mm;margin-top:19mm}.nums b{display:block;font-size:30pt;font-weight:800;line-height:1.1;white-space:nowrap}.nums span{display:block;margin-top:2mm;color:#c3cbd8;font-size:12.5pt}
.dois{display:grid;grid-template-columns:1fr 1fr;gap:12mm;margin-top:6mm}svg{display:block;width:100%}svg text{font:500 12px A;fill:#1b2230}svg .n{font-weight:650;font-size:13px}svg .v{font-weight:650}svg .e{fill:#667085}svg .m{fill:#fff;font-weight:750;font-size:9.5px}
.leg{display:flex;gap:8mm;margin-top:4mm;font-size:11.5pt}.leg span{display:flex;align-items:center;gap:2mm}.leg i{width:4mm;height:4mm;border-radius:1mm}
table{width:100%;margin-top:5mm;border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:2.1mm 4mm 2.1mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174;font-weight:650}td:first-child{font-weight:700}
.aperta td,.aperta th{padding-top:1.5mm;padding-bottom:1.5mm;font-size:11.2pt}.num td:not(:first-child),.num th:not(:first-child){text-align:right}.obs{margin-top:5mm;max-width:250mm}.obs li{margin-top:1.5mm}ul{padding-left:5mm}
.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}.dec td{padding:3mm 4mm 3mm 0}.dec td:first-child{width:52mm}.dec td:last-child{width:58mm;white-space:nowrap}
.linha{margin-top:9mm;padding-bottom:1.5mm;border-bottom:.3mm solid #98a2b3;color:#566174}
.telas{display:grid;grid-template-columns:62mm 62mm 1fr;gap:9mm;margin-top:5mm}.telas img{display:block;width:62mm;border-radius:4mm}.telas li{margin-top:2.4mm}
</style><body>
<section class="capa"><h1>Funcionários que valem a pena e preços de venda melhores</h1><p class="sub">Plano para sua aprovação. Nenhum preço mudou no jogo ainda. Os números vêm das contas do próprio jogo.</p>
<div class="nums"><div><b>${D(f.hoje[2].dono)} → ${D(f.proposta[2].dono)}</b><span>Lucro por dia de uma fazenda nível I com 2 funcionários</span></div>
<div><b>60% → 20%</b><span>Parte do lucro que vai para a equipe. Sem lucro, não há salário</span></div>
<div><b>${C.jornadas.fazenda.hoje.chegada[1]} → ${C.jornadas.fazenda.proposta.chegada[1]} dias</b><span>Tempo para a fazenda chegar ao nível II só com o próprio lucro</span></div></div>
<p class="sub" style="margin-top:20mm">O funcionário também passa a evoluir: com 7 dias trabalhados e um treino, ele aprende a iniciar a produção sozinho, a produzir mais ou a trabalhar mais rápido.</p>${pe(1)}</section>

<section><h2>Hoje, contratar corta o lucro pela metade</h2><p class="sub">Lucro do dono por dia numa empresa nível I, com três visitas ao aplicativo e venda só ao Mercado Nacional.</p>
${leg([CINZA, 'Sem funcionários'], [AZUL, 'Com 2 funcionários'])}
<div class="dois"><div><h3>Hoje</h3>${barras('hoje')}</div><div><h3>Proposta</h3>${barras('proposta')}</div></div>${pe(2)}</section>

<section><h2>Preços de venda: de 1,5 a 3,4 vezes os de hoje</h2><p class="sub">O insumo sobe junto. Os valores foram escolhidos para que toda empresa nível I renda entre Đ75 e Đ95 por dia, mesmo sem equipe.</p>
${tab(
  [
    'Produto',
    'Referência hoje',
    'Proposta',
    'Mercado paga hoje',
    'Proposta',
    'País compra por dia hoje',
    'Proposta',
  ],
  C.precos.map((p) => [
    PROD[p.id],
    cent(p.refHoje),
    cent(p.ref),
    cent(p.pagaHoje),
    cent(p.paga),
    n0(p.demandaHoje),
    n0(p.demanda),
  ]),
  'num',
)}
<ul class="obs"><li>O trigo subiu para Đ0,60, como você pediu. Farinha e pão acompanham, para o Moinho e a Padaria não perderem.</li><li>A demanda precisa crescer junto: hoje o país inteiro compra 1.000 kg de trigo por dia, e uma única fazenda nível III, sem parar, produz 1.200.</li><li>Madeira e minério passam a ter comprador garantido. Hoje, sem outro jogador, ninguém compra.</li></ul>${pe(3)}</section>

<section><h2>Equipe completa: +60% de produção por 20% do lucro</h2><p class="sub">Vale em qualquer nível da empresa. Cada funcionário responde pela sua parte.</p>
${tab(
  [
    'Nível da empresa',
    'Vagas',
    'Cada um produz',
    'Cada um recebe',
    'Trigo a mais por ciclo, por funcionário',
  ],
  C.vagas.map((v) => [v.nivel, v.vagas, `+${v.produz}%`, `${v.recebe}% do lucro`, '30 kg']),
  'num',
)}
<h3 style="margin-top:9mm">Exemplo: fazenda nível I</h3>${tab(
  ['Por dia', 'Sem equipe', '1 funcionário', '2 funcionários'],
  [
    ['Lucro da empresa', ...f.proposta.map((x) => D(x.lucro))],
    ['Salários', ...f.proposta.map((x) => D(x.folha))],
    ['Fica com o dono', ...f.proposta.map((x) => `<b>${D(x.dono)}</b>`)],
  ],
  'num',
)}
<p class="obs">Foram conferidas ${n0(C.casos)} combinações de empresa, nível, equipe e habilidades. Em todas, contratar aumenta o ganho do dono.</p>${pe(4)}</section>

<section><h2>O funcionário evolui e aprende habilidades</h2><p class="sub">Ele sobe com 7 dias trabalhados e um treino pago pela empresa. A cada subida, o dono escolhe uma habilidade.</p>
<div class="dois"><div><h3>Níveis</h3>${tab(
  ['Nível', 'Dias trabalhados', 'Treino', 'Habilidades'],
  [
    ['Aprendiz', '0', '–', '–'],
    ['Oficial', '7', 'Đ60', '1'],
    ['Especialista', '14', 'Đ90', '2'],
    ['Mestre', '21', 'Đ120', '3'],
  ],
)}</div><div><h3>Habilidades, na empresa nível I</h3>${tab(
  ['Habilidade', 'Cada escolha'],
  [
    ['Automático', 'Inicia 1 ciclo por dia sozinho'],
    ['Produção', '+10% de produção'],
    ['Rapidez', '−5% no tempo do ciclo'],
  ],
)}</div></div>
<ul class="obs" style="margin-top:9mm"><li><b>O salário não aumenta com o nível.</b> Continua a mesma parte do lucro. O custo de evoluir é só o treino.</li><li>O Automático começa só com insumo no depósito e nunca compra nada. Se faltar, ele espera e o aplicativo avisa.</li><li>Empresas maiores têm mais vagas, e o efeito de cada um se divide pela equipe. No nível II são precisos dois funcionários com Automático para um ciclo por dia.</li><li>Dispensar perde o nível e as habilidades.</li></ul>${pe(5)}</section>

<section><h2>O que cada escolha rende por dia</h2><p class="sub">Lucro do dono no nível I, com 2 funcionários que fizeram as mesmas escolhas. Em negrito, o melhor resultado de cada empresa.</p>
${tab(
  ['Escolhas de cada funcionário', ...ids.map((a) => NOMES[a])],
  C.escolhas.map((e) => [
    e.t,
    ...ids.map((a) => (e[a] === Math.max(...C.escolhas.map((x) => x[a])) ? `<b>${D(e[a])}</b>` : D(e[a]))),
  ]),
  'num aperta',
)}
<h3 style="margin-top:8mm">Dias para o treino se pagar</h3>${tab(
  ['Na ordem Automático, Produção, Produção', ...ids.map((a) => NOMES[a])],
  ['1º treino', '2º treino', '3º treino'].map((t, i) => [t, ...ids.map((a) => n0(C.retorno[a][i]))]),
  'num aperta',
)}${pe(6)}</section>

<section><h2>A evolução da empresa passa a caber no jogo</h2><p class="sub">Dia em que ela chega a cada nível só com o próprio lucro. Os custos dos níveis não mudam.</p>
${leg([AZUL, 'Proposta, com equipe treinada'], ['#5f6878', 'Hoje, sem funcionários'])}<div style="margin-top:5mm">${trilha()}</div>
<p class="obs">Na linha de hoje, os níveis que faltam só chegam depois de 720 dias. Quem investe recompensas ou vende a outros jogadores chega antes.</p>${pe(7)}</section>

<section><h2>A economia aguenta, e o que falta você decidir</h2><p class="sub">${S.texto}</p>
${tab(
  ['Decisão', 'Recomendação', 'Sua resposta'],
  decisoes.map(([a, b]) => [
    a,
    b,
    '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar',
  ]),
  'dec',
)}
<div class="linha">Observações:</div>${pe(8)}</section>

<section><h2>Vender ficou mais claro e mais gostoso</h2><p class="sub">Esta parte já está programada, com os preços de hoje. As contas da tela acompanham os preços novos quando você aprovar.</p>
<div class="telas"><img src="${tela('aba')}" alt="Aba Mercado com o botão Vender e receber"><img src="${tela('recibo')}" alt="Recibo da venda"><div><h3>Para você validar</h3><ul style="list-style:none;padding:0">${validar.map((t) => `<li><span class="cx"></span>${t}</li>`).join('')}</ul>
<div class="linha">O que mudar:</div></div></div>${pe(9)}</section></body></html>`;

const b = await chromium.launch();
const p = await b.newPage();
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
const sobra = await p.evaluate(() =>
  [...document.querySelectorAll('section')].map((s) => {
    const topo = s.querySelector('footer').getBoundingClientRect().top;
    return Math.round(
      topo -
        Math.max(
          ...[...s.children]
            .filter((c) => c.tagName !== 'FOOTER')
            .map((c) => c.getBoundingClientRect().bottom),
        ),
    );
  }),
);
console.log('Folga acima do rodapé, em px:', sobra.join(' '));
await p.pdf({
  path: `${raiz}/docs/prototipo/Plano_funcionarios_e_precos.pdf`,
  preferCSSPageSize: true,
  printBackground: true,
  tagged: true,
});
await b.close();
if (sobra.some((s) => s < 0)) process.exit(1);
