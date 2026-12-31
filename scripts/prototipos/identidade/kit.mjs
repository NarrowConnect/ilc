// Peças desenhadas: papel cortado, picote, tinta fora do registro, ícones e carimbos.
export const C = {
  desk: '#1B2B5C',
  deep: '#121D42',
  ink: '#18214B',
  white: '#F1F2EC',
  pink: '#F3AEBB',
  yellow: '#F7CE52',
  green: '#A6D6A4',
  blue: '#A4CDEE',
  kraft: '#CF9F67',
  brick: '#E8926A',
  red: '#CF3A2C',
  gold: '#F4B62E',
  side: '#9C5F0B',
  ok: '#1C7446',
};
export const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const f = (n) => +n.toFixed(1);
let auto = 1;
export const reseed = () => {
  auto = 1;
};
// contorno cortado à tesoura
export function cut(w, h, seed, j = 1.7, step = 58) {
  const r = rng(seed * 97 + 5),
    p = [],
    J = () => (r() - 0.5) * 2 * j;
  const side = (x0, y0, x1, y1) => {
    const L = Math.hypot(x1 - x0, y1 - y0),
      n = Math.max(1, Math.round(L / step));
    for (let i = 0; i < n; i++) {
      const t = (i + (i ? (r() - 0.5) * 0.4 : 0)) / n;
      p.push([f(x0 + (x1 - x0) * t + J()), f(y0 + (y1 - y0) * t + J())]);
    }
  };
  side(0, 0, w, 0);
  side(w, 0, w, h);
  side(w, h, 0, h);
  side(0, h, 0, 0);
  return 'M' + p.map((q) => q.join(' ')).join('L') + 'Z';
}
// serrilha de selo
export function perf(w, h, d = 9) {
  const nx = Math.round(w / d),
    ny = Math.round(h / d),
    ax = w / nx,
    ay = h / ny,
    rx = f(ax * 0.3),
    ry = f(ay * 0.3);
  let s = 'M0 0';
  const go = (n, dx, dy, R) => {
    for (let i = 0; i < n; i++)
      s += `l${f(dx * 0.2)} ${f(dy * 0.2)}a${R} ${R} 0 0 0 ${f(dx * 0.6)} ${f(dy * 0.6)}l${f(dx * 0.2)} ${f(dy * 0.2)}`;
  };
  go(nx, ax, 0, rx);
  go(ny, 0, ay, ry);
  go(nx, -ax, 0, rx);
  go(ny, 0, -ay, ry);
  return s + 'Z';
}
function fibers(w, h, seed, dark) {
  const r = rng(seed * 31 + 9);
  let d = '';
  const n = Math.min(26, Math.round((w * h) / 4200));
  for (let i = 0; i < n; i++) {
    const x = r() * (w - 14) + 5,
      y = r() * (h - 12) + 5;
    d += `M${f(x)} ${f(y)}q${f(r() * 6 - 3)} ${f(r() * 3)} ${f(r() * 10 - 5)} ${f(r() * 6 - 3)}`;
  }
  return `<path d="${d}" fill="none" stroke="${dark}" stroke-width="1" opacity=".16"/>`;
}
export const svg = (w, h, body, st = '') =>
  `<svg aria-hidden="true" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible;${st === 'position:absolute' ? 'position:absolute;left:0;top:0' : st}">${body}</svg>`;
