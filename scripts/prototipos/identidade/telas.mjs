import {
  C,
  paper,
  svg,
  icon,
  T,
  t,
  lettering,
  btn,
  mark,
  tape,
  pic,
  typed,
  money,
  cut,
  perf,
  rng,
  reseed,
} from './kit.mjs';
const abs = (x, y, inner, st = '') =>
  `<div style="position:absolute;left:${x}px;top:${y}px;${st}">${inner}</div>`;
const iff = (v, x) => `<sc-if value="{{ ${v} }}" hint-placeholder-val="{{ false }}">${x}</sc-if>`;
const h1 = (s, size = 40) => `<h1 aria-label="${s}" style="margin:0">${lettering(s, size)}</h1>`;
const mini = (ic, on, aria, extra = '') =>
  `<button type="button" class="bt" onClick="{{${on}}}" aria-label="${aria}" style="width:48px;height:50px">${svg(48, 50, `<path d="${cut(46, 44, ic.length * 5, 2, 40)}" transform="translate(1 6)" fill="#0A1230"/>`, 'position:absolute')}<span class="face" style="width:48px;height:46px">${svg(48, 46, `<path d="${cut(46, 44, ic.length * 5, 2, 40)}" transform="translate(1 0)" fill="${C.white}"/>`, 'position:absolute')}<span style="position:absolute;left:9px;top:7px">${icon(ic, 30)}</span></span>${extra}</button>`;
const voltar = (on = 'inicio') => mini('voltar', on, 'Voltar');
// papel picado: poucas peças, só transform
const picado = (n = 14) => {
  const r = rng(n * 5),
    cs = [C.gold, C.red, C.white, C.blue, C.green, C.pink];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 6.28,
      d = 90 + r() * 90;
    return `<span class="pic" style="position:absolute;left:0;top:0;width:${8 + (i % 3) * 4}px;height:${7 + (i % 2) * 5}px;background:${cs[i % 6]};--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d + 60)}px;--g:${Math.round(r() * 500)}deg"></span>`;
  }).join('');
};

// ---------------------------------------------------------------- INÍCIO
const selinho = (i, x) =>
  abs(
    x,
    0,
    `<div style="position:relative;width:34px;height:34px">${svg(34, 34, `<path d="${perf(34, 34, 6)}" fill="${C.white}"/>`)}<div style="position:absolute;left:4px;top:4px">${icon(['livro', 'dado', 'pao', 'obra', 'medalha', 'amigos'][i], 26)}</div><div class="m {{s${i}}}" style="position:absolute;left:-2px;top:-2px">${svg(38, 38, `<path d="M15 25l7 8L39 13" fill="none" stroke="${C.white}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 25l7 8L39 13" fill="none" stroke="${C.ok}" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>`)}</div></div>`,
  );
const inicio = () => `
${abs(20, 24, h1('Nação Digital', 38))}
${abs(268, 20, mini('camera', 'nada', 'Publicar'))}
${abs(324, 20, mini('carta', 'telegrama', 'Avisos', iff('temCarta', `<span style="position:absolute;right:-7px;top:-8px;width:24px;height:24px;border-radius:50%;background:${C.red};color:#fff;font:900 16px/24px 'Londrina Solid',sans-serif;text-align:center">1</span>`)))}
<button type="button" class="tapa" onClick="{{plano}}" aria-label="Abrir o plano do dia" style="position:absolute;left:20px;top:88px;width:350px;height:100px">
${paper({ w: 350, h: 100, c: C.pink, seed: 8, rot: -0.6, at: 'left:0;top:0', inner: `${abs(18, 13, T('Plano do dia', 25))}${abs(18, 52, `<div style="position:relative;width:240px;height:34px">${[0, 1, 2, 3, 4, 5].map((i) => selinho(i, i * 38)).join('')}</div>`)}${abs(258, 0, svg(4, 100, `<path d="M2 4v92" stroke="${C.ink}" stroke-width="2" stroke-dasharray="3 6"/>`))}${abs(268, 24, `${T('{{feitos}}/6', 32, { st: 'text-align:center;width:74px' })}${t('selos', 14, { w: 700, st: 'text-align:center' })}`)}` })}</button>
${paper({
  w: 350,
  h: 460,
  c: C.white,
  seed: 21,
  rot: 0.5,
  at: 'left:20px;top:216px',
  inner: `
 ${abs(15, 18, `<div style="display:flex;gap:11px;align-items:center"><div style="width:46px;height:46px;border-radius:50%;overflow:hidden;border:3px solid ${C.ink}">${pic('saude', 40, 40)}</div><div>${T('Ministério da Saúde', 21)}${t('publicado hoje', 14, { c: '#4A5377' })}</div></div>`)}
 ${abs(
   15,
   80,
   `<div style="position:relative;width:320px;height:236px">${pic('posto', 320, 236, 'Posto de saúde novo no bairro')}
   <div class="m {{like}}" style="position:absolute;left:206px;top:118px"><div style="transform:rotate(-14deg)">${svg(100, 100, `<g transform="scale(3.100)"><path d="M16 28C5 20 3 14 5 10c2-5 9-5 11 1 2-6 9-6 11-1 2 4 0 10-11 18z" fill="${C.white}" stroke="${C.white}" stroke-width="5" stroke-linejoin="round"/><path d="M16 28C5 20 3 14 5 10c2-5 9-5 11 1 2-6 9-6 11-1 2 4 0 10-11 18z" fill="${C.red}"/><path d="M9 11c.5-2 2-2.500 3.500-2" stroke="#fff" stroke-width="1.600" fill="none" stroke-linecap="round"/></g>`)}</div></div></div>`,
 )}
 ${abs(15, 332, t('O posto de saúde saiu do papel. Obrigado a cada cidadão que ajudou na obra.', 17, { st: 'width:318px' }))}
 ${abs(12, 402, `<div style="display:flex;gap:8px"><button type="button" class="tapa" onClick="{{curtir}}" aria-label="Curtir" style="display:flex;align-items:center;gap:8px;height:46px;padding:0 8px">${icon('coracao', 31)}${T('{{likes}}', 24, { tag: 'span' })}</button><button type="button" class="tapa" onClick="{{nada}}" aria-label="Comentar" style="display:flex;align-items:center;gap:8px;height:46px;padding:0 8px">${icon('balao', 30)}${T('4', 24, { tag: 'span' })}</button></div>`)}`,
})}
${tape('left:158px;top:206px', -3)}
${paper({ w: 350, h: 180, c: C.white, seed: 23, rot: -0.7, at: 'left:20px;top:698px', inner: abs(15, 16, `<div style="display:flex;gap:11px;align-items:center">${icon('livro', 40)}${T('Ministério da Educação', 21)}</div>`) })}`;

