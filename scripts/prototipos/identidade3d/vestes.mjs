// Estilos 11 a 20 (doc 64), vestidos nas telas reais do jogo: só CSS por cima das classes que o app já usa.
// `mapa` é a luz da cidade em 3D; `cena` é a paisagem no alto das telas; `&` vira a classe do estilo.
import { malha, svg } from './forma.mjs';

const faces = (cores, n, w = 390, h = 844, passo = 96) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg(w, h, malha(w, h, { passo, n, cores })).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}")`;
/** Cores do app inteiro: [fundo, superfície, superfície 2, linha, borda, principal, sobre a principal, texto, texto fraco, peças no mapa, letra, título]. */
const cores = ([bg, s, s2, line, edge, gold, ink, text, muted, over, corpo, titulo]) =>
  `--bg:${bg};--surface:${s};--surface-2:${s2};--line:${line};--edge:${edge};--gold:${gold};--gold-2:${gold};--ink:${ink};--text:${text};--muted:${muted};--over:${over};--font-body:${corpo};--font-title:${titulo};`;
const CLARO = '--ok:#136231;--warn:#8f5600;--danger:#b8302f;--info:#2b6cb8;color-scheme:light;';
/** Fundo escuro com peças claras: dentro de cada peça, o texto volta a ser escuro. */
const CAIXAS =
  ':is(.next-step,.first-steps,.card,.plan-area,.person,.figures,.list,.war-dock,.ig-post,.doors button,.btn-secondary,.stat,.topbar.overlay,.city-top,.world-zoom,.map-tag,.pop,.city-menu,.pill,.chips button,.strip-ring.plus,input,select,.btn:disabled)';
const dentro = (t, m) => `& ${CAIXAS}{--text:${t};--muted:${m};color:${t}}`;
const semRisco = '& .tabs button:after{display:none}';
const A = "'Archivo',sans-serif";