const bg = (w, h, body) => svg(w, h, body, 'position:absolute;left:0;top:0');
export function paper({
  w,
  h,
  c = C.white,
  seed = auto++,
  rot = 0,
  at = '',
  cls = '',
  st = '',
  shape = 'cut',
  holes = 0,
  depth = 5,
  inner = '',
  deco = '',
}) {
  const d = shape === 'perf' ? perf(w, h) : cut(w, h, seed);
  const hole = Array.from(
    { length: holes },
    (_, i) => `<circle cx="13" cy="${f(h / 2 + (i - (holes - 1) / 2) * 62)}" r="5.5" fill="${C.deep}"/>`,
  ).join('');
  return `<div class="${cls}" style="position:${at ? 'absolute' : 'relative'};${at};width:${w}px;height:${h}px;flex:none;transform:rotate(${rot}deg);${st}">${bg(w, h, `<path d="${d}" transform="translate(${depth * 0.6} ${depth})" fill="#0A1230" opacity=".42"/><path d="${d}" fill="${c}"/>${fibers(w, h, seed, C.ink)}${hole}${deco}`)}<div style="position:absolute;inset:0">${inner}</div></div>`;
}
// ---------- ícones: cor impressa fora do registro + traço a tinta
const wob = (pts, r, close) => {
  const q = pts.map(([x, y]) => [x + (r() - 0.5) * 0.7, y + (r() - 0.5) * 0.7]);
  let s = `M${f(q[0][0])} ${f(q[0][1])}`;
  const n = q.length;
  for (let i = 1; i < n + (close ? 1 : 0); i++) {
    const a = q[i - 1],
      b = q[i % n],
      mx = (a[0] + b[0]) / 2 + (r() - 0.5) * 0.7,
      my = (a[1] + b[1]) / 2 + (r() - 0.5) * 0.7;
    s += `Q${f(mx)} ${f(my)} ${f(b[0])} ${f(b[1])}`;
  }
  return s + (close ? 'Z' : '');
};
const P = (pts, fill) => ({ t: 'p', pts, fill }),
  L = (...pts) => ({ t: 'l', pts }),
  R = (x, y, w, h, fill) =>
    P(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      fill,
    ),
  O = (x, y, r, fill, ry = r) => ({ t: 'o', x, y, r, ry, fill }),
  D = (d, fill, open) => ({ t: 'd', d, fill, open });
