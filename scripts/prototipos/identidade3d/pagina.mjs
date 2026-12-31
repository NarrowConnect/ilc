/* global process, Buffer, window, document, localStorage, navigator, setTimeout, matchMedia, innerWidth, innerHeight, addEventListener */
// Monta a página dos dez estilos num arquivo só: node pagina.mjs <pasta das fotos> <foto da cidade> <fontes> <saída> [miniaturas]
import fs from 'node:fs';
import path from 'node:path';
import { ESTILOS, extraCss } from './estilos.mjs';

const [fotos, cidade, fontes, saida, minis] = process.argv.slice(2);
const dado = (f, m) => `data:${m};base64,${Buffer.from(fs.readFileSync(f)).toString('base64')}`;
const folha = (n) => JSON.parse(fs.readFileSync(path.join(fotos, `e_${n}.json`)));
const F = Object.fromEntries(ESTILOS.map((e) => [e.id, folha(e.id)]));
/** Recorte de uma peça da folha do estilo, na largura pedida. */
const sp = (id, n, w, cls = '', st = '') => {
  const f = F[id];
  const q = f.lugar[n];
  const k = w / q.w;
  const r = (x) => +(x * k).toFixed(2);
  return `<i class="sp s-${id} ${cls}" style="width:${w}px;height:${r(q.h)}px;background-size:${r(f.w)}px ${r(f.h)}px;background-position:-${r(q.x)}px -${r(q.y)}px;${st}"></i>`;
};
const alto = (id, n, w) => (F[id].lugar[n].h * w) / F[id].lugar[n].w;
const em = (x, y, b, st = '', cls = '') =>
  `<div class="em ${cls}" style="left:${x}px;top:${y}px;${st}">${b}</div>`;
