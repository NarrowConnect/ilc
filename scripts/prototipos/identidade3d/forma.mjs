// Peças de tela com volume: placas de canto cortado, faces com sombra e malhas de triângulos.
export const rng = (s) => () => {
  s = (s * 16807 + 11) % 2147483647;
  return s / 2147483647;
};
const f = (n) => +n.toFixed(1);
export const svg = (w, h, b, st = '') =>
  `<svg aria-hidden="true" class="fd" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="${st}">${b}</svg>`;
export const oct = (w, h, k, x = 0, y = 0) =>
  [
    [k, 0],
    [w - k, 0],
    [w, k],
    [w, h - k],
    [w - k, h],
    [k, h],
    [0, h - k],
    [0, k],
  ].map(([a, b]) => [a + x, b + y]);
export const d = (p) => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
let id = 0;
/** Triângulos claros e escuros dentro de uma forma. */
export function malha(
  w,
  h,
  { passo = 60, n = 3, forca = 0.07, claro = '#fff', escuro = '#000', cores = null } = {},
) {
  const r = rng(n * 977 + 3);
  const a = Math.max(1, Math.round(w / passo));
  const b = Math.max(1, Math.round(h / passo));
  const pt = Array.from({ length: b + 1 }, (_, j) =>
    Array.from({ length: a + 1 }, (_, i) => [
      (i / a) * w + (i && i < a ? (r() - 0.5) * (w / a) * 0.7 : 0),
      (j / b) * h + (j && j < b ? (r() - 0.5) * (h / b) * 0.7 : 0),
    ]),
  );
  let s = '';
  for (let j = 0; j < b; j++)
    for (let i = 0; i < a; i++) {
      const [p, q, t, u] = [pt[j][i], pt[j][i + 1], pt[j + 1][i], pt[j + 1][i + 1]];
      for (const tri of (i + j) % 2
        ? [
            [p, q, t],
            [q, u, t],
          ]
        : [
            [p, q, u],
            [p, u, t],
          ]) {
        const v = (r() - 0.5) * 2;
        const c = cores ? cores[Math.floor(r() * cores.length)] : v > 0 ? claro : escuro;
        s += `<path d="${d(tri)}" fill="${c}"${cores ? ` stroke="${c}" stroke-width=".7"` : ` opacity="${(Math.abs(v) * forca).toFixed(3)}"`}/>`;
      }
    }
  return s;
}
const dentro = (p, b) => (
  id++,
  `<clipPath id="c${id}"><path d="${d(p)}"/></clipPath><g clip-path="url(#c${id})">${b}</g>`
);
/** Placa grossa vista de cima: a face e as três laterais de baixo, cada uma com a sua luz. */
export function placa(
  w,
  h,
  {
    k = 14,
    alt = 9,
    c = '#f6ecd6',
    l = ['#d9caa8', '#c4b48f', '#ab9a75'],
    mesh = 0.05,
    passo = 70,
    n = 3,
    sombra = 0.22,
    extra = '',
  } = {},
) {
  const t = oct(w, h, k);
  const b = t.map(([x, y]) => [x, y + alt]);
  const face = (i, j, cor) =>
    `<path d="${d([t[i], t[j], b[j], b[i]])}" fill="${cor}" stroke="${cor}" stroke-width=".6"/>`;
  return svg(
    w,
    h + alt,
    (sombra
      ? `<path d="${d(t.map(([x, y]) => [x + 5, y + alt + 6]))}" fill="#0b1c33" opacity="${sombra}"/>`
      : '') +
      face(6, 5, l[0]) +
      face(5, 4, l[1]) +
      face(4, 3, l[2]) +
      `<path d="${d(t)}" fill="${c}"/>` +
      (mesh ? dentro(t, malha(w, h, { passo, n, forca: mesh })) : '') +
      extra,
  );
}
/** Pedra lapidada: mesa no meio e oito faces em volta, com a luz vindo do alto à esquerda. */
export function gema(w, h, { k = 14, b = 9, tons, meio, n = 2, forca = 0.1, passo = 46, aro = '' }) {
  const o = oct(w, h, k);
  const i = oct(w - b * 2, h - b * 2, Math.max(2, k - b * 0.42), b, b);
  return svg(
    w,
    h,
    o
      .map(
        (p, q) =>
          `<path d="${d([p, o[(q + 1) % 8], i[(q + 1) % 8], i[q]])}" fill="${tons[q]}" stroke="${tons[q]}" stroke-width=".5"/>`,
      )
      .join('') +
      `<path d="${d(i)}" fill="${meio}"/>` +
      dentro(i, malha(w, h, { passo, n, forca })) +
      (aro ? `<path d="${d(o)}" fill="none" stroke="${aro}" stroke-width="1.500"/>` : ''),
  );
}
/** Só o contorno cortado. */
export const lisa = (w, h, { k = 14, c = 'none', borda = 'none', e = 1.5, extra = '' } = {}) =>
  svg(w, h, `<path d="${d(oct(w, h, k))}" fill="${c}" stroke="${borda}" stroke-width="${e}"/>${extra}`);
export const hex = (w, h) => [
  [w / 2, 0],
  [w, h * 0.25],
  [w, h * 0.75],
  [w / 2, h],
  [0, h * 0.75],
  [0, h * 0.25],
];
export const recorta = dentro;
