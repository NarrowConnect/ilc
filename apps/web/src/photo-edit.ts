import { STORY_BGS, type StoryBg } from '@nd/shared';

/**
 * Edição da foto antes de publicar (doc 28, seção 9). A prévia usa CSS e um filtro SVG; o arquivo final
 * usa canvas. As duas saem das mesmas contas daqui (`placeOf` e `matrixOf`), para o publicado ser igual ao
 * que se viu. O filtro é aplicado ponto a ponto porque o Safari não aceita filtro no canvas.
 */
export const FILTERS = [
  ['original', 'Original'],
  ['aurora', 'Aurora'],
  ['litoral', 'Litoral'],
  ['cerrado', 'Cerrado'],
  ['nevoa', 'Névoa'],
  ['noturno', 'Noturno'],
  ['arquivo', 'Arquivo'],
  ['grafite', 'Grafite'],
] as const;
export type FilterId = (typeof FILTERS)[number][0];

export interface Tune {
  filter: FilterId;
  /** De -100 a 100; zero não muda nada. */
  light: number;
  contrast: number;
  color: number;
  warmth: number;
}
export interface PhotoEdit extends Tune {
  /** Zoom sobre a foto inteira na moldura (1 = inteira). */
  s: number;
  /** Deslocamento do centro, em fração da moldura. */
  x: number;
  y: number;
  /** Quartos de volta. */
  quarter: number;
  /** Inclinação fina, em graus. */
  tilt: number;
  flip: boolean;
}
export const NO_EDIT: PhotoEdit = {
  s: 1,
  x: 0,
  y: 0,
  quarter: 0,
  tilt: 0,
  flip: false,
  filter: 'original',
  light: 0,
  contrast: 0,
  color: 0,
  warmth: 0,
};
export interface Stroke {
  color: string;
  /** Largura do traço e pontos, em fração da LARGURA da moldura. */
  w: number;
  pts: [number, number][];
}

// ───────────── cor ─────────────

/** Três linhas (R, G, B) de quatro números: pesos de R, G e B e a soma, em escala de 0 a 1. */
export type Matrix = number[];
const ID: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
/** Aplica `b` depois de `a`. */
const then = (a: Matrix, b: Matrix): Matrix =>
  [0, 1, 2].flatMap((r) =>
    [0, 1, 2, 3].map(
      (c) =>
        b[r * 4]! * a[c]! +
        b[r * 4 + 1]! * a[4 + c]! +
        b[r * 4 + 2]! * a[8 + c]! +
        (c === 3 ? b[r * 4 + 3]! : 0),
    ),
  );
const gain = (r: number, g: number, b: number, add = 0): Matrix => [r, 0, 0, add, 0, g, 0, add, 0, 0, b, add];
const contrast = (k: number) => gain(k, k, k, 0.5 - 0.5 * k);
const saturate = (k: number): Matrix => {
  const [lr, lg, lb] = [0.213, 0.715, 0.072];
  const row = (i: number) => [lr, lg, lb].map((l, j) => l * (1 - k) + (i === j ? k : 0));
  return [...row(0), 0, ...row(1), 0, ...row(2), 0];
};
const LOOK: Record<FilterId, Matrix[]> = {
  original: [],
  aurora: [gain(1.1, 1.02, 0.92), saturate(1.15)],
  litoral: [gain(0.94, 1.02, 1.12), saturate(1.12)],
  cerrado: [saturate(1.2), contrast(1.06), gain(1.04, 1, 0.92)],
  nevoa: [contrast(0.82), saturate(0.8), gain(1, 1, 1.02, 0.06)],
  noturno: [contrast(1.25), saturate(0.85), gain(0.9, 0.95, 1.08)],
  arquivo: [saturate(0.25), gain(1.12, 1, 0.8, 0.02)],
  grafite: [saturate(0), contrast(1.15)],
};
export function matrixOf(t: Tune): Matrix {
  const k = 1 + t.light / 200;
  const w = t.warmth / 100;
  return [
    ...LOOK[t.filter],
    gain(k, k, k),
    contrast(1 + t.contrast / 200),
    saturate(1 + t.color / 100),
    gain(1 + 0.14 * w, 1, 1 - 0.14 * w),
  ].reduce(then, ID);
}
export const isTuned = (t: Tune) =>
  t.filter !== 'original' || !!(t.light || t.contrast || t.color || t.warmth);
/** Valores do `feColorMatrix`, que tem cinco colunas e a linha da transparência. */
export const svgMatrix = (m: Matrix) =>
  [0, 1, 2].map((r) => `${m[r * 4]} ${m[r * 4 + 1]} ${m[r * 4 + 2]} 0 ${m[r * 4 + 3]}`).join(' ') +
  ' 0 0 0 1 0';

function paint(ctx: CanvasRenderingContext2D, m: Matrix) {
  const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const d = img.data;
  const [a, b, c, e, f, g, h, i, j, k, l, o] = m as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const [ae, ai, ao] = [e * 255, i * 255, o * 255];
  for (let p = 0; p < d.length; p += 4) {
    const [r, gr, bl] = [d[p]!, d[p + 1]!, d[p + 2]!];
    // O próprio array limita de 0 a 255.
    d[p] = a * r + b * gr + c * bl + ae;
    d[p + 1] = f * r + g * gr + h * bl + ai;
    d[p + 2] = j * r + k * gr + l * bl + ao;
  }
  ctx.putImageData(img, 0, 0);
}