const TAREFAS = [
  ['Estudar', 'book', 38],
  ['Jogar', 'dado', 32],
  ['Produzir', 'gear', 32],
  ['Trabalhar', 'hammer', 34],
  ['Servir', 'helmet', 36],
  ['Conviver', 'chat', 32],
];
const ABAS = [
  ['Início', 'n_inicio', 42],
  ['Mundo', 'n_mundo', 30],
  ['Conflito', 'helmet', 38],
  ['Governo', 'n_governo', 44],
  ['Cidadão', 'n_cidadao', 21],
  ['Mais', 'n_mais', 34],
];
/** Onde cada estilo põe o plano, a publicação e o botão. */
const PADRAO = {
  plano: [20, 74, 350, 112],
  post: [20, 206, 350, 312],
  heroi: [24, 50, 302],
  texto: 240,
  acao: 542,
  obra: [20, 78, 350, 400],
};
const JEITO = {
  ilhas: {
    plano: [20, 76, 350, 104],
    post: [30, 420, 330, 98],
    heroi: [-20, -218, 370],
    solto: 1,
    texto: 50,
    acao: 544,
  },
  tabuleiro: {
    plano: [16, 70, 358, 176],
    post: [16, 270, 358, 256],
    heroi: [50, 32, 258],
    texto: 192,
    acao: 548,
    trilha: 1,
  },
  vidro: {
    plano: [14, 446, 362, 104],
    post: [14, 336, 362, 98],
    heroi: null,
    texto: 50,
    acao: 566,
    obra: [14, 118, 362, 388],
  },
  gema: { plano: [14, 70, 362, 118], post: [14, 204, 362, 318], heroi: [30, 54, 302] },
  azulejo: {
    plano: [20, 128, 350, 104],
    post: [20, 246, 350, 284],
    heroi: [44, 48, 262],
    texto: 216,
    acao: 550,
    tit: 78,
    obra: [20, 132, 350, 390],
  },
};
function tela(e) {
  const j = { ...PADRAO, ...JEITO[e.id] };
  const s = (n, w, c, st) => sp(e.id, n, w, c, st);
  const px = 16 + (e.margem ?? 0);
  const viva = (n, w, c, st) => sp('maquete', n, w, c, st);
  const tam = (n) => Math.round(n * (e.tam ?? 1));
  const T = (t, n, st = '') => `<b class="t" style="font-size:${tam(n)}px;${st}">${t}</b>`;
  const t = (x, n = 15, st = '') => `<span class="p" style="font-size:${n}px;${st}">${x}</span>`;
  const casas = TAREFAS.map(([nome, ic, w], i) => {
    const pos = j.trilha
      ? [
          [22, 52],
          [92, 38],
          [162, 52],
          [232, 38],
          [280, 100],
          [210, 112],
        ][i]
      : [((j.plano[2] - 32 - 48 * 6) / 5) * i + 16 + 48 * i, 48];
    const ico = (f, c) => `<span class="em ic ${c}" style="left:24px;top:22px">${f(ic, w)}</span>`;
    return em(
      pos[0],
      pos[1],
      `<button type="button" class="casa" data-casa="${i}" aria-label="${nome}"><span class="em nao">${e.casa(0, i)}</span><span class="em sim">${e.casa(1, i)}</span>${e.vivo ? ico(s, 'nao') + ico(viva, 'sim') : ico(s, '')}<span class="em feito sim">${e.vivo ? viva('check', 20) : s('check', 20)}</span></button>`,
    );
  }).join('');
  const trilha = j.trilha
    ? `<svg class="fd" width="358" height="176"><path d="M46 78L116 64L186 78L256 64L304 126L234 138L120 142" fill="none" stroke="#b98a4e" stroke-width="7" stroke-dasharray="2 11" stroke-linecap="square"/></svg>${em(96, 118, s('star', 38))}${em(18, 122, t('Prêmio', 14, 'font-weight:700'))}`
    : '';
  const plano = em(
    j.plano[0],
    j.plano[1],
    `${e.cartao(j.plano[2], j.plano[3], 0)}${trilha}${em(px, 13 + (e.margem ? 3 : 0), T('Plano do dia', 21))}<div class="em t conta" style="right:${px + 2}px;left:auto;top:${e.margem ? 16 : 13}px;font-size:${tam(21)}px">3/6</div>${casas}`,
    `width:${j.plano[2]}px;height:${j.plano[3]}px`,
    'entra e1',
  );
  const h = j.heroi;
  const heroi = !h
    ? ''
    : em(
        h[0],
        h[1],
        e.vivo ? `${s('cena', h[2])}<span class="em metade">${viva('cena', h[2])}</span>` : s('cena', h[2]),
        '',
        'heroi',
      );
  const like = `<button type="button" class="like" aria-label="Curtir">${`<span class="nao">${e.apagado ? s('heart', 32, '', 'opacity:.35') : s('heart0', 32)}</span><span class="sim">${e.vivo ? viva('heart', 32) : s('heart', 32)}</span>`}<b class="t n" style="font-size:${tam(20)}px">12</b></button>`;
  const post = em(
    j.post[0],
    j.post[1],
    `${j.solto ? heroi : ''}${e.cartao(j.post[2], j.post[3], 1)}${j.solto ? '' : heroi}${em(px, e.margem ? 16 : 12, T('Ministério das Obras', 19))}${j.heroi && !j.solto && e.id !== 'tabuleiro' ? em(px, e.margem ? 41 : 38, t('Publicado hoje', 13, 'opacity:.8')) : ''}${em(px, j.texto + (j.heroi && !j.solto ? 6 : -8), t('A rua da escola ficou pronta. Obrigado a quem ajudou!', 15, `width:${j.post[2] - 118}px`))}${em(j.post[2] - 92, j.post[3] - 58, like)}`,
    `width:${j.post[2]}px;height:${j.post[3]}px`,
    'entra e2',
  );
  const acao = (y, r, dd) =>
    em(
      38,
      y,
      `<button type="button" class="acao" data-${dd} style="width:314px;height:58px">${e.botao(314, 52)}<b class="t rot" style="font-size:${e.rotulo ?? tam(22)}px;color:${e.tb}">${r}</b></button>`,
      '',
      'entra e3',
    );
  const o = j.obra;
  const ow = 312;
  const oh = alto(e.id, 'obra0', ow);
  const ox = (o[2] - ow) / 2;
  const oy = 78;
  const et =
    [0, 1, 2, 3]
      .map((i) => em(ox, oy, `${e.vivo ? s(`obra${i}`, ow) : s(`obra${i}`, ow)}`, '', `etapa o${i}`))
      .join('') +
    (e.vivo ? em(ox, oy, viva('obra3', ow), '', 'cheia') : '') +
    [1, 2, 3].map((i) => em(ox, oy, s(`mais${i}`, ow), '', `peca m${i}`)).join('');
  const dias = [0, 1, 2]
    .map((i) =>
      em(
        o[2] / 2 - 87 + i * 63,
        oy + oh + 30,
        `<span class="em nao">${e.casa(0, i + 3)}</span><span class="em sim">${e.casa(1, i + 3)}</span><span class="em ic" style="left:24px;top:22px">${s('hammer', 30)}</span>`,
        'width:48px;height:48px',
        `dia d${i}`,
      ),
    )
    .join('');
  const lascas = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * 6.283;
    return `<u style="--x:${Math.round(Math.cos(a) * (110 + (i % 3) * 30))}px;--y:${Math.round(Math.sin(a) * (90 + (i % 4) * 22))}px;--g:${i * 70}deg;background:${['#f1bf3b', '#e2654c', '#4f9fe0', '#5dbb57', '#fff'][i % 5]}"></u>`;
  }).join('');
  const tit = (x) => em(20, j.tit ?? 18, T(x, 27, `color:${e.titulo}`), '', 'tit');
  const moeda = em(
    268,
    (j.tit ?? 18) - 4,
    `${s('coin', 34)}<b class="t" style="font-size:${tam(23)}px;color:${e.titulo}">570</b>`,
    'display:flex;align-items:center;gap:7px;width:104px;justify-content:flex-end',
    'saldo',
  );
  const abas = ABAS.map(
    ([n, ic, w], i) =>
      `<button type="button" class="aba" data-aba="${i}" style="left:${1 + i * 64.8}px"><span class="em nao">${e.aba(0, i)}</span><span class="em sim">${e.aba(1, i)}</span><span class="em ic" style="left:30px;top:${e.id === 'ilhas' ? 26 : 27}px">${s(ic, w)}</span><b class="rotulo">${n}</b></button>`,
  ).join('');
  return `<div class="tela ${e.id} a-${e.anima} ${e.escuro ? 'escuro' : ''}" style="color:${e.tinta};--fraco:${e.fraco};--sobe:${-e.sobe}px;--tit:'${e.fonte}'${e.caixa ? `;--caixa:${e.caixa}` : ''};--aba:${e.abaTinta ?? e.tinta};--abaon:${e.abaTintaOn ?? e.abaTinta ?? e.tinta}">
<div class="fd">${e.fundo()}</div>
<div class="cena inicio">${tit('Nação Digital')}${moeda}${plano}${post}${acao(j.acao, 'Trabalhar na obra', 'ir')}</div>
<div class="cena obra">${tit('Mundo')}${moeda}${em(o[0], o[1], `${e.cartao(o[2], o[3], 2)}${em(px + 2, 18, T('Posto de saúde', 25))}${em(px + 2, 50, `<span class="p falta" style="font-size:16px">Faltam 3 dias de trabalho.</span>`)}<div class="predio">${et}</div>${dias}${em(o[2] / 2, oy + oh / 2, lascas, '', 'lascas')}`, `width:${o[2]}px;height:${o[3]}px`, 'entra e1')}${acao(o[1] + o[3] + 28, 'Trabalhar hoje', 'trabalha')}</div>
<nav class="menu" aria-label="Menu do jogo">${abas}</nav></div>`;
}
const css = `
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;background:#10151f;font-family:Archivo,'Helvetica Neue',Arial,sans-serif}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:3px solid #ffd45c;outline-offset:2px}
#palco{position:fixed;left:50%;top:0;width:390px;height:844px;margin-left:-195px;transform:scale(var(--z,1));transform-origin:50% 0;color:#fff}
#vista{position:absolute;left:0;top:124px;width:390px;height:720px;overflow:hidden}
.tela{position:absolute;inset:0;overflow:hidden;user-select:none;-webkit-user-select:none}
.fd{position:absolute;left:0;top:0;display:block;overflow:visible;pointer-events:none}.em{position:absolute;left:0;top:0}
.sp{display:block;flex:none;background-repeat:no-repeat}
.t{display:block;font-family:var(--tit),Archivo,sans-serif;font-weight:700;line-height:1.1;white-space:nowrap;text-transform:var(--caixa,none)}
.p{display:block;font-weight:500;line-height:1.35;color:inherit}
.ic{transform:translate(-50%,-50%);pointer-events:none}
.casa{position:relative;display:block;width:48px;height:48px;transition:transform .16s cubic-bezier(.3,1.7,.5,1)}
.casa:active{transform:scale(.92)}
.casa .feito{left:auto;right:-6px;top:-7px}
.sim{display:none}.on>.sim{display:block}.on>.nao{display:none}
.casa:not(.on) .ic{opacity:.8}
.like{position:relative;display:flex;align-items:center;gap:7px;height:48px;padding:0 6px}.like .sim{position:absolute;left:6px}
.acao{position:relative;display:block;transition:transform .12s cubic-bezier(.3,1.6,.5,1)}.acao:active{transform:translateY(5px) scale(.985)}
.rot{position:absolute;inset:0 0 6px;display:flex;align-items:center;justify-content:center}
.menu{position:absolute;left:0;top:636px;width:390px;height:84px}
.aba{position:absolute;top:0;width:61px;height:100px;transition:transform .22s cubic-bezier(.3,1.6,.5,1)}.aba.on{transform:translateY(var(--sobe))}
.rotulo{position:absolute;left:-4px;right:-4px;top:55px;text-align:center;font-size:12.500px;font-weight:700;line-height:1.3;color:var(--aba)}.aba.on .rotulo{color:var(--abaon)}
.cena{position:absolute;inset:0;visibility:hidden}.tela[data-t=inicio] .inicio,.tela[data-t=obra] .obra{visibility:visible}
.tela[data-t=inicio] .inicio .entra,.tela[data-t=obra] .obra .entra{animation:var(--entra,chega) .42s cubic-bezier(.2,1.2,.4,1) both}.e2{animation-delay:.06s!important}.e3{animation-delay:.12s!important}
@keyframes chega{from{transform:translateY(60px);opacity:0}}
.etapa,.cheia{opacity:0}.tela[data-o="0"] .o0,.tela[data-o="1"] .o1,.tela[data-o="2"] .o2,.tela[data-o="3"] .o3{opacity:1}
.peca{opacity:0;pointer-events:none}.peca.vai{opacity:1;animation:var(--peca,cai) .34s cubic-bezier(.5,0,.9,.6) both}
@keyframes cai{from{transform:translateY(-190px)}}
.predio.tranco{animation:tranco .26s}@keyframes tranco{30%{transform:translateY(6px)}65%{transform:translateY(-3px)}}
.lascas u{position:absolute;left:-7px;top:-7px;width:15px;height:15px;clip-path:polygon(50% 0,100% 90%,0 70%);opacity:0}
.lascas.vai u{animation:lasca .95s cubic-bezier(.15,.7,.5,1)}@keyframes lasca{0%{opacity:1;transform:none}75%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--g))}}
.metade{left:0;top:0;clip-path:polygon(0 0,56% 0,44% 100%,0 100%)}
/* o jeito de cada estilo se mexer */
.a-boia .heroi,.a-boia .predio{animation:boia 4.500s ease-in-out infinite}@keyframes boia{50%{transform:translateY(-8px)}}
.a-boia .casa.on.novo,.a-cai .casa.on.novo{animation:pulo .4s cubic-bezier(.3,1.6,.5,1)}@keyframes pulo{from{transform:translateY(-34px)}}
.a-brilha .casa.on.novo{animation:pedra .5s}@keyframes pedra{40%{transform:scale(1.35) rotate(12deg);filter:brightness(1.8)}}
.a-brilha .acao:after,.a-vira .acao:after{content:'';position:absolute;inset:0;background:linear-gradient(100deg,transparent 42%,rgba(255,255,255,.65) 50%,transparent 58%) no-repeat -314px 0/314px 100%;clip-path:polygon(18px 0,calc(100% - 18px) 0,100% 18px,100% calc(100% - 18px),calc(100% - 18px) 100%,18px 100%,0 calc(100% - 18px),0 18px);animation:luz 3.600s 1s infinite}@keyframes luz{30%,100%{background-position:314px 0}}
.a-dobra{--entra:desdobra;--peca:nasce}@keyframes desdobra{from{transform:perspective(700px) rotateX(-80deg);transform-origin:50% 0;opacity:0}}@keyframes nasce{from{transform:scale(1,0);transform-origin:50% 100%}}
.a-dobra .casa.on.novo{animation:folha .45s}@keyframes folha{from{transform:perspective(300px) rotateY(180deg)}}
.a-pula .casa.on.novo{animation:peao .46s cubic-bezier(.4,0,.6,1)}@keyframes peao{40%{transform:translateY(-26px) rotate(-14deg)}}
.a-estala .casa.on.novo{animation:estalo .26s cubic-bezier(.6,0,1,.6)}@keyframes estalo{from{transform:translateY(-46px)}}
.a-gira{--entra:lado}.a-gira .casa.on.novo{animation:giro .4s cubic-bezier(.3,1.3,.5,1)}@keyframes giro{from{transform:rotate(-180deg)}}@keyframes lado{from{transform:translateX(70px);opacity:0}}
.a-traca{--peca:surge}@keyframes surge{from{opacity:0}}.a-traca .casa.on.novo{animation:vida .5s}@keyframes vida{0%{filter:brightness(2.400);transform:scale(.8)}60%{transform:scale(1.12)}}
.a-traca[data-o="3"] .cheia{opacity:1;clip-path:inset(0);transition:clip-path 1s .1s linear}.a-traca .cheia{clip-path:inset(100% 0 0 0)}
.a-vira .casa.on.novo{animation:moeda .5s}@keyframes moeda{from{transform:perspective(300px) rotateY(360deg)}}
.a-desliza{--entra:lado}.a-desliza .casa.on.novo{animation:pedra .4s}
.maquete .tit,.maquete .saldo{background:#f6ecd6;clip-path:polygon(9px 0,calc(100% - 9px) 0,100% 9px,100% calc(100% - 9px),calc(100% - 9px) 100%,9px 100%,0 calc(100% - 9px),0 9px);padding:7px 13px;margin:-7px 0}.maquete .saldo{padding:4px 11px;margin:-4px 0 0 -9px;width:112px!important}
.planta .feito,.medalha .feito,.gema .feito{filter:brightness(1.9)}
.azulejo .tit{background:#eef4fd;padding:3px 10px;margin:-3px -10px}
${extraCss}
/* a moldura da escolha */
#barra{position:absolute;left:0;top:0;width:390px;height:124px;background:#10151f;z-index:5}
#barra .n{position:absolute;left:58px;right:58px;top:11px;text-align:center;font-size:19px;font-weight:750}
#barra .i{position:absolute;left:16px;right:16px;top:43px;text-align:center;font-size:14px;line-height:1.35;color:#c6cfdd;margin:0}
.seta{position:absolute;top:0;width:54px;height:44px;display:grid;place-items:center}.seta svg{width:26px;height:26px}
.fila{position:absolute;left:16px;right:16px;bottom:5px;display:flex;gap:10px}.fila button{flex:1;height:32px;border-radius:8px;background:#263145;font-size:14px;font-weight:650;text-align:center}.fila .marca.on{background:#ffd45c;color:#2b2200}
#todos{position:absolute;inset:0;background:#10151f;z-index:9;overflow-y:auto;padding:18px 16px 40px;visibility:hidden}#todos.on{visibility:visible}
#todos h1{font-size:22px;margin:0 0 4px}#todos p{margin:0 0 16px;font-size:15px;line-height:1.4;color:#c6cfdd}
.grade{display:grid;grid-template-columns:1fr 1fr;gap:18px 14px}.grade img{display:block;width:172px;height:318px;border-radius:10px;background:#263145}.grade b{display:block;margin-top:7px;font-size:15px;line-height:1.25}.grade .on b:after{content:' ★';color:#ffd45c}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
`;
const fonte =
  [
    ['Rowdies', 'rowdies', 700],
    ['Lilita One', 'lilita-one', 400],
    ['Squada One', 'squada-one', 400],
    ['Kodchasan', 'kodchasan', 700],
    ['Bungee', 'bungee', 400],
    ['Changa One', 'changa-one', 400],
    ['Jost', 'jost', 700],
    ['Chakra Petch', 'chakra-petch', 700],
    ['Russo One', 'russo-one', 400],
  ]
    .map(
      ([n, p, w]) =>
        `@font-face{font-family:'${n}';font-weight:700;src:url(${dado(`${fontes}/@fontsource/${p}/files/${p}-latin-${w}-normal.woff2`, 'font/woff2')}) format('woff2')}`,
    )
    .join('') +
  `@font-face{font-family:'Archivo';font-weight:100 900;src:url(${dado(`${process.env.ARCHIVO}`, 'font/woff2')}) format('woff2')}`;