// ---------------------------------------------------------------- PLANO: selos do dia
const areas = [
  ['Estudar', 'escola'],
  ['Jogar', 'museu'],
  ['Produzir', 'fabrica'],
  ['Trabalhar', 'ministerio'],
  ['Servir', 'frente'],
  ['Conviver', 'praca'],
];
const plano = () => `
${abs(16, 18, voltar())}${abs(80, 24, h1('Plano do dia', 36))}
${abs(20, 82, t('Cada tarefa ganha um selo. Toque num selo em branco para carimbar.', 15, { c: '#DCE3F7', st: 'width:350px' }))}
${paper({ w: 358, h: 566, c: C.kraft, seed: 31, at: 'left:16px;top:136px' })}
${areas
  .map(
    ([n, p], i) =>
      `<button type="button" class="tapa" onClick="{{selo${i}}}" style="position:absolute;left:${28 + (i % 2) * 170}px;top:${150 + Math.floor(i / 2) * 184}px;width:164px;height:174px">${paper(
        {
          w: 164,
          h: 174,
          shape: 'perf',
          c: C.white,
          depth: 3,
          seed: 40 + i,
          rot: [-1.2, 0.8, 0.6, -0.9, -0.5, 1.1][i],
          at: 'left:0;top:0',
          inner: `${abs(12, 12, pic(p, 140, 112))}${abs(13, 134, T(n, 24))}
<div class="m {{s${i}}}" style="position:absolute;left:62px;top:42px"><div style="transform:rotate(${[-12, 9, -6, 14, -9, 7][i]}deg);position:relative;width:104px;height:104px">${svg(104, 104, `<g fill="none" stroke="${C.red}"><circle cx="52" cy="52" r="41" stroke-width="4"/><circle cx="52" cy="52" r="32" stroke-width="1.800"/><path d="M-22 40q9-6 18 0t18 0M-22 52q9-6 18 0t18 0M-22 64q9-6 18 0t18 0" stroke-width="3"/></g><rect x="18" y="38" width="68" height="28" fill="${C.white}"/>`)}<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">${T('FEITO', 27, { c: C.red })}</div></div></div>`,
        },
      )}</button>`,
  )
  .join('')}
<div class="{{festa}}" style="position:absolute;left:195px;top:400px;width:0;height:0">${picado(16)}</div>
${iff('completo', `<button type="button" onClick="{{inicio}}" class="folha" style="position:absolute;left:35px;top:330px;width:320px;height:150px">${paper({ w: 320, h: 150, c: C.gold, seed: 77, rot: -3, at: 'left:0;top:0', inner: `<div style="height:100%;display:flex;gap:16px;align-items:center;justify-content:center">${icon('medalha', 70)}<div>${T('Dia completo!', 35)}${t('Cartela cheia, seis selos.', 16, { w: 700 })}</div></div>` })}</button>`)}`;

// ---------------------------------------------------------------- MUNDO
const tijolos = () => {
  const o = [];
  for (let i = 0; i < 8; i++) {
    const lin = 1 - Math.floor(i / 4),
      x = (i % 4) * 68 + (lin ? 0 : 14),
      y = lin * 34;
    o.push(
      abs(
        x,
        y,
        svg(
          64,
          30,
          `<path d="${cut(64, 30, 60 + i, 1.4)}" fill="none" stroke="${C.ink}" stroke-width="1.800" stroke-dasharray="4 5" opacity=".6"/>`,
        ),
      ),
      abs(
        x,
        y,
        `<div class="br {{b${i}}}">${svg(64, 32, `<path d="${cut(64, 30, 60 + i, 1.4)}" transform="translate(1 3)" fill="#7A2417"/><path d="${cut(64, 30, 60 + i, 1.4)}" fill="${['#D9583F', '#C94A33', '#E06A4C'][i % 3]}"/><path d="M8 8h16M36 20h14" stroke="#F3A78F" stroke-width="2.500" stroke-linecap="round"/>`)}</div>`,
      ),
    );
  }
  return `<div style="position:relative;width:286px;height:70px">${o.join('')}</div>`;
};
const placa = (x, y, txt, ic, on) =>
  `<button type="button" class="tapa" onClick="{{${on}}}" style="position:absolute;left:${x}px;top:${y}px;width:142px;height:78px">${svg(142, 78, `<path d="M71 40v36" stroke="#5A3414" stroke-width="7"/><path d="M71 40v36" stroke="#A56C35" stroke-width="3"/><path d="${cut(142, 44, 12, 2.4)}" transform="translate(0 5)" fill="#5A3414"/><path d="${cut(142, 44, 12, 2.4)}" fill="${C.gold}"/><circle cx="9" cy="22" r="2.500" fill="#5A3414"/><circle cx="133" cy="22" r="2.500" fill="#5A3414"/>`, 'position:absolute')}<span style="position:absolute;left:0;top:5px;width:142px;display:flex;align-items:center;justify-content:center;gap:7px;height:44px">${icon(ic, 26)}${T(txt, 23, { tag: 'span' })}</span></button>`;
