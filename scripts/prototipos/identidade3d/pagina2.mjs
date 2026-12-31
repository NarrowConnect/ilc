/* global process, Buffer, window, document, localStorage, setTimeout, clearTimeout, innerWidth, innerHeight, addEventListener */
// Página dos estilos 11 a 20 sobre as telas reais (doc 64).
// node pagina2.mjs <cenas> <imagens prontas> <telas capturadas> <fontes> <saída> [miniaturas]
import fs from 'node:fs';
import path from 'node:path';
import { VESTES } from './vestes.mjs';

const [cenas, prontas, telas, fontes, saida, minis] = process.argv.slice(2);
const dado = (f, m = 'image/webp') =>
  `data:${m};base64,${Buffer.from(fs.readFileSync(f)).toString('base64')}`;
const BASE = 11;

// ── Telas: o HTML que o jogo desenhou, com as fotos trocadas por uma chave ──
const NOMES = [
  'inicio',
  'plano',
  'jogos',
  'bairro',
  'obra',
  'governo',
  'gov-constituicao',
  'gov-eventos',
  'gov-ciencia',
  'gov-votacao',
  'gov-despesas',
  'cidadao',
  'carteira',
  'carreiras',
  'chamados',
  'medalhas',
  'mundo',
  'mundo-menu',
  'mundo-escola',
  'mundo-terreno',
  'conflito',
];
const svgs = [];
const enxuga = (h) =>
  h
    .replace(/<svg[\s\S]*?<\/svg>/g, (s) => {
      const i = svgs.indexOf(s);
      return `<x-i n="${i < 0 ? svgs.push(s) - 1 : i}"></x-i>`;
    })
    .replace(/src="\/src\/art\/([\w/-]+)\.webp"/g, (_, n) => `data-a="${n.replaceAll('/', '_')}"`)
    .replace('src="/logo.png"', 'data-a="logo"')
    .replaceAll('loading="lazy"', '')
    .replace(/<button aria-label="[^"]*"><span class="map-tag[\s\S]*?<\/span><\/button>/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
const T = Object.fromEntries(NOMES.map((n) => [n, enxuga(fs.readFileSync(`${telas}/${n}.html`, 'utf8'))]));
const inteiro = enxuga(fs.readFileSync(`${telas}/mais.html`, 'utf8'));
const mais = inteiro.slice(inteiro.indexOf('<div class="sheet-backdrop">'));

// ── Figuras 3D no lugar dos ícones de linha ──
const folha = JSON.parse(fs.readFileSync(path.join(cenas, 'e_maquete.json')));
const SP = Object.fromEntries(
  [
    'n_inicio',
    'n_mundo',
    'n_governo',
    'n_cidadao',
    'n_mais',
    'helmet',
    'book',
    'dado',
    'gear',
    'hammer',
    'chat',
    'star',
    'coin',
  ].map((n) => [n, folha.lugar[n]]),
);
const ICO = {
  house: 'n_inicio',
  earth: 'n_mundo',
  swords: 'helmet',
  landmark: 'n_governo',
  user: 'n_cidadao',
  menu: 'n_mais',
  'book-open': 'book',
  'graduation-cap': 'book',
  hammer: 'hammer',
  'hard-hat': 'helmet',
  users: 'n_cidadao',
  medal: 'star',
  'gamepad-2': 'dado',
  target: 'star',
  wallet: 'coin',
  factory: 'gear',
  settings: 'gear',
};

const app = fs
  .readFileSync(`${telas}/todo.css`, 'utf8')
  .replace(/@font-face\s*\{[^}]*\}/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/(^|\} )html, body \{[^}]*\}/, '$1')
  .replace(/(^|\} )body \{/, '$1#zvista {')
  .replace(/env\(safe-area-inset-\w+(, ?[^)]*)?\)/g, '0px')
  .replaceAll('</', '<\\/');
