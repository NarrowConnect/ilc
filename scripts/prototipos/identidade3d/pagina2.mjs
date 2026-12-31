/* global process, Buffer, window, document, setTimeout, clearTimeout, innerWidth, innerHeight, addEventListener */
// Página dos estilos nas telas reais do jogo (doc 64): por padrão, os três que o dono escolheu (11, 12 e 19).
// [ESTILOS=aberta,noite,...] node pagina2.mjs <cenas> <imagens prontas> <telas capturadas> <fontes> <saída>
import fs from 'node:fs';
import path from 'node:path';
import { VESTES as TODAS } from './vestes.mjs';

const [cenas, prontas, telas, fontes, saida] = process.argv.slice(2);
const quais = (process.env.ESTILOS ?? 'aberta,noite,caminho').split(',');
const VESTES = TODAS.map((e, i) => ({ ...e, num: i + 11 })).filter((e) => quais.includes(e.id));
const dado = (f, m = 'image/webp') =>
  `data:${m};base64,${Buffer.from(fs.readFileSync(f)).toString('base64')}`;

// ── Telas: o HTML que o jogo desenhou, com as fotos trocadas por uma chave ──
const GRUPOS = [
  [
    'Entrada e Início',
    {
      entrar: 'Entrar no jogo',
      inicio: 'Início',
      plano: 'Plano do dia',
      criar: 'Criar publicação',
      comentarios: 'Comentários',
      avisos: 'Avisos',
    },
  ],
  [
    'Cidade',
    {
      mundo: 'Mundo',
      'mundo-menu': 'Menu da cidade',
      'mundo-escola': 'Tocar num prédio',
      'mundo-terreno': 'Meu terreno',
      bairro: 'Nosso bairro',
      obra: 'Obra do bairro',
      chamados: 'Chamados',
      porto: 'Porto',
      aeroporto: 'Aeroporto',
      recursos: 'Recursos do dia',
      enfeites: 'Enfeites',
    },
  ],
  [
    'Minha empresa',
    {
      'emp-producao': 'Produção',
      'emp-mercado': 'Mercado',
      'emp-equipe': 'Equipe',
      'emp-dinheiro': 'Dinheiro',
      'emp-contas': 'Contas',
    },
  ],
  [
    'Jogos',
    {
      jogos: 'Jogos',
      'j-quiz': 'Quiz Diário',
      'j-quiz-jogo': 'Quiz Diário, partida',
      'j-despacho': 'Despacho',
      'j-despacho-jogo': 'Despacho, partida',
      'j-memoria': 'Memória',
      'j-memoria-jogo': 'Memória, partida',
      'j-obras': 'Mestre de Obras',
      'j-obras-jogo': 'Mestre de Obras, partida',
      'j-feira': 'Feira, mapa de fases',
      'j-feira-jogo': 'Feira, partida',
      infiltrados: 'Infiltrados',
      copa: 'Copa de Inteligência',
    },
  ],
  [
    'Conflito',
    {
      conflito: 'Mapa do Conflito',
      'con-servicos': 'Serviços',
      'con-evolucao': 'Evolução',
      'con-comando': 'Comando',
      'con-nacoes': 'Nações',
    },
  ],
  [
    'Governo',
    {
      governo: 'Orçamento',
      'gov-constituicao': 'Constituição',
      'gov-eventos': 'Eventos',
      'gov-ciencia': 'Ciência',
      'gov-votacao': 'Votação',
      'gov-despesas': 'Despesas',
      projetos: 'Projetos nacionais',
      justica: 'Justiça cívica',
    },
  ],
  [
    'Cidadão',
    {
      cidadao: 'Cidadão',
      publico: 'Perfil público',
      perfil: 'Meu perfil e ajustes',
      carteira: 'Carteira',
      carreiras: 'Carreiras',
      'car-missoes': 'Missões da carreira',
      'car-ler': 'Biblioteca',
      'car-arvore': 'Habilidades',
      medalhas: 'Medalhas',
      esquadrao: 'Esquadrão',
    },
  ],
];
const NOMES = GRUPOS.flatMap(([, t]) => Object.keys(t));
const svgs = [];
const soltas = [];
/** Janela em tela cheia: o que está por baixo não aparece e só pesaria. */
const recorta = (h) => {
  const jogo = h.indexOf('<div class="arc ');
  if (jogo > 0) return h.slice(jogo);
  const cheia = h.indexOf('<div class="world-page');
  return cheia > 0 ? h.slice(cheia, h.indexOf('<nav class="bottom-nav"', cheia)) : h;
};
const enxuga = (h) =>
  recorta(h)
    .replace(/<svg[\s\S]*?<\/svg>/g, (s) => {
      const i = svgs.indexOf(s);
      return `<x-i n="${i < 0 ? svgs.push(s) - 1 : i}"></x-i>`;
    })
    .replace(/src="\/src\/art\/([\w/-]+)\.webp"/g, (_, n) => `data-a="${n.replaceAll('/', '_')}"`)
    .replaceAll('src="/logo.png"', 'data-a="logo"')
    .replace(/src="\/emblemas\/([\w-]+)\.webp"/g, 'data-a="emblema_$1"')
    .replace(/src="(data:image[^"]+)"/g, (_, d) => {
      const i = soltas.indexOf(d);
      return `data-a="solta${i < 0 ? soltas.push(d) - 1 : i}"`;
    })
    .replaceAll('loading="lazy"', '')
    .replace(/ (href|download)="[^"]*"/g, '')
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
  swords: 'escudo',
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