const mundo = () => `
<div style="position:absolute;inset:0;overflow:hidden">${pic('cidade', 390, 844, 'Mapa da cidade')}</div>
${paper({ w: 136, h: 54, c: C.green, seed: 5, rot: -1.5, at: 'left:16px;top:20px', inner: `<h1 style="margin:0;height:100%;display:flex;gap:9px;align-items:center;justify-content:center">${icon('mundo', 30)}${T('Mundo', 28, { tag: 'span' })}</h1>` })}
${abs(324, 20, mini('congresso', 'abreObra', 'Menu da cidade'))}
${abs(324, 640, mini('mais', 'nada', 'Aproximar'))}${abs(324, 698, mini('menos', 'nada', 'Afastar'))}
${iff('semObra', placa(124, 372, 'Obra', 'obra', 'abreObra'))}
${iff(
  'obra',
  `<div class="{{tranco}}" style="position:absolute;left:20px;top:214px"><div class="folha">${paper({
    w: 350,
    h: 340,
    c: C.white,
    seed: 14,
    inner: `
 ${abs(20, 20, T('Posto de saúde', 31))}${abs(290, 8, `<button type="button" class="tapa" onClick="{{fechaObra}}" aria-label="Fechar" style="width:48px;height:48px;display:grid;place-items:center">${icon('errado', 22)}</button>`)}
 ${abs(20, 62, `<div style="display:flex;gap:7px;align-items:baseline">${typed('{{postos}} de 8', 18)}${t('dias de trabalho', 16)}</div>`)}
 ${abs(28, 106, tijolos())}
 ${abs(20, 181, svg(310, 8, `<path d="M0 4q80-4 155 0t155-1" stroke="${C.ink}" stroke-width="3" fill="none"/>`))}
 ${abs(20, 200, t('Cada dia de trabalho assenta um tijolo.', 15))}
 ${iff('faltaTijolo', abs(20, 252, btn({ w: 310, label: 'Assentar tijolo', ic: 'obra', on: 'tijolo' })))}
 ${iff('pronta', abs(20, 252, btn({ w: 310, label: 'Ver de novo', kind: 'sec', on: 'refazObra' })))}
 ${mark({ w: 236, h: 86, text: 'ENTREGUE', sub: 'obra do bairro', c: C.ok, fundo: 1, rot: -9, at: 'left:58px;top:98px', cls: 'm {{pronto}}', size: 43 })}`,
  })}</div></div>
<div class="{{festaObra}}" style="position:absolute;left:195px;top:350px;width:0;height:0">${picado(14)}</div>`,
)}`;

// ---------------------------------------------------------------- CONFLITO
const conflito = () => `
<div style="position:absolute;inset:0;overflow:hidden">${pic('guerra', 390, 844, 'Mapa do conflito')}</div>
${paper({ w: 160, h: 54, c: C.brick, seed: 6, rot: 1.2, at: 'left:16px;top:20px', inner: `<h1 style="margin:0;height:100%;display:flex;gap:9px;align-items:center;justify-content:center">${icon('capacete', 30)}${T('Conflito', 28, { tag: 'span' })}</h1>` })}
<div style="position:absolute;left:24px;top:420px;width:342px;height:240px">
 ${abs(0, 0, svg(342, 240, `<path d="${cut(342, 236, 90)}" transform="translate(4 7)" fill="#0A1230" opacity=".5"/><path d="${cut(342, 236, 90)}" fill="#9C6B38"/>`))}
 <div class="abaT {{lacre}}" style="position:absolute;left:0;top:0">${svg(342, 128, `<path d="M0 0H342L186 122q-15 10-30 0z" fill="#B98247" stroke="#7D5126" stroke-width="2.500" stroke-linejoin="round"/>`)}</div>
 <div class="ordem {{lacre}}" style="position:absolute;left:16px;top:14px">${paper({
   w: 310,
   h: 212,
   c: C.white,
   seed: 92,
   depth: 2,
   inner: `
   ${abs(18, 16, typed('ORDEM DE SERVIÇO', 14, { c: '#A32A1E' }))}${abs(18, 38, T('Ronda na divisa', 32))}${abs(18, 78, t('Leve o pelotão até o morro e volte antes do sinal.', 16, { st: 'width:180px' }))}
   ${abs(203, 84, `<div style="border:5px solid #fff;outline:1px solid #aab;transform:rotate(3deg)">${pic('tropa', 82, 66, 'Pelotão')}</div>`)}
   ${mark({ w: 190, h: 68, text: 'CUMPRIDO', c: C.ok, fundo: 1, rot: -7, at: 'left:16px;top:84px', cls: 'm {{cumprido}}', size: 34 })}`,
 })}</div>
 ${abs(0, 0, svg(342, 240, `<path d="M0 0L156 118q15 9 30 0L342 0V236H0z" fill="${C.kraft}" stroke="#7D5126" stroke-width="2.500" stroke-linejoin="round"/><path d="M4 232L132 112M338 232L210 112" stroke="#A67438" stroke-width="2.500"/>`), 'pointer-events:none')}
 <div class="aba {{lacre}}" style="position:absolute;left:0;top:0;pointer-events:none">${svg(342, 128, `<path d="M0 0H342L186 122q-15 10-30 0z" fill="#DDB07A" stroke="#7D5126" stroke-width="2.500" stroke-linejoin="round"/>`)}</div>
 <button type="button" class="tapa" onClick="{{rompe}}" aria-label="Romper o lacre" style="position:absolute;left:124px;top:70px;width:94px;height:94px">
  <div class="lacreA {{lacre}}" style="position:absolute;inset:0">${svg(94, 94, `<path d="M50 6C30 2 8 14 6 38c-5 14 2 34 20 42 6 7 16 9 22 7l-6-18 9-15-10-14 10-15z" fill="#B32D20"/><path d="M47 18C30 18 19 30 19 46s9 25 24 28" fill="none" stroke="#7C170E" stroke-width="3.500"/>`)}</div>
  <div class="lacreB {{lacre}}" style="position:absolute;inset:0">${svg(94, 94, `<path d="M50 6c20-3 36 13 37 33 6 17-4 35-19 41-6 7-14 9-20 7l-6-18 9-15-10-14 10-15z" fill="#C43729"/><path d="M50 18c16 1 26 13 26 28S66 73 47 75" fill="none" stroke="#7C170E" stroke-width="3.500"/><path d="M47 29l5 11 12 1-9 8 3 12-11-6-10 6 3-12-9-8 12-1z" fill="#8C1D12"/>`)}</div></button>
</div>
${iff('fechado', `<div style="position:absolute;left:24px;top:604px;width:342px;text-align:center">${T('Toque no lacre para abrir a ordem', 21)}</div>`)}
${iff('aberto', abs(66, 586, btn({ w: 258, label: 'Cumprir a ordem', ic: 'capacete', on: 'cumpre' })))}
${iff('foiCumprido', abs(86, 586, btn({ w: 218, label: 'Ver de novo', kind: 'sec', on: 'refazOrdem' })))}`;

