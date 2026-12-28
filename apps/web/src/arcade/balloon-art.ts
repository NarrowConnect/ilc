import { arcade } from '@nd/shared';

/** Desenho dos balões da Praça: o mesmo na fila, no mapa, nos objetivos e nas peças 3D. */
export const BALLOON_COLORS = ['#e0524a', '#f1bf3b', '#4f7fc4', '#5dbb57', '#9a7ad6'];
export const BALLOON_NAMES = ['Vermelho', 'Amarelo', 'Azul', 'Verde', 'Roxo'];
export const POWER_NAMES: Record<number, string> = { 5: 'Raio', 6: 'Bomba', 7: 'Arco-íris', 8: 'Foguete' };
export const POWER_TEXT: Record<number, string> = {
  5: 'Limpa a linha em que encosta.',
  6: 'Estoura tudo em volta.',
  7: 'Leva todos os balões da cor em que encosta.',
  8: 'Atravessa o mural até o teto.',
};
export const ballName = (q: number) =>
  q < 5
    ? BALLOON_NAMES[q]!
    : arcade
        .baloesPowers(q)
        .map((k) => POWER_NAMES[k])
        .join(' com ');

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const poly = (x: Ctx, p: [number, number][]) => {
  x.beginPath();
  p.forEach(([a, b]) => x.lineTo(a, b));
  x.closePath();
};
/** Um símbolo por cor, no centro (0,0): dá para jogar sem distinguir as cores. */
export function drawSymbol(x: Ctx, k: number, r: number) {
  x.fillStyle = 'rgba(255,255,255,.95)';
  if (k === 0) {
    x.beginPath();
    x.arc(0, 0, r * 0.76, 0, TAU);
  } else if (k === 1)
    poly(
      x,
      Array.from({ length: 10 }, (_, i): [number, number] => {
        const [q, a] = [r * (i % 2 ? 0.42 : 1), (i * Math.PI) / 5 - Math.PI / 2];
        return [q * Math.cos(a), q * Math.sin(a)];
      }),
    );
  else if (k === 2) {
    x.beginPath();
    x.rect(-r * 0.68, -r * 0.68, r * 1.36, r * 1.36);
  } else if (k === 3)
    poly(x, [
      [0, -r * 0.88],
      [r * 0.9, r * 0.7],
      [-r * 0.9, r * 0.7],
    ]);
  else
    poly(x, [
      [0, -r],
      [r * 0.82, 0],
      [0, r],
      [-r * 0.82, 0],
    ]);
  x.fill();
}
/** Marca de cada força, no centro (0,0). */
export function drawPower(x: Ctx, k: number, r: number) {
  if (k === arcade.RAIO) {
    x.fillStyle = '#ffe08a';
    poly(
      x,
      (
        [
          [0.25, -1],
          [-0.62, 0.18],
          [-0.05, 0.18],
          [-0.25, 1],
          [0.62, -0.2],
          [0.06, -0.2],
        ] as const
      ).map(([a, b]) => [a * r, b * r]),
    );
    x.fill();
  } else if (k === arcade.BOMBA) {
    x.fillStyle = '#ff8f3d';
    poly(
      x,
      Array.from({ length: 16 }, (_, i): [number, number] => {
        const [q, a] = [r * (i % 2 ? 0.55 : 1), (i * Math.PI) / 8];
        return [q * Math.cos(a), q * Math.sin(a)];
      }),
    );
    x.fill();
    x.fillStyle = '#ffe9a8';
    x.beginPath();
    x.arc(0, 0, r * 0.36, 0, TAU);
    x.fill();
  } else if (k === arcade.ARCO) {
    BALLOON_COLORS.forEach((c, i) => {
      x.strokeStyle = c;
      x.lineWidth = r * 0.19;
      x.beginPath();
      x.arc(0, r * 0.45, r * (1 - i * 0.18), Math.PI, TAU);
      x.stroke();
    });
  } else {
    x.fillStyle = '#fbfaf6';
    x.beginPath();
    x.moveTo(0, -r);
    x.quadraticCurveTo(r * 0.55, -r * 0.35, r * 0.36, r * 0.55);
    x.lineTo(-r * 0.36, r * 0.55);
    x.quadraticCurveTo(-r * 0.55, -r * 0.35, 0, -r);
    x.fill();
    x.fillStyle = '#e0524a';
    for (const s of [-1, 1]) {
      poly(x, [
        [s * r * 0.36, r * 0.05],
        [s * r * 0.75, r * 0.75],
        [s * r * 0.3, r * 0.55],
      ]);
      x.fill();
    }
    x.fillStyle = '#ffb43d';
    poly(x, [
      [-r * 0.24, r * 0.6],
      [r * 0.24, r * 0.6],
      [0, r * 1.05],
    ]);
    x.fill();
    x.fillStyle = '#4f7fc4';
    x.beginPath();
    x.arc(0, -r * 0.2, r * 0.18, 0, TAU);
    x.fill();
  }
}
/** Rosto do especial: a marca, ou as duas marcas lado a lado. */
export function drawPowers(x: Ctx, q: number, r: number) {
  const p = arcade.baloesPowers(q);
  if (p.length === 1) return drawPower(x, p[0]!, r);
  p.forEach((k, i) => {
    x.save();
    x.translate((i ? 1 : -1) * r * 0.52, 0);
    drawPower(x, k, r * 0.62);
    x.restore();
  });
}
/** Cinco bolinhas coloridas em roda: o camaleão. */
export function drawRing(x: Ctx, r: number) {
  BALLOON_COLORS.forEach((c, i) => {
    const a = (i * TAU) / 5 - Math.PI / 2;
    x.beginPath();
    x.arc(Math.cos(a) * r, Math.sin(a) * r, r * 0.24, 0, TAU);
    x.fillStyle = c;
    x.fill();
    x.strokeStyle = '#fff';
    x.lineWidth = r * 0.09;
    x.stroke();
  });
}
export function drawRope(x: Ctx, r: number) {
  x.strokeStyle = '#f4e0b5';
  x.lineWidth = r * 0.17;
  for (const [w, h] of [
    [0.32, 1],
    [1, 0.32],
  ] as const) {
    x.beginPath();
    x.ellipse(0, 0, r * w, r * h, 0, 0, TAU);
    x.stroke();
  }
}