const css = `
html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;background:#10151f}
#zz{position:fixed;left:50%;top:0;width:390px;height:var(--h);margin-left:-195px;transform:scale(var(--z,1));transform-origin:50% 0;font-family:Archivo,'Helvetica Neue',Arial,sans-serif}
#zvista{position:absolute;left:0;top:100px;width:390px;height:calc(var(--h) - 100px);overflow:hidden;transform:translateZ(0);color:var(--text);background:var(--bg);font-family:var(--font-body)}
#zrola{position:absolute;inset:0;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain}#zrola::-webkit-scrollbar{display:none}
#zrola>.r{position:relative;min-height:100%;z-index:1}#zrola .world{position:fixed;inset:0;height:auto}#zvista .bottom-nav svg{display:block}
#zvista .ig-post{content-visibility:visible}#zvista .topbar.overlay{position:fixed;left:0;right:0}#zvista .war-dock{right:12px}
.cv{position:absolute;inset:0;background:var(--mapa) 50% 0/390px auto no-repeat}.k-conflito .cv{background-image:var(--conflito)}
.fundo{position:absolute;inset:0;pointer-events:none}.cen{position:absolute;left:0;top:0;width:390px;overflow:hidden;pointer-events:none;background-repeat:no-repeat;background-size:390px auto}.cen:after{content:'';position:absolute;inset:0}
.cen.fixa{position:absolute;inset:0;height:auto!important}
.sp{display:block;flex:none;background-image:var(--folha);background-repeat:no-repeat}
#zvista .bottom-nav .nav-ico{height:30px;align-items:center;justify-content:center;transition:transform .16s cubic-bezier(.3,1.6,.5,1)}
#zvista button{-webkit-tap-highlight-color:transparent;touch-action:manipulation}#zvista :is(.plan-area,.game-tile,.btn,.next-step>button,.doors button){transition:transform .13s cubic-bezier(.3,1.5,.5,1)}
#zvista :is(h1,h2,h3,.title,.t,.pop-title,.sheet-title){font-family:var(--font-title)}#zvista:not([class^=' ']) :is(.trail,.week) i:not(.on){background:var(--line)}#zvista .on-like svg{fill:#e8375a;color:#e8375a}
#zbar{position:absolute;inset:0 0 auto;height:100px;background:#10151f;color:#fff;z-index:5}#zbar button,#ztodos button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;touch-action:manipulation}
#zbar .n{position:absolute;left:52px;right:52px;top:7px;text-align:center;font-size:18px;font-weight:750;line-height:1.2}#zbar .i{position:absolute;left:46px;right:46px;top:29px;text-align:center;font-size:12.500px;line-height:1.25;color:#c6cfdd;margin:0}
#zbar .s{position:absolute;top:4px;width:48px;height:50px;display:grid;place-items:center}
#zbar .f{position:absolute;left:12px;right:12px;bottom:5px;display:flex;gap:8px}#zbar .f button{flex:1;height:34px;border-radius:9px;background:#28344a;font-size:13.500px;font-weight:650;text-align:center}#zbar .f .on{background:#ffd45c;color:#2b2200}
#ztodos{position:absolute;inset:0;background:#10151f;color:#fff;z-index:9;overflow-y:auto;padding:18px 16px 40px;visibility:hidden}#ztodos.on{visibility:visible}#ztodos h1{font-size:22px;margin:0 0 6px}#ztodos p{margin:0 0 16px;font-size:15px;line-height:1.4;color:#c6cfdd}
#ztodos .g{display:grid;grid-template-columns:1fr 1fr;gap:18px 14px}#ztodos .g button{text-align:left}#ztodos img{display:block;width:172px;height:344px;border-radius:12px;background:#28344a}#ztodos b{display:block;margin-top:7px;font-size:15px;line-height:1.25}#ztodos .on b:after{content:' ★';color:#ffd45c}
#zdiz{position:absolute;left:24px;right:24px;bottom:104px;z-index:60;padding:12px 16px;border-radius:12px;background:#10151f;color:#fff;font:600 15px/1.35 Archivo,sans-serif;text-align:center;opacity:0;visibility:hidden;transition:opacity .2s}#zdiz.on{opacity:1;visibility:visible}
button:focus-visible{outline:3px solid #ffd45c;outline-offset:2px}
.sk-vitrine .cv{filter:saturate(.72) brightness(1.13)}.sk-arena .cv{filter:saturate(1.35) contrast(1.06)}
.sk-noite.k-conflito .cv{filter:brightness(.62) saturate(1.1) hue-rotate(12deg)}.sk-horizonte.k-conflito .cv{filter:sepia(.35) saturate(1.3) hue-rotate(-18deg)}
.heroi{position:absolute;right:28px;top:62px;width:176px}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
`;
const escopo = (e) => {
  const q = `.sk-${e.id}`;
  return `#zvista${q}{${e.v}--mapa:var(--m_mundo-${{ pastel: 'dia', arena: 'tarde' }[e.mapa] ?? e.mapa});--conflito:var(--m_conflito${e.mapa === 'gibi' ? '-gibi' : ''})}
#zvista${q} .bottom-nav{background:var(--surface);border-color:var(--line)}#zvista${q} .under-bar:before{display:none}${e.limpo ? `#zvista${q}:not(.rolou) .topbar:not(.overlay){background:none}` : ''}#zvista${q} .card>.art{width:100%;margin:0 0 14px;border-radius:12px}#zvista${q} .card{overflow:hidden}${e.id === 'horizonte' ? '' : `#zvista${q} .card.list{padding:10px 16px}`}#zvista${q}.k-carteira .figures b{font-size:22px!important}#zvista${q} .first-steps .next-step{padding-left:0;padding-right:0}#zvista${q} .town-pic{background:#a5d46a}
${e.css.replace(/&/g, `#zvista${q}`)}`;
};
const fonte = [
  ['Fredoka', 'fredoka', [600]],
  ['Sora', 'sora', [700]],
  ['Urbanist', 'urbanist', [600, 800]],
  ['Lilita One', 'lilita-one', [400]],
  ['Bangers', 'bangers', [400]],
  ['Bitter', 'bitter', [800]],
  ['Nunito', 'nunito', [700, 900]],
  ['Passion One', 'passion-one', [700]],
]
  .flatMap(([n, p, ws]) =>
    ws.map(
      (w, i) =>
        `@font-face{font-family:'${n}';font-weight:${ws.length === 1 ? '100 900' : i ? '701 900' : '100 700'};src:url(${dado(`${fontes}/@fontsource/${p}/files/${p}-latin-${w}-normal.woff2`, 'font/woff2')}) format('woff2')}`,
    ),
  )
  .concat(
    ['Archivo', 'Archivo Variable'].map(
      (n) =>
        `@font-face{font-family:'${n}';font-weight:100 900;font-stretch:62% 125%;src:url(ARCH) format('woff2')}`,
    ),
  );
const arch = dado(process.env.ARCHIVO, 'font/woff2');
const vars = [
  ...[...new Set(VESTES.map((e) => e.cena?.[0]).filter(Boolean))].map((n) => [n, `${cenas}/${n}.webp`]),
  ...fs
    .readdirSync(prontas)
    .filter((f) => f.startsWith('m_'))
    .map((f) => [f.slice(0, -5), `${prontas}/${f}`]),
  ['folha', `${cenas}/e_maquete.webp`],
];
const IMG = Object.fromEntries(
  fs
    .readdirSync(prontas)
    .filter((f) => f.startsWith('a_'))
    .map((f) => [f.slice(2, -5), dado(`${prontas}/${f}`)]),
);

const codigo = () => {
  const { L, T, MAIS, SVG, IMG, SP, ICO, FOLHA, BASE } = window;
  const $ = (q, r = document) => r.querySelector(q);
  const todos = (q, r = document) => [...r.querySelectorAll(q)];
  const vista = $('#zvista');
  let at = 0;
  let hoje = false;
  let tela = 'inicio';
  let volta = [];
  const bons = new Set();
  try {
    JSON.parse(localStorage.getItem('estilos-11-20') || '[]').forEach((x) => bons.add(x));
  } catch {
    /* sem memória no aparelho */
  }
  let relogio;
  const diz = (t) => {
    $('#zdiz').textContent = t;
    $('#zdiz').classList.add('on');
    clearTimeout(relogio);
    relogio = setTimeout(() => $('#zdiz').classList.remove('on'), 2200);
  };
  const figura = (n, alto) => {
    const f = SP[n];
    const k = Math.min(alto / f.h, (alto * 1.25) / f.w);
    const i = document.createElement('i');
    i.className = 'sp';
    i.style.cssText = `width:${f.w * k}px;height:${f.h * k}px;background-size:${FOLHA.w * k}px ${FOLHA.h * k}px;background-position:-${f.x * k}px -${f.y * k}px`;
    return i;
  };
  const monta = (raiz) => {
    const e = L[at];
    todos('x-i', raiz).forEach((x) => {
      const c = document.createElement('div');
      c.innerHTML = SVG[+x.getAttribute('n')];
      const s = c.firstElementChild;
      const nome = (s.getAttribute('class') || '').match(/lucide-([\w-]+)/)?.[1];
      const lugar = x.closest('.bottom-nav,.next-step-ico,.list .it,.plan-step:not(.done),.avatar');
      const primeiro = !x.closest('.it') || x === x.parentNode.firstElementChild;
      if (!hoje && e.icones && lugar && primeiro && ICO[nome])
        x.replaceWith(
          figura(ICO[nome], x.closest('.bottom-nav') ? 28 : x.closest('.next-step-ico') ? 38 : 30),
        );
      else x.replaceWith(s);
    });
    todos('[data-a]', raiz).forEach((x) => (x.src = IMG[x.dataset.a]));
  };
  const desenha = (topo = 0) => {
    const e = L[at];
    vista.className = `${hoje ? '' : `sk-${e.id}`} k-${tela}`;
    vista.dataset.tela = tela;
    const r = document.createElement('div');
    r.className = 'r';
    r.innerHTML = T[tela];
    monta(r);
    const rola = document.createElement('div');
    rola.id = 'zrola';
    vista.replaceChildren();
    const mapa = !!$('.world', r);
    if (!hoje && !mapa) {
      const f = document.createElement('div');
      f.className = 'fundo';
      vista.append(f);
      if (e.cena) {
        const [n, h, y, fixa] = e.cena;
        const c = document.createElement('div');
        c.className = `cen${fixa ? ' fixa' : ''}`;
        c.style.cssText = `height:${!fixa && !['inicio', 'jogos', 'cidadao'].includes(tela) && e.id !== 'noite' ? 104 : h}px;background-image:var(--${n});background-position:0 ${y}px`;
        if (e.heroi && ['inicio', 'jogos', 'cidadao'].includes(tela)) {
          const p = document.createElement('img');
          p.className = 'heroi';
          p.alt = '';
          p.src = IMG.heroi;
          c.append(p);
        }
        (fixa ? vista : rola).append(c);
      }
    }
    rola.append(r);
    vista.append(rola);
    rola.addEventListener('scroll', () => vista.classList.toggle('rolou', rola.scrollTop > 24), {
      passive: true,
    });
    rola.scrollTop = topo;
    todos('[role=tab][aria-selected=true]', r).forEach((t) => (t.parentNode.scrollLeft = t.offsetLeft - 120));
    $('#zbar .n').textContent = hoje ? 'Como é hoje' : `${at + BASE}. ${e.n}`;
    $('#zbar .i').textContent = hoje
      ? 'A mesma tela no jogo atual. Toque em "Ver o estilo" para voltar.'
      : e.ideia;
    $('#zhoje').textContent = hoje ? 'Ver o estilo' : 'Como é hoje';
    $('#zhoje').classList.toggle('on', hoje);
    $('#zbom').textContent = bons.has(at) ? '★ Marcado' : '☆ Marcar';
    $('#zbom').classList.toggle('on', bons.has(at));
    todos('#ztodos .g button').forEach((b, i) => b.classList.toggle('on', bons.has(i)));
    $('#ztodos p').textContent = bons.size
      ? `Marcados: ${[...bons]
          .sort((a, b) => a - b)
          .map((i) => i + BASE)
          .join(', ')}. Me diga os números na conversa.`
      : 'São as telas de hoje do jogo, com os mesmos botões, em dez visuais. Toque num deles para navegar.';
  };
  const vai = (t) => {
    if (t !== tela) volta.push(tela);
    tela = t;
    desenha();
  };
  const estilo = (i) => {
    const topo = $('#zrola')?.scrollTop ?? 0;
    at = (i + L.length) % L.length;
    hoje = false;
    desenha(topo);
  };
  const fecha = () => $('.sheet-backdrop', vista)?.remove();
  const DE = [
    [/^Início$/, 'inicio'],
    [/^Mundo$/, 'mundo'],
    [/^Conflito$/, 'conflito'],
    [/^Governo$/, 'governo'],
    [/^Cidadão$/, 'cidadao'],
    [/^Primeiros passos/, 'plano'],
    [/^Plano do dia/, 'plano'],
    [/^(Ir|Estudar|Jogar|Jogos|Responda a um quiz|Jogue num prédio)$/, 'jogos'],
    [/^Nosso bairro/, 'bairro'],
    [/^Bairro$/, 'bairro'],
    [/^Ver as obras/, 'bairro'],
    [/^(Obra|Ajudar|Ajudar na obra|Trabalhar)$/, 'obra'],
    [/^Chamados/, 'chamados'],
    [/^Carteira/, 'carteira'],
    [/^(Carreiras|Entre numa carreira)/, 'carreiras'],
    [/^Medalhas/, 'medalhas'],
    [/^Orçamento$/, 'governo'],
    [/^Constituição$/, 'gov-constituicao'],
    [/^Eventos$/, 'gov-eventos'],
    [/^Ciência$/, 'gov-ciencia'],
    [/^Votação$/, 'gov-votacao'],
    [/^Despesas$/, 'gov-despesas'],
    [/^Escola Nacional$/, 'mundo-escola'],
    [/^(Meu terreno|Comece a sua casa|Produzir|Escolha o seu lote)$/, 'mundo-terreno'],
    [/^Ver no mapa/, 'mundo'],
    [/^Conviver$/, 'inicio'],
    [/^Servir$/, 'conflito'],
  ];
  vista.addEventListener('click', (ev) => {
    const b = ev.target.closest('button,a');
    if (!b) {
      if (ev.target.classList.contains('sheet-backdrop')) fecha();
      else if (tela === 'mundo-menu' || tela === 'mundo-escola')
        if (!ev.target.closest('.pop,.city-menu')) vai('mundo');
      return;
    }
    const txt = (b.innerText || '').replace(/\s+/g, ' ').trim();
    const n = b.getAttribute('aria-label') || txt;
    if (/^Curtir/.test(n)) return b.classList.toggle('on-like');
    if (n === 'Mais opções') {
      if ($('.sheet-backdrop', vista)) return fecha();
      const c = document.createElement('div');
      c.innerHTML = MAIS;
      const s = c.firstElementChild;
      monta(s);
      return vista.append(s);
    }
    if (n === 'Fechar') return $('.sheet-backdrop', vista) ? fecha() : vai('mundo');
    if (n === 'Voltar') {
      tela = volta.pop() ?? 'inicio';
      return desenha();
    }
    if (n === 'Menu da cidade') return vai(tela === 'mundo-menu' ? 'mundo' : 'mundo-menu');
    const d = DE.find(([r]) => r.test(n) || r.test(txt));
    if (d) return d[1] === tela ? fecha() : vai(d[1]);
    diz('Esta parte continua igual no jogo, só não abre nesta prova.');
  });
  $('#zant').onclick = () => estilo(at - 1);
  $('#zprox').onclick = () => estilo(at + 1);
  $('#zver').onclick = () => $('#ztodos').classList.add('on');
  $('#zhoje').onclick = () => {
    const topo = $('#zrola').scrollTop;
    hoje = !hoje;
    desenha(topo);
  };
  $('#zbom').onclick = () => {
    if (!bons.delete(at)) bons.add(at);
    try {
      localStorage.setItem('estilos-11-20', JSON.stringify([...bons]));
    } catch {
      /* sem memória no aparelho */
    }
    hoje = false;
    desenha($('#zrola').scrollTop);
  };
  todos('#ztodos .g button').forEach(
    (b, i) =>
      (b.onclick = () => {
        estilo(i);
        $('#ztodos').classList.remove('on');
      }),
  );
  const cabe = () => {
    const z = Math.min(innerWidth / 390, 1.6, innerHeight / 560);
    document.documentElement.style.setProperty('--z', z);
    document.documentElement.style.setProperty('--h', `${innerHeight / z}px`);
  };
  addEventListener('resize', cabe);
  cabe();
  window.zz = { vai, estilo, telas: Object.keys(T) };
  desenha();
  $('#ztodos').classList.add('on');
};
const dados = JSON.stringify({
  BASE,
  T,
  MAIS: mais,
  SVG: svgs,
  IMG,
  SP,
  ICO,
  FOLHA: { w: folha.w, h: folha.h },
  L: VESTES.map(({ id, n, ideia, icones, cena, heroi }) => ({ id, n, ideia, icones, cena, heroi })),
}).replaceAll('</', '<\\/');
const seta = (id, l, n, lado) =>
  `<button type="button" id="${id}" class="s" style="${lado}:0" aria-label="${n}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.500"><path d="${l}"/></svg></button>`;
fs.writeFileSync(
  saida,
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dez estilos nas telas do jogo</title><meta name="claude:search" content="As telas atuais de um jogo de celular em português vestidas em dez estilos low poly, com os mesmos botões, para tocar, comparar com a versão de hoje e escolher."><style>${fonte.join('').replaceAll('ARCH', arch)}</style><style>${app}</style><style>:root{${vars.map(([n, f]) => `--${n}:url(${dado(f)})`).join(';')}}${css}${VESTES.map(escopo).join('\n')}</style></head><body><main id="zz"><div id="zbar">${seta('zant', 'M15 5L8 12L15 19', 'Estilo anterior', 'left')}<div class="n"></div>${seta('zprox', 'M9 5L16 12L9 19', 'Próximo estilo', 'right')}<p class="i"></p><div class="f"><button type="button" id="zver">Ver os 10</button><button type="button" id="zhoje"></button><button type="button" id="zbom"></button></div></div><div id="zvista"></div><div id="zdiz" role="status"></div><div id="ztodos"><h1>Dez estilos nas telas do jogo</h1><p></p><div class="g">${VESTES.map((e, i) => `<button type="button"><img alt="" ${minis ? `src="${dado(`${minis}/m${i + BASE}.webp`)}"` : ''}><b>${i + BASE}. ${e.n}</b></button>`).join('')}</div></div></main><script>Object.assign(window,${dados});(${codigo})()</script></body></html>`,
);