// ---------------------------------------------------------------- GOVERNO
const aba = (i, txt, x, w) =>
  `<button type="button" onClick="{{gov${i}}}" style="position:absolute;left:${x}px;top:0;width:${w}px;height:52px">${svg(w, 56, `<path d="M0 56C6 40 7 14 15 5q3-4 9-4L${w - 24} 0q7 0 10 5c8 11 8 33 14 51z" fill="{{gc${i}}}"/>`, 'position:absolute')}<span style="position:relative;display:block;text-align:center;padding-top:14px">${T(txt, 21, { tag: 'span' })}</span></button>`;
const opcoes = [
  ['Praça de esportes', 'amigos'],
  ['Biblioteca', 'livro'],
  ['Feira coberta', 'pao'],
];
const govV = () => `
 ${iff(
   'naoVotou',
   `<div style="position:absolute;left:0;top:0;z-index:2" class="cedula {{vota}}">${paper({
     w: 318,
     h: 300,
     c: C.white,
     seed: 51,
     rot: -0.8,
     at: 'left:20px;top:22px',
     inner: `${abs(18, 15, typed('CÉDULA', 14, { c: '#A32A1E' }))}${abs(18, 36, T('Próxima obra do bairro', 27))}
 ${opcoes.map(([n, ic], i) => `<button type="button" class="tapa" onClick="{{op${i}}}" style="position:absolute;left:14px;top:${82 + i * 66}px;width:290px;height:58px;display:flex;align-items:center;gap:13px;border-bottom:2px dashed #9AA3BC"><span style="position:relative;width:40px;height:40px;margin-left:4px;flex:none">${svg(40, 40, `<path d="${cut(36, 36, 70 + i, 1.5)}" transform="translate(2 2)" fill="#fff" stroke="${C.ink}" stroke-width="2.600"/>`)}<span class="risco {{x${i}}}" style="position:absolute;left:0;top:0">${svg(40, 40, `<path d="M4 7C14 14 25 25 38 37" fill="none" stroke="#2B45B8" stroke-width="5" stroke-linecap="round"/><path d="M37 2C27 13 14 25 3 36" fill="none" stroke="#2B45B8" stroke-width="5" stroke-linecap="round"/>`)}</span></span>${icon(ic, 30)}${T(n, 23, { tag: 'span' })}</button>`).join('')}`,
   })}</div>`,
 )}
 ${abs(20, 344, `${iff('semEscolha', btn({ w: 318, label: 'Marque uma opção', kind: 'off', on: 'balanca' }))}${iff('escolheu', btn({ w: 318, label: 'Pôr na urna', ic: 'urna', on: 'votar' }))}${iff('votou', btn({ w: 318, label: 'Ver de novo', kind: 'sec', on: 'refazVoto' }))}`)}
 <div class="urna {{vota}}" style="position:absolute;left:84px;top:426px;z-index:1">${svg(190, 116, `<path d="${cut(190, 104, 81, 2)}" transform="translate(4 8)" fill="#0A1230" opacity=".45"/><path d="${cut(190, 104, 81, 2)}" fill="#2F56A8"/><path d="M0 0h190v24H0z" fill="#4470C9"/><path d="M42 9h106v7H42z" fill="#0A1230"/><path d="M88 60h14v20H88z" fill="${C.gold}"/><path d="M90 60v-8q5-7 10 0v8" fill="none" stroke="${C.gold}" stroke-width="4"/>`)}</div>
 ${iff('votou', `<div class="folha" style="position:absolute;left:44px;top:46px">${paper({ w: 270, h: 236, c: C.yellow, seed: 53, rot: 2, inner: `${abs(22, 20, typed('COMPROVANTE', 15))}${abs(22, 46, T('Seu voto entrou', 32))}${abs(22, 92, t('Ninguém vê em quem você votou.', 17, { st: 'width:220px' }))}${mark({ w: 168, h: 76, text: 'VOTOU', c: '#2B45B8', on: C.yellow, rot: -8, at: 'left:52px;top:142px', size: 42 })}` })}</div>`)}`;