function body(x: Ctx, color: string, r: number) {
  x.fillStyle = color;
  poly(x, [
    [0, r * 0.9],
    [r * 0.2, r * 1.2],
    [-r * 0.2, r * 1.2],
  ]);
  x.fill();
  x.beginPath();
  x.ellipse(0, 0, r, r * 1.05, 0, 0, TAU);
  x.fill();
  const g = x.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.05, 0, 0, r * 1.1);
  g.addColorStop(0, 'rgba(255,255,255,.55)');
  g.addColorStop(0.35, 'rgba(255,255,255,.06)');
  g.addColorStop(1, 'rgba(0,0,0,.24)');
  x.fillStyle = g;
  x.fill();
}
function draw(x: Ctx, v: number, power: boolean, r: number) {
  if (power) {
    body(x, '#2b3a5c', r);
    x.strokeStyle = 'rgba(255,255,255,.75)';
    x.lineWidth = r * 0.09;
    x.stroke();
    return drawPowers(x, v, r * 0.64);
  }
  if (v === arcade.VASO) {
    x.fillStyle = '#4f9a4b';
    for (const [a, b, q] of [
      [-0.4, -0.45, 0.42],
      [0.4, -0.45, 0.42],
      [0, -0.75, 0.46],
    ] as const) {
      x.beginPath();
      x.arc(a * r, b * r, q * r, 0, TAU);
      x.fill();
    }
    x.fillStyle = '#c9693f';
    poly(x, [
      [-r * 0.75, -r * 0.15],
      [r * 0.75, -r * 0.15],
      [r * 0.5, r],
      [-r * 0.5, r],
    ]);
    x.fill();
    x.fillStyle = '#a9522e';
    x.fillRect(-r * 0.88, -r * 0.3, r * 1.76, r * 0.34);
    return;
  }
  if (v === arcade.PRESENTE) {
    x.fillStyle = '#fbfaf6';
    x.fillRect(-r * 0.8, -r * 0.45, r * 1.6, r * 1.35);
    x.fillStyle = '#e0524a';
    x.fillRect(-r * 0.17, -r * 0.45, r * 0.34, r * 1.35);
    x.fillRect(-r * 0.8, r * 0.08, r * 1.6, r * 0.3);
    x.lineWidth = r * 0.18;
    x.strokeStyle = '#e0524a';
    for (const s of [-1, 1]) {
      x.beginPath();
      x.ellipse(s * r * 0.34, -r * 0.66, r * 0.32, r * 0.19, s * 0.5, 0, TAU);
      x.stroke();
    }
    return;
  }
  const k = arcade.baloesColor(v);
  body(x, BALLOON_COLORS[k]!, r);
  drawSymbol(x, k, r * 0.46);
  if (v >= arcade.CAMALEAO) drawRing(x, r * 0.74);
  else if (v >= arcade.LACO) drawRope(x, r * 0.98);
}

const cache = new Map<string, string>();
function art(key: string, paint: (x: Ctx) => void): string {
  if (!cache.has(key)) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    if (!x) return '';
    x.translate(64, 60);
    paint(x);
    cache.set(key, c.toDataURL());
  }
  return cache.get(key)!;
}
/** Casa do mural. */
export const cellArt = (v: number) => art(`c${v}`, (x) => draw(x, v, false, 50));
/** Balão da fila: comum ou especial. */
export const ballArt = (q: number) => art(`q${q}`, (x) => draw(x, q, q >= arcade.RAIO, 50));

export const goalArt = (g: arcade.BaloesGoal): string =>
  g.kind === 'cor'
    ? cellArt(g.color!)
    : g.kind === 'presente'
      ? cellArt(arcade.PRESENTE)
      : g.kind === 'laco'
        ? cellArt(arcade.LACO + 2)
        : art(g.kind, (x) => {
            if (g.kind === 'limpar')
              for (const [k, a, b] of [
                [0, -34, -26],
                [2, 34, -26],
                [1, 0, 22],
              ] as const) {
                x.save();
                x.translate(a, b);
                draw(x, k, false, 28);
                x.restore();
              }
            else {
              x.save();
              x.translate(0, -20);
              draw(x, 3, false, 34);
              x.restore();
              x.fillStyle = '#fff';
              poly(x, [
                [-26, 34],
                [26, 34],
                [0, 62],
              ]);
              x.fill();
            }
          });
export const goalName = (g: arcade.BaloesGoal): string =>
  g.kind === 'cor'
    ? BALLOON_NAMES[g.color!]!
    : { limpar: 'Limpar o mural', presente: 'Presentes', laco: 'Laços', solto: 'Derrubar' }[g.kind];
