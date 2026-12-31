import { C, paper, svg, icon, T, t, lettering, btn, mark, pic, cut, reseed } from './kit.mjs';
const abs = (x, y, i, st = '') => `<div style="position:absolute;left:${x}px;top:${y}px;${st}">${i}</div>`;
const iff = (v, x) => `<sc-if value="{{ ${v} }}" hint-placeholder-val="{{ false }}">${x}</sc-if>`;
const folha = (x, y, w, h, c, seed, titulo, inner, rot = 0) =>
  paper({
    w,
    h,
    c,
    seed,
    rot,
    at: `left:${x}px;top:${y}px`,
    inner: `${abs(24, 18, T(titulo, 29, { tag: 'h2' }))}${inner}`,
  });
const nomes = {
  mural: 'Início',
  mundo: 'Mundo',
  capacete: 'Conflito',
  congresso: 'Governo',
  cracha: 'Cidadão',
  gaveta: 'Mais',
  moeda: 'Democrata',
  martelo: 'Construir',
  carta: 'Avisos',
  camera: 'Publicar',
  coracao: 'Curtir',
  balao: 'Comentar',
  livro: 'Estudar',
  dado: 'Jogar',
  pao: 'Produzir',
  obra: 'Trabalhar',
  medalha: 'Medalhas',
  amigos: 'Conviver',
  urna: 'Votar',
  relogio: 'Ponto',
  chave: 'Ajustes',
  estrela: 'Estrela',
  grafico: 'Economia',
  lapis: 'Escrever',
};
const placaSN = (txt, c, fg) =>
  svg(
    150,
    92,
    `<path d="M75 4L30 34M75 4l45 30" stroke="#E9D7B5" stroke-width="3"/><circle cx="75" cy="5" r="5" fill="${C.gold}" stroke="${C.ink}" stroke-width="2"/><path d="${cut(144, 52, 9, 2)}" transform="translate(4 37)" fill="#0A1230" opacity=".45"/><path d="${cut(144, 52, 9, 2)}" transform="translate(2 33)" fill="${c}" stroke="${fg}" stroke-width="3"/>`,
    'position:absolute',
  ) +
  `<span style="position:absolute;left:0;top:45px;width:148px;text-align:center">${T(txt, 27, { c: fg, tag: 'span' })}</span>`;
const marca = (x, y, quando, desenho) =>
  abs(
    x,
    y,
    `<div style="width:172px"><div style="position:relative;height:104px;display:grid;place-items:center">${desenho}</div>${T(quando, 22, { st: 'text-align:center;margin-top:8px' })}</div>`,
  );