// As partes que o jogo só baixa quando abre um jogo ou o porto.
const web = path.join(import.meta.dirname, '../../../apps/web/src');
const app = [`${telas}/todo.css`, `${web}/screens/Port.css`, `${web}/arcade/arcade.css`]
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n')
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
#zvista{--mapa:var(--m_mundo-dia);--conflito:var(--m_conflito);position:absolute;left:0;top:100px;width:390px;height:calc(var(--h) - 100px);overflow:hidden;transform:translateZ(0);color:var(--text);background:var(--bg);font-family:var(--font-body)}
#zrola{position:absolute;inset:0;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain}#zrola::-webkit-scrollbar{display:none}
#zrola>.r{position:relative;min-height:100%;z-index:1}#zrola .world{position:fixed;inset:0;height:auto}#zvista .bottom-nav svg{display:block}
#zvista .ig-post{content-visibility:visible}#zvista .topbar.overlay{position:fixed;left:0;right:0}#zvista .war-dock{right:12px}
.cv{position:absolute;inset:0;background:var(--mapa) 50% 0/390px auto no-repeat}.k-conflito .cv{background-image:var(--conflito)}.k-j-obras-jogo .cv{background-image:var(--m_j-obras)}
#zrola .world-page{position:relative;inset:auto;min-height:calc(var(--h) - 100px);height:auto;overflow:visible;animation:none}#zvista[class^=sk] .world-page:not(.mg){background:none}#zvista .card.list:empty{display:none}#zvista[class^=sk] .sheet-top{background:none}#zvista .arc{position:absolute;inset:0;height:100%}#zvista .welcome{min-height:calc(var(--h) - 100px)}
.fundo{position:absolute;inset:0;pointer-events:none}.cen{position:absolute;left:0;top:0;width:390px;overflow:hidden;pointer-events:none;background-repeat:no-repeat;background-size:390px auto}.cen:after{content:'';position:absolute;inset:0}
.cen.fixa{position:absolute;inset:0;height:auto!important}
.sp{display:block;flex:none;background-image:var(--folha);background-repeat:no-repeat}
#zvista .bottom-nav .nav-ico{height:30px;align-items:center;justify-content:center;transition:transform .16s cubic-bezier(.3,1.6,.5,1)}
#zvista button{-webkit-tap-highlight-color:transparent;touch-action:manipulation}#zvista :is(.plan-area,.game-tile,.btn,.next-step>button,.doors button){transition:transform .13s cubic-bezier(.3,1.5,.5,1)}
#zvista :is(h1,h2,h3,.title,.t,.pop-title,.sheet-title){font-family:var(--font-title)}#zvista:not([class^=' ']) :is(.trail,.week) i:not(.on){background:var(--line)}#zvista .on-like svg{fill:#e8375a;color:#e8375a}
#zbar{position:absolute;inset:0 0 auto;height:100px;background:#10151f;color:#fff;z-index:5}#zbar button,#ztodos button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;touch-action:manipulation}
#zbar .e{position:absolute;left:8px;right:8px;top:6px;display:flex;gap:5px}#zbar .e button{flex:1.250;height:46px;border-radius:10px;background:#28344a;font-size:12.500px;font-weight:650;line-height:1.15}#zbar .e button:last-child{flex:.8}#zbar .e b{display:block;font-size:14px}#zbar .e .on{background:#ffd45c;color:#2b2200}
#zbar .s{position:absolute;top:53px;width:48px;height:46px;display:grid;place-items:center}#zlista{position:absolute;left:48px;right:48px;top:54px;height:46px;text-align:center;font-size:15px!important;font-weight:650!important}#zlista small{display:block;font-size:12.500px;font-weight:500;color:#c6cfdd}
#ztodos{position:absolute;inset:100px 0 0;background:#10151f;color:#fff;z-index:9;overflow-y:auto;padding:8px 16px 40px;visibility:hidden}#ztodos.on{visibility:visible}#ztodos h2{font-size:16px;margin:18px 0 8px}
#ztodos div{display:grid;grid-template-columns:1fr 1fr;gap:8px}#ztodos button{min-height:48px;padding:6px 12px;border-radius:10px;background:#28344a;font-size:14.500px;font-weight:600;text-align:left;line-height:1.2}#ztodos .on{background:#ffd45c;color:#2b2200}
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
  ...[...new Set(VESTES.map((e) => !e.vistas && e.cena?.[0]).filter(Boolean))].map((n) => [
    n,
    `${cenas}/${n}.webp`,
  ]),
  ...VESTES.filter((e) => e.vistas).flatMap((e) =>
    fs
      .readdirSync(cenas)
      .filter((f) => f.startsWith(`c_${e.vistas}_`) && f.endsWith('.webp'))
      .map((f) => [f.slice(0, -5), `${cenas}/${f}`]),
  ),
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
    .map((f) => [f.slice(2, -5), dado(`${prontas}/${f}`)])
    .concat(soltas.map((d, i) => [`solta${i}`, d])),
);