const { red, gold, green, blue, pink, white, kraft, yellow, brick } = C;
export const ICONS = {
  mural: [
    R(6, 7, 20, 21, white),
    O(16, 7, 3, red),
    L([11, 15], [21, 15]),
    L([11, 19], [21, 19]),
    L([11, 23], [17, 23]),
  ],
  mundo: [
    O(23, 12, 6, '#5DB56A'),
    L([23, 12], [23, 27]),
    R(5, 17, 12, 10, white),
    P(
      [
        [2.5, 18],
        [11, 9],
        [19, 18],
      ],
      red,
    ),
    R(9.5, 21, 4, 6, gold),
    L([2, 27.4], [30, 27.4]),
  ],
  capacete: [
    D('M5 19C5 10 10 5 16 5s11 5 11 14z', gold),
    P(
      [
        [6, 19],
        [26, 19],
        [24, 26],
        [19, 28],
        [13, 28],
        [8, 26],
      ],
      white,
    ),
    R(9, 20, 14, 3.4, C.ink),
    L([16, 5], [16, 19]),
  ],
  congresso: [
    R(13.5, 4, 3, 18, white),
    R(18, 4, 3, 18, white),
    D('M1.500 22c0-5 2-7.500 5-7.500s5 2.500 5 7.500z', red),
    D('M23 15h8c0 4.500-1.500 7-4 7s-4-2.500-4-7z', gold),
    R(2, 22, 28, 6, blue),
  ],
  cracha: [
    L([11, 9], [13.5, 3], [18.5, 3], [21, 9]),
    R(6, 9, 20, 20, pink),
    O(16, 16, 3.6, white),
    D('M10 25c.5-4 3-5.500 6-5.500s5.500 1.500 6 5.500z', blue),
  ],
  gaveta: [
    R(4, 4, 24, 24, kraft),
    R(7, 7.5, 18, 7.5, yellow),
    R(7, 17.5, 18, 7.5, yellow),
    L([13, 11], [19, 11]),
    L([13, 21], [19, 21]),
  ],
  moeda: [O(16, 16, 12.5, gold), D('M13 9.500v13M13 9.500c12-1 12 14 0 13M9.500 16h7', null, 1)],
  martelo: [
    P(
      [
        [13, 13],
        [17, 16.5],
        [8, 29],
        [4, 26],
      ],
      kraft,
    ),
    P(
      [
        [9, 8],
        [17, 3],
        [27, 11],
        [23, 16],
        [17, 12],
        [13, 15],
      ],
      '#B9C3CE',
    ),
  ],
  carta: [R(3, 7, 26, 18, white), L([3, 7], [16, 18], [29, 7]), O(16, 18, 3, red)],
  camera: [
    R(3, 9, 26, 17, blue),
    P(
      [
        [11, 9],
        [13, 5],
        [19, 5],
        [21, 9],
      ],
      white,
    ),
    O(16, 17, 5.5, white),
    O(16, 17, 2, C.ink),
  ],
  coracao: [D('M16 28C5 20 3 14 5 10c2-5 9-5 11 1 2-6 9-6 11-1 2 4 0 10-11 18z', red)],
  balao: [D('M4 6h24v16H15l-6 6v-6H4z', white), L([9, 12], [23, 12]), L([9, 16.5], [18, 16.5])],
  voltar: [L([26, 16], [6, 16]), L([14, 8], [6, 16], [14, 24])],
  livro: [
    P(
      [
        [16, 8],
        [28, 5],
        [28, 24],
        [16, 27],
      ],
      red,
    ),
    P(
      [
        [16, 8],
        [4, 5],
        [4, 24],
        [16, 27],
      ],
      white,
    ),
    L([7, 11], [13, 12.5]),
    L([7, 16], [13, 17.5]),
  ],
  dado: [
    P(
      [
        [16, 3],
        [28, 9.5],
        [28, 22],
        [16, 29],
        [4, 22],
        [4, 9.5],
      ],
      white,
    ),
    L([4, 9.5], [16, 16], [28, 9.5]),
    L([16, 16], [16, 29]),
    O(16, 9, 1.4, C.ink),
    O(9, 17, 1.4, C.ink),
    O(11, 23, 1.4, C.ink),
    O(22, 20, 1.4, C.ink),
  ],
  pao: [
    D('M4 20c0-7 6-11 12-11s12 4 12 11c0 5-3 5-12 5S4 25 4 20z', kraft),
    L([10, 12], [13, 17]),
    L([16, 10.5], [18, 16]),
    L([21.5, 12], [23, 17]),
  ],
  relogio: [O(16, 16, 12, white), L([16, 9], [16, 16], [21, 19]), L([16, 4], [16, 6]), L([28, 16], [26, 16])],
  urna: [
    R(4, 14, 24, 15, blue),
    R(9, 14, 14, 3, C.ink),
    P(
      [
        [11, 15],
        [12, 3],
        [22, 4],
        [21, 15],
      ],
      white,
    ),
    L([14, 8], [16, 10.5], [20, 6.5]),
  ],
  estrela: [
    P(
      [
        [16, 3],
        [20, 12],
        [29.5, 12.5],
        [22, 18.5],
        [25, 28],
        [16, 22.5],
        [7, 28],
        [10, 18.5],
        [2.5, 12.5],
        [12, 12],
      ],
      gold,
    ),
  ],
  chave: [
    O(10, 11, 6.5, gold),
    L([15, 15.5], [27, 27]),
    L([22, 22], [25, 19]),
    L([25.5, 25.5], [28.5, 22.5]),
  ],
  obra: [D('M5 21c0-8 5-13 11-13s11 5 11 13z', gold), R(13, 5, 6, 13, yellow), R(2, 21, 28, 4, gold)],
  amigos: [
    O(11, 11, 4.5, brick),
    O(22, 12, 4, kraft),
    D('M3 27c0-7 3-9.500 8-9.500s8 2.500 8 9.500z', green),
    D('M20 27c1-3 0-6-1.500-8 5-2.500 10.500 0 10.500 8z', blue),
  ],
  lapis: [
    P(
      [
        [6, 21],
        [22, 5],
        [27, 10],
        [11, 26],
        [4, 28],
      ],
      yellow,
    ),
    L([19, 8], [24, 13]),
    L([6, 21], [11, 26]),
  ],
  certo: [L([5, 17], [13, 25], [28, 7])],
  errado: [L([7, 7], [25, 25]), L([25, 7], [7, 25])],
  mais: [L([16, 5], [16, 27]), L([5, 16], [27, 16])],
  menos: [L([5, 16], [27, 16])],
  medalha: [
    P(
      [
        [9, 3],
        [15, 3],
        [18, 13],
        [13, 14],
      ],
      blue,
    ),
    P(
      [
        [23, 3],
        [17, 3],
        [14, 13],
        [19, 14],
      ],
      red,
    ),
    O(16, 21, 8, gold),
    P(
      [
        [16, 16.5],
        [17.5, 19.5],
        [21, 20],
        [18.5, 22.3],
        [19, 25.5],
        [16, 24],
        [13, 25.5],
        [13.5, 22.3],
        [11, 20],
        [14.5, 19.5],
      ],
      white,
    ),
  ],
  grafico: [R(4, 17, 6, 11, red), R(13, 11, 6, 17, gold), R(22, 5, 6, 23, green), L([2, 28.5], [30, 28.5])],
};
export function icon(n, s = 28, ink = C.ink, seed = 3, sw = 2.1) {
  const r = rng(n.length * 71 + seed * 13 + n.charCodeAt(0));
  let A = '',
    B = '';
  for (const e of ICONS[n]) {
    let d;
    if (e.t === 'o') {
      const pts = Array.from({ length: 9 }, (_, i) => [
        e.x + Math.cos(i * 0.698 + 0.4) * e.r * (1 + (r() - 0.5) * 0.05),
        e.y + Math.sin(i * 0.698 + 0.4) * e.ry * (1 + (r() - 0.5) * 0.05),
      ]);
      d =
        'M' +
        pts
          .map((p, i) => {
            const q = pts[(i + 1) % 9],
              m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
            return i ? `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}` : `${f(m[0])} ${f(m[1])}`;
          })
          .join('') +
        `Q${f(pts[0][0])} ${f(pts[0][1])} ${f((pts[0][0] + pts[1][0]) / 2)} ${f((pts[0][1] + pts[1][1]) / 2)}Z`;
    } else if (e.t === 'd') d = e.d;
    else d = wob(e.pts, r, e.t === 'p');
    if (e.fill) A += `<path d="${d}" fill="${e.fill}" transform="translate(1.5 1.2)"/>`;
    B += `<path d="${d}"/>`;
  }
  return `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 32 32" style="display:block;overflow:visible;flex:none">${A}<g fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${B}</g></svg>`;
}
// ---------- letras, botões, carimbos
export const T = (t, s, o = {}) =>
  `<${o.tag || 'div'} style="margin:0;font-family:'Londrina Solid','Archivo',sans-serif;font-weight:${o.w || 900};font-size:${s}px;line-height:${o.lh || 1};color:${o.c || C.ink};${o.st || ''}">${t}</${o.tag || 'div'}>`;