const faixa = (n, v, w, c, i) =>
  `<div style="display:flex;flex-direction:column;gap:5px"><div style="display:flex;justify-content:space-between;align-items:baseline">${T(n, 21, { tag: 'span' })}${typed('Đ ' + v, 17)}</div>${svg(314, 26, `<path d="${cut(314, 22, 100 + i, 1.2)}" fill="#7FA9CF"/><path d="${cut(w, 22, 110 + i, 2.2, 30)}" fill="${c}"/><path d="M8 7h${w * 0.5}" stroke="#fff" opacity=".45" stroke-width="3" stroke-linecap="round"/>`)}</div>`;
const governo = () => `
${abs(20, 24, h1('Governo', 40))}
<div style="position:absolute;left:16px;top:88px;width:358px;height:56px">${aba(2, 'Ciência', 234, 118)}${aba(1, 'Orçamento', 112, 136)}${aba(0, 'Votação', 4, 122)}</div>
<div class="{{balanco}}" style="position:absolute;left:16px;top:138px">${paper({
  w: 358,
  h: 566,
  c: C.blue,
  seed: 50,
  inner: `
${iff('gv0', govV())}
${iff('gv1', `${abs(22, 24, t('Cofre da nação', 16, { w: 700 }))}${abs(22, 46, money('9.984.981', 41))}${abs(22, 118, `<div style="display:flex;flex-direction:column;gap:17px">${faixa('Defesa', '1.500', 292, C.brick, 0)}${faixa('Renda cidadã', '1.500', 292, C.pink, 1)}${faixa('Infraestrutura', '1.200', 234, C.gold, 2)}${faixa('Saúde', '1.000', 195, C.red, 3)}${faixa('Educação', '1.000', 195, '#4E9F63', 4)}</div>`)}`)}
${iff('gv2', `${abs(94, 92, svg(170, 150, `<path d="M20 62h130l18 74H2z" fill="#B9C3CE" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/><path d="M34 78h102l9 42H25z" fill="#7E8CA6" stroke="${C.ink}" stroke-width="3"/><path d="M118 40c18-4 26-20 14-30-9-6-19 3-13 11 7 8 24 3 30-8" fill="none" stroke="${C.ink}" stroke-width="3" stroke-dasharray="5 7" stroke-linecap="round"/><path d="M96 38l12-6 2 13z" fill="${C.white}" stroke="${C.ink}" stroke-width="2.500"/>`))}${abs(39, 262, `<div style="width:280px;text-align:center">${T('Bandeja vazia', 32)}${t('Os projetos de ciência chegam aqui. O primeiro pode ser o seu.', 17, { st: 'margin-top:8px' })}</div>`)}${abs(49, 380, btn({ w: 260, label: 'Propor pesquisa', ic: 'lapis', on: 'nada' }))}`)}`,
})}</div>`;

// ---------------------------------------------------------------- CIDADÃO
const guilloche = (w, h, c) => {
  let d = '';
  for (let k = 0; k < 7; k++) {
    d += `M0 ${h / 2}`;
    for (let x = 0; x <= w; x += 8)
      d += `L${x} ${(h / 2 + Math.sin(x / 26 + k * 0.45) * (h / 2 - 9) * Math.cos(x / 90 + k * 0.2)).toFixed(1)}`;
  }
  return `<path d="${d}" fill="none" stroke="${c}" stroke-width="1" opacity=".55"/>`;
};
const rosto = () =>
  svg(
    82,
    102,
    `<path d="M0 0h82v102H0z" fill="${C.blue}"/><path d="M8 102c2-24 14-31 33-31s31 7 33 31z" fill="${C.red}"/><path d="M33 58h16v18q-8 7-16 0z" fill="#8A5636"/><path d="M22 38c0-18 8-25 19-25s19 7 19 25c0 16-8 28-19 28S22 54 22 38z" fill="#A66B45"/><path d="M18 42C12 16 26 6 42 6s28 10 22 36c-3-12-9-17-16-18-9 3-20 1-24 3-3 3-4 8-6 15z" fill="#26182B"/><path d="M33 41v3M49 41v3" stroke="${C.ink}" stroke-width="3.500" stroke-linecap="round"/><path d="M34 54q7 5 14 0" fill="none" stroke="${C.ink}" stroke-width="2.500" stroke-linecap="round"/>`,
  );