export const VESTES = [
  {
    vistas: 'vista_dia',
    id: 'aberta',
    n: 'Cidade aberta',
    ideia: 'A cidade de dia no alto de cada tela, com botões grandes e redondos.',
    mapa: 'dia',
    cena: ['c_dia_casa', 250, -150],
    icones: 1,
    v: `${cores(['#d9eefc', '#ffffff', '#e6eef6', '#cddbe8', '#8fa6bd', '#1f8038', '#ffffff', '#1d3353', '#4d617c', '#ffffff', A, "'Fredoka',sans-serif"])}${CLARO}`,
    css: `
${semRisco}& .page>.between,& .page>.muted,& .page>.sm{background:#fff;border-radius:22px;padding:12px 16px;margin:0!important}
& .cen:after{background:linear-gradient(#d9eefc00 40%,#d9eefc)}
& .topbar:not(.overlay){margin:10px 12px 14px;padding:4px 8px 4px 16px;min-height:56px;border-radius:28px;background:#fff;box-shadow:0 4px 0 #1d335329}& .topbar.back{padding-left:4px}
& :is(.next-step,.first-steps,.card,.plan-area,.war-dock,.person){border-radius:26px;box-shadow:0 4px 0 #1d33531f}& .person{background:#fff;padding:12px}& .first-steps .next-step{box-shadow:none}
& .btn,& .next-step>button{border-radius:28px}& .btn-primary:not(:disabled),& .next-step>button{box-shadow:0 5px 0 #145a26}& .btn-secondary{box-shadow:0 4px 0 #1d335329;background:#fff}
& .card-gold{background:#1f8038;box-shadow:0 5px 0 #145a26}
& .list,& .figures{background:#fff;border-radius:26px;padding:4px 16px;box-shadow:0 4px 0 #1d33531f}& .figures{padding:14px}
& .ig-post{margin:0;background:#fff;border-radius:26px;overflow:hidden;box-shadow:0 4px 0 #1d33531f}& .title{padding:0}& .page>div:has(>.title){background:#fff;border-radius:26px;padding:14px 16px;box-shadow:0 4px 0 #1d33531f}
& .page>p:first-child{justify-self:start;background:#fff;padding:7px 14px;border-radius:16px}
& :is(.tabs,.ig-tabs){background:#fff;margin:0;padding:5px;border:0;border-radius:27px;gap:2px;box-shadow:0 4px 0 #1d33531f}& :is(.tabs,.ig-tabs) button{padding:0 14px;border-radius:22px;min-height:44px}& .tabs [aria-selected=true],& .ig-tabs .on{background:#1f8038;color:#fff;box-shadow:none}
& .strip-ring.plus{background:#fff;box-shadow:0 4px 0 #1d335329}& .strip-t{background:#fff;padding:1px 7px;border-radius:9px;color:#1d3353}
& .bottom-nav{border:0;border-radius:28px 28px 0 0;background:#fff;box-shadow:0 -4px 0 #1d33531f}& .bottom-nav [aria-current]{color:#1c7a32}& .bottom-nav [aria-current] .nav-ico{transform:translateY(-9px) scale(1.34)}
& .topbar.overlay :is(div:first-child,.iconbtn),& .city-top,& .world-zoom{box-shadow:0 4px 0 #1d335340}& .topbar.overlay .iconbtn,& .city-top,& .world-zoom,& .map-tag{border-radius:24px}
& .cen:after{background:none}& .page>div:has(>.title){margin:0}
& .welcome-box{border-radius:34px 34px 0 0;background:#fff}& .sheet{border-radius:34px 34px 0 0;background:#fff}& .modal-full .modal-head{background:#fff;border-radius:0 0 28px 28px;box-shadow:0 4px 0 #1d33531f}
& .icon-tabs{margin:0;padding:5px;border:0;border-radius:27px;background:#fff;box-shadow:0 4px 0 #1d33531f}& .icon-tabs button{border-radius:22px;min-height:44px}& .icon-tabs [aria-selected=true]{background:#1f8038;color:#fff;box-shadow:none}
& .input,& select{border:2px solid #b9cbdc;border-radius:22px;background:#fff}& .stat,& .chips button,& .pill{border-radius:16px}& .figures{border-radius:26px}
& .progress,& .mg-bar{height:12px;border-radius:8px;background:#cfe0ee}& .progress span,& .mg-bar>div{border-radius:8px;box-shadow:inset 0 4px #ffffff4d}& .trail i,& .week i{height:12px;border-radius:7px}
& .mg-levels button{border-radius:24px;background:#fff;box-shadow:0 4px 0 #1d33531f}& .mg-levels button:disabled{opacity:1;background:#c9dfef;box-shadow:none}& .mg-levels [aria-pressed=true]{background:#1f8038;color:#fff;box-shadow:0 5px 0 #145a26}
& .mg-rules{list-style:none;padding:0;display:grid;gap:8px}& .mg-rules li{background:#fff;border-radius:20px;padding:10px 16px}
& .mg-opt{border-radius:28px;background:#fff;box-shadow:0 5px 0 #1d335329;padding:10px 14px}& .mg-opt.on{background:#1f8038;color:#fff;box-shadow:0 5px 0 #145a26}& .mg-letter{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#d9eefc;color:#1d3353;opacity:1}
& .mg-paper{border-radius:26px;background:#fff;box-shadow:0 5px 0 #1d335329}& .mg-paper .rule{border-radius:18px;background:#e3f3dc}& .mg-deck i{border:6px solid #fff;border-radius:24px;background:#3b8fd6;color:#fff;box-shadow:0 4px 0 #1d335340}
& .arc-chip,& .arc-pause,& .arc-tip,& .fe-order{background:#fff!important;color:#1d3353!important;border-radius:24px!important;box-shadow:0 4px 0 #1d335340}
& :is(.skill-ico,.medal-ico){background:#fff;box-shadow:0 4px 0 #1d335329}& .skill-ico{border-radius:24px}& .medal.on .medal-ico{background:#ffcf3f;box-shadow:0 4px 0 #c08a00}& .medal.on svg{color:#4a3300}
& .pop{border-radius:26px}& .pop-action{border-radius:24px}& .tiles .tile{border-radius:20px}& .toggle[aria-checked=true]{background:#1f8038}
& .toggle:not([aria-checked=true]){background:#93a5b8}& .toggle:after{background:#fff}& .welcome-hymn{background:none}& .welcome-hymn .iconbtn{background:#fff;color:var(--text);border-radius:22px}
& :is(.fe-order,.fe-stars,.fe-helps button){background:#fff!important;color:var(--text)!important;border-radius:22px!important;box-shadow:0 4px 0 #1d335340}& :is(.fe-order,.fe-stars) i{background:var(--line)!important}& .fe-stars svg{color:var(--edge);fill:#fff}& .card .mg-rules li{background:none}& .card .mg-rules{list-style:disc;padding-left:18px}& .card .mg-rules li{padding:0}`,
  },
  {
    vistas: 'vista_noite',
    id: 'noite',
    limpo: 1,
    n: 'Noite acesa',
    ideia: 'A cidade à noite, com janelas acesas. A luz amarela mostra onde tocar.',
    mapa: 'noite',
    cena: ['c_noite_casa', 300, -140],
    icones: 1,
    v: `${cores(['#0f1440', '#1b2259', '#2a3377', '#313b84', '#6f7bcb', '#ffc94d', '#1a1a3d', '#ffffff', '#bcc5f7', '#141a4af2', A, "'Sora',sans-serif"])}--warn:#ffc94d;`,
    css: `
& .cen:after{background:linear-gradient(#0f1440aa,#0f144099 60%,#0f1440)}
& :is(.next-step,.first-steps,.card,.plan-area,.war-dock){border-radius:20px;background:#1b2259e6}& .first-steps .next-step{background:none}
& .next-step>button,& .btn-primary:not(:disabled){box-shadow:0 0 26px #ffc94d88}& .btn,& .next-step>button{border-radius:18px}
& .card-gold{background:#ffc94d;box-shadow:0 0 34px #ffc94d55}& .plan-area:not(.done,.locked){box-shadow:0 0 0 2px #ffc94d,0 0 22px #ffc94d44}& .plan-area img{filter:brightness(.72) saturate(1.1) hue-rotate(12deg)}& .plan-area.done img{filter:brightness(1)}
& .trail .on,& .week .on,& .progress span{background:#ffc94d;box-shadow:0 0 12px #ffc94d}& .progress{overflow:visible}
& :is(.tabs,.ig-tabs){border-color:#313b84}& .tabs [aria-selected=true],& .ig-tabs .on{color:#ffc94d;text-shadow:0 0 18px #ffc94d99}
& .bottom-nav{background:#0a0e30;border-color:#232c6d}& .bottom-nav button:not([aria-current]) :is(.sp,img){filter:brightness(.62) saturate(.8)}& .bottom-nav [aria-current]{color:#ffc94d}& .bottom-nav [aria-current] .nav-ico{filter:drop-shadow(0 0 12px #ffc94d)}
& .map-tag{background:#ffc94d;color:#1a1a3d;box-shadow:0 0 22px #ffc94d99}& .strip-ring.plus{background:#2a3377}& .town-pic img,& .frame img,& .thumb{filter:brightness(.88)}
& .cen:after{background:linear-gradient(#0f144000 78%,#0f1440)}
& .welcome-art,& .page>.art,& .card>.art,& .port-pic img,& .art.bleed{filter:brightness(.8) saturate(1.05)}& .welcome-box{background:#0f1440;box-shadow:0 -30px 60px #0f1440}& .sheet{background:#1b2259;border-radius:24px 24px 0 0;box-shadow:0 -2px 0 #ffc94d}
& .icon-tabs{border-color:#313b84}& .icon-tabs [aria-selected=true]{color:#ffc94d;text-shadow:0 0 18px #ffc94d99}
& .input,& select{border:1.500px solid #6f7bcb;border-radius:18px;background:#141a4a}& .stat,& .pill:not(.pill-gold){background:#2a3377}& .chips [aria-selected=true],& .chips .on{background:#ffc94d;color:#1a1a3d}
& .mg-bar{overflow:visible}& .mg-bar>div{border-radius:9px;background:#ffc94d;box-shadow:0 0 14px #ffc94d}
& .mg-levels button{background:#1b2259;border-radius:18px}& .mg-levels button:disabled{opacity:1;background:#151b4d}& .mg-levels [aria-pressed=true]{background:#ffc94d;color:#1a1a3d;box-shadow:0 0 26px #ffc94d88}
& .mg-rules{list-style:none;padding:0;display:grid;gap:12px}& .mg-rules li{position:relative;padding-left:24px}& .mg-rules li:before{content:'';position:absolute;left:4px;top:7px;width:9px;height:9px;border-radius:2px;background:#ffc94d;box-shadow:0 0 12px #ffc94d}
& .mg-opt{background:#1b2259;border-radius:18px;box-shadow:inset 0 0 0 1.500px #313b84}& .mg-opt.on{background:#2a3377;color:#fff;box-shadow:inset 0 0 0 2.500px #ffc94d,0 0 26px #ffc94d66}& .mg-letter{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:#0f1440;color:#ffc94d;opacity:1}
& .mg-paper{background:#fff3cf;border-radius:18px;box-shadow:0 0 60px #ffc94d59}& .mg-paper .rule{background:#f6dfa0}& .mg-deck i{border:2px solid #6f7bcb;background:#1b2259;color:#ffc94d;text-shadow:0 0 18px #ffc94d;border-radius:18px}
& .arc .cv{filter:brightness(.55) saturate(1.1) hue-rotate(14deg)}& .arc-feira{background:linear-gradient(#1b2259,#0f1440)!important}& .fe-stall{box-shadow:0 0 60px #ffc94d66}& .arc-chip,& .arc-pause,& .arc-tip{background:#141a4af2;border:1.500px solid #6f7bcb;border-radius:18px}& .arc-chip b{color:#ffc94d}
& .skill-ico,& .medal-ico{background:#1b2259;box-shadow:inset 0 0 0 1.500px #313b84}& .medal.on .medal-ico{background:#ffc94d;box-shadow:0 0 28px #ffc94d99}
& .toggle[aria-checked=true]{box-shadow:0 0 18px #ffc94d88}& .tiles .tile{border-radius:16px;background:#2a3377}& .person,& .figures{border-radius:20px;background:#1b2259e6;padding:12px 14px}& .pop,& .city-menu{border-radius:20px;box-shadow:0 0 0 1.500px #6f7bcb,0 0 40px #0a0e30}& .topbar.back:not(.overlay){background:linear-gradient(#0b0f33 45%,#0b0f3300)}&.rolou .topbar:not(.overlay){background:#0b0f33}& :is(.fe-order,.fe-stars,.fe-helps button){background:#141a4af2;border-radius:18px}`,
  },
  {
    id: 'horizonte',
    limpo: 1,
    n: 'Horizonte',
    ideia: 'Paisagem de fim de tarde na tela inteira, letras grandes e quase nenhuma caixa.',
    mapa: 'tarde',
    cena: ['c_tarde_casa', 844, 0, 1],
    v: `${cores(['#5b2658', '#ffffff1f', '#ffffff2e', '#ffffff40', '#ffffff80', '#ffffff', '#6d2150', '#ffffff', '#ffdcea', '#51204ff2', "'Urbanist',sans-serif", "'Urbanist',sans-serif"])}--warn:#ffd08a;--ok:#c8f5b8;`,
    css: `
& :is(.pop,.city-menu,.war-dock){background:#51204f}
& .cen:after{background:linear-gradient(#3d2468aa,#5b2658cc 32%,#5b2658f2 70%)}
& .t{font-size:34px!important;font-weight:800;letter-spacing:-.02em}& .topbar.back .t,& .topbar.overlay .t{font-size:24px!important}& .title{font-size:40px;font-weight:800;line-height:1}& .sec{font-size:23px}
& .first-steps,& .next-step{background:none;padding-left:0;padding-right:0;border-radius:0}& .first-steps{border-bottom:1.500px solid #ffffff40}& .next-step b{font-size:22px;font-weight:800}& .next-step small{font-size:15px}
& .btn,& .next-step>button{border-radius:30px}& .btn-secondary{background:none;box-shadow:inset 0 0 0 2px #ffffff99}& .next-step>button{min-width:62px}
& .card{background:none;padding:0;border-top:1.500px solid #ffffff40;border-radius:0;padding-top:16px}& .card-gold{border:0;padding:0;background:none;color:#fff}& .card-gold .mid{font-size:54px!important;font-weight:800}
& .plan-area{background:none;border-radius:0;overflow:visible}& .plan-area img{border-radius:38px;height:88px!important}& .plan-area>span{padding:0 4px;font-size:19px;font-weight:800}
& .tabs [aria-selected=true],& .ig-tabs .on{font-size:19px;font-weight:800}& :is(.tabs,.ig-tabs){border:0}& .ig-text{font-size:20px;line-height:1.35;font-weight:600}
& .game-pic,& .game-pic img,& .town-pic,& .frame{border-radius:30px}& .doors button{background:none;padding-left:0}& .doors .thumb{border-radius:50%}
& .bottom-nav{background:#4a1c49;border:0}& .topbar.clean .t{font-size:26px!important}& .bottom-nav .nav-ico{display:none!important}& .bottom-nav button{font-size:14.500px;font-weight:700;color:#f6cfe1}& .bottom-nav [aria-current]{color:#fff;box-shadow:inset 0 -4px #ffd08a}
& .world .next-step{padding:10px}& .map-tag,& .city-top,& .topbar.overlay :is(div:first-child,.iconbtn){border-radius:22px}& .map-tag{background:#fff;color:#6d2150}`,
  },
  {
    id: 'vitrine',
    n: 'Vitrine',
    ideia: 'Fundo pastel que muda de cor em cada tela, muito espaço e a imagem 3D em destaque.',
    mapa: 'pastel',
    icones: 1,
    v: `${cores(['#ffe3d3', '#ffffffb8', '#2e2a4a14', '#2e2a4a1f', '#2e2a4a70', '#2e2a4a', '#ffffff', '#2e2a4a', '#4d4869', '#ffffff', "'Urbanist',sans-serif", "'Urbanist',sans-serif"])}${CLARO}`,
    css: `
&[data-tela=plano],&[data-tela=carteira]{--bg:#fbe6b0}&[data-tela=jogos],&[data-tela=chamados]{--bg:#d3e6f8}&[data-tela^=bairro],&[data-tela=obra],&[data-tela^=mundo]{--bg:#cfeadb}&[data-tela^=gov]{--bg:#dfd8f5}&[data-tela=cidadao],&[data-tela=medalhas],&[data-tela=carreiras]{--bg:#fbd3d9}
${semRisco}& :is(.pop,.city-menu,.war-dock){background:#fff}& .page{gap:22px}& .t{font-size:27px;font-weight:800}& .title{font-size:36px;font-weight:800;text-align:center;line-height:1.02}& .page>div:has(>.title){text-align:center}& .sec{font-size:22px;text-align:center}
& :is(.next-step,.first-steps,.card,.war-dock){border-radius:32px}& .first-steps .next-step{background:none}& .btn,& .next-step>button{border-radius:30px}& .next-step{padding:14px 14px 14px 18px}
& .town-pic{background:none;border-radius:0;overflow:visible;min-height:0}& .town-pic img{border-radius:44px}& .plan-area{border-radius:32px}& .plan-area img{height:96px!important}& .plan-area>span{min-height:58px;padding:0 16px;font-size:17px;font-weight:750}
& .game-pic,& .game-pic img{border-radius:30px}& .card>.art{border-radius:26px}& .card:has(>.art){padding:10px 10px 16px}& .card>.between{padding:0 8px}& .figures{text-align:center}& .figures b{font-size:34px;font-weight:800}
& .card-gold{background:#2e2a4a;color:#fff;border-radius:36px;padding:22px}& :is(.tabs,.ig-tabs){border:0;gap:6px}& :is(.tabs,.ig-tabs) button{padding:0 15px;border-radius:22px}& .tabs [aria-selected=true],& .ig-tabs .on{background:#2e2a4a;color:#fff;box-shadow:none}
& .ig-post{margin:0;background:#ffffffb8;border-radius:32px;padding-top:6px}& .doors button{border-radius:26px}& .doors .thumb{border-radius:20px}& .progress,& .progress span{border-radius:8px;height:12px}
& .bottom-nav{background:var(--bg);border:0}& .bottom-nav [aria-current]{color:#2e2a4a}& .bottom-nav [aria-current]:after{content:'';width:22px;height:4px;border-radius:3px;background:#2e2a4a;margin-top:-1px}& .bottom-nav button{gap:3px}
& .map-tag,& .city-top,& .world-zoom,& .topbar.overlay :is(div:first-child,.iconbtn){border-radius:24px}`,
  },
  {
    id: 'baralho',
    limpo: 1,
    n: 'Baralho da nação',
    ideia: 'Tudo vira carta: moldura branca grossa, fundo colorido facetado e cantos marcados.',
    mapa: 'dia',
    icones: 1,
    v: `${cores(['#25407f', '#ffffff', '#e4eaf6', '#d3dcef', '#93a3c4', '#ffc72e', '#2a1c00', '#ffffff', '#c9d7fb', '#ffffff', A, "'Lilita One',sans-serif"])}${CLARO}--fundo:${faces(['#25407f', '#223b77', '#294788', '#203770'], 5)};`,
    css: `${dentro('#1d2c57', '#54628a')}${semRisco}
& .fundo{background:var(--fundo) 0 0/390px 844px}& h1,& h2,& h3,& .title,& .t{font-weight:400;font-stretch:100%;letter-spacing:0}
& .topbar:not(.overlay){color:#fff;background:none}&.rolou .topbar:not(.overlay){background:#203770}& .topbar:not(.overlay) .s,& .page>p,& .page>.sm,& .page>div>.muted,& .page>section>.sm,& .page>section>.muted{color:#c9d7fb}& .ghost-ico,& .topbar:not(.overlay) .iconbtn{color:#fff}
& .page>div:has(>.title),& .sec,& .page>.stack,& .page>div>.progress-label,& .page>.between,& .strip-t{color:#fff}& .page>div .sm,& .page>.stack .sm,& .page>div>.muted,& .progress-label{color:#c9d7fb}
& :is(.next-step,.first-steps,.card,.plan-area,.game-pic,.town-pic,.person,.figures,.list){border:6px solid #fff;border-radius:18px;background:#fff;color:#1d2c57;box-shadow:0 6px 0 #142657}& .first-steps .next-step{border:0;box-shadow:none}& :is(.list,.card,.first-steps,.next-step,.plan-area) :is(.sm,.muted,small,.progress-label){color:#54628a!important}& .list{padding:0 10px}& .figures{padding:8px 4px}
& .plan-area{overflow:hidden}& .plan-area img{border-radius:10px}& .plan-area>span{font-family:var(--font-title);font-size:19px}& .plan-area small{font-family:var(--font-body)}& .plan-area:active,& .game-tile:active{transform:rotate(-2deg) scale(.97)}
& .plan-area:nth-child(odd){transform:rotate(-1deg)}& .plan-area:nth-child(even){transform:rotate(1deg)}& .game-pic img{border-radius:10px}& .game-tile{color:#fff}& .game-tile .sm{color:#c9d7fb}& .game-tile:nth-child(3n+1) .game-pic{transform:rotate(-2deg)}& .game-tile:nth-child(3n) .game-pic{transform:rotate(2deg)}
& .card-gold{background:#ffc72e;color:#2a1c00!important}& .linkish{color:#1d2c57}& .btn,& .next-step>button{border-radius:12px;font-family:var(--font-title);font-weight:400;font-size:18px}& .btn-primary:not(:disabled),& .next-step>button{box-shadow:0 4px 0 #c18600}
& :is(.tabs,.ig-tabs){border:0;gap:8px}& :is(.tabs,.ig-tabs) button{padding:0 15px;border-radius:12px;background:#1b3066;color:#c9d7fb}& .tabs [aria-selected=true],& .ig-tabs .on{background:#fff;color:#1d2c57;box-shadow:0 4px 0 #142657}
& .ig-post{margin:0;background:#fff;border-radius:18px;box-shadow:0 6px 0 #142657;padding-top:4px}& .ig-post .ghost-ico{color:#1d2c57}& .doors button{border:4px solid #fff;box-shadow:0 0 0 2px #d3dcef}& .sheet .list{box-shadow:none;border:0}& .strip-ring.plus{background:#1b3066;color:#fff}
& .page>div>.progress{background:#142657}& .bottom-nav{background:#162a5a;border:0}& .bottom-nav button{color:#c9d7fb}& .bottom-nav [aria-current]{color:#1d2c57;background:#fff;border-radius:12px}`,
  },
  {
    id: 'gibi',
    n: 'Quadrinhos',
    ideia: 'O jogo vira uma página de gibi, com contorno preto, retícula e a cidade desenhada.',
    mapa: 'gibi',
    icones: 1,
    v: `${cores(['#fff6dc', '#ffffff', '#ffe98a', '#1a1420', '#1a1420', '#ff4a3a', '#1a1420', '#1a1420', '#4f4756', '#ffffff', A, "'Bangers',sans-serif"])}${CLARO}`,
    css: `
& .fundo{background:#fff6dc radial-gradient(#ffd75e 2.500px,#ffd75e00 3px) 0 0/13px 13px}& h1,& h2,& h3,& .title,& .t{font-weight:400;font-stretch:100%;letter-spacing:.02em}& .t{font-size:31px!important}& .title{font-size:39px;background:#fff6dc;justify-self:start;display:inline}& .sec{font-size:25px;justify-self:start;background:#ffe14d;border:3px solid;padding:1px 12px}
& .topbar:not(.overlay){background:#ffd23f;border-bottom:4px solid #1a1420}& .page{padding-top:16px}
& :is(.next-step,.first-steps,.card,.plan-area,.game-pic,.town-pic,.person,.figures,.war-dock,.list,.frame){border:4px solid #1a1420;border-radius:0;background:#fff;box-shadow:5px 5px 0 #1a1420}& .next-step{background:#8bdcff}& .first-steps .next-step,& .war-dock .next-step{border:0;box-shadow:none;background:none}& .first-steps{background:#8bdcff}& .next-step small,& .first-steps button.linkish{color:#1a1420}
& .list{padding:0 12px}& .figures,& .person{padding:10px}& .plan-area img{border-bottom:4px solid #1a1420;border-radius:0}& .plan-area.done{background:#ffe14d}& .plan-area>span,& .game-tile .h{font-weight:750}& .game-pic img,& .thumb{border-radius:0}
& .btn,& .next-step>button{border:4px solid #1a1420;border-radius:0;font-family:var(--font-title);font-size:23px;font-weight:400;letter-spacing:.03em}& .btn:not(:disabled):active,& .next-step>button:active{transform:translate(4px,4px)}& .btn-primary:not(:disabled),& .next-step>button{box-shadow:4px 4px 0 #1a1420}
& .card-gold{background:#ff4a3a repeating-conic-gradient(from 0deg at 82% 50%,#ff6a50 0 8deg,#ff4a3a00 8deg 16deg)}& .progress{height:16px;border:3px solid #1a1420;border-radius:0;background:#fff}& .progress span{background:#ff4a3a}& .trail i,& .week i{height:14px;border:3px solid #1a1420;border-radius:0;background:#fff}& .trail .on,& .week .on{background:#ffd23f}
& :is(.tabs,.ig-tabs){border-bottom:4px solid #1a1420;gap:0}& :is(.tabs,.ig-tabs) button{padding:0 13px;color:#1a1420}${semRisco}& .tabs [aria-selected=true],& .ig-tabs .on{background:#1a1420;color:#ffe14d;box-shadow:none}
& .ig-post{margin:0;background:#fff;border:4px solid #1a1420;box-shadow:5px 5px 0 #1a1420}& .ig-post .frame{border-width:4px 0;box-shadow:none}& .ig-text{position:relative;margin:4px 14px 8px;padding:12px 14px;border:3px solid;border-radius:22px;font-weight:600}& .ig-avatar{border:3px solid #1a1420}
& .bottom-nav{background:#fff;border-top:4px solid #1a1420;padding:0}& .bottom-nav button{color:#1a1420;border-left:3px solid #1a1420;min-height:68px}& .bottom-nav button:first-child{border-left:0}& .bottom-nav [aria-current]{background:#ffd23f}
& .topbar.overlay :is(div:first-child,.iconbtn),& .city-top,& .world-zoom,& .map-tag,& .doors button,& .strip-ring.plus{border:3px solid #1a1420;border-radius:0;background:#fff}& .strip-ring.plus{border-radius:50%}& .map-tag:after{display:none}& .map-tag{background:#ffe14d}& .sheet,& .place-pop,& .popover{border:4px solid #1a1420;border-radius:0}& .plan-step:after{background:#1a1420!important}`,
  },
  {
    id: 'blocos',
    n: 'Blocos de cor',
    ideia: 'Cada parte da tela é um bloco de cor forte, com letras enormes e cantos retos.',
    mapa: 'dia',
    icones: 1,
    v: `${cores(['#f3efe6', '#ffffff', '#e2dccd', '#d5cdba', '#8f8772', '#14161f', '#ffffff', '#14161f', '#55524a', '#ffffff', A, A])}${CLARO}`,
    css: `
& .t{font-size:32px!important;font-weight:900;letter-spacing:-.03em;font-stretch:120%}& .topbar.overlay .t,& .topbar.back .t,& .topbar.clean .t{font-size:23px!important}& .title{font-size:40px;font-weight:900;font-stretch:118%;letter-spacing:-.035em;line-height:.95}& .sec{font-size:26px;font-weight:900;font-stretch:115%;letter-spacing:-.02em}
& :is(.next-step,.first-steps,.card,.plan-area,.game-pic,.game-pic img,.town-pic,.person,.war-dock,.doors button,.thumb,.frame,.btn,.stat,.iconbtn,.city-top,.world-zoom,.map-tag){border-radius:6px}& .next-step>button{border-radius:5px}
& .first-steps,& .page>.next-step{background:#ffc53d}& .first-steps .next-step{background:none}& :is(.first-steps,.next-step) :is(small,.linkish){color:#14161f}& .next-step b{font-size:21px;font-weight:850;letter-spacing:-.02em;line-height:1.1}& .trail i{background:#14161f33;height:10px;border-radius:2px}& .trail .on{background:#14161f}
& .plan-area{color:#14161f}& .plan-area small{color:#14161f}& .plan-area>span{font-size:22px;font-weight:900;letter-spacing:-.02em;min-height:62px}& .plan-area small{font-size:13px;font-weight:600;letter-spacing:0}& .plan-area:nth-child(1){background:#ff8a66}& .plan-area:nth-child(2){background:#8fb8ff}& .plan-area:nth-child(3){background:#7fd08b}& .plan-area:nth-child(4){background:#ffc53d}& .plan-area:nth-child(5){background:#c9a5f5}& .plan-area:nth-child(6){background:#ffb3d1}& .plan-area img{border-radius:0}
& .card{background:#8fb8ff;--muted:#14161f;--ok:#14161f}& .card .sm,& .card .muted{color:#14161f}& .card-gold{background:#2747e8;color:#fff;padding:20px}& .card-gold .mid{font-size:44px!important;font-weight:900}& .figures{gap:6px}& .figures button{padding:12px 10px;border-radius:6px;text-align:left;color:#14161f}& .figures button span{color:#14161f}& .figures button:nth-child(1){background:#7fd08b}& .figures button:nth-child(2){background:#ffc53d}& .figures button:nth-child(3){background:#ff8a66}& .figures button:nth-child(4){background:#ffb3d1}& .figures b{font-size:30px;font-weight:900}
& .doors button{color:#14161f}& .doors button:nth-child(4n+1){background:#ffc53d}& .doors button:nth-child(4n+2){background:#8fb8ff}& .doors button:nth-child(4n+3){background:#7fd08b}& .doors button:nth-child(4n){background:#ffb3d1}
& .ig-post{margin:0;background:#fff;border-radius:6px;padding-top:4px}& .ig-post:nth-of-type(3n+1){background:#ffb3d1}& .ig-post:nth-of-type(3n+2){background:#a9dfb1}& .ig-post :is(.ig-time,.ig-official,.ig-more){color:#14161f}& .ig-text{font-size:20px;font-weight:700;line-height:1.25;letter-spacing:-.01em}
& .progress{height:18px;border-radius:3px}& .progress span{background:#2747e8;border-radius:0}& .week i{height:22px;border-radius:3px}& :is(.tabs,.ig-tabs){border-bottom:4px solid #14161f}${semRisco}& .tabs [aria-selected=true],& .ig-tabs .on{background:#14161f;color:#fff;box-shadow:none;padding:0 13px}
& .bottom-nav{background:#f3efe6;border-top:4px solid #14161f;padding:0}& .bottom-nav button{min-height:68px;color:#14161f}& .bottom-nav [aria-current]{background:#ffc53d}& .city-menu-btn{background:#ffc53d!important}& .map-tag{background:#ffc53d}`,
  },
  {
    id: 'gabinete',
    limpo: 1,
    n: 'Seu gabinete',
    ideia: 'Você governa da sua mesa: madeira ao fundo, fichas de papel e a janela no alto.',
    mapa: 'dia',
    cena: ['c_gabinete_casa', 285, -196],
    icones: 1,
    v: `${cores(['#7f4d2a', '#fdf3dc', '#efdfba', '#dcc899', '#a58a58', '#b5352d', '#ffffff', '#ffffff', '#f6e3bd', '#fdf3dc', A, "'Bitter',serif"])}${CLARO}--fundo:${faces(['#8a5530', '#84502c', '#8f5933', '#7e4b28'], 12, 390, 844, 140)};`,
    css: `${dentro('#3a2415', '#6b4f35')}${semRisco}
& .fundo{background:var(--fundo) 0 0/390px 844px}& .cen:after{background:linear-gradient(#2a180c88,#2a180c00 34%,#7f4d2a00 72%,#7f4d2a)}
& .topbar:not(.overlay){color:#fff;background:none}&.rolou .topbar:not(.overlay){background:#5f3719}& .topbar:not(.overlay) :is(.s,.iconbtn),& .ghost-ico{color:#fff}
& .page>div:has(>.title),& .page>.stack,& .page>section:not(.card,.first-steps),& .page>div:has(>.progress),& .page>.between,& .page>p,& .page>.muted,& .page>.empty{--text:#3a2415;--muted:#6b4f35;background:#fdf3dc;color:#3a2415;padding:14px 16px;border-radius:6px;box-shadow:0 4px 0 #3a241566}
& .page>p{margin:0}& :is(.next-step,.first-steps,.card,.person,.figures,.list){border-radius:6px;box-shadow:0 4px 0 #3a241566;background:#fdf3dc}& section .list,& .first-steps .next-step,& .sheet .list{box-shadow:none;background:none}& .person,& .figures{padding:12px 14px}& .list{padding:2px 14px}& .page>section .card{box-shadow:none}
& .page>.next-step,& .first-steps{border-left:9px solid #b5352d}& .plan-area{border-radius:6px;box-shadow:0 4px 0 #3a241566;border:7px solid #fdf3dc}& .plan-area img{border-radius:2px}& .plan-area>span{padding:0 6px;font-family:var(--font-title)}& .plan-area small{font-family:var(--font-body)}
& .card-gold{background:#b5352d;color:#fff!important;box-shadow:0 5px 0 #7d211b}& .big{font-size:33px!important}& .btn,& .next-step>button{border-radius:7px}& .btn-primary:not(:disabled),& .next-step>button{box-shadow:0 4px 0 #7d211b}& .btn-secondary{background:#efdfba;box-shadow:0 3px 0 #a58a58}
& :is(.tabs,.ig-tabs){border:0;gap:4px;align-items:flex-end;margin-bottom:-16px}& :is(.tabs,.ig-tabs) button{padding:0 13px;background:#d9bd84;color:#4a2f1a;border-radius:8px 8px 0 0;min-height:44px;font-family:var(--font-title)}& .tabs [aria-selected=true],& .ig-tabs .on{background:#fdf3dc;color:#3a2415;box-shadow:inset 0 5px #b5352d}
& .ig-post{margin:0;background:#fdf3dc;border-radius:6px;box-shadow:0 4px 0 #3a241566;padding-top:4px}& .ig-post .ghost-ico{color:#3a2415}& .town-pic,& .game-pic,& .game-pic img,& .thumb{border-radius:4px}& .town-pic{border:8px solid #fdf3dc;box-shadow:0 4px 0 #3a241566}& .strip-t{color:#fff}& .strip-ring.plus{background:#fdf3dc;color:#3a2415}
& .bottom-nav{background:#5a3318;border-top:4px solid #3f220e}& .bottom-nav button{color:#f0d9ad}& .bottom-nav [aria-current]{color:#3a2415;background:#fdf3dc;border-radius:6px}& .sheet{border-radius:12px 12px 0 0;background:#fdf3dc;--text:#3a2415;--muted:#6b4f35;color:#3a2415}& .sheet-top{background:#fdf3dc}& .doors button{background:#efdfba;border-radius:6px}& .map-tag,& .city-top,& .world-zoom,& .topbar.overlay :is(div:first-child,.iconbtn),& .war-dock{border-radius:6px;box-shadow:0 3px 0 #3a241577}`,
  },
  {
    id: 'caminho',
    n: 'Caminho do dia',
    ideia: 'Clima de jogo de fases: a estrada passa no alto, botões macios e estrelas.',
    mapa: 'dia',
    cena: ['c_jornada_casa', 260, -520],
    icones: 1,
    v: `${cores(['#fdf0cf', '#ffffff', '#e8ecf3', '#dbe1ea', '#97a2b6', '#ff8a3c', '#3a1c05', '#343a5a', '#5c6484', '#ffffff', "'Nunito',sans-serif", "'Nunito',sans-serif"])}${CLARO}`,
    css: `
${semRisco}& .big{font-size:33px!important}& .page>.between,& .page>.muted,& .page>.sm{background:#fff;border-radius:20px;padding:12px 16px;margin:0!important}
& .cen:after{background:linear-gradient(#fdf0cf00 55%,#fdf0cf)}& .t,& .title,& .sec,& h2,& h3{font-weight:900;font-stretch:100%}& b,& .h{font-weight:850}
& .topbar:not(.overlay){margin:10px 12px 14px;padding:4px 8px 4px 16px;min-height:56px;border-radius:20px;background:#fff;border-bottom:5px solid #dbe1ea}& .topbar.back{padding-left:4px}
& :is(.next-step,.first-steps,.card,.plan-area,.list,.figures,.person,.war-dock,.ig-post){border-radius:22px;background:#fff;border:2px solid #dbe1ea;border-bottom-width:6px}& .first-steps .next-step,& .war-dock .next-step,& .sheet .list{border:0}& .list{padding:2px 14px}& .figures,& .person{padding:12px}& .ig-post{margin:0}& .page>div:has(>.title){background:#fff;border-radius:22px;padding:14px 16px;border:2px solid #dbe1ea;border-bottom-width:6px}
& .plan-area:active,& .btn:active,& .doors button:active{transform:translateY(4px);border-bottom-width:2px}& .plan-area.done{background:#d9f5cf;border-color:#8fd47c}& .plan-area.done svg{color:#2f8a1c}
& .btn,& .next-step>button{border-radius:18px;font-weight:900}& .btn-primary:not(:disabled),& .next-step>button{border-bottom:6px solid #cf601c}& .btn-secondary{background:#fff;border:2px solid #dbe1ea;border-bottom-width:6px}& .card-gold{background:#ff8a3c;border-color:#cf601c}
& .progress{height:16px;border-radius:9px;background:#dfe4ec}& .progress span{background:#63c54c;border-radius:9px;box-shadow:inset 0 4px #ffffff55}& .trail i{height:14px;border-radius:7px}& .trail .on{background:#63c54c}& .week i{height:16px;border-radius:8px}
& .plan-step:after{width:0!important;background:none!important;border-left:5px dotted #c9b27a}& .plan-ico{border-radius:50%!important}& .plan-step.done .plan-ico{background:#63c54c;color:#113a08}& :is(.tabs,.ig-tabs){border:0;gap:8px}& :is(.tabs,.ig-tabs) button{padding:0 15px;border-radius:16px;background:#fff;border-bottom:4px solid #dbe1ea;font-weight:800;min-height:46px}& .tabs [aria-selected=true],& .ig-tabs .on{background:#ff8a3c;color:#3a1c05;border-color:#cf601c;box-shadow:none}
& .strip-ring.plus{background:#fff;border:2px solid #dbe1ea;border-bottom-width:6px}& .strip-t{background:#fff;padding:1px 7px;border-radius:9px;color:#343a5a}& .page>p:first-child{justify-self:start;background:#fff;padding:6px 14px;border-radius:14px}
& .bottom-nav{background:#fff;border-top:3px solid #dbe1ea}& .bottom-nav button{font-weight:800}& .bottom-nav [aria-current]{color:#a04408;background:#ffe6d3;border-radius:16px}& .map-tag,& .city-top,& .topbar.overlay :is(div:first-child,.iconbtn){border-radius:18px;border-bottom:4px solid #cfd6e2}& .map-tag:after{display:none}& .doors button{border:2px solid #dbe1ea;border-bottom-width:5px;background:#fff}
& .cen:after{background:linear-gradient(#fdf0cf00 72%,#fdf0cf)}
& .welcome-box,& .sheet{border-radius:28px 28px 0 0;background:#fff;border-top:5px solid #dbe1ea}
& .icon-tabs{border:0;gap:6px;margin:0;padding:0}& .icon-tabs button{background:#fff;border-radius:16px;border-bottom:4px solid #dbe1ea}& .icon-tabs [aria-selected=true]{background:#ff8a3c;color:#3a1c05;border-color:#cf601c;box-shadow:none}
& .input,& select{border:2px solid #c3ccda;border-bottom-width:5px;border-radius:18px;background:#fff}& .stat{border-radius:14px;background:#fff;border:2px solid #dbe1ea;border-bottom-width:4px}& .chips button{border-radius:14px}
& .mg-bar{height:16px;border-radius:9px;background:#dfe4ec}& .mg-bar>div{border-radius:9px;background:#63c54c;box-shadow:inset 0 4px #ffffff55}
& .mg-levels>div{gap:10px}& .mg-levels button{border-radius:50%;aspect-ratio:1;min-height:0;background:#fff;border:3px solid #dbe1ea;border-bottom-width:8px;gap:1px}& .mg-levels button:disabled{opacity:1;background:#dfe4ec;border-color:#c3ccda}& .mg-levels [aria-pressed=true]{background:#ff8a3c;color:#3a1c05;border-color:#cf601c}
& .mg-rules{list-style:none;padding:0 0 0 6px;display:grid;gap:14px;counter-reset:p}& .mg-rules li{position:relative;padding-left:40px;min-height:28px;counter-increment:p}& .mg-rules li:before{content:counter(p);position:absolute;left:0;top:-2px;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:#63c54c;color:#113a08;font-weight:900}& .mg-rules li:not(:last-child):after{content:'';position:absolute;left:12px;top:30px;bottom:-10px;border-left:4px dotted #c9b27a}
& .mg-opt{border-radius:20px;background:#fff;border:2px solid #dbe1ea;border-bottom-width:6px;font-weight:800}& .mg-opt.on{background:#d9f5cf;color:#1d4a10;border-color:#63c54c}& .mg-letter{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#ffe6d3;color:#8a3a04;opacity:1;font-weight:900}
& .mg-paper{border-radius:22px;background:#fff;border:2px solid #dbe1ea;border-bottom-width:7px;box-shadow:none}& .mg-paper .rule{border-radius:16px;background:#fff0c9}& .mg-deck i{border:3px solid #cf601c;border-bottom-width:9px;border-radius:20px;background:#ff8a3c;color:#3a1c05}& .gold{color:#a04408}
& .arc-chip,& .arc-pause,& .arc-tip{background:#fff!important;color:#343a5a!important;border-radius:18px!important;border-bottom:5px solid #cfd6e2!important}
& .skill-ico,& .medal-ico{background:#fff;border:3px solid #dbe1ea;border-bottom-width:7px;border-radius:50%}& .skill:not(:last-child):after{width:0;background:none;border-left:5px dotted #c9b27a}& .medal.on .medal-ico{background:#ffc93c;border-color:#d08f00}& .medal.on svg{color:#4a3300}
& .toggle[aria-checked=true]{background:#63c54c}& .tiles .tile{border-radius:18px;background:#fff;border:2px solid #dbe1ea;border-bottom-width:5px}& .pop{border-radius:22px}& .pop-action{border-radius:18px}
& .toggle:not([aria-checked=true]){background:#93a5b8}& .toggle:after{background:#fff}& .welcome-hymn{background:none}& .welcome-hymn .iconbtn{background:#fff;color:var(--text);border-radius:16px}
& :is(.fe-order,.fe-stars,.fe-helps button){background:#fff!important;color:var(--text)!important;border-radius:16px!important;border-bottom:5px solid #cfd6e2}& :is(.fe-order,.fe-stars) i{background:var(--line)!important}& .fe-stars svg{color:var(--edge);fill:#fff}& .card .mg-rules li{background:none}`,
  },
  {
    id: 'arena',
    limpo: 1,
    n: 'Arena',
    ideia: 'Roxo e amarelo, peças inclinadas e o seu personagem no alto. Muita energia.',
    mapa: 'arena',
    cena: ['c_arena_casa', 270, -150],
    icones: 1,
    heroi: 1,
    v: `${cores(['#4a37b4', '#2a1c7c', '#5b47cc', '#5b47cc', '#8d7cf0', '#ffd21f', '#2a1a00', '#ffffff', '#dcd5ff', '#1c1259f2', A, "'Passion One',sans-serif"])}--ok:#5ff0d8;--warn:#ffd21f;--fundo:${faces(['#4a37b4', '#4433a8', '#503cbe', '#3f2f9f'], 6)};`,
    css: `
& .fundo{background:var(--fundo) 0 0/390px 844px}${semRisco}& .page>div:has(>.title),& .page>p,& .page>.between:nth-child(2){background:#2a1c7c;padding:10px 16px;margin:0!important}
& .cen:after{background:linear-gradient(#4a37b400 50%,#4a37b4)}&.rolou .topbar:not(.overlay){background:#2a1c7c}& .topbar:not(.overlay){background:none}& .t{font-size:33px!important;letter-spacing:.01em;text-shadow:0 3px 0 #1c1259}& .topbar.back .t,& .topbar.clean .t{font-size:28px!important}& .title{font-size:42px;line-height:.92;text-shadow:0 3px 0 #1c1259}& .sec{font-size:29px;text-shadow:0 2px 0 #1c1259}
& :is(.next-step,.first-steps,.card,.plan-area,.game-pic,.town-pic,.person,.figures){border-radius:0;clip-path:polygon(12px 0,100% 0,calc(100% - 12px) 100%,0 100%)}& .first-steps .next-step,& .war-dock .next-step{clip-path:none;background:none}& .next-step{padding-left:22px;padding-right:20px}& .first-steps{padding-left:22px;padding-right:22px}& .first-steps .next-step{padding-left:0;padding-right:0}& .person,& .figures{background:#2a1c7c;padding:12px 22px}& .next-step b{font-family:var(--font-title);font-size:25px;line-height:1}
& .plan-area{background:#2a1c7c}& .plan-area>span{padding:0 18px 0 14px;font-family:var(--font-title);font-size:25px;line-height:.95;min-height:60px}& .plan-area small{font-family:var(--font-body)}& .plan-area.done{background:#0d6f67}& .plan-area.done small{color:#c8fff5}& .plan-area.done svg{color:#fff}& .plan-area.done img{opacity:1}
& .btn,& .next-step>button{border-radius:0;transform:skewX(-7deg);font-family:var(--font-title);font-size:25px;font-weight:700}& .btn-primary:not(:disabled),& .next-step>button{box-shadow:inset 0 -6px #d18a00;padding-bottom:5px}& .btn-secondary{background:#6d55e6;box-shadow:inset 0 -6px #3a28a0}
& .card-gold{background:#ffd21f}& .card-gold .mid{font-family:var(--font-title);font-size:46px!important}& .figures b{font-family:var(--font-title);font-size:34px;color:#ffd21f}& .game-tile .h{font-family:var(--font-title);font-size:17px;line-height:1}& .game-pic img{border-radius:0}
& .progress{height:14px;border-radius:0;transform:skewX(-20deg);background:#1c1259}& .progress span{background:#21c7b7}& .trail i,& .week i{height:12px;border-radius:0;transform:skewX(-20deg);background:#1c1259}& .trail .on,& .week .on{background:#21c7b7}
& :is(.tabs,.ig-tabs){border:0;gap:6px}& :is(.tabs,.ig-tabs) button{padding:0 14px;background:#2a1c7c;transform:skewX(-7deg);font-family:var(--font-title);font-size:19px;min-height:44px}& .tabs [aria-selected=true],& .ig-tabs .on{background:#21c7b7;color:#062f2b;box-shadow:none}& .ig-post{margin:0;background:#2a1c7c;padding-top:4px}& .doors button{border-radius:0;transform:skewX(-4deg);background:#5b47cc}& .doors .thumb{border-radius:0}& .sheet{border-radius:0}
& .bottom-nav{background:#1c1259;border-top:4px solid #ffd21f}& .bottom-nav button{color:#cfc6ff}& .bottom-nav [aria-current]{color:#2a1a00;background:#ffd21f}& .topbar.overlay :is(div:first-child,.iconbtn),& .city-top,& .world-zoom,& .war-dock,& .strip-ring.plus{border-radius:0}& .strip-ring.plus{border-radius:50%}& .map-tag{border-radius:0;background:#ffd21f;color:#2a1a00}`,
  },
];