// ───────────── lugar da foto na moldura ─────────────

/** Tamanho da foto em fração da moldura, antes de zoom e giro, e o zoom que preenche a moldura toda. */
export function placeOf(w: number, h: number, ratio: number, quarter: number) {
  const turned = quarter % 2 !== 0;
  const [bw, bh] = turned ? [h, w] : [w, h];
  const [fitW, fitH] = [ratio / bw, 1 / bh];
  const k = Math.min(fitW, fitH);
  return { w: (w * k) / ratio, h: h * k, cover: Math.max(fitW, fitH) / k };
}
/** Na publicação, a foto não sai de dentro da moldura. */
export function keepInside(e: PhotoEdit, w: number, h: number, ratio: number): PhotoEdit {
  const p = placeOf(w, h, ratio, e.quarter);
  const s = Math.min(6, Math.max(1, e.s));
  // Lado da foto já girada, em fração do lado da moldura.
  const [fw, fh] = e.quarter % 2 ? [p.h / ratio, p.w * ratio] : [p.w, p.h];
  const lim = (v: number, side: number) => {
    const max = Math.max(0, (side * s - 1) / 2);
    return Math.min(max, Math.max(-max, v));
  };
  return { ...e, s, x: lim(e.x, fw), y: lim(e.y, fh) };
}
export const isMoved = (e: PhotoEdit) => e.s !== 1 || !!(e.x || e.y || e.tilt);
const isTouched = (e: PhotoEdit) => isMoved(e) || isTuned(e) || e.quarter % 4 !== 0 || e.flip;

// ───────────── arquivo final ─────────────

const MAX_SIDE = 1600;
const FRAME_W = 1080;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
}
async function loadImage(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
/** Desenha a foto centrada em (cx, cy) com giro e espelho. */
function stamp(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  w: number,
  h: number,
  e: PhotoEdit,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(((e.quarter * 90 + e.tilt) * Math.PI) / 180);
  ctx.scale(e.flip ? -1 : 1, 1);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}
function backdrop(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const { width: W, height: H } = ctx.canvas;
  // Reduzir a poucos pontos e ampliar de volta desfoca em qualquer navegador.
  const [small, s] = canvas(10, (10 * H) / W);
  // A prévia também mostra o fundo 24% maior.
  const k = 1.24 * Math.max(small.width / img.naturalWidth, small.height / img.naturalHeight);
  const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
  s.imageSmoothingQuality = 'high';
  s.drawImage(img, (small.width - w) / 2, (small.height - h) / 2, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, W, H);
}
function draw(ctx: CanvasRenderingContext2D, strokes: Stroke[]) {
  const W = ctx.canvas.width;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const s of strokes) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.w * W;
    ctx.beginPath();
    s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * W, y * W) : ctx.moveTo(x * W, y * W)));
    if (s.pts.length === 1) ctx.lineTo(s.pts[0]![0] * W + 0.1, s.pts[0]![1] * W);
    ctx.stroke();
  }
}

/**
 * Gera o arquivo a enviar. Devolve `null` quando não há foto nem desenho, e a própria foto quando nada
 * mudou (assim um GIF continua animado).
 */
export async function renderPhoto(o: {
  photo: { file: File; url: string } | null;
  edit: PhotoEdit;
  ratio: number;
  strokes?: Stroke[];
  bg?: StoryBg;
}): Promise<File | null> {
  const { photo, edit: e, ratio, strokes = [] } = o;
  if (!strokes.length && (!photo || !isTouched(e))) return photo?.file ?? null;
  const img = photo ? await loadImage(photo.url) : null;
  let cv: HTMLCanvasElement;
  if (img && !isMoved(e) && !strokes.length) {
    // Foto inteira: guarda só a foto, e a moldura continua sendo montada na tela.
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
    const [c, ctx] = e.quarter % 2 ? canvas(h, w) : canvas(w, h);
    stamp(ctx, img, c.width / 2, c.height / 2, w, h, e);
    if (isTuned(e)) paint(ctx, matrixOf(e));
    cv = c;
  } else {
    const [c, ctx] = canvas(FRAME_W, FRAME_W / ratio);
    if (img) {
      backdrop(ctx, img);
      const p = placeOf(img.naturalWidth, img.naturalHeight, ratio, e.quarter);
      stamp(
        ctx,
        img,
        c.width * (0.5 + e.x),
        c.height * (0.5 + e.y),
        p.w * e.s * c.width,
        p.h * e.s * c.height,
        e,
      );
      if (isTuned(e)) paint(ctx, matrixOf(e));
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, c.height);
      STORY_BGS[o.bg ?? 'noite'].forEach((color, i) => g.addColorStop(i, color));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    draw(ctx, strokes);
    cv = c;
  }
  const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Não foi possível preparar a foto');
  return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
}
