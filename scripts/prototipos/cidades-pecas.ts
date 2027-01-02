// Prédios da cidade simulada, do povoado à metrópole (doc 65).
import { C, Mb } from '../../apps/web/src/world/models';

const PAREDE = ['#f4efe4', '#d9c3a5', '#c8d6e2', '#e6b89c', '#bfd3c1', '#d6cfe6'];
/** Prédio de apartamentos de 2 × 2 lotes, com `n` andares e loja embaixo. */
export function apartamentos(n: number, i = 0) {
  const a = 0.34;
  const h = n * a;
  const cor = PAREDE[i % PAREDE.length]!;
  const m = new Mb()
    .box(1.9, 0.05, 1.9, C.sidewalk, 0, 0, 0)
    .box(1.42, 0.38, 1.42, C.stoneDark, 0, 0.05, 0)
    .box(1.3, h, 1.3, cor, 0, 0.43, 0)
    .box(1.38, 0.08, 1.38, [C.stone, '#b8a58c', '#8d99a6', '#c98d72'][i % 4]!, 0, h + 0.43, 0)
    .box(0.4, 0.22, 0.4, C.metal, 0.3, h + 0.5, -0.2)
    .box(1.1, 0.24, 0.04, C.glass, 0, 0.1, 0.72)
    .box(1.3, 0.05, 0.3, [C.red, C.gold, C.roofTeal][i % 3]!, 0, 0.36, 0.82)
    .tree(-0.8, 0.82, 0.9)
    .tree(0.82, -0.8, 0.9);
  for (let k = 0; k < n; k++) {
    const y = 0.43 + k * a + 0.1;
    for (const s of [-1, 1]) {
      for (const x of [-0.42, 0, 0.42]) {
        m.box(0.24, 0.17, 0.03, C.window, x, y, s * 0.655).box(0.03, 0.17, 0.24, C.window, s * 0.655, y, x);
      }
    }
    if (k % 2) m.box(0.5, 0.04, 0.18, C.white, -0.42, y - 0.05, 0.72);
  }
  return m.build();
}
/** Torre de escritórios com fachada de vidro. */
export function torreAlta(n: number, i = 0) {
  const a = 0.34;
  const h = n * a;
  const vidro = ['#7fb7d6', '#6a93b8', '#8fc7c0'][i % 3]!;
  const m = new Mb().box(1.95, 0.05, 1.95, C.sidewalk, 0, 0, 0).box(1.55, 0.5, 1.55, C.white, 0, 0.05, 0);
  const corpo = (w: number, y: number, hh: number) => {
    m.box(w, hh, w, vidro, 0, y, 0);
    for (let k = 0; k <= Math.round(hh / a); k++)
      m.box(w + 0.05, 0.05, w + 0.05, C.white, 0, y + k * a - 0.02, 0);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) m.box(0.08, hh, 0.08, C.white, (x * w) / 2, y, (z * w) / 2);
  };
  corpo(1.34, 0.55, h * 0.7);
  corpo(1, 0.55 + h * 0.7, h * 0.3);
  return m
    .cyl(0.02, 0.04, 1.1, C.metal, 0, 0.55 + h, 0, 6)
    .ball(0.06, C.red, 0, 1.68 + h, 0)
    .build();
}
