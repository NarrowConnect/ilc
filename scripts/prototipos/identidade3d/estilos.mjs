// Os dez estilos. Cada um diz como são o fundo, as placas, os botões, o plano do dia, a obra e o menu.
import { d, gema, hex, lisa, malha, oct, placa, recorta, rng, svg } from './forma.mjs';

const T8 = (l) => l; // tons das oito faces, a partir do alto, no sentido do relógio
const roxo = T8(['#7a86ff', '#5a63e0', '#3b3fae', '#262a80', '#1b1e63', '#262a80', '#4a51cc', '#8f9bff']);
const ouroG = T8(['#fff0a8', '#ffd84a', '#e0a01c', '#b57509', '#935a02', '#c9860f', '#ffc933', '#fff6c8']);
const pedra = T8(['#ff86b8', '#e84d8e', '#b82a68', '#86164a', '#650c37', '#93205a', '#d8437f', '#ffa9cd']);
const ouroM = T8(['#ffe7a3', '#e2b13c', '#b07f1d', '#80570e', '#5f3f08', '#94681a', '#d6a534', '#fff2c4']);
const pinos = (w, h, cor, luz, esc, p = 26) => {
  let s = '';
  const [nx, ny] = [Math.floor(w / p), Math.floor(h / p)];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const [x, y] = [(w - nx * p) / 2 + p * (i + 0.5), (h - ny * p) / 2 + p * (j + 0.5)];
      s += `<circle cx="${x + 1.5}" cy="${y + 2.5}" r="${p * 0.32}" fill="${esc}"/><circle cx="${x}" cy="${y}" r="${p * 0.32}" fill="${cor}"/><path d="M${x - p * 0.24} ${y - 1}a${p * 0.25} ${p * 0.25} 0 0 1 ${p * 0.3} -${p * 0.2}" stroke="${luz}" stroke-width="2" fill="none"/>`;
    }
  return s;
};
const triangulos = (w, h, p, cores, n) => {
  const r = rng(n);
  let s = '';
  for (let y = 0; y < h; y += p)
    for (let x = 0; x < w; x += p) {
      const [a, b] = [cores[Math.floor(r() * cores.length)], cores[Math.floor(r() * cores.length)]];
      s +=
        r() > 0.5
          ? `<path d="M${x} ${y}h${p}v${p}z" fill="${a}"/><path d="M${x} ${y}v${p}h${p}z" fill="${b}"/>`
          : `<path d="M${x} ${y}h${p}l-${p} ${p}z" fill="${a}"/><path d="M${x + p} ${y}v${p}h-${p}z" fill="${b}"/>`;
    }
  return s;
};
const fundo = (img) =>
  `<div class="fd" style="background:url(%%${img}%%) center top/390px auto;width:390px;height:720px"></div>`;
const papel = (w, h, { c = '#fffaf1', dobra = '#e9dcc8', k = 26 } = {}) =>
  svg(
    w,
    h,
    `<path d="M4 7H${w + 2}V${h + 6}H4z" fill="#7b5a3c" opacity=".2"/><path d="M0 0H${w - k}L${w} ${k}V${h}H0z" fill="${c}"/><path d="M0 0L${w * 0.42} ${h}H0z" fill="${dobra}" opacity=".5"/><path d="M${w - k} 0L${w} ${k}L${w * 0.42} ${h}z" fill="#fff" opacity=".55"/><path d="M${w - k} 0V${k}H${w}z" fill="${dobra}"/>`,
  );
const linha = (w, h, extra = '') => {
  const t = 9;
  const c = [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [w, h, -1, -1],
    [0, h, 1, -1],
  ]
    .map(([x, y, a, b]) => `M${x - a * t} ${y}H${x + a * t}M${x} ${y - b * t}V${y + b * t}`)
    .join('');
  return svg(
    w,
    h,
    `<path d="M0 0H${w}V${h}H0z" fill="#0d3a70" fill-opacity=".9" stroke="#8fd0ff" stroke-width="1.500"/><path d="${c}" stroke="#d9f1ff" stroke-width="1.500"/>${extra}`,
  );
};
const vidro = (w, h, c = '#0f2747', o = 0.8, k = 16) => {
  const p = oct(w, h, k);
  return svg(
    w,
    h,
    `<path d="${d(p)}" fill="${c}" fill-opacity="${o}"/>${recorta(p, `<path d="M0 0H${w * 0.62}L${w * 0.2} ${h}H0z" fill="#fff" opacity=".07"/><path d="M${w * 0.8} 0H${w}V${h * 0.7}z" fill="#8fe0ff" opacity=".1"/>`)}<path d="${d(p)}" fill="none" stroke="#d6f3ff" stroke-opacity=".6" stroke-width="1.500"/>`,
  );
};
const azul = ['#ffffff', '#1f5fc4', '#ffffff', '#143a8c', '#f2b51d'];