export const t = (x, s = 15, o = {}) =>
  `<div style="font-size:${s}px;line-height:1.35;color:${o.c || C.ink};font-weight:${o.w || 500};${o.st || ''}">${x}</div>`;
export const lettering = (s, size, c = C.white, sh = C.red) => {
  const r = rng(s.length * 7 + 1);
  return `<span aria-hidden="true" style="display:flex;font-family:'Londrina Solid',sans-serif;font-weight:900;font-size:${size}px;line-height:1;color:${c}">${[...s].map((ch) => (ch === ' ' ? `<span style="width:${f(size * 0.2)}px"></span>` : `<span style="display:block;transform:translateY(${f((r() - 0.5) * 5)}px) rotate(${f((r() - 0.5) * 7)}deg);text-shadow:2.500px 2.500px 0 ${sh}">${ch}</span>`)).join('')}</span>`;
};
export function btn({ w, h = 54, label, on, kind = 'main', ic, dis, size = 23, st = '', aria = '' }) {
  const K = {
      main: [C.gold, C.side, C.ink],
      sec: [C.white, '#8E97AE', C.ink],
      bad: [C.red, '#7A160D', '#fff'],
      off: ['#B9BFCB', '#7E879C', '#434B63'],
    }[kind],
    s = auto++,
    d = cut(w, h, s, 2, 80);
  return `<button type="button" class="bt" ${on ? `onClick="{{${on}}}"` : ''} ${dis ? 'aria-disabled="true"' : ''} ${aria ? `aria-label="${aria}"` : ''} style="width:${w}px;height:${h + 6}px;${st}">${bg(w, h + 6, `<path d="${d}" transform="translate(0 6)" fill="${K[1]}"/>`)}<span class="face" style="width:${w}px;height:${h}px;color:${K[2]};font-size:${size}px">${bg(w, h, `<path d="${d}" fill="${K[0]}"${kind === 'sec' ? ` stroke="${C.ink}" stroke-width="2.200"` : ''}/>${kind === 'main' ? `<path d="M9 ${h - 8}L10 9L${w * 0.45} 7" fill="none" stroke="#FFE49A" stroke-width="2.500" stroke-linecap="round"/>` : ''}`)}<span style="position:relative;display:flex;align-items:center;justify-content:center;gap:9px;height:100%">${ic ? icon(ic, 25, K[2]) : ''}<span>${label}</span></span></span></button>`;
}
export function mark({
  w,
  h,
  text,
  sub = '',
  c = C.ok,
  on = C.white,
  rot = -8,
  at,
  cls = '',
  size = 34,
  round,
  fundo,
}) {
  const s = auto++,
    r = rng(s * 13);
  let wear = '';
  for (let i = 0; i < 26; i++) {
    const x = r() * w,
      y = r() * h;
    wear += `M${f(x)} ${f(y)}l${f(r() * 7 - 3)} ${f(r() * 3 - 1.5)}`;
  }
  const shape = round
    ? `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 - 3}"/><circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 - 9}" stroke-width="1.500"/>`
    : `<path d="${cut(w - 6, h - 6, s, 1.5)}" transform="translate(3 3)"/><path d="${cut(w - 18, h - 18, s + 1, 1)}" transform="translate(9 9)" stroke-width="1.500"/>`;
  return `<div class="${cls}" style="position:absolute;${at};width:${w}px;height:${h}px;pointer-events:none"><div style="position:relative;width:100%;height:100%;transform:rotate(${rot}deg)">${bg(w, h, `${fundo ? `<path d="${cut(w + 6, h + 6, s + 4, 2)}" transform="translate(-1 0)" fill="#0A1230" opacity=".4"/><path d="${cut(w + 6, h + 6, s + 4, 2)}" transform="translate(-3 -3)" fill="${on}"/>` : ''}<g fill="none" stroke="${c}" stroke-width="4">${shape}</g>`)}<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">${T(text, size, { c, tag: 'span' })}${sub ? `<span style="font-family:'Courier Prime',monospace;font-weight:700;font-size:12px;color:${c};line-height:1.1">${sub}</span>` : ''}</div>${bg(w, h, `<path d="${wear}" fill="none" stroke="${on}" stroke-width="1.800" stroke-linecap="round" opacity=".85"/>`)}</div></div>`;
}
export const tape = (at, rot = -4, w = 74) =>
  `<div style="position:absolute;${at};width:${w}px;height:22px;transform:rotate(${rot}deg);pointer-events:none">${svg(w, 22, `<path d="M0 2l4 3-4 4 4 4-4 4 4 4H${w - 3}l3-4-4-4 4-4-4-4 3-4z" fill="${C.yellow}" opacity=".82"/>`)}</div>`;
export const pic = (n, w, h, alt = '') =>
  `<img src="%%${n}%%" alt="${alt}" width="${w}" height="${h}" style="display:block;width:${w}px;height:${h}px;object-fit:cover">`;
export const typed = (x, s = 15, o = {}) =>
  `<span style="font-family:'Courier Prime','Courier New',monospace;font-weight:700;font-size:${s}px;line-height:1.2;color:${o.c || C.ink};${o.st || ''}">${x}</span>`;
export const money = (n, s = 26, c = C.ink) =>
  `<span style="display:inline-flex;align-items:center;gap:${f(s * 0.22)}px">${icon('moeda', Math.round(s * 1.05), C.ink)}${T(n, s, { c, tag: 'span' })}</span>`;