const ind = (n, v) => `<div>${T(v, 25)}${t(n, 13.5, { w: 600 })}</div>`;
const cidadao = () => `
${abs(20, 24, h1('Cidadão', 40))}${abs(324, 20, mini('chave', 'nada', 'Ajustes'))}
${paper({
  w: 350,
  h: 208,
  c: C.pink,
  seed: 61,
  rot: -0.7,
  at: 'left:20px;top:90px',
  deco: guilloche(350, 208, '#C9566C'),
  inner: `
 ${abs(18, 18, `<div style="border:4px solid #fff">${rosto()}</div>`)}
 ${abs(126, 18, typed('CIDADÃ DA NAÇÃO', 13, { c: '#8C1D3A' }))}${abs(126, 38, T('Ana Exemplo', 34))}${abs(126, 78, typed('DG-000001', 18))}
 ${abs(244, 88, `<div style="transform:rotate(-14deg);opacity:.9">${svg(84, 84, `<g fill="none" stroke="#2B45B8"><circle cx="42" cy="42" r="38" stroke-width="3.500"/><circle cx="42" cy="42" r="29" stroke-width="1.600"/></g><path d="M42 20l6 13 15 1-11 10 4 14-14-8-13 8 4-14-12-10 15-1z" fill="#2B45B8"/>`)}</div>`)}
 ${abs(18, 146, `<div style="display:flex;gap:21px">${ind('Conduta', '100')}${ind('Mérito', '12')}${ind('XP', '340')}</div>`)}`,
})}
${paper({ w: 338, h: 112, c: '#BFE0B4', seed: 62, rot: 0.8, at: 'left:26px;top:318px', deco: guilloche(338, 112, '#3F8A4B') + `<path d="M8 8H330V104H8z" fill="none" stroke="#2A6B3A" stroke-width="2.500"/>`, inner: `<button type="button" class="tapa" onClick="{{nada}}" aria-label="Abrir a carteira" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 22px 0 24px">${`<span style="background:#BFE0B4;padding:5px 10px 5px 2px">${money('{{saldo}}', 46)}</span>`}<span style="background:#BFE0B4;padding:6px">${T('Carteira', 23, { tag: 'span' })}</span></button>` })}
${paper({
  w: 350,
  h: 250,
  c: C.white,
  seed: 63,
  rot: -0.3,
  at: 'left:20px;top:450px',
  inner: `
 ${abs(18, 16, T('Cartão de ponto', 28))}${abs(222, 20, typed('SEMANA 53', 16, { c: '#A32A1E' }))}
 ${abs(16, 62, `<div style="display:flex;gap:7px">${['SEG', 'TER', 'QUA', 'QUI', 'SEX'].map((d, i) => `<div style="position:relative;width:58px;height:88px">${svg(58, 88, `<path d="M1 1h56v86H1z" fill="${i === 3 ? '#FBE7A2' : 'none'}" stroke="${C.ink}" stroke-width="2"/><path d="M1 26h56" stroke="${C.ink}" stroke-width="2"/><circle cx="29" cy="56" r="14" fill="none" stroke="${C.ink}" stroke-width="1.600" stroke-dasharray="3 4"/>${i < 3 && i !== 1 ? `<circle cx="29" cy="56" r="14.500" fill="${C.desk}"/><path d="M15 53a14.500 14.500 0 0 1 28-2" fill="none" stroke="#0A1230" stroke-width="3.500"/>` : ''}`, 'position:absolute')}<div style="position:relative;text-align:center;padding-top:5px">${typed(d, 15)}</div>${i === 3 ? `<div class="m {{furo}}" style="position:absolute;left:0;top:0">${svg(58, 88, `<circle cx="29" cy="56" r="14.500" fill="${C.desk}"/><path d="M15 53a14.500 14.500 0 0 1 28-2" fill="none" stroke="#0A1230" stroke-width="3.500"/>`)}</div>` : ''}</div>`).join('')}</div>`)}
 ${iff('semPonto', abs(18, 170, btn({ w: 314, label: 'Bater ponto', ic: 'relogio', on: 'ponto' })))}
 ${iff('comPonto', abs(18, 170, `<div class="folha" style="width:314px;height:58px;display:flex;align-items:center;justify-content:space-between">${T('Ponto batido!', 28, { c: C.ok })}<button type="button" class="tapa" onClick="{{refazPonto}}" style="height:48px;padding:0 6px;text-decoration:underline;font-weight:700;font-size:16px">Ver de novo</button></div>`))}`,
})}
<div class="{{festaPonto}}" style="position:absolute;left:252px;top:570px;width:0;height:0">${picado(10)}</div>`;

// ---------------------------------------------------------------- MAIS: arquivo de pastas
const grupos = [
  [
    'Participar',
    C.blue,
    [
      ['Votação', 'congresso'],
      ['Projetos', 'praca'],
      ['Esquadrão', 'tropa'],
    ],
  ],
  [
    'Crescer',
    C.pink,
    [
      ['Jogos', 'm_despacho'],
      ['Copa', 'm_copa'],
      ['Infiltrados', 'm_infiltrados'],
    ],
  ],
  [
    'Construir a cidade',
    C.yellow,
    [
      ['Nosso bairro', 'casas'],
      ['Chamados', 'm_gato'],
      ['Recursos', 'fabrica'],
    ],
  ],
];
const mais = () => `
${abs(20, 24, h1('Mais', 40))}${abs(20, 76, t('O arquivo da nação. Toque numa pasta para puxar.', 15, { c: '#DCE3F7' }))}
${grupos
  .map(
    (
      [n, c, it],
      i,
    ) => `<div class="pasta" style="position:absolute;left:14px;top:${128 + i * 74}px;transform:translateY({{py${i}}}px)">
 <button type="button" onClick="{{pasta${i}}}" style="position:absolute;left:${[8, 78, 128][i]}px;top:0;width:${[140, 126, 214][i]}px;height:60px;z-index:1">${svg([140, 126, 214][i], 60, `<path d="M0 60C5 40 6 14 15 5q4-5 10-5h${[90, 76, 164][i]}q7 0 10 5c9 10 9 35 15 55z" fill="${c}"/>`, 'position:absolute')}<span style="position:relative;display:block;text-align:center;padding-top:14px">${T(n, 23, { tag: 'span' })}</span></button>
 ${paper({ w: 362, h: 470, c, seed: 120 + i, at: 'left:0;top:50px', inner: `<div style="position:absolute;left:16px;top:24px;display:flex;flex-direction:column;gap:11px;opacity:{{po${i}}}">${it.map(([q, p], k) => `<button type="button" class="tapa" onClick="{{${q === 'Jogos' ? 'jogo' : q === 'Votação' ? 'irVotar' : q === 'Nosso bairro' ? 'irObra' : 'nada'}}}" style="position:relative;width:330px;height:78px">${paper({ w: 330, h: 78, c: C.white, seed: 130 + i * 3 + k, depth: 3, rot: [-0.7, 0.6, -0.3][k], at: 'left:0;top:0', inner: `<div style="display:flex;align-items:center;gap:15px;height:100%;padding-left:9px">${pic(p, 78, 60)}${T(q, 26, { tag: 'span' })}</div>` })}</button>`).join('')}</div>` })}</div>`,
  )
  .join('')}`;

// ---------------------------------------------------------------- DESPACHO
const casos = [
  ['Abrir uma padaria', ['Planta do prédio', 1], ['Assinatura', 1], ['Taxa paga', 1]],
  ['Fechar a rua da feira', ['Mapa do trecho', 1], ['Assinatura', 0], ['Data do evento', 1]],
  ['Plantar 20 árvores', ['Mapa da praça', 1], ['Assinatura', 1], ['Lista de mudas', 1]],
];
const carimbo = (cls, x, on, c, dk, txt) =>
  `<button type="button" onClick="{{${on}}}" style="position:absolute;left:${x}px;top:560px;width:150px;height:166px;z-index:3"><span class="${cls}" style="position:absolute;inset:0;display:block">${svg(150, 166, `<path d="M8 128h134v14H8z" fill="#0A1230" opacity=".5" transform="translate(2 6)"/><circle cx="75" cy="30" r="27" fill="${c}"/><path d="M57 16q8-9 20-8" stroke="#fff" opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M62 52h26l8 42H54z" fill="${dk}"/><path d="${cut(136, 42, txt.length, 1.6)}" transform="translate(7 92)" fill="${c}"/><path d="M12 134h126v9H12z" fill="#22222E"/>`, 'position:absolute')}<span style="position:absolute;left:0;right:0;top:101px;text-align:center">${T(txt, 25, { c: '#fff', tag: 'span' })}</span></span></button>`;
const jogo = () => `
<div style="position:absolute;inset:0;background:#7B4A26">${svg(390, 844, `<path d="M0 118q190-9 390 3M0 262q210 11 390-4M0 420q180-10 390 6M0 566q200 9 390-5M0 716q190-8 390 4" fill="none" stroke="#653A1B" stroke-width="4"/><path d="M40 180q50-14 90 2M260 340q40-10 80 2M50 640q60 10 96-3" fill="none" stroke="#8E5A32" stroke-width="3"/>`)}</div>
${abs(16, 18, voltar('sair'))}${abs(80, 24, h1('Despacho', 37))}
${abs(268, 26, `<div style="display:flex;gap:3px">${[0, 1, 2].map((i) => `<div style="position:relative;width:34px;height:34px">${svg(34, 34, `<circle cx="17" cy="17" r="13" fill="none" stroke="#E8C9A4" stroke-width="2" stroke-dasharray="4 5"/>`)}<div class="m {{e${i}}}" style="position:absolute;left:0;top:0">${icon('estrela', 34)}</div></div>`).join('')}</div>`)}
${iff(
  'jogando',
  `<div class="{{abalo}}" style="position:absolute;left:33px;top:106px">${casos
    .map(([n, ...ds], i) =>
      iff(
        'c' + i,
        `<div class="folha">${paper({
          w: 324,
          h: 400,
          c: C.white,
          seed: 140 + i,
          rot: [-1, 0.8, -0.5][i],
          inner: `
 ${abs(22, 22, typed(`PEDIDO ${i + 1} DE 3`, 15, { c: '#A32A1E' }))}${abs(22, 46, T(n, 32, { st: 'width:285px' }))}
 ${abs(22, 98, `<div style="display:flex;flex-direction:column;gap:12px">${ds.map(([q, ok]) => `<div style="display:flex;align-items:center;justify-content:space-between;width:280px;height:42px;border-bottom:2px dashed #9AA3BC">${t(q, 18, { w: 600 })}<span style="display:flex;align-items:center;gap:7px">${T(ok ? 'Tem' : 'Falta', 22, { tag: 'span' })}${icon(ok ? 'certo' : 'errado', 24, ok ? C.ok : '#A32A1E', 3, 4)}</span></div>`).join('')}</div>`)}
 ${mark({ w: 224, h: 84, text: 'DEFERIDO', c: C.ok, rot: -9, at: 'left:50px;top:272px', cls: 'm {{mA}}', size: 44 })}${mark({ w: 240, h: 84, text: 'INDEFERIDO', c: '#B72B1E', rot: 7, at: 'left:42px;top:272px', cls: 'm {{mB}}', size: 42 })}`,
        })}</div>`,
      ),
    )
    .join('')}</div>
<div class="{{festaJogo}}" style="position:absolute;left:195px;top:400px;width:0;height:0">${picado(18)}</div>
${iff('julgado', `<div class="folha" style="position:absolute;left:40px;top:520px;z-index:4">${paper({ w: 310, h: 62, c: '{{corNota}}', seed: 150, rot: -1.5, inner: `<div style="height:100%;display:grid;place-items:center">${T('{{nota}}', 24, { tag: 'span' })}</div>` })}</div>`)}
${carimbo('carA {{hA}}', 30, 'deferir', '#268A56', '#14593A', 'DEFERIR')}${carimbo('carB {{hB}}', 210, 'indeferir', '#CF3A2C', '#8C2015', 'INDEFERIR')}
${iff('julgado', `<div class="folha" style="position:absolute;left:33px;top:758px;z-index:5">${btn({ w: 324, label: '{{seguinte}}', on: 'proximo' })}</div>`)}`,
)}
${iff('fimJogo', `<div class="folha" style="position:absolute;left:25px;top:130px">${paper({ w: 340, h: 480, c: C.white, seed: 160, rot: -0.8, deco: `<path d="${cut(312, 452, 161, 2)}" transform="translate(14 14)" fill="none" stroke="${C.gold}" stroke-width="7"/><path d="${cut(294, 434, 162, 1)}" transform="translate(23 23)" fill="none" stroke="${C.ink}" stroke-width="1.800"/>`, inner: `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center">${typed('DIPLOMA DE BOM DESPACHO', 15, { c: '#A32A1E' })}${T('{{titulo}}', 46)}<div style="display:flex;gap:8px;margin:6px 0">${[0, 1, 2].map((i) => `<div style="position:relative;width:66px;height:66px">${svg(66, 66, `<circle cx="33" cy="33" r="25" fill="none" stroke="#9AA3BC" stroke-width="2.500" stroke-dasharray="5 6"/>`)}<div class="m {{e${i}}}" style="position:absolute;left:0;top:0">${icon('estrela', 66)}</div></div>`).join('')}</div>${t('{{resumo}}', 18, { w: 600, st: 'width:240px' })}<div style="margin-top:6px">${btn({ w: 250, label: 'Selar o dia', ic: 'medalha', on: 'selaJogo' })}</div><button type="button" class="tapa" onClick="{{deNovo}}" style="height:46px;padding:0 14px;font-weight:700;font-size:17px;text-decoration:underline">Jogar de novo</button></div>` })}</div>`)}`;

// ---------------------------------------------------------------- menu e telegrama
const abas = [
  ['Início', 'mural', C.white, 'inicio'],
  ['Mundo', 'mundo', C.green, 'mundo'],
  ['Conflito', 'capacete', C.brick, 'conflito'],
  ['Governo', 'congresso', C.blue, 'governo'],
  ['Cidadão', 'cracha', C.pink, 'cidadao'],
  ['Mais', 'gaveta', C.yellow, 'mais'],
];
const menu = () =>
  `<nav aria-label="Menu" style="position:absolute;left:0;top:760px;width:390px;height:84px;z-index:10">${abas.map(([n, ic, c, on], i) => `<button type="button" class="nav {{n${i}}}" onClick="{{${on}}}" style="position:absolute;left:${1 + i * 64.6}px;top:0;width:65px;height:100px">${svg(65, 100, `<path d="M-1 100C2 70 1 26 7 8q2-7 9-8h33q7 1 9 8c6 18 5 62 8 92z" fill="#0A1230" opacity=".45" transform="translate(2 -3)"/><path d="M-1 100C2 70 1 26 7 8q2-7 9-8h33q7 1 9 8c6 18 5 62 8 92z" fill="${c}"/>`, 'position:absolute')}<span style="position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:8px">${icon(ic, 32)}${T(n, 16, { tag: 'span' })}</span></button>`).join('')}</nav>`;
const telegrama = () =>
  `<div class="tele {{tele}}" style="position:absolute;left:18px;top:14px;z-index:20"><button type="button" class="tapa" onClick="{{fechaTele}}" style="position:relative;width:354px;height:132px">${paper({ w: 354, h: 132, c: C.yellow, seed: 170, at: 'left:0;top:0', depth: 9, inner: `${abs(18, 14, typed('TELEGRAMA', 16, { c: '#96231A' }))}${abs(18, 38, T('Sua obra foi entregue', 28))}${abs(18, 74, t('O posto de saúde abre hoje. Toque para guardar.', 16, { w: 600, st: 'width:230px' }))}${abs(276, 24, `<div style="transform:rotate(6deg)">${svg(62, 74, `<path d="${perf(62, 74, 7)}" fill="${C.white}"/>`)}<div style="position:absolute;left:9px;top:14px">${icon('congresso', 44)}</div></div>`)}` })}</button></div>`;
export function main() {
  reseed();
  return `<div style="position:relative;width:390px;height:844px;overflow:clip;background:${C.desk};color:${C.ink};font-family:'Archivo','Helvetica Neue',Arial,sans-serif;user-select:none;-webkit-user-select:none">
${svg(390, 844, `<path d="M0 60q190 5 390-3M0 230q200-6 390 5M0 480q200 7 390-4M0 690q180-6 390 4" fill="none" stroke="#263A72" stroke-width="3"/>`, 'position:absolute;left:0;top:0')}
${Object.entries({ inicio, plano, mundo, conflito, governo, cidadao, mais, jogo })
  .map(([k, f]) => iff('t_' + k, `<div class="scr">${f()}</div>`))
  .join('\n')}
${iff('comMenu', menu())}${telegrama()}</div>`;
}