/*
 * Campos: n nome · ideia · fonte · tinta (texto nas placas) · fraco (texto menor) · titulo (cor no fundo)
 * fundo() · cartao(w,h) · botao(w,h) · texto do botão · casa(on,i) 48×48 do plano · aba(on) 65×84 do menu
 * plano e post: posição e tamanho das placas · classe de movimento
 */
export const ESTILOS = [
  {
    id: 'maquete',
    n: 'Maquete',
    ideia: 'As telas são blocos da mesma cidade, com espessura e sombra.',
    fonte: 'Rowdies',
    tinta: '#22365c',
    fraco: '#5b6680',
    titulo: '#22365c',
    tb: '#3b2a05',
    fundo: () => fundo('f_inicio'),
    cartao: (w, h, i) => placa(w, h, { n: 3 + i }),
    botao: (w, h) =>
      placa(w, h, {
        k: 11,
        alt: 9,
        c: '#f1bf3b',
        l: ['#d29d27', '#b8841a', '#9b6c10'],
        mesh: 0.12,
        passo: 44,
      }),
    casa: (on) =>
      placa(48, 44, {
        k: 8,
        alt: on ? 3 : 7,
        c: on ? '#9fd46b' : '#e6dcc3',
        l: on ? ['#79ad4b', '#69993f', '#578233'] : ['#cbbd99', '#b7a983', '#a0926d'],
        mesh: 0.1,
        passo: 24,
        sombra: 0,
      }),
    aba: (on) =>
      placa(61, 92, { k: 10, alt: 0, c: on ? '#fbfaf6' : '#dccfae', mesh: 0.07, passo: 30, sombra: 0 }),
    sobe: 14,
    anima: 'cai',
  },
  {
    id: 'ilhas',
    n: 'Ilhas no céu',
    ideia: 'Cada parte do jogo é uma ilha que flutua, com as informações em volta.',
    fonte: 'Lilita One',
    tinta: '#2b3f73',
    fraco: '#5a6b98',
    titulo: '#ffffff',
    tb: '#ffffff',
    fundo: () => {
      const nuvem = (x, y, s, o = 1) =>
        `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><path d="M0 40L22 14L52 0L86 10L112 4L146 24L160 44L120 54L40 54z" fill="#fff"/><path d="M0 40L22 14L46 34z" fill="#e6f2ff"/><path d="M52 0L86 10L60 34z" fill="#f2f8ff"/><path d="M112 4L146 24L110 40z" fill="#dcebfd"/><path d="M40 54L60 34L110 40L120 54z" fill="#cfe3fa"/></g>`;
      return svg(
        390,
        720,
        `<defs><linearGradient id="ceu" x2="0" y2="1"><stop stop-color="#5aa9f2"/><stop offset=".6" stop-color="#a5d8fb"/><stop offset="1" stop-color="#ffe1cf"/></linearGradient></defs><path d="M0 0H390V720H0z" fill="url(#ceu)"/>${nuvem(230, 66, 1.1, 0.9)}${nuvem(-50, 168, 1, 0.8)}${nuvem(270, 330, 0.9, 0.85)}${nuvem(-30, 560, 1.5)}${nuvem(190, 590, 1.5)}`,
      );
    },
    cartao: (w, h, i) =>
      placa(w, h, {
        k: 22,
        alt: 10,
        c: '#ffffff',
        l: ['#cfe0f8', '#b9cff0', '#9fb9e2'],
        mesh: 0.03,
        n: 5 + i,
        sombra: 0.12,
      }),
    botao: (w, h) =>
      placa(w, h, {
        k: 20,
        alt: 8,
        c: '#ff7d5c',
        l: ['#dd5b3c', '#c44a2d', '#a63a20'],
        mesh: 0.1,
        passo: 44,
        sombra: 0.14,
      }),
    casa: (on) =>
      svg(
        48,
        50,
        `<path d="M4 26L14 42L24 49L36 41L45 26z" fill="#b98a5e"/><path d="M24 49L36 41L45 26H24z" fill="#94693f"/><path d="${d(
          [
            [2, 22],
            [13, 12],
            [36, 12],
            [47, 22],
            [36, 32],
            [13, 32],
          ],
        )}" fill="${on ? '#8fdc6a' : '#ecdcb0'}"/><path d="M2 22L13 12L24 22L13 32z" fill="#fff" opacity=".16"/>`,
      ),
    aba: (on) =>
      svg(
        61,
        92,
        on
          ? `<g transform="translate(0 -20)"><path d="M4 50L16 66L32 74L46 64L57 50z" fill="#b98a5e"/><path d="M32 74L46 64L57 50H31z" fill="#94693f"/><path d="${d(
              [
                [2, 45],
                [15, 33],
                [46, 33],
                [59, 45],
                [46, 57],
                [15, 57],
              ],
            )}" fill="#8fdc6a"/></g>`
          : '',
      ),
    sobe: 12,
    abaTinta: '#2b3f73',
    anima: 'boia',
  },
  {
    id: 'gema',
    n: 'Pedra lapidada',
    ideia: 'Botões e cartões são joias facetadas que brilham quando você toca.',
    fonte: 'Squada One',
    margem: 6,
    tinta: '#ffffff',
    fraco: '#c0c6ff',
    titulo: '#ffffff',
    tb: '#3d2500',
    escuro: 1,
    fundo: () =>
      svg(
        390,
        720,
        malha(390, 720, { passo: 78, n: 9, cores: ['#171a4a', '#1c1f58', '#141640', '#22256a', '#191c50'] }),
      ),
    cartao: (w, h, i) =>
      gema(w, h, { k: 20, b: 10, tons: roxo, meio: '#2b2f86', n: 4 + i, forca: 0.09, passo: 80 }),
    botao: (w, h) =>
      gema(w, h + 6, { k: 18, b: 11, tons: ouroG, meio: '#ffcf3a', n: 6, forca: 0.16, passo: 40 }),
    casa: (on) =>
      gema(48, 48, {
        k: 14,
        b: 8,
        tons: on ? pedra : roxo,
        meio: on ? '#f0609c' : '#3a3f9e',
        forca: 0.16,
        passo: 22,
      }),
    aba: (on) =>
      on
        ? gema(61, 80, { k: 15, b: 7, tons: pedra, meio: '#e84d8e', forca: 0.13, passo: 30 })
        : gema(61, 80, { k: 15, b: 5, tons: roxo, meio: '#242872', passo: 40 }),
    sobe: 8,
    anima: 'brilha',
  },
  {
    id: 'origami',
    n: 'Origami',
    ideia: 'Tudo é papel dobrado. As telas desdobram e as casas nascem de uma dobra.',
    fonte: 'Kodchasan',
    tinta: '#5a4237',
    fraco: '#8a7265',
    titulo: '#5a4237',
    tb: '#ffffff',
    fundo: () =>
      svg(
        390,
        720,
        malha(390, 720, { passo: 96, n: 14, cores: ['#f6dfcb', '#f3d7bf', '#f9e7d7', '#efd0b8', '#f7e2d0'] }),
      ),
    cartao: (w, h) => papel(w, h),
    botao: (w, h) =>
      svg(
        w,
        h,
        `<path d="M4 7H${w - 16}L${w + 4} ${h / 2 + 7}L${w - 16} ${h + 7}H4L22 ${h / 2 + 7}z" fill="#7b5a3c" opacity=".22"/><path d="M0 0H${w - 20}L${w} ${h / 2}H18z" fill="#ec7a63"/><path d="M18 ${h / 2}H${w}L${w - 20} ${h}H0z" fill="#d9634d"/><path d="M${w - 20} 0L${w} ${h / 2}L${w - 50} ${h / 2}z" fill="#f6a08c"/>`,
      ),
    casa: (on) =>
      svg(
        48,
        48,
        on
          ? '<path d="M0 0H48V48H0z" fill="#a9d6c4"/><path d="M0 0L48 48H0z" fill="#8dc3ae"/><path d="M0 0H20L0 20z" fill="#d3ece2"/>'
          : '<path d="M0 0H48V48H0z" fill="#f1e2d0"/><path d="M0 0L48 48H0z" fill="#e7d3bc"/><path d="M48 0L0 48" stroke="#d8c0a4" stroke-dasharray="4 4"/>',
      ),
    aba: (on) =>
      svg(
        61,
        92,
        on
          ? '<path d="M0 0H61V92H0z" fill="#fffaf1"/><path d="M0 0L30 46L0 92z" fill="#f3e6d5"/><path d="M0 0H61L48 9H13z" fill="#ec7a63"/>'
          : '<path d="M0 14H61V92H0z" fill="#f4e4d2"/><path d="M0 14L30 40L0 92z" fill="#ead5bd"/>',
      ),
    sobe: 10,
    anima: 'dobra',
  },
  {
    id: 'tabuleiro',
    n: 'Tabuleiro',
    ideia: 'O jogo vira um tabuleiro de madeira, com peças pintadas e um caminho a seguir.',
    fonte: 'Bungee',
    apagado: 1,
    tinta: '#4a2f1b',
    fraco: '#7d5f45',
    titulo: '#ffe9c4',
    tb: '#ffffff',
    tam: 0.8,
    fundo: () => fundo('f_mesa'),
    cartao: (w, h, i) =>
      placa(w, h, {
        k: 8,
        alt: 8,
        c: '#efd6a8',
        l: ['#c39a62', '#ab8350', '#8f6b3e'],
        mesh: 0,
        extra: `<path d="M12 ${h * 0.3}Q${w * 0.4} ${h * 0.3 - 7} ${w - 12} ${h * 0.3 + 4}M12 ${h * 0.68}Q${w * 0.6} ${h * 0.68 + 8} ${w - 12} ${h * 0.68 - 3}" stroke="#d9b980" stroke-width="2" fill="none"/><path d="${d(oct(w - 12, h - 12, 5, 6, 6))}" fill="none" stroke="#b98a4e" stroke-width="1.500"/>`,
        sombra: 0.35,
        n: i,
      }),
    botao: (w, h) =>
      placa(w, h, {
        k: 8,
        alt: 9,
        c: '#c2493c',
        l: ['#9b3429', '#87291f', '#6f1f17'],
        mesh: 0.07,
        passo: 60,
        sombra: 0.35,
      }),
    casa: (on) =>
      svg(
        48,
        48,
        `<path d="${d(hex(48, 48))}" fill="#7a5432" transform="translate(0 4)"/><path d="${d(hex(48, 48))}" fill="${on ? '#4f8f52' : '#f7e8c8'}"/><path d="${d(hex(38, 38).map(([x, y]) => [x + 5, y + 5]))}" fill="none" stroke="${on ? '#a9d59c' : '#d3b382'}" stroke-width="1.500"/>`,
      ),
    aba: (on) =>
      placa(61, 92, {
        k: 7,
        alt: 0,
        c: on ? '#f7e3b8' : '#c99f68',
        mesh: 0,
        sombra: 0,
        extra: `<path d="${d(oct(53, 92, 5, 4, 4))}" fill="none" stroke="${on ? '#c2493c' : '#a87c46'}" stroke-width="2"/>`,
      }),
    sobe: 10,
    trilha: 1,
    anima: 'pula',
  },
  {
    id: 'encaixe',
    n: 'Blocos de encaixe',
    ideia: 'Tudo é brinquedo de montar. Cada toque encaixa uma peça com um estalo.',
    fonte: 'Changa One',
    apagado: 1,
    tinta: '#1f2b3d',
    fraco: '#5a6675',
    titulo: '#ffffff',
    tb: '#2b2200',
    fundo: () =>
      svg(
        390,
        720,
        `<path d="M0 0H390V720H0z" fill="#2ea64b"/>${pinos(390, 720, '#37b557', '#7bdc91', '#1f8538', 39)}`,
      ),
    cartao: (w, h) =>
      svg(
        w,
        h + 9,
        `<rect y="9" x="4" width="${w}" height="${h + 5}" rx="7" fill="#0b3a18" opacity=".35"/><rect y="9" width="${w}" height="${h}" rx="7" fill="#c9ced6"/><rect width="${w}" height="${h}" rx="7" fill="#fbfbf8"/><path d="M7 3H${w - 7}" stroke="#fff" stroke-width="3"/>`,
      ),
    botao: (w, h) =>
      svg(
        w,
        h + 9,
        `${[0.14, 0.38, 0.62, 0.86].map((q) => `<rect x="${w * q - 17}" y="-8" width="34" height="12" rx="3" fill="#ffd93f"/><path d="M${w * q - 13} -5h26" stroke="#fff3a8" stroke-width="2"/>`).join('')}<rect y="9" width="${w}" height="${h}" rx="6" fill="#c08f00"/><rect width="${w}" height="${h}" rx="6" fill="#ffd02a"/><path d="M7 4H${w - 7}" stroke="#ffee8f" stroke-width="3"/>`,
      ),
    casa: (on, i) => {
      const c = [
        ['#dc2a22', '#a31711'],
        ['#1464bf', '#0b4588'],
        ['#ff8d22', '#c86407'],
        ['#ffd02a', '#c99a00'],
        ['#8a4fc4', '#643596'],
        ['#27a348', '#167a30'],
      ][i];
      return on
        ? svg(
            48,
            50,
            `<rect x="6" y="-6" width="14" height="8" rx="2" fill="${c[0]}"/><rect x="28" y="-6" width="14" height="8" rx="2" fill="${c[0]}"/><rect y="5" width="48" height="45" rx="5" fill="${c[1]}"/><rect width="48" height="44" rx="5" fill="${c[0]}"/><path d="M5 3h38" stroke="#fff" stroke-opacity=".5" stroke-width="2.500"/>`,
          )
        : svg(
            48,
            48,
            `<rect width="48" height="48" rx="5" fill="#dde2e8"/>${pinos(48, 48, '#e8ecf1', '#fff', '#c3cad3', 22)}`,
          );
    },
    aba: (on, i) => {
      const c = [
        ['#dc2a22', '#ff6a5f'],
        ['#1464bf', '#5b9fea'],
        ['#ff8d22', '#ffbe78'],
        ['#ffd02a', '#ffee9b'],
        ['#8a4fc4', '#bb8bea'],
        ['#8fd0f5', '#d2eeff'],
      ][i];
      return svg(
        61,
        92,
        `<rect x="8" y="-6" width="18" height="10" rx="2" fill="${c[0]}"/><rect x="35" y="-6" width="18" height="10" rx="2" fill="${c[0]}"/><rect width="61" height="100" rx="6" fill="${c[0]}"/><path d="M6 3h49" stroke="${c[1]}" stroke-width="3"/><rect x="5" y="55" width="51" height="19" rx="3" fill="#fff" opacity="${on ? 1 : 0.86}"/>`,
      );
    },
    sobe: 13,
    anima: 'estala',
  },
  {
    id: 'azulejo',
    n: 'Azulejo de Brasília',
    ideia: 'Painéis de azulejo em azul, branco e amarelo, com prédios em poucas cores.',
    fonte: 'Jost',
    apagado: 1,
    rotulo: 17,
    tinta: '#143074',
    fraco: '#4766a5',
    titulo: '#143074',
    tb: '#143074',
    caixa: 'uppercase',
    tam: 0.92,
    fundo: () =>
      svg(
        390,
        720,
        `<path d="M0 0H390V720H0z" fill="#eef4fd"/>${triangulos(390, 60, 30, azul, 77)}<path d="M0 60H390V66H0z" fill="#143074"/><g opacity=".5">${triangulos(390, 130, 65, ['#ffffff', '#d5e4fa', '#e9f1fd', '#bcd4f6'], 31).replace('<path', '<path')}</g><g transform="translate(0 66)">${triangulos(390, 654, 65, ['#ffffff', '#dce8fb', '#eaf2fd', '#cfe0f8'], 52)}</g>`,
      ),
    tituloFundo: '#eef4fd',
    cartao: (w, h, i) =>
      svg(
        w,
        h,
        `<path d="M0 0H${w}V${h}H0z" fill="#143074"/><path d="M4 4H${w - 4}V${h - 4}H4z" fill="#fff"/>${i === 2 ? `<path d="M4 88H${w - 4}V${h - 88}H4z" fill="#b5cff5"/><path d="M4 88H${w * 0.6}L${w * 0.25} ${h - 88}H4z" fill="#a4c2f0"/>` : ''}<path d="M4 4H30L4 30zM${w - 4} ${h - 4}H${w - 30}L${w - 4} ${h - 30}z" fill="#f2b51d"/><path d="M${w - 4} 4H${w - 30}L${w - 4} 30zM4 ${h - 4}H30L4 ${h - 30}z" fill="#1f5fc4"/>`,
      ),
    botao: (w, h) =>
      svg(
        w,
        h,
        `<path d="M0 0H${w}V${h}H0z" fill="#f2b51d"/><path d="M0 0H${h}L0 ${h}z" fill="#143074"/><path d="M${h} 0V${h}H0z" fill="#1f5fc4"/><path d="M${w} ${h}H${w - h}L${w} 0z" fill="#143074"/><path d="M${w - h} ${h}V0H${w}z" fill="#1f5fc4"/>`,
      ),
    casa: (on, i) =>
      svg(
        48,
        48,
        on
          ? `<g transform="rotate(${(i % 4) * 90} 24 24)"><path d="M0 0H48V48H0z" fill="#1f5fc4"/><path d="M0 0H48L0 48z" fill="#143074"/></g><path d="${d(oct(38, 38, 12, 5, 5))}" fill="#f2b51d"/>`
          : `<g transform="rotate(${(i % 4) * 90} 24 24)"><path d="M0 0H48V48H0z" fill="#dce8fb"/><path d="M0 0H48L0 48z" fill="#c1d6f5"/></g>`,
      ),
    aba: (on, i) =>
      svg(
        61,
        92,
        `<path d="M0 0H61V92H0z" fill="${on ? '#f2b51d' : i % 2 ? '#8fb6f0' : '#b9d2f7'}"/><path d="M0 0H18L0 18zM61 0H43L61 18z" fill="${on ? '#fff' : i % 2 ? '#1f5fc4' : '#143074'}"/><path d="M4 51H57V73H4z" fill="${on ? '#143074' : '#fff'}"/>`,
      ),
    sobe: 8,
    abaTinta: '#143074',
    abaTintaOn: '#ffffff',
    cheio: 1,
    anima: 'gira',
  },
  {
    id: 'planta',
    n: 'Planta que ganha vida',
    ideia: 'O que falta fazer é só um desenho técnico. O que você conclui ganha cor e volume.',
    fonte: 'Chakra Petch',
    tinta: '#e8f6ff',
    fraco: '#a4d2f5',
    titulo: '#ffffff',
    tb: '#0b2f5c',
    escuro: 1,
    fundo: () => {
      let g = '';
      for (let i = 0; i <= 390; i += 26) g += `M${i} 0V720`;
      for (let i = 0; i <= 720; i += 26) g += `M0 ${i}H390`;
      return svg(
        390,
        720,
        `<path d="M0 0H390V720H0z" fill="#0b2f5c"/><path d="${g}" stroke="#2a62a3" stroke-opacity=".55"/><path d="M-20 150L120 70L260 160L410 60M-20 420L110 350L250 440L410 340M-20 640L140 560L280 650L410 560M120 70L110 350L140 560M260 160L250 440L280 650" stroke="#4d8fd0" stroke-opacity=".5" fill="none"/>`,
      );
    },
    cartao: (w, h) => linha(w, h),
    botao: (w, h) =>
      svg(
        w,
        h,
        `<path d="${d(oct(w, h, 10))}" fill="#ffd45c"/><path d="${d(oct(w - 8, h - 8, 7, 4, 4))}" fill="none" stroke="#0b2f5c" stroke-width="1.500" stroke-dasharray="7 4"/>`,
      ),
    casa: (on) =>
      lisa(
        48,
        48,
        on
          ? {
              k: 10,
              c: '#9fd46b',
              borda: '#ffffff',
              extra: '<path d="M10 0L30 48M48 14L0 30" stroke="#fff" stroke-opacity=".3"/>',
            }
          : {
              k: 10,
              c: '#0d3a70',
              borda: '#8fd0ff',
              extra: '<path d="M10 0L30 48M48 14L0 30" stroke="#8fd0ff" stroke-opacity=".35"/>',
            },
      ),
    aba: (on) =>
      svg(
        61,
        92,
        `<path d="M1 1H60V100H1z" fill="${on ? '#1c5c9e' : '#0d3a70'}" stroke="#8fd0ff" stroke-opacity="${on ? 1 : 0.5}" stroke-width="1.500"/>${on ? '<path d="M1 1H60" stroke="#ffd45c" stroke-width="4"/>' : ''}`,
      ),
    sobe: 0,
    vivo: 1,
    anima: 'traca',
  },
  {
    id: 'medalha',
    n: 'Medalha esmaltada',
    ideia: 'Metal dourado em relevo e esmalte, sobre o fundo escuro.',
    fonte: 'Russo One',
    margem: 4,
    apagado: 1,
    tinta: '#fbe9bd',
    fraco: '#c9b98e',
    titulo: '#f3d27a',
    tb: '#38260a',
    escuro: 1,
    tam: 0.88,
    fundo: () =>
      svg(
        390,
        720,
        malha(390, 720, { passo: 98, n: 21, cores: ['#0f1a2e', '#122038', '#0d1728', '#152643', '#101c32'] }),
      ),
    cartao: (w, h, i) =>
      gema(w, h, { k: 16, b: 6, tons: ouroM, meio: '#1a2b4a', n: 3 + i, forca: 0.05, passo: 110 }),
    botao: (w, h) =>
      gema(w, h + 6, { k: 14, b: 7, tons: ouroM, meio: '#e5bc4b', n: 8, forca: 0.09, passo: 70 }),
    casa: (on, i) =>
      gema(48, 48, {
        k: 14,
        b: 5,
        tons: on
          ? ouroM
          : ['#5b6a84', '#4a5872', '#36435b', '#263147', '#1f293d', '#2e3a51', '#4d5b76', '#6b7a95'],
        meio: on ? ['#a3322f', '#25457e', '#23694d', '#a3322f', '#25457e', '#23694d'][i] : '#17243c',
        forca: 0.08,
        passo: 30,
      }),
    aba: (on) =>
      on
        ? gema(61, 92, { k: 12, b: 5, tons: ouroM, meio: '#25457e', forca: 0.06 })
        : svg(
            61,
            92,
            '<path d="M0 0H61V92H0z" fill="#0c1526"/><path d="M0 0H61" stroke="#80570e" stroke-width="3"/>',
          ),
    sobe: 6,
    anima: 'vira',
  },
  {
    id: 'vidro',
    n: 'Vidro sobre a cidade',
    ideia: 'A cidade fica sempre à vista, e as telas são lâminas de vidro por cima.',
    fonte: 'Archivo',
    tinta: '#ffffff',
    fraco: '#cfe6f7',
    titulo: '#ffffff',
    tb: '#10213c',
    escuro: 1,
    tam: 0.86,
    fundo: () =>
      `<div class="fd" style="width:390px;height:720px;background:url(%%cidade%%) 42% 50%/auto 860px"></div>${svg(390, 720, '<defs><linearGradient id="vv" x2="0" y2="1"><stop stop-color="#0b1c33" stop-opacity=".75"/><stop offset=".16" stop-color="#0b1c33" stop-opacity="0"/></linearGradient></defs><path d="M0 0H390V720H0z" fill="url(#vv)"/>')}`,
    cartao: (w, h) => vidro(w, h),
    botao: (w, h) =>
      svg(
        w,
        h,
        `<path d="${d(oct(w, h, 14))}" fill="#ffd45c"/>${recorta(oct(w, h, 14), `<path d="M0 0H${w * 0.55}L${w * 0.35} ${h}H0z" fill="#fff" opacity=".3"/><path d="M${w * 0.85} 0H${w}V${h}z" fill="#c98a08" opacity=".35"/>`)}`,
      ),
    casa: (on) => vidro(48, 48, on ? '#35b06a' : '#0b1c33', on ? 0.92 : 0.55, 11),
    aba: (on) => (on ? vidro(61, 80, '#2f7fd0', 0.85, 13) : ''),
    sobe: 0,
    barra: 1,
    anima: 'desliza',
  },
];
export const extraCss = `
.vidro .menu:before{content:'';position:absolute;inset:0;background:#0b1c33;opacity:.84}
`;