const tij = svg(
  120,
  70,
  [0, 1, 2]
    .map(
      (i) =>
        `<path d="${cut(58, 28, i + 4, 1.4)}" transform="translate(${[0, 61, 30][i]} ${[38, 38, 7][i]})" fill="${['#D9583F', '#C94A33', '#E06A4C'][i]}" stroke="#7A2417" stroke-width="2"/>`,
    )
    .join(''),
);
export function pecas() {
  reseed();
  return `<div style="position:relative;width:1240px;height:1010px;overflow:hidden;background:${C.desk};color:${C.ink};font-family:'Archivo','Helvetica Neue',Arial,sans-serif">
${abs(40, 34, `<h1 aria-label="Peças do jogo" style="margin:0">${lettering('Peças do jogo', 60)}</h1>`)}
${folha(40, 128, 370, 346, C.white, 201, 'Botões', `${abs(24, 66, btn({ w: 322, label: 'Construir', ic: 'martelo', on: 'nada' }))}${abs(24, 134, btn({ w: 322, label: 'Ver detalhes', kind: 'sec', on: 'nada' }))}${abs(24, 202, btn({ w: 322, label: 'Demolir', kind: 'bad', on: 'nada' }))}${abs(24, 270, btn({ w: 322, label: 'Falta saldo', kind: 'off', on: 'nada' }))}`, -0.4)}
${folha(
  434,
  128,
  370,
  346,
  C.pink,
  202,
  'Escrever',
  `
 ${abs(24, 66, `<label for="nome" style="font-weight:700;font-size:16px">Nome da empresa</label>`)}
 <div class="{{treme}}" style="position:absolute;left:24px;top:94px;width:322px;height:58px">${svg(322, 58, `<path d="${cut(322, 54, 7, 1.6)}" fill="#fff" stroke="${C.ink}" stroke-width="2.200"/>`, 'position:absolute')}<input id="nome" value="{{nome}}" onChange="{{muda}}" style="position:relative;width:322px;height:54px;padding:0 16px;border:0;background:transparent;font:700 21px 'Courier Prime','Courier New',monospace;color:${C.ink}">
  <span class="risco2 {{erro}}" style="position:absolute;left:-12px;top:-10px;pointer-events:none">${svg(346, 78, `<path d="M40 14C120-2 300 0 332 26c18 26-60 46-170 46C70 72 2 62 8 34 14 12 90 4 190 6" fill="none" stroke="${C.red}" stroke-width="4" stroke-linecap="round"/>`)}</span></div>
 ${abs(24, 166, iff('comErro', T('Faltou escrever o nome.', 21, { c: '#96231A' })) + iff('semErro', t('Até 18 letras.', 15, { w: 600 })))}
 ${abs(24, 204, btn({ w: 322, label: 'Registrar', on: 'registra' }))}
 ${iff('temNome', mark({ w: 176, h: 62, text: 'REGISTRADA', on: C.pink, rot: -5, at: 'left:98px;top:272px', size: 28 }))}`,
  0.5,
)}
${folha(
  828,
  128,
  372,
  346,
  C.green,
  203,
  'Ligar, medir e esperar',
  `
 <button type="button" onClick="{{vira}}" aria-label="Avisos no celular" aria-pressed="{{avisos}}" style="position:absolute;left:24px;top:64px;width:150px;height:92px"><span class="vira {{vlig}}" style="position:absolute;inset:0;display:block">${iff('ligado', placaSN('LIGADO', C.white, C.ok))}${iff('desligado', placaSN('DESLIGADO', '#C9CEDA', '#434B63'))}</span></button>
 ${abs(198, 112, T('Avisos no celular', 22, { st: 'width:120px' }))}
 ${abs(24, 180, `<div style="display:flex;gap:9px;align-items:center"><button type="button" class="tapa" onClick="{{menosUm}}" aria-label="Menos" style="width:48px;height:48px;display:grid;place-items:center">${icon('menos', 26)}</button><div style="position:relative;width:206px;height:56px">${svg(206, 56, `<path d="${cut(206, 32, 77, 1.2)}" transform="translate(0 20)" fill="${C.gold}" stroke="${C.ink}" stroke-width="2"/><path d="${Array.from({ length: 21 }, (_, i) => `M${13 + i * 9} 20v${i % 5 ? 8 : 15}`).join('')}" stroke="${C.ink}" stroke-width="1.800"/>`)}<div class="press" style="position:absolute;left:0;top:0;transform:translateX({{reguaX}}px)">${svg(26, 56, `<path d="M4 2h18v36L13 50 4 38z" fill="${C.red}" stroke="${C.ink}" stroke-width="2.200" stroke-linejoin="round"/>`)}</div></div><button type="button" class="tapa" onClick="{{maisUm}}" aria-label="Mais" style="width:48px;height:48px;display:grid;place-items:center">${icon('mais', 26)}</button></div>`)}
 ${abs(24, 250, `<div style="display:flex;gap:18px;align-items:center"><div style="position:relative;width:128px;height:78px"><div style="position:absolute;left:62px;top:32px;width:66px;height:36px;overflow:hidden"><div class="sai">${svg(66, 34, `<path d="M0 4h62v28H0z" fill="#fff" stroke="${C.ink}" stroke-width="2"/><path d="M12 12h36M12 20h26" stroke="${C.ink}" stroke-width="2.500"/>`)}</div></div><div class="gira" style="position:absolute;left:4px;top:2px;width:68px;height:68px">${svg(68, 68, `<circle cx="34" cy="34" r="30" fill="${C.blue}" stroke="${C.ink}" stroke-width="3"/><path d="M34 6v56M6 34h56" stroke="${C.ink}" stroke-width="2.500"/><circle cx="34" cy="34" r="8" fill="${C.gold}" stroke="${C.ink}" stroke-width="2.500"/>`)}</div></div>${T('Imprimindo...', 24)}</div>`)}`,
  -0.5,
)}
${folha(
  40,
  506,
  560,
  464,
  C.blue,
  204,
  'Ícones do jogo',
  abs(
    16,
    64,
    `<div style="display:grid;grid-template-columns:repeat(6,88px);row-gap:16px">${Object.entries(nomes)
      .map(
        ([k, n]) =>
          `<div style="display:flex;flex-direction:column;align-items:center;gap:7px">${icon(k, 50)}${t(n, 14, { w: 600 })}</div>`,
      )
      .join('')}</div>`,
  ),
  0.3,
)}
${folha(
  628,
  506,
  572,
  464,
  C.kraft,
  205,
  'Cada ação deixa uma marca',
  `
 ${marca(16, 72, 'Terminar uma tarefa', `<div style="position:relative">${paper({ w: 84, h: 92, shape: 'perf', depth: 3, seed: 3, inner: abs(10, 10, pic('escola', 64, 58)) })}${abs(24, 22, svg(74, 74, `<g fill="none" stroke="${C.red}"><circle cx="37" cy="37" r="31" stroke-width="4"/><circle cx="37" cy="37" r="23" stroke-width="1.800"/><path d="M-14 30q8-5 15 0t15 0M-14 42q8-5 15 0t15 0" stroke-width="3"/></g>`))}</div>`)}
 ${marca(200, 72, 'Trabalhar na obra', tij)}
 ${marca(384, 72, 'Votar', `<div style="position:relative">${svg(74, 74, `<path d="${cut(70, 70, 2, 2)}" fill="#fff" stroke="${C.ink}" stroke-width="3.500"/><path d="M4 8C26 24 48 46 74 66M70-2C52 20 28 46 2 68" fill="none" stroke="#2B45B8" stroke-width="9" stroke-linecap="round"/>`)}</div>`)}
 ${marca(16, 262, 'Bater ponto', svg(76, 92, `<path d="${cut(76, 90, 8, 1.5)}" fill="#FBE7A2" stroke="${C.ink}" stroke-width="2.500"/><path d="M0 26h76" stroke="${C.ink}" stroke-width="2.500"/><path d="M14 14h46" stroke="${C.ink}" stroke-width="4" stroke-dasharray="12 5"/><circle cx="38" cy="57" r="19" fill="${C.kraft}"/><path d="M20 53a19 19 0 0 1 36-3" fill="none" stroke="#6B4517" stroke-width="4"/>`))}
 ${marca(200, 262, 'Acertar', mark({ w: 146, h: 62, text: 'DEFERIDO', on: C.white, fundo: 1, rot: -6, at: 'left:13px;top:20px', size: 30 }))}
 ${marca(384, 262, 'Errar', mark({ w: 150, h: 62, text: 'INDEFERIDO', c: '#B72B1E', on: C.white, fundo: 1, rot: 5, at: 'left:11px;top:20px', size: 27 }))}`,
  -0.4,
)}
</div>`;
}
export const js = `class Component extends DCLogic {
  constructor(p) { super(p); this.state = { nome: 'Padaria da Praça', ok: 1, erro: 0, tr: 0, av: 1, n: 12 }; }
  renderVals() { const s = this.state; return {
    nada: () => {}, nome: s.nome, muda: (e) => this.setState({ nome: e.target.value.slice(0, 18), erro: 0, ok: 0, tr: 0 }),
    erro: s.erro ? 'on' : '', comErro: !!s.erro, semErro: !s.erro, temNome: !!s.ok, treme: s.erro ? 'nega' : '',
    registra: () => s.nome.trim() ? this.setState({ ok: 1, erro: 0 }) : this.setState({ erro: 1, ok: 0 }),
    vira: () => this.setState({ av: s.av ? 0 : 1 }), avisos: s.av ? 'true' : 'false', ligado: !!s.av, desligado: !s.av, vlig: s.av ? '' : 'on',
    reguaX: s.n * 9, menosUm: () => this.setState({ n: Math.max(0, s.n - 1) }), maisUm: () => this.setState({ n: Math.min(20, s.n + 1) }) }; }
}
`;