const codigo = () => {
  const { L, T, MAIS, SVG, IMG, SP, ICO, FOLHA, NOMES } = window;
  const $ = (q, r = document) => r.querySelector(q);
  const todos = (q, r = document) => [...r.querySelectorAll(q)];
  const vista = $('#zvista');
  const ORDEM = Object.keys(T);
  let at = 0;
  let hoje = false;
  let tela = 'inicio';
  let volta = [];
  let relogio;
  const diz = (t) => {
    $('#zdiz').textContent = t;
    $('#zdiz').classList.add('on');
    clearTimeout(relogio);
    relogio = setTimeout(() => $('#zdiz').classList.remove('on'), 2200);
  };
  const figura = (n, alto) => {
    const f = SP[n];
    if (!f) {
      const s = document.createElement('img');
      s.alt = '';
      s.src = IMG[n];
      s.style.cssText = `height:${alto}px;display:block`;
      return s;
    }
    const k = Math.min(alto / f.h, (alto * 1.25) / f.w);
    const i = document.createElement('i');
    i.className = 'sp';
    i.style.cssText = `width:${f.w * k}px;height:${f.h * k}px;background-size:${FOLHA.w * k}px ${FOLHA.h * k}px;background-position:-${f.x * k}px -${f.y * k}px`;
    return i;
  };
  const escala = () => +document.documentElement.style.getPropertyValue('--z') || 1;
  const ABAS = ['inicio', 'jogos', 'governo', 'cidadao'];
  /** Qual paisagem cada tela mostra, e em que parada da estrada ela fica no estilo 19. */
  const AREAS = [
    [/^(emp|porto|aeroporto|recursos)/, 'empresa', 880],
    [/^(j-|jogos|copa|infiltrados)/, 'jogos', 1040],
    [/^con/, 'conflito', 550],
    [/^(gov|projetos|justica)/, 'governo', 385],
    [/^(mundo|bairro|obra|chamados|enfeites)/, 'cidade', 715],
    [/^(cidadao|publico|perfil|carteira|carreiras|car-|medalhas|esquadrao)/, 'cidadao', 225],
    [/./, 'casa', 1200],
  ];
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
    let alto = 0;
    if (!hoje && !mapa) {
      const f = document.createElement('div');
      f.className = 'fundo';
      vista.append(f);
      const jogando = $('.mg,.arc,.welcome,.page>.art:first-child', r);
      if (e.cena && !jogando) {
        const [, area, parada] = AREAS.find(([q]) => q.test(tela));
        const aba = ABAS.includes(tela);
        const [n, h, y, fixa] = e.vistas
          ? [`c_${e.vistas}_${area}`, aba ? 196 : 164, aba ? -6 : -36]
          : e.id === 'caminho'
            ? ['c_jornada_casa', aba ? 210 : 172, (aba ? 134 : 124) - parada]
            : e.cena;
        const c = document.createElement('div');
        c.className = `cen${fixa ? ' fixa' : ''}`;
        c.style.cssText = `height:${h}px;background-image:var(--${n});background-position:0 ${y}px`;
        if (e.heroi && ['inicio', 'jogos', 'cidadao'].includes(tela)) {
          const p = document.createElement('img');
          p.className = 'heroi';
          p.alt = '';
          p.src = IMG.heroi;
          c.append(p);
        }
        (fixa ? vista : rola).append(c);
        // Peça com fundo próprio sobe um pouco na paisagem; texto solto começa depois dela.
        const sobe = $('.page', r)?.firstElementChild?.matches(
          '.card,.tabs,.next-step,.person,p,div:has(>.title)',
        );
        alto = fixa || tela === 'inicio' ? 0 : h + (sobe && e.id !== 'noite' ? -14 : 8);
      }
    }
    rola.append(r);
    vista.append(rola);
    // O conteúdo começa logo abaixo da paisagem e rola junto com ela.
    const pag = $('.page', r);
    if (alto && pag)
      pag.style.paddingTop = `${Math.max(4, alto - pag.getBoundingClientRect().top / escala() + 100)}px`;
    rola.addEventListener('scroll', () => vista.classList.toggle('rolou', rola.scrollTop > 24), {
      passive: true,
    });
    rola.scrollTop = topo;
    // O mapa de fases abre na fase da vez, como no jogo.
    const vez = $('.fm-node.now', r);
    if (vez && !topo) vez.scrollIntoView({ block: 'center' });
    todos('[role=tab][aria-selected=true]', r).forEach((t) => (t.parentNode.scrollLeft = t.offsetLeft - 120));
    todos('#zbar .e button').forEach((x, i) => x.classList.toggle('on', hoje ? i === L.length : i === at));
    const i = ORDEM.indexOf(tela);
    $('#zlista').innerHTML = `${NOMES[tela]}<small>Tela ${i + 1} de ${ORDEM.length}. Ver a lista</small>`;
    todos('#ztodos button').forEach((x) => x.classList.toggle('on', x.dataset.t === tela));
  };
  const vai = (t) => {
    if (t !== tela) volta.push(tela);
    tela = t;
    desenha();
  };
  const estilo = (i) => {
    const topo = $('#zrola')?.scrollTop ?? 0;
    hoje = i === L.length;
    if (!hoje) at = i;
    desenha(topo);
  };
  const sai = () => {
    tela = volta.pop() ?? 'inicio';
    desenha();
  };
  /** A janela do Mais sai de cima; a que veio com a tela volta para a anterior. */
  const fecha = () => {
    const s = $('#zvista>.sheet-backdrop');
    if (s) s.remove();
    else sai();
  };
  const DE = [
    [/^Início$/, 'inicio'],
    [/^Mundo$/, 'mundo'],
    [/^Conflito$/, 'conflito'],
    [/^Governo$/, 'governo'],
    [/^Cidadão$/, 'cidadao'],
    [/^Primeiros passos/, 'plano'],
    [/^Plano do dia/, 'plano'],
    [/^(Ir|Estudar|Jogar|Jogos|Responda a um quiz|Jogue num prédio)$/, 'jogos'],
    [/^Despacho de Processos/, 'j-despacho'],
    [/^Memória dos Emblemas/, 'j-memoria'],
    [/^Mestre de Obras/, 'j-obras'],
    [/^Feira Nacional/, 'j-feira'],
    [/^Fase 1,/, 'j-feira-jogo'],
    [/^Infiltrados/, 'infiltrados'],
    [/^Copa/, 'copa'],
    [/^Projetos nacionais/, 'projetos'],
    [/^(Meu esquadrão|Esquadrão)/, 'esquadrao'],
    [/^(Justiça|Conduta \(ILC\)|Fiscal \(ICF\))/, 'justica'],
    [/^(Meu perfil|Perfil|Configurações|Ajustes|Editar perfil)/, 'perfil'],
    [/^Ver meu perfil público/, 'publico'],
    [/^(Recursos do dia|Comprar recursos do dia)/, 'recursos'],
    [/^Porto/, 'porto'],
    [/^Aeroporto/, 'aeroporto'],
    [/^(Enfeites|Enfeitar)/, 'enfeites'],
    [/^Criar$/, 'criar'],
    [/^(Comentários: [1-9]|Ver \d+ coment)/, 'comentarios'],
    [/^Avisos$/, 'avisos'],
    [/^Sair$/, 'entrar'],
    [/^(Serviços|Servir)$/, 'con-servicos'],
    [/^Evolução$/, 'con-evolucao'],
    [/^Comando$/, 'con-comando'],
    [/^Nações$/, 'con-nacoes'],
    [/^(Produzir|Produção|Sítio Aurora|Minha empresa|Empresa)/, 'emp-producao'],
    [/^Mercado$/, 'emp-mercado'],
    [/^Equipe$/, 'emp-equipe'],
    [/^Dinheiro$/, 'emp-dinheiro'],
    [/^Contas$/, 'emp-contas'],
    [/^Missões do dia/, 'car-missoes'],
    [/^Biblioteca/, 'car-ler'],
    [/^Habilidades/, 'car-arvore'],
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
    [/^(Meu terreno|Comece a sua casa|Escolha o seu lote)$/, 'mundo-terreno'],
    [/^Ver no mapa/, 'mundo'],
    [/^Conviver$/, 'inicio'],
  ];
  vista.addEventListener('click', (ev) => {
    const b = ev.target.closest('button,a');
    if (!b) {
      if (ev.target.classList.contains('sheet-backdrop')) fecha();
      else if (tela === 'mundo-menu' || tela === 'mundo-escola')
        if (!ev.target.closest('.pop,.city-menu')) vai('mundo');
      return;
    }
    // Links e formulários copiados do jogo não podem sair desta página.
    ev.preventDefault();
    const txt = (b.innerText || '').replace(/\s+/g, ' ').trim();
    const n = b.getAttribute('aria-label') || txt;
    if (/^Curtir/.test(n)) return b.classList.toggle('on-like');
    if (n === 'Mais opções') {
      if ($('#zvista>.sheet-backdrop')) return fecha();
      const c = document.createElement('div');
      c.innerHTML = MAIS;
      const s = c.firstElementChild;
      monta(s);
      return vista.append(s);
    }
    if (n === 'Fechar') return /^mundo-(menu|escola)$/.test(tela) ? vai('mundo') : fecha();
    if (/^(Voltar|Pausar|Sair do jogo)/.test(n)) return sai();
    if (tela === 'entrar') return vai('inicio');
    if (n === 'Jogar' && tela === 'jogos') return vai('j-quiz');
    if (n === 'Começar' && T[`${tela}-jogo`]) return vai(`${tela}-jogo`);
    if (b.classList.contains('mg-opt')) {
      todos('.mg-opt', vista).forEach((x) => x.classList.toggle('on', x === b));
      return;
    }
    if (b.matches('[role=switch],.switch'))
      return b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true');
    if (n.startsWith('Menu da cidade')) return vai(tela === 'mundo-menu' ? 'mundo' : 'mundo-menu');
    const d = DE.find(([r]) => r.test(n) || r.test(txt));
    if (d && d[1] !== tela) return vai(d[1]);
    if (d) return $('#zvista>.sheet-backdrop')?.remove();
    diz('Este botão existe no jogo, só não abre nesta prova.');
  });
  const lista = $('#ztodos');
  const anda = (d) => {
    lista.classList.remove('on');
    vai(ORDEM[(ORDEM.indexOf(tela) + d + ORDEM.length) % ORDEM.length]);
  };
  $('#zant').onclick = () => anda(-1);
  $('#zprox').onclick = () => anda(1);
  $('#zlista').onclick = () => lista.classList.toggle('on');
  todos('#zbar .e button').forEach((x, i) => {
    x.onclick = () => {
      lista.classList.remove('on');
      estilo(i);
    };
  });
  todos('#ztodos button').forEach((x) => {
    x.onclick = () => {
      lista.classList.remove('on');
      vai(x.dataset.t);
    };
  });
  const cabe = () => {
    const z = Math.min(innerWidth / 390, 1.6, innerHeight / 560);
    document.documentElement.style.setProperty('--z', z);
    document.documentElement.style.setProperty('--h', `${innerHeight / z}px`);
  };
  addEventListener('resize', cabe);
  cabe();
  window.zz = { vai, estilo, telas: Object.keys(T) };
  tela = 'inicio';
  desenha();
  diz('Troque o estilo nos botões do alto.');
};
const dados = JSON.stringify({
  NOMES: Object.assign({}, ...GRUPOS.map((g) => g[1])),
  T,
  MAIS: mais,
  SVG: svgs,
  IMG,
  SP,
  ICO,
  FOLHA: { w: folha.w, h: folha.h },
  L: VESTES.map(({ id, icones, cena, heroi, vistas }) => ({ id, icones, cena, heroi, vistas })),
}).replaceAll('</', '<\\/');
const seta = (id, l, n, lado) =>
  `<button type="button" id="${id}" class="s" style="${lado}:0" aria-label="${n}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.500"><path d="${l}"/></svg></button>`;