const img = {
  cidade: dado(cidade, 'image/jpeg'),
  f_inicio: dado(`${fotos}/f_inicio.webp`, 'image/webp'),
  f_mesa: dado(`${fotos}/f_mesa.webp`, 'image/webp'),
};
const telas = ESTILOS.map(
  (e) =>
    `<template>${tela(e)
      .replace(/%%(\w+)%%/g, (_, n) => `var(--${n})`)
      .replace(/url\((var\([^)]+\))\)/g, '$1')}</template>`,
).join('');
const app = () => {
  const L = window.L;
  const $ = (q, r = document) => r.querySelector(q);
  let at = 0;
  const bons = new Set();
  try {
    JSON.parse(localStorage.getItem('estilos') || '[]').forEach((x) => bons.add(x));
  } catch {
    /* sem memória no aparelho */
  }
  const treme = (n) => {
    try {
      navigator.vibrate?.(n);
    } catch {
      /* sem vibração */
    }
  };
  const vista = $('#vista');
  const marca = () => {
    $('.marca').classList.toggle('on', bons.has(at));
    $('.marca').textContent = bons.has(at) ? '★ Marcado' : '☆ Marcar este';
    document.querySelectorAll('.grade button').forEach((b, i) => b.classList.toggle('on', bons.has(i)));
    $('#lista').textContent = bons.size
      ? `Marcados: ${[...bons]
          .sort((a, b) => a - b)
          .map((i) => i + 1)
          .join(', ')}. Me diga os números na conversa.`
      : 'Toque num estilo para abrir e mexer nele.';
  };
  const abre = (i) => {
    at = (i + L.length) % L.length;
    vista.replaceChildren(document.querySelectorAll('template')[at].content.cloneNode(true));
    const e = L[at];
    $('#barra .n').textContent = `${at + 1}. ${e.n}`;
    $('#barra .i').textContent = e.ideia;
    const t = vista.firstElementChild;
    t.dataset.o = 0;
    [0, 2, 5].forEach((q) => t.querySelector(`[data-casa="${q}"]`).classList.add('on'));
    vai('inicio');
    marca();
    $('#todos').classList.remove('on');
  };
  const vai = (q) => {
    const t = vista.firstElementChild;
    t.dataset.t = q;
    t.querySelectorAll('.aba').forEach((a, i) => a.classList.toggle('on', i === (q === 'obra' ? 1 : 0)));
  };
  const conta = (t) => ($('.conta', t).textContent = `${t.querySelectorAll('.casa.on').length}/6`);
  const pinta = (t, n) => {
    t.dataset.o = n;
    t.querySelectorAll('.dia').forEach((x, i) => x.classList.toggle('on', i < n));
    $('.falta', t).textContent = [
      'Faltam 3 dias de trabalho.',
      'Faltam 2 dias de trabalho.',
      'Falta 1 dia de trabalho.',
      'Obra entregue. Obrigado, cidadão!',
    ][n];
    $('[data-trabalha] .rot', t).textContent = n === 3 ? 'Ver de novo' : 'Trabalhar hoje';
  };
  let ocupado = 0;
  vista.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    const t = vista.firstElementChild;
    if (!b) return;
    if (b.dataset.casa) {
      const on = b.classList.toggle('on');
      b.classList.toggle('novo', on);
      treme(on ? 25 : 8);
      conta(t);
    } else if (b.classList.contains('like')) {
      $('.n', b).textContent = b.classList.toggle('on') ? 13 : 12;
      treme(20);
    } else if (b.dataset.ir !== undefined) vai('obra');
    else if (b.dataset.aba) {
      treme(8);
      if (b.dataset.aba < 2) vai(+b.dataset.aba ? 'obra' : 'inicio');
      else $('#barra .i').textContent = 'Nesta prova, só as abas Início e Mundo abrem.';
    } else if (b.dataset.trabalha !== undefined && !ocupado) {
      const n = +t.dataset.o;
      if (n === 3) return pinta(t, 0);
      ocupado = 1;
      const p = $(`.m${n + 1}`, t);
      p.classList.add('vai');
      setTimeout(
        () => {
          ocupado = 0;
          p.classList.remove('vai');
          pinta(t, n + 1);
          treme(n === 2 ? [40, 30, 60] : 30);
          const c = $('.predio', t);
          c.classList.remove('tranco');
          void c.offsetWidth;
          c.classList.add('tranco');
          if (n === 2) {
            const l = $('.lascas', t);
            l.classList.remove('vai');
            void l.offsetWidth;
            l.classList.add('vai');
          }
        },
        matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 340,
      );
    }
  });
  $('.ant').onclick = () => abre(at - 1);
  $('.prox').onclick = () => abre(at + 1);
  $('.ver').onclick = () => $('#todos').classList.add('on');
  $('.marca').onclick = () => {
    if (bons.has(at)) bons.delete(at);
    else bons.add(at);
    try {
      localStorage.setItem('estilos', JSON.stringify([...bons]));
    } catch {
      /* sem memória no aparelho */
    }
    marca();
  };
  document.querySelectorAll('.grade button').forEach((b, i) => (b.onclick = () => abre(i)));
  const cabe = () =>
    document.documentElement.style.setProperty('--z', Math.min(innerWidth / 390, innerHeight / 844));
  addEventListener('resize', cabe);
  cabe();
  window.abre = abre;
  abre(0);
  if (!window.semCapa) $('#todos').classList.add('on');
};
const grade = ESTILOS.map(
  (e, i) =>
    `<button type="button"><img alt="" ${minis ? `src="${dado(`${minis}/m${i + 1}.webp`, 'image/webp')}"` : ''}><b>${i + 1}. ${e.n}</b></button>`,
).join('');
fs.writeFileSync(
  saida,
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dez estilos low poly</title><meta name="claude:search" content="Dez estilos visuais low poly para as telas de um jogo de celular em português, para tocar e comparar: maquete, ilhas, pedra lapidada, origami, tabuleiro, blocos, azulejo, planta, medalha e vidro."><style>${fonte}:root{${Object.entries(
    img,
  )
    .map(([k, v]) => `--${k}:url(${v})`)
    .join(
      ';',
    )}}${ESTILOS.map((e) => `.s-${e.id}{background-image:url(${dado(`${fotos}/e_${e.id}.webp`, 'image/webp')})}`).join('')}${css}</style></head><body><main id="palco"><div id="barra"><button type="button" class="seta ant" style="left:0" aria-label="Estilo anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500"><path d="M15 5L8 12L15 19"/></svg></button><div class="n"></div><button type="button" class="seta prox" style="right:0" aria-label="Próximo estilo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500"><path d="M9 5L16 12L9 19"/></svg></button><p class="i"></p><div class="fila"><button type="button" class="ver">Ver os 10</button><button type="button" class="marca"></button></div></div><div id="vista"></div><div id="todos"><h1>Dez estilos low poly</h1><p id="lista"></p><div class="grade">${grade}</div></div></main>${telas}<script>window.L=${JSON.stringify(ESTILOS.map(({ n, ideia }) => ({ n, ideia })))};(${app})()</script></body></html>`,
);