fs.writeFileSync(
  saida,
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>O jogo nos estilos 11, 12 e 19</title><meta name="claude:search" content="As telas atuais de um jogo de celular em português vestidas em três estilos low poly, com os mesmos botões, para tocar, comparar com a versão de hoje e validar."><style>${fonte.join('').replaceAll('ARCH', arch)}</style><style>${app}</style><style>:root{${vars.map(([n, f]) => `--${n}:url(${dado(f)})`).join(';')}}${css}${VESTES.map(escopo).join('\n')}</style></head><body><main id="zz"><div id="zbar"><div class="e">${VESTES.map((e) => `<button type="button"><b>${e.num}</b>${e.n}</button>`).join('')}<button type="button"><b>Hoje</b>no jogo</button></div>${seta('zant', 'M15 5L8 12L15 19', 'Tela anterior', 'left')}<button type="button" id="zlista"></button>${seta('zprox', 'M9 5L16 12L9 19', 'Próxima tela', 'right')}</div><div id="zvista"></div><div id="zdiz" role="status"></div><div id="ztodos">${GRUPOS.map(
    ([g, t]) =>
      `<h2>${g}</h2><div>${Object.entries(t)
        .map(([k, n]) => `<button type="button" data-t="${k}">${n}</button>`)
        .join('')}</div>`,
  ).join('')}</div></main><script>Object.assign(window,${dados});(${codigo})()</script></body></html>`,
);
