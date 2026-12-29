// Cenas do plano da cidade com um bloco por cidadão (doc 58). `cena` escolhe o desenho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ornament } from '../../apps/web/src/world/harbor-models';
import { C, Mb, modelGeometry } from '../../apps/web/src/world/models';
import { worldKind } from '../../packages/shared/src/world';
import { taxi, tecoteco } from './cidade-pecas';
import * as E from './evolucao-pecas';
import * as B from './blocos-pecas';
import { ENFEITES } from './blocos-enfeites';
import { fogueira, JUNINA, varal } from './blocos-junina';
import { ponte, veleiro } from './blocos-pontes';
import { box, cam, city, F, H, hud, ico, look, person, put, renderer, scene, sky, W } from './kit';

const cena = new URLSearchParams(location.search).get('cena') ?? 'capa';
cam.near = 1;
cam.far = 900;

// ───────────── Montagem ─────────────
let bag: THREE.BufferGeometry[] = [];
type Temporada = 'primavera' | 'junina' | 'inverno' | 'patria';
let temporada: Temporada | null = null;
const FOLHAS = [C.leaf, C.leafDark, C.leafLight, C.pine].map((c) => new THREE.Color(c));
/** A roupa da estação: neve em tudo o que olha para cima, ou árvores floridas. */
const veste = (g: THREE.BufferGeometry, x: number, z: number) => {
  if (temporada !== 'inverno' && temporada !== 'primavera') return;
  const [p, n, c] = ['position', 'normal', 'color'].map(
    (k) => g.getAttribute(k) as THREE.BufferAttribute,
  ) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
  const h = Math.abs(Math.sin(x * 12.9 + z * 78.2)) % 1;
  const flor = new THREE.Color(h < 0.34 ? '#f27fa6' : h < 0.6 ? '#fbb9d0' : '#d9b3f0');
  const neve = new THREE.Color('#f4f9fe');
  for (let i = 0; i < c.count; i++) {
    const [r, v, b] = [c.getX(i), c.getY(i), c.getZ(i)];
    const verde = FOLHAS.some((f) => Math.abs(f.r - r) + Math.abs(f.g - v) + Math.abs(f.b - b) < 0.02);
    if (temporada === 'primavera') {
      if (verde && p.getY(i) > 0.22 && h < 0.8) c.setXYZ(i, flor.r, flor.g, flor.b);
    } else if (n.getY(i) > 0.42) {
      const rua = Math.max(r, v, b) - Math.min(r, v, b) < 0.09 && r < 0.25;
      const k = rua ? 0.3 : 0.93;
      c.setXYZ(i, r + (neve.r - r) * k, v + (neve.g - v) * k, b + (neve.b - b) * k);
    }
  }
};
const g0 = (
  geo: THREE.BufferGeometry,
  x: number,
  z: number,
  o: { y?: number; r?: number; s?: number } = {},
) => {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (o.s) g.scale(o.s, o.s, o.s);
  if (o.r) g.rotateY(o.r);
  g.translate(x, o.y ?? 0, z);
  veste(g, x, z);
  bag.push(g);
};
/** Lotes ocupados por prédios públicos, para a conta do centro. */
let ocupados = 0;
const kind = (k: string, x: number, z: number, o: { mask?: number; s?: number; st?: B.Estilo } = {}) => {
  const d = worldKind(k);
  const [w, h] = d ? [d.w, d.h] : [1, 1];
  const s = o.s ?? 1;
  g0(
    B.pinta(modelGeometry(k, o.mask ?? 0), o.st ?? 'classico')
      .clone()
      .translate(-w / 2, 0, -h / 2),
    x + (w * s) / 2,
    z + (h * s) / 2,
    { s },
  );
  return w * h;
};
const publico = (k: string, x: number, z: number) => (ocupados += kind(k, x, z));
const fecha = () => {
  const g = mergeGeometries(bag, false)!;
  const m = new THREE.Mesh(g, city);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  bag = [];
  return g.getAttribute('position').count / 3;
};
const plano = (x: number, z: number, w: number, d: number, cor: string, y = 0.012) =>
  g0(new Mb().box(w, 0.012, d, cor, 0, 0, 0).build(), x + w / 2, z + d / 2, { y });
const sol = (at: number[], t: number[], size: number) => {
  scene.add(new THREE.HemisphereLight('#ffffff', '#9aa58a', 1.7));
  const s = new THREE.DirectionalLight('#fff1d6', 2.3);
  s.position.set(at[0]!, at[1]!, at[2]!);
  s.target.position.set(t[0]!, t[1]!, t[2]!);
  s.castShadow = true;
  s.shadow.mapSize.set(8192, 8192);
  Object.assign(s.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 400 });
  s.shadow.bias = -0.0005;
  s.shadow.normalBias = 0.04;
  scene.add(s, s.target);
};
const gente = (x: number, z: number, shirt: string, r = 0, s = 0.36) => {
  const p = person({
    skin: ['#c98d5f', '#8a5a3c', '#e8b98f'][Math.abs(Math.round(x * 7 + z)) % 3]!,
    hair: '#33241c',
    shirt,
    pants: '#33415c',
  });
  p.scale.setScalar(s);
  put(p, x, 0.03, z).rotation.y = r;
};
/** Etiqueta em HTML presa a um ponto da cena. */
const marcas: string[] = [];
const marca = (x: number, y: number, z: number, c: string, h: string) => {
  cam.updateMatrixWorld();
  const v = new THREE.Vector3(x, y, z).project(cam);
  marcas.push(
    `<div class="${c}" style="left:${(((v.x + 1) / 2) * W).toFixed(1)}px;top:${(((1 - v.y) / 2) * H).toFixed(1)}px">${h}</div>`,
  );
  hud(marcas.join(''));
};

// ───────────── O bloco de um cidadão (9 × 9 lotes, nove parcelas de 3 × 3) ─────────────
/** Ordem em que as parcelas abrem: da rua da frente para o fundo. [coluna, linha] */
const ORDEM: [number, number][] = [
  [1, 2],
  [0, 2],
  [2, 2],
  [1, 1],
  [0, 1],
  [2, 1],
  [1, 0],
  [0, 0],
  [2, 0],
];
type Parcela =
  | 'casa1'
  | 'casa2'
  | 'casa3'
  | 'empresa1'
  | 'empresa2'
  | 'empresa3'
  | 'horta'
  | 'olaria'
  | 'atelie'
  | 'lojinha'
  | 'postinho'
  | 'pracinha'
  | 'jardim'
  | 'escolinha'
  | 'pomar'
  | 'lago';
const RECEITA: Parcela[] = [
  'casa3',
  'empresa2',
  'horta',
  'pracinha',
  'olaria',
  'postinho',
  'atelie',
  'pomar',
  'lojinha',
];
const EMP = [
  ['fazenda', 'moinho', 'padaria'],
  ['madeireira', 'serraria', 'marcenaria'],
  ['mineradora', 'siderurgica', 'maquinas'],
];
type Opc = {
  nivel: number;
  seed?: number;
  estilo?: B.Estilo;
  feio?: boolean;
  receita?: Parcela[];
  simples?: boolean;
  /** Estilo próprio de um prédio, no lugar do estilo do bloco. */
  cada?: Partial<Record<Parcela, B.Estilo>>;
};
/** Enfeite que a temporada põe na frente de cada prédio. */
function festa(p: Parcela, x: number, z: number, seed: number) {
  const m = new Mb();
  const casa = p.startsWith('casa');
  if (temporada === 'inverno') {
    m.cone(0.3, 0.75, C.pine, -1.2, 0, 1.15, 8)
      .cone(0.21, 0.42, '#f7fbff', -1.2, 0.5, 1.15, 8)
      .ball(0.06, C.gold, -1.2, 0.95, 1.15, 1);
    for (let i = 0; i < 6; i++)
      m.ball(
        0.035,
        [C.red, C.gold, C.roofBlue][i % 3]!,
        -1.2 + Math.cos(i * 1.1) * 0.23,
        0.2 + (i % 3) * 0.12,
        1.15 + Math.sin(i * 1.1) * 0.23,
        1,
      );
    if (casa || seed % 3 === 0)
      m.ball(0.2, C.white, 1.15, 0.17, 1.15, 1)
        .ball(0.14, C.white, 1.15, 0.43, 1.15, 1)
        .ball(0.1, C.white, 1.15, 0.63, 1.15, 1)
        .cyl(0.075, 0.075, 0.13, C.dark, 1.15, 0.7, 1.15)
        .box(0.28, 0.05, 0.28, C.red, 1.15, 0.51, 1.15);
  } else if (temporada === 'primavera') {
    for (let i = 0; i < 15; i++) {
      const fx = -1.35 + i * 0.193;
      if (Math.abs(fx) > 0.25)
        m.ball(0.075, C.leaf, fx, 0.05, 1.36).ball(
          0.06,
          [C.red, C.gold, C.purple, C.pink][(i + seed) % 4]!,
          fx,
          0.15,
          1.36,
          1,
        );
    }
  } else {
    const nacao = temporada === 'patria';
    for (const s of [-1.38, 1.38]) {
      if (nacao) m.flag(s, 1.36, 0, 1.45);
      else m.cyl(0.035, 0.045, 1.35, C.wood, s, 0, 1.36, 6);
    }
    varal(m, 2.7, nacao ? 1.1 : 1.32, 1.36, nacao ? [C.navy, C.gold, C.white] : undefined);
    if (!nacao && (casa || seed % 3 === 0)) fogueira(m, 1.05, 1.0, 0.8);
    if (nacao)
      [C.gold, C.navy, C.white].forEach((c, i) =>
        m
          .cyl(0.008, 0.008, 1, C.metal, 1.1 + i * 0.1, 0.2, 1.1, 4)
          .ball(0.14, c, 1.0 + i * 0.17, 1.25 + (i % 2) * 0.2, 1.1, 1),
      );
  }
  const t = temporada;
  temporada = null;
  g0(m.build(), x, z);
  temporada = t;
}
function parcela(p: Parcela, x: number, z: number, o: Opc) {
  if (temporada) festa(p, x + 1.5, z + 1.5, Math.round(Math.abs(x + z * 3)));
  const seed = o.seed ?? 0;
  const [cx, cz] = [x + 1.5, z + 1.5];
  const st = o.cada?.[p] ?? o.estilo ?? 'classico';
  const flor = (dx: number, dz: number, i = 0) =>
    o.feio ? g0(B.mato(i), cx + dx, cz + dz) : g0(B.canteiro(i + seed), cx + dx, cz + dz);
  if (p.startsWith('casa')) {
    const n = Number(p.slice(4));
    g0(B.caminho(st, 0.5, 1.1), cx, cz + 1);
    g0(B.casa(st, n), cx, cz - 0.25);
    flor(-0.95, 1.05, 1);
    flor(0.95, 1.05, 2);
    if (!o.simples)
      g0(ornament(['fonte', 'gnomo', 'cerejeira', 'banco'][seed % 4]!).build(), cx + 1.12, cz + 0.45, {
        s: 1.5,
      });
  } else if (p.startsWith('empresa')) {
    const n = Number(p.slice(7));
    const l = EMP[seed % 3]!;
    plano(x + 0.15, z + 0.15, 2.7, 2.7, B.chao(st));
    if (n === 1) kind(l[0]!, x + 0.4, z + 0.4, { s: 2.1, st });
    else
      [l[1]!, l[0]!, l[2]!]
        .slice(0, n)
        .forEach((k, i) => kind(k, x + [0.15, 1.45, 0.8][i]!, z + [0.1, 0.35, 1.55][i]!, { s: 1.35, st }));
  } else if (p === 'pomar') {
    for (let i = 0; i < 9; i++)
      g0(B.fruteira(o.feio, i), x + 0.6 + (i % 3) * 0.9, z + 0.6 + Math.floor(i / 3) * 0.9);
  } else if (p === 'jardim') {
    for (let i = 0; i < 4; i++) flor(i % 2 ? 0.75 : -0.75, i > 1 ? 0.75 : -0.75, i);
    g0(ornament('fonte').build(), cx, cz, { s: 2.4 });
  } else g0(B.PECAS[p as keyof typeof B.PECAS](st), cx, cz);
}
/** Bloco largado: o verde seca e o resto desbota. */
const desbota = (g: THREE.BufferGeometry) => {
  const c = g.getAttribute('color') as THREE.BufferAttribute;
  const seco = new THREE.Color('#a89a52');
  for (let i = 0; i < c.count; i++) {
    const [r, v, b] = [c.getX(i), c.getY(i), c.getZ(i)];
    const k = v > r * 1.05 && v > b ? 0.85 : 0.22;
    c.setXYZ(i, r + (seco.r * 0.8 - r) * k, v + (seco.g * 0.8 - v) * k, b + (seco.b * 0.8 - b) * k);
  }
};
function bloco(x: number, z: number, o: Opc) {
  if (!o.feio) return montaBloco(x, z, o);
  const antes = bag;
  bag = [];
  montaBloco(x, z, o);
  bag.forEach(desbota);
  bag = [...antes, ...bag];
}
/** Bloco de quem a pessoa não segue: só os volumes, sem detalhe. */
function silhueta(x: number, z: number, seed: number, nivel: number) {
  plano(x, z, 9, 9, '#bcd3c0', 0.004);
  const m = new Mb();
  ORDEM.forEach(([c, l], i) => {
    const [px, pz] = [c * 3 + 1.5, l * 3 + 1.5];
    const k = (i * 5 + seed) % 4;
    if (i >= nivel || k === 3) m.box(2.2, 0.12, 2.2, '#a9c4af', px, 0, pz);
    else m.box(1.7, [1.25, 0.8, 0.6][k]!, 1.2, '#93aeb4', px, 0, pz);
  });
  g0(m.build(), x, z);
}
function montaBloco(x: number, z: number, o: Opc) {
  const rec = o.receita ?? RECEITA;
  plano(x, z, 9, 9, o.feio ? '#b9b767' : C.grass, 0.004);
  ORDEM.forEach(([c, l], i) => {
    const [px, pz] = [x + c * 3, z + l * 3];
    if (i < o.nivel) return parcela(rec[i]!, px, pz, o);
    // Parcela fechada: mato alto e cerca.
    plano(px + 0.06, pz + 0.06, 2.88, 2.88, C.grassDark);
    if (!o.simples) g0(B.cerca(2.8), px + 1.5, pz + 1.5);
    for (let k = 0; k < (o.simples ? 3 : 7); k++) {
      const [a, b] = [((k * 1.37 + i * 0.7 + (o.seed ?? 0)) % 2.2) + 0.4, ((k * 0.83 + i * 1.1) % 2.2) + 0.4];
      if (k % 3 === 2) g0(new Mb().pine(0, 0, 1.6).build(), px + a, pz + b);
      else g0(k % 2 ? new Mb().tree(0, 0, 1.5).build() : B.moita(), px + a, pz + b);
    }
  });
  if (o.feio)
    for (let i = 0; i < 34; i++)
      g0(i % 4 ? B.mato(i) : B.saco(), x + 0.4 + ((i * 2.7) % 8.3), z + [2.95, 5.9, 8.75][i % 3]!, {
        s: 1.35,
      });
}
// ───────────── Ilhas e pontes ─────────────
/** De uma ilha à outra: 12 de terra e 5 de água. */
const PASSO = 17;
/** Canto da ilha na posição (bx, by). O centro ocupa as posições 0 a 2 por 0 e 1. */
const ilhaX = (bx: number) => bx * PASSO - 2.5;
const ilhaZ = (by: number) => by * PASSO - 4;
const MEIO = 5.5;
const mar = () => {
  put(box(1600, 0.2, 1600, '#4db9e0', 0.01), 20, -0.75, 20).castShadow = false;
  const m = new Mb();
  for (let i = 0; i < 1500; i++)
    m.box(
      0.8 + (i % 3) * 0.5,
      0.02,
      0.08,
      '#8fd8ef',
      ((i * 37.7) % 420) - 190,
      -0.65,
      ((i * 61.13) % 420) - 230,
    );
  const o = new THREE.Mesh(m.build(), city);
  o.receiveShadow = true;
  scene.add(o);
};
/** Terra com praia em volta. */
const terra = (x: number, z: number, w: number, d: number, cor: string = C.grass) => {
  const g = temporada === 'inverno' ? '#edf4fa' : cor;
  put(box(w, 0.3, d, g, 0.05), x + w / 2, -0.155, z + d / 2);
  put(box(w + 0.7, 0.55, d + 0.7, cor === C.grass ? C.sand : '#dfe3dc', 0.2), x + w / 2, -0.42, z + d / 2);
};
/** Rua em anel, em volta das quadras. */
const anel = (x: number, z: number, nx = 1, nz = 1) => {
  const r = new Set<string>();
  for (let a = 0; a < nx; a++)
    for (let b = 0; b < nz; b++)
      for (let i = 0; i <= 10; i++)
        for (const [u, v] of [
          [a * 10 + i, b * 10],
          [a * 10 + i, b * 10 + 10],
          [a * 10, b * 10 + i],
          [a * 10 + 10, b * 10 + i],
        ])
          r.add(`${u},${v}`);
  for (const k of r) {
    const [u, v] = k.split(',').map(Number) as [number, number];
    const t = (a: number, b: number) => r.has(`${a},${b}`);
    kind('rua', x + u, z + v, {
      mask: (t(u, v - 1) ? 1 : 0) | (t(u + 1, v) ? 2 : 0) | (t(u, v + 1) ? 4 : 0) | (t(u - 1, v) ? 8 : 0),
    });
  }
};
/** Terra e rua da ilha de um cidadão, com o canto em (x, z). */
const base = (x: number, z: number, cor?: string) => {
  terra(x - 0.5, z - 0.5, 12, 12, cor);
  anel(x, z);
};
/** Ponte que sai da ilha em (x, z) para a direita ou para baixo. */
const liga = (x: number, z: number, lado: 'd' | 'b', o: { simples?: boolean; obra?: number } = {}) => {
  const g = ponte({ l: 6.1, ...o });
  if (lado === 'd') g0(g, x + 14, z + MEIO);
  else g0(g, x + MEIO, z + 14, { r: Math.PI / 2 });
};
/** Ilha sem dono: só árvores, sem rua e sem ponte. */
function vaga(x: number, z: number) {
  terra(x + 1, z + 1, 9, 9);
  for (let k = 0; k < 11; k++)
    kind(k % 2 ? 'pinheiro' : 'arvore', x + 1.8 + ((k * 3.7) % 6.8), z + 1.8 + ((k * 5.3) % 6.8), { s: 1.4 });
}
const barcos = (l: [number, number][]) =>
  l.forEach(([x, z], i) =>
    g0(veleiro([C.red, C.navy, C.gold, C.roofTeal][i % 4]!), x, z, { y: -0.68, r: i * 1.3, s: 1.25 }),
  );
/** Uma ilha, com as pontes e as vizinhas. */
function cenaBloco(o: Opc, viz: Opc[] = []) {
  bloco(1, 1, o);
  base(0, 0);
  const v: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [-1, -1],
    [1, -1],
    [0, 1],
    [-1, 1],
    [1, 1],
  ];
  v.forEach(([a, b], i) => {
    bloco(
      a * PASSO + 1,
      b * PASSO + 1,
      viz[i] ?? { nivel: [5, 8, 6, 9, 3, 4, 7, 6][i]!, seed: i + 1, estilo: ESTILOS[i % 5], simples: true },
    );
    base(a * PASSO, b * PASSO);
  });
  for (const a of [-1, 0, 1]) for (const b of [-1, 0]) liga(a * PASSO, b * PASSO, 'b');
  for (const a of [-1, 0]) for (const b of [-1, 0, 1]) liga(a * PASSO, b * PASSO, 'd');
  barcos([
    [13.6, 13.4],
    [-3, 14.5],
    [14.6, -3],
  ]);
}
const ESTILOS: B.Estilo[] = ['classico', 'campo', 'moderno', 'praia', 'colonial'];

// ───────────── O centro 4 × 2 ─────────────
const CENTRO: [string, number, number][][] = [
  [
    ['palacio', 0, 0],
    ['congresso', 5, 0],
    ['praca', 3, 5],
    ['banco_central', 0, 6],
    ['tribunal', 7, 6],
  ],
  [
    ['ministerio', 0, 0],
    ['ministerio', 3, 0],
    ['ministerio', 6, 0],
    ['diario', 0, 4],
    ['arquivo', 5, 4],
    ['delegacia', 0, 7],
    ['bombeiros', 5, 7],
  ],
  [
    ['escola', 0, 0],
    ['universidade', 5, 0],
    ['academia', 0, 3],
    ['escola_tecnica', 5, 3],
    ['museu', 0, 7],
    ['creche', 5, 7],
  ],
  [['laboratorio', 0, 0]],
  [
    ['estadio', 0, 0],
    ['teatro', 5, 0],
    ['parque', 0, 5],
    ['quadra', 3, 5],
    ['lago', 6, 4],
    ['coreto', 3, 7],
    ['feira', 6, 7],
  ],
  [
    ['hospital', 0, 0],
    ['posto_saude', 5, 0],
    ['pronto_socorro', 0, 3],
    ['central_reciclagem', 5, 3],
    ['caixa_dagua', 0, 6],
    ['tratamento_agua', 6, 6],
    ['tratamento_esgoto', 2, 6],
  ],
  [
    ['mercado', 0, 0],
    ['fabrica', 3, 0],
    ['armazem', 6, 0],
    ['quartel', 0, 4],
    ['terminal_onibus', 5, 3],
    ['ponto_taxi', 6, 7],
  ],
  [],
];
export const NOMES = [
  'Governo',
  'Ministérios e segurança',
  'Educação',
  'Pesquisas',
  'Lazer e jogos',
  'Saúde e saneamento',
  'Economia e transporte',
  'Construções futuras',
];
function centro() {
  CENTRO.forEach((l, i) => {
    const [x, z] = [(i % 4) * 10 + 1, Math.floor(i / 4) * 10 + 1];
    plano(x, z, 9, 9, '#c9e3a4', 0.004);
    const cheio = new Set<string>();
    for (const [k, a, b] of l) {
      publico(k, x + a, z + b);
      const d = worldKind(k)!;
      for (let u = 0; u < d.w; u++) for (let v = 0; v < d.h; v++) cheio.add(`${a + u},${b + v}`);
    }
    if (i === 3) {
      g0(E.solar(), x + 3.4, z + 0.1);
      g0(E.estufa(), x + 6.4, z + 0.1);
      g0(E.observatorio(), x + 0.1, z + 3.5);
      g0(E.antena(), x + 4.2, z + 4.2, { s: 1.3 });
      g0(E.foguete(), x + 7, z + 4.6, { s: 1.2 });
      for (const [a, b] of [
        [0, 6.4],
        [3.1, 6.4],
        [6.2, 6.4],
      ] as const)
        g0(B.reserva(2.6, 2.3), x + a + 1.4, z + b + 1.2);
    } else if (i === 7) {
      for (let k = 0; k < 6; k++)
        g0(B.reserva(2.6, 3.9), x + 1.5 + (k % 3) * 3, z + 2.2 + Math.floor(k / 3) * 4.5);
    } else
      for (let a = 0; a < 9; a++)
        for (let b = 0; b < 9; b++)
          if (!cheio.has(`${a},${b}`) && (a * 5 + b * 3) % 7 === 0) kind('arvore', x + a, z + b);
  });
}
// ───────────── A costa: aeroporto e porto ─────────────
/** Tamanho do porto e do aeroporto pelas faixas da cidade: 1, 3, 5 e 8 ou mais. */
const tamanhoCosta = (n: number) => (n >= 8 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : 1);
function costa(x0: number, x1: number, t: number) {
  const i = t - 1;
  terra(x0, 21, x1 - x0, 13);
  plano(x0 + 1, 21.35, x1 - x0 - 2, 0.9, C.asphalt, 0.01);
  // O aeroporto cresce para a esquerda; a ponta direita da pista não sai do lugar.
  const pista = [17, 30, 44, 60][i]!;
  g0(E.pista(pista), 21 - pista, 28.6);
  if (t === 4) {
    g0(E.pista(pista), 21 - pista, 31.4);
    for (const x of [-34, -10, 17]) plano(x, 30.6, 1.6, 0.8, C.asphalt);
  }
  const patio = [9, 16, 31, 48][i]!;
  g0(new Mb().box(patio, 0.025, 2.4, C.asphalt, patio / 2, 0, 1.2).build(), 13 - patio, 26.4);
  g0(E.terminal(), t === 1 ? 3.6 : -1, t === 1 ? 23.9 : 23, { s: t === 1 ? 0.75 : 1.1 });
  if (t > 2) g0(E.terminal(), -10.4, 23, { s: 1.1 });
  if (t > 3) g0(E.terminal(), -19.8, 23, { s: 1.1 });
  g0(E.torre(), t === 1 ? 10.6 : 9.5, t === 1 ? 23.9 : 23.2, { s: [0.8, 1.2, 1.5, 1.9][i]! });
  if (t > 2) for (let k = 0; k < (t > 3 ? 3 : 1); k++) g0(hangar(), (t > 3 ? -24 : -14.5) - k * 4.2, 24);
  const cores = [undefined, C.red, C.roofTeal, C.gold, C.navy];
  if (t === 1) {
    g0(tecoteco().build(), 6.4, 27.6, { y: 0.44, r: Math.PI / 2 });
    g0(tecoteco(C.gold).build(), 9.6, 27.6, { y: 0.44, r: Math.PI / 2 });
  } else {
    const parados = [0, 2, 5, 8][i]!;
    for (let k = 0; k < parados; k++)
      g0(E.aviao(cores[k % 5]), 5.4 - k * 4.4, 27.2, { y: 0.4, r: Math.PI / 2 });
    g0(E.aviao(C.roofTeal), -5, 29.6, { y: 0.4 });
    if (t > 3) g0(E.aviao(C.red), -24, 32.4, { y: 0.4, s: 1.35 });
  }
  // O porto cresce para a direita, um berço de 13 lotes por vez.
  const bercos = [1, 2, 3, 5][i]!;
  const l = bercos * 13;
  const antes = bag;
  bag = [];
  g0(
    new Mb().box(7, 0.06, l, C.stoneDark, 0, 0, 0).box(0.2, 0.12, l, C.gold, 3.3, 0, 0).build(),
    -1.4,
    l / 2,
  );
  for (let k = 0; k < bercos; k++) {
    const d = l - (k + 1) * 13;
    g0(E.patio(3, 8, 1 + k * 2), -4.6, d + 1);
    for (const g of [3, 8.5]) g0(E.guindaste(), 0.6, d + g, { s: 1.25 });
    g0(
      E.navio([1, 0.5, 0.8, 1, 0.4][k]!, [C.navy, '#8a3530', '#2f6b5a', C.navy, '#8a3530'][k]!),
      4.2,
      d + 7,
      {
        y: -0.35,
        s: 1.25,
      },
    );
  }
  const p = mergeGeometries(bag, false)!
    .rotateY(-Math.PI / 2)
    .translate(23 + l, 0, 31.6);
  bag = antes;
  bag.push(p);
  if (t > 2) for (let k = 0; k < (t > 3 ? 7 : 3); k++) g0(E.armazem(), 25 + k * 8.5, 22.6, { s: 1.2 });
  g0(E.farol(), x1 - 2.5, 32, { s: 1.6 });
}
function hangar() {
  const m = new Mb().box(3.6, 1, 2.2, C.metal, 0, 0, 0).box(2.8, 0.8, 0.06, C.dark, 0, 0, 1.1);
  return m.gable(3.8, 0.7, 2.4, C.roofBlue, 0, 1, 0, true).build();
}
/** Largura da ilha da costa, em cada tamanho: [esquerda, direita]. */
const LADOS: [number, number][] = [
  [-3, 43],
  [-13, 54],
  [-27, 67],
  [-43, 93],
];
const DZ = 8.5;
/** A cidade com `n` faixas de ilhas em volta do centro e `cheio` de donos na última. */
function cidade(n: number, cheio = 1, semCarro = false, fundo = n) {
  const [a, b, t] = [-n, 2 + n, -fundo];
  mar();
  // O centro: uma ilha só, com o calçadão de árvores em volta.
  terra(-3, -4.5, 46, 29);
  centro();
  anel(0, 0, 4, 2);
  for (let k = 0; k < 44; k++) {
    const [px, pz] =
      k < 30 ? [-2.4 + (k % 15) * 3.2, k < 15 ? -3 : 23] : [k % 2 ? 41.4 : -2.2, (k - 30) * 1.6 - 0.5];
    if ([3, 20, 37].some((q) => Math.abs(px + 0.5 - q) < 1.6) && k < 30) continue;
    if (k >= 30 && [1.5, 18.5].some((q) => Math.abs(pz + 0.5 - q) < 1.6)) continue;
    kind(k % 3 ? 'arvore' : 'pinheiro', px, pz, { s: 1.5 });
  }
  const tc = tamanhoCosta(n);
  const antes = bag;
  bag = [];
  const nos = scene.children.length;
  costa(...LADOS[tc - 1]!, tc);
  bag.forEach((g) => g.translate(0, 0, DZ));
  scene.children.slice(nos).forEach((o) => (o.position.z += DZ));
  bag = [...antes, ...bag];
  // Pontes do centro: duas para a costa e uma para cada ilha encostada nele.
  const grande = () => ponte({ l: 6.2, grande: true });
  for (const x of [3, 37]) {
    plano(x - 0.8, 21, 1.6, 3.5, C.asphalt, 0.01);
    g0(grande(), x, 27, { r: Math.PI / 2 });
  }
  const tem = new Set<string>();
  const publica = (bx: number, by: number) => bx >= 0 && bx <= 2 && by >= 0;
  let i = 0;
  let donos = 0;
  for (let by = t; by <= 1; by++)
    for (let bx = a; bx <= b; bx++) {
      if (publica(bx, by)) continue;
      const faixa = Math.max(-bx, bx - 2, -by);
      const [x, z] = [ilhaX(bx), ilhaZ(by)];
      const livre = faixa === n && ((i * 7) % 10) / 10 >= cheio;
      i++;
      if (livre) {
        vaga(x, z);
        continue;
      }
      tem.add(`${bx},${by}`);
      donos++;
      const seed = Math.abs(bx * 13 + by * 29);
      const rec = RECEITA.map((_, k) => RECEITA[(k * 2 + (seed % 9)) % 9]!);
      rec[0] = (['casa1', 'casa2', 'casa3'] as const)[Math.max(0, 2 - ((faixa - 1 + seed) % 3))]!;
      bloco(x + 1, z + 1, {
        nivel: Math.max(2, Math.min(9, 10 - faixa * 2 + (seed % 5))),
        seed,
        estilo: ESTILOS[seed % 5],
        receita: rec,
        simples: true,
      });
      base(x, z);
    }
  for (const k of tem) {
    const [bx, by] = k.split(',').map(Number) as [number, number];
    const [x, z] = [ilhaX(bx), ilhaZ(by)];
    if (tem.has(`${bx + 1},${by}`)) liga(x, z, 'd');
    if (tem.has(`${bx},${by + 1}`)) liga(x, z, 'b');
    if (publica(bx + 1, by)) {
      g0(grande(), -5.5, z + MEIO);
      plano(-3, z + MEIO - 0.8, 3, 1.6, C.asphalt, 0.01);
    }
    if (publica(bx - 1, by)) {
      g0(grande(), 45.5, z + MEIO);
      plano(41, z + MEIO - 0.8, 2, 1.6, C.asphalt, 0.01);
    }
    if (publica(bx, by + 1)) {
      g0(grande(), x + MEIO, -7, { r: Math.PI / 2 });
      plano(x + MEIO - 0.8, -4.5, 1.6, 4.5, C.asphalt, 0.01);
    }
  }
  barcos(
    Array.from({ length: 6 + n * 5 }, (_, k) => {
      const [bx, by] = [a + ((k * 3) % (b - a + 1)), t + ((k * 2) % (1 - t))];
      return [ilhaX(bx) + 14 + (k % 3) * 0.4, ilhaZ(by) + 13.6 + (k % 2) * 0.7] as [number, number];
    }).filter(([x, z]) => !(x > -4 && x < 44 && z > -5)),
  );
  if (!semCarro)
    for (let k = 0; k < 40; k++) {
      const g = k % 9 === 0 ? taxi() : E.carro([C.red, C.white, C.gold, C.roofBlue, C.roofTeal][k % 5]!);
      const geo = g instanceof Mb ? g.build() : g;
      if (k % 2) g0(geo, (k * 17.3) % 40, ((k * 3) % 3) * 10 + 0.68);
      else g0(geo, ((k * 5) % 5) * 10 + 0.32, (k * 11.9) % 20, { r: Math.PI / 2 });
    }
  if (!semCarro)
    [...tem].forEach((k, j) => {
      if (j % 2) return;
      const [bx, by] = k.split(',').map(Number) as [number, number];
      g0(E.carro([C.red, C.white, C.gold, C.roofBlue][j % 4]!), ilhaX(bx) + 2 + (j % 7), ilhaZ(by) + 10.68);
    });
  const tri = fecha();
  console.log('cidade', n, 'ilhas', i, 'donos', donos, 'triângulos', tri, 'lotes públicos', ocupados);
}
const dia = () => sky('#8fcff0', '#e4f4f4');
const pil = (i: string, t: string, s = 18) => `${ico(i, s)}${t}`;

/** Retrato de uma peça sozinha. */
const retrato = (f: () => void, z = 1) => {
  dia();
  sol([5, 10, 7], [0, 0, 0], 9);
  put(box(60, 0.3, 60, C.grass, 0.02), 0, -0.16, 0);
  f();
  fecha();
  look([5.2 * z, 4.6 * z, 6.6 * z], [0, 0.45, 0], 21);
};
/** Enfeite sozinho, enquadrado pelo próprio tamanho. */
const miniatura = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const c = min.clone().add(max).multiplyScalar(0.5);
  const t = Math.max(max.y - min.y, 0.62 * Math.hypot(max.x - min.x, max.z - min.z), 0.75);
  retrato(() => g0(g, 0, 0));
  const k = t / 2.45;
  look([c.x + 5.2 * k, c.y + 4.1 * k, c.z + 6.6 * k], [c.x, c.y, c.z], 21);
};
const doBloco = (o: Opc, de = [22, 20, 30], para = [5.5, 0, 5.2], fov = 24, viz: Opc[] = []) => {
  dia();
  sol([18, 34, 26], [5, 0, 5], 26);
  mar();
  cenaBloco(o, viz);
  if (!o.feio)
    for (const [x, z, c, r] of [
      [5.6, 9.9, C.red, 0.4],
      [3.1, 9.7, C.gold, -0.5],
      [8.6, 9.8, C.roofBlue, 0.2],
    ] as const)
      gente(x, z, c, r);
  look(de, para, fov);
};

function filaDePredios(st: B.Estilo) {
  dia();
  sol([8, 22, 20], [0, 0, 0], 20);
  put(box(120, 0.3, 60, temporada === 'inverno' ? '#edf4fa' : C.grass, 0.02), 0, -0.16, 0);
  const l: Parcela[] = ['casa3', 'empresa2', 'lojinha', 'olaria', 'atelie', 'postinho', 'escolinha', 'horta'];
  l.forEach((p, i) => parcela(p, -12.4 + i * 3.1, -1.5, { nivel: 1, estilo: st }));
  fecha();
  look([0, 26, 47], [0, 0.95, 0], 4.55);
}
/** O centro de todos na temporada: cordões nas ruas e uma peça grande na praça do Governo. */
function enfeitaCentro(k: Temporada) {
  temporada = null;
  const pal =
    k === 'patria'
      ? [C.navy, C.gold, C.white]
      : k === 'inverno'
        ? [C.gold, C.red, C.white]
        : k === 'primavera'
          ? [C.pink, C.white, C.purple]
          : undefined;
  for (let i = 0; i < 4; i++)
    for (const z of [0, 10, 20])
      for (const d of [2, 5, 8]) {
        const m = new Mb();
        for (const s of [-0.62, 0.62]) m.cyl(0.03, 0.04, 0.95, k === 'junina' ? C.wood : C.white, s, 0, 0, 6);
        g0(varal(m, 1.24, 0.95, 0, pal, 8).build(), i * 10 + d + 0.5, z + 1, { s: 2.1 });
      }
  const g = new Mb();
  if (k === 'junina') fogueira(g, 0, 0, 3.2);
  else if (k === 'inverno') {
    for (let i = 0; i < 4; i++) g.cone(1.35 - i * 0.28, 1.5, i % 2 ? C.leafDark : C.pine, 0, i * 0.85, 0, 12);
    for (let i = 0; i < 40; i++) {
      const y = 0.25 + i * 0.09;
      g.ball(
        0.1,
        [C.red, C.gold, C.roofBlue, C.white][i % 4]!,
        Math.cos(i * 2.4) * (1.3 - y * 0.32),
        y,
        Math.sin(i * 2.4) * (1.3 - y * 0.32),
        1,
      );
    }
    g.ball(0.24, C.gold, 0, 4.2, 0, 1);
  } else if (k === 'primavera') {
    for (let i = 0; i <= 22; i++) {
      const a = (Math.PI * i) / 22;
      g.ball(0.36, i % 2 ? C.leaf : C.leafDark, Math.cos(a) * 1.9, Math.sin(a) * 2.6, 0).ball(
        0.22,
        [C.pink, C.white, C.red, C.gold][i % 4]!,
        Math.cos(a) * 1.9,
        Math.sin(a) * 2.6 + 0.08,
        0.28,
        1,
      );
    }
  } else {
    g.cyl(0.07, 0.1, 5.2, C.white, 0, 0, 0, 10)
      .box(2.4, 0.5, 0.06, C.navy, 1.25, 4.6, 0)
      .box(2.4, 0.4, 0.06, C.gold, 1.25, 4.2, 0)
      .box(2.4, 0.5, 0.06, C.navy, 1.25, 3.7, 0);
    for (let i = 0; i < 9; i++)
      g.ball(
        0.32,
        [C.gold, C.navy, C.white][i % 3]!,
        Math.cos(i * 0.7) * 1.3,
        1.4 + (i % 3) * 0.6,
        Math.sin(i * 0.7) * 1.3,
        1,
      ).cyl(
        0.012,
        0.012,
        1.3 + (i % 3) * 0.6,
        C.metal,
        Math.cos(i * 0.7) * 1.3,
        0,
        Math.sin(i * 0.7) * 1.3,
        4,
      );
  }
  g0(g.build(), 5.5, 7.8);
}
/** Uma ilha e o que está em volta, completo até `raio` pontes de distância. */
function mapaPerto(aqui: [number, number], raio: number, lados = [-3, 3, -4, 1]) {
  dia();
  sol([22, 40, 30], [aqui[0] * PASSO + 5, 0, aqui[1] * PASSO + 5], 62);
  mar();
  const perto = (a: number, b: number) => Math.abs(a - aqui[0]) + Math.abs(b - aqui[1]) <= raio;
  for (let a = lados[0]!; a <= lados[1]!; a++)
    for (let b = lados[2]!; b <= lados[3]!; b++) {
      const [x, z] = [a * PASSO, b * PASSO];
      const seed = Math.abs(a * 13 + b * 29);
      const cheio = perto(a, b) || (a === 0 && b === 0);
      if (cheio) {
        bloco(x + 1, z + 1, {
          nivel: a || b ? 5 + (seed % 5) : 7,
          seed,
          estilo: a || b ? ESTILOS[seed % 5] : 'classico',
          receita: a || b ? RECEITA.map((_, k) => RECEITA[(k * 2 + (seed % 9)) % 9]!) : undefined,
          simples: true,
        });
        base(x, z);
      } else {
        silhueta(x + 1, z + 1, seed, 5 + (seed % 5));
        terra(x - 0.5, z - 0.5, 12, 12, '#b3cbb9');
      }
      if (a < lados[1]!) liga(x, z, 'd', { simples: !cheio && !perto(a + 1, b) });
      if (b < lados[3]!) liga(x, z, 'b', { simples: !cheio && !perto(a, b + 1) });
    }
  console.log('raio', raio, 'triângulos', fecha());
}
const cenas: Record<string, () => void> = {
  // A ponte entre dois vizinhos, de perto.
  ponte: () => {
    doBloco({ nivel: 9 }, [27, 8.5, 27], [12.6, 0.6, 6.4], 27, [
      { nivel: 8, simples: true },
      { nivel: 9, estilo: 'praia', simples: true, seed: 4 },
    ]);
    g0(E.carro(C.red), 13.1, 5.72, { y: 0.3 });
    g0(E.carro(C.gold), 15.2, 5.3, { y: 0.24 });
    fecha();
    marca(5.5, 0.2, 11.6, 'rotulo', 'Sua ilha');
    marca(20, 0.2, 11.6, 'rotulo', 'Ilha do vizinho');
  },
  // Gente e carros vivendo nas ilhas dos cidadãos.
  vida: () => {
    doBloco({ nivel: 9 }, [19, 8.5, 25], [8.4, 0.3, 6.6], 27, [
      { nivel: 8, simples: true },
      { nivel: 9, estilo: 'praia', simples: true, seed: 4 },
    ]);
    const carro = (c: string, x: number, z: number, r = 0, y = 0) => g0(E.carro(c), x, z, { r, y });
    carro(C.red, 13, 5.75, 0, 0.28);
    carro(C.gold, 15.4, 5.27, Math.PI, 0.22);
    carro(C.roofTeal, 10.7, 7.6, Math.PI / 2);
    carro(C.white, 6.9, 10.7);
    carro(C.roofBlue, 2.2, 10.28, Math.PI);
    carro(C.red, 17.3, 8, Math.PI / 2);
    g0(taxi().build(), 20.4, 10.7);
    fecha();
    for (const [x, z, c, r] of [
      [4.4, 5.9, C.purple, 1.2],
      [6.4, 5.3, C.gold, -1],
      [5.6, 6.2, C.red, 2.6],
      [7.5, 7.2, C.navy, 0.5],
      [8.4, 4.2, C.roofTeal, 0.2],
      [9.7, 6.4, C.pink, 1.5],
      [9.75, 3.6, C.gold, 1.6],
      [1.6, 9.7, C.white, 0.9],
      [18.6, 9.75, C.red, 0.4],
      [21.3, 9.7, C.roofBlue, -0.6],
      [17.95, 5, C.purple, 0.8],
    ] as const)
      gente(x, z, c, r);
  },
  // Chega um vizinho: ilha vaga, ponte em obra e ponte aberta.
  ...Object.fromEntries(
    [1, 2, 3].map((k) => [
      `abre-${k}`,
      () => {
        dia();
        sol([18, 34, 26], [14, 0, 5], 34);
        mar();
        bloco(1, 1, { nivel: 7 });
        base(0, 0);
        if (k === 1) vaga(PASSO, 0);
        else {
          bloco(PASSO + 1, 1, { nivel: k === 2 ? 1 : 2, seed: 3, estilo: 'classico' });
          base(PASSO, 0);
          liga(0, 0, 'd', { obra: k === 2 ? 0.55 : 1 });
        }
        barcos([[13.8, 11.5]]);
        fecha();
        look([22, 17, 31], [14.6, 0, 5.4], 31);
      },
    ]),
  ),
  // O mesmo lugar enquanto a pessoa anda pelo mapa.
  ...Object.fromEntries(
    (
      [
        [0, 0],
        [1, 0],
        [2, 0],
      ] as [number, number][]
    ).map((p, i) => [
      `perto-${i + 1}`,
      () => {
        mapaPerto(p, 1, [-2, 4, -3, 2]);
        look([p[0] * PASSO + 5.5, 74, 62], [p[0] * PASSO + 5.5, 0, 4], 32);
        marca(5.5, 2, 5.5, 'rotulo', 'Sua ilha');
      },
    ]),
  ),
  'm-forte': () => {
    mapaPerto([0, 0], 1, [-2, 2, -4, 1]);
    look([14, 44, 46], [5.5, 0, 2.5], 38);
  },
  'm-leve': () => {
    mapaPerto([0, 0], 0, [-2, 2, -4, 1]);
    look([14, 44, 46], [5.5, 0, 2.5], 38);
    marca(22.5, 2, 5.5, 'bolha', pil('Download', 'Mostrar'));
  },
  // Contas de peso de cada peça.
  pesos: () => {
    for (const [n, f] of [
      ['ponte', () => g0(ponte({ l: 6.1 }), 0, 0)],
      ['ponte simples', () => g0(ponte({ l: 6.1, simples: true }), 0, 0)],
      ['ponte grande', () => g0(ponte({ l: 6.2, grande: true }), 0, 0)],
      ['ilha completa', () => bloco(1, 1, { nivel: 9, simples: true })],
      ['rua da ilha', () => anel(0, 0)],
      ['silhueta', () => silhueta(1, 1, 1, 9)],
      ['centro', () => (centro(), anel(0, 0, 4, 2))],
      ['costa', () => costa(-3, 43, 1)],
    ] as [string, () => void][]) {
      f();
      console.log('peso', n, 'triângulos', fecha());
    }
  },
  capa: () => {
    dia();
    sol([70, 90, 70], [20, 0, 5], 75);
    cidade(2, 0.8);
    look([74, 56, 112], [23, 0, 8], 21.5);
  },
  planta: () => {
    dia();
    sol([40, 100, 45], [20, 0, 2], 75);
    cidade(3, 0.8, true);
    look([20, 330, -4.8], [20, 0, -5], 18.6);
    CENTRO.forEach((_, i) =>
      marca(
        (i % 4) * 10 + 5.5,
        1,
        Math.floor(i / 4) * 10 + 5.5,
        i % 4 === 3 ? 'num livre' : 'num',
        String(i + 1),
      ),
    );
    marca(-31, 0, 10, 'rotulo', 'Ilhas dos cidadãos');
    marca(71, 0, 10, 'rotulo', 'Ilhas dos cidadãos');
    marca(20, 0, -24.5, 'rotulo', 'Ilhas dos cidadãos');
    marca(-1, 0, 41, 'rotulo', 'Aeroporto');
    marca(36, 0, 33, 'rotulo', 'Porto');
  },
  centro: () => {
    dia();
    sol([50, 70, 50], [20, 0, 10], 42);
    cidade(1);
    look([20, 50, 53], [20, 0, 10.6], 26);
    CENTRO.forEach((_, i) =>
      marca((i % 4) * 10 + 5.5, 0, Math.floor(i / 4) * 10 + 9.6, 'rotulo', `${i + 1}. ${NOMES[i]}`),
    );
  },
  costa: () => {
    dia();
    sol([50, 60, 70], [20, 0, 20], 50);
    cidade(3, 1, false, 2);
    look([62, 26, 78], [20, 0, 28], 28);
  },
  // Só carregam o próprio bloco e os de quem a pessoa segue.
  ...Object.fromEntries(
    (['silhueta', 'm-silhueta'] as const).map((k) => [
      k,
      () => {
        dia();
        sol([22, 40, 30], [5, 0, 5], 60);
        mar();
        for (let a = -3; a <= 3; a++)
          for (let b = -4; b <= 1; b++) {
            const [x, z] = [a * PASSO, b * PASSO];
            const meu = b === 0 && a === 0;
            const sigo = b === 0 && a === 1;
            if (meu) bloco(x + 1, z + 1, { nivel: 7 });
            else if (sigo) bloco(x + 1, z + 1, { nivel: 9, seed: 4, estilo: 'praia', simples: true });
            else silhueta(x + 1, z + 1, Math.abs(a * 7 + b * 3), 5 + (Math.abs(a * 3 + b * 5) % 5));
            if (meu || sigo) base(x, z);
            else terra(x - 0.5, z - 0.5, 12, 12, '#b3cbb9');
            const s = !(b === 0 && a >= -1 && a <= 1);
            if (a < 3) liga(x, z, 'd', { simples: s });
            if (b < 1) liga(x, z, 'b', { simples: !(a >= 0 && a <= 1 && b >= -1) });
          }
        fecha();
        const [de, para, fov] = (
          k === 'silhueta' ? [[38, 34, 54], [9, 0, 4], 26] : [[-19, 34, 34], [-9, 0, 5.5], 32]
        ) as [number[], number[], number];
        look(de, para, fov);
        marca(5.5, 3, 5.5, 'rotulo', 'Seu bloco');
        if (k === 'silhueta') marca(22.5, 3, 5.5, 'rotulo', 'Você segue');
        marca(-11.5, 1.6, 5.5, 'bolha', pil('Lock', 'Pedir para seguir'));
      },
    ]),
  ),
  mistura: () => {
    doBloco(
      {
        nivel: 9,
        estilo: 'campo',
        receita: [
          'casa3',
          'lojinha',
          'postinho',
          'pracinha',
          'olaria',
          'horta',
          'atelie',
          'pomar',
          'empresa2',
        ],
        cada: { postinho: 'moderno', lojinha: 'colonial', atelie: 'praia', olaria: 'classico' },
      },
      [15, 11, 23],
      [5.4, 0.3, 6.6],
      21,
    );
    fecha();
    marca(5.1, 2.0, 8.6, 'rotulo', 'Casa: Campo');
    marca(8.5, 1.7, 8.4, 'rotulo', 'Postinho: Moderno');
    marca(2.4, 1.9, 8.2, 'rotulo', 'Lojinha: Colonial');
    marca(2.4, 2.3, 5.2, 'rotulo', 'Olaria: Clássico');
  },
  // O postinho em cada estilo, para a tela de escolha.
  ...Object.fromEntries(
    (['classico', 'colonial', 'campo', 'praia', 'moderno', 'futuro'] as B.Estilo[]).map((st) => [
      `o-${st}`,
      () => retrato(() => g0(B.PECAS.postinho(st), 0, 0), 0.95),
    ]),
  ),
  // Temporadas: os prédios do bloco lado a lado e a cidade inteira.
  ...Object.fromEntries(
    (['primavera', 'junina', 'inverno', 'patria'] as Temporada[]).flatMap((k) => [
      [
        `t${k}`,
        () => {
          temporada = k;
          filaDePredios('classico');
        },
      ],
      [
        `c${k}`,
        () => {
          temporada = k;
          dia();
          sol([50, 70, 50], [20, 0, 10], 48);
          cidade(1, 1, false);
          enfeitaCentro(k);
          fecha();
          look([34, 28, 54], [18, 0, 11], 25);
        },
      ],
    ]),
  ),
  ...Object.fromEntries(Object.keys(JUNINA).map((k) => [`j-${k}`, () => miniatura(JUNINA[k]!().build())])),
  ...Object.fromEntries(
    [1, 3, 5, 8].map((n, i) => [
      `costa-${i + 1}`,
      () => {
        dia();
        sol([60, 90, 80], [24, 0, 20], 110);
        cidade(n, 1, false, 1);
        look([26, 150, 215], [26, 0, 31], 6.1);
      },
    ]),
  ),
  ...Object.fromEntries(
    [1, 3, 5].map((n, i) => [
      `cresce-${i + 1}`,
      () => {
        dia();
        sol([70, 110, 80], [20, 0, -5], 150);
        cidade(n, n === 5 ? 0.8 : 1);
        look([20, 150, 178], [20, 0, -12], 24);
      },
    ]),
  ),
  ...Object.fromEntries(
    [2, 4, 7, 9].map((n, i) => [
      `bloco-${i + 1}`,
      () => {
        const r: Parcela[] = [...RECEITA];
        r[0] = (['casa1', 'casa2', 'casa3', 'casa3'] as const)[i]!;
        r[1] = (['empresa1', 'empresa1', 'empresa2', 'empresa3'] as const)[i]!;
        doBloco({ nivel: n, receita: r });
        console.log('quadro', n, 'triângulos', fecha());
      },
    ]),
  ),
  parcelas: () => {
    doBloco({ nivel: 4 }, [5.5, 60, 5.6], [5.5, 0, 5.5], 11.4);
    fecha();
    ORDEM.forEach(([c, l], i) =>
      marca(1 + c * 3 + 1.5, 0.5, 1 + l * 3 + 1.5, i < 4 ? 'num livre' : 'num', String(i + 1)),
    );
  },
  bonito: () => {
    doBloco({ nivel: 7 }, [18, 13, 25], [5.4, 0, 6.1], 22);
    fecha();
  },
  feio: () => {
    doBloco({ nivel: 7, feio: true }, [18, 13, 25], [5.4, 0, 6.1], 22);
    fecha();
  },
  'm-bloco': () => {
    doBloco({ nivel: 7 }, [18, 21, 29], [5.2, 0, 5.4], 31);
    fecha();
    marca(8.5, 1.6, 8.5, 'bolha', pil('Sprout', '2'));
    marca(2.6, 1.9, 5.5, 'bolha', pil('BrickWall', '6'));
    marca(5.5, 2.6, 8.2, 'bolha ouro', 'Đ 30');
    marca(5.5, 1.8, 2.4, 'bolha', pil('PaintBucket', '3 h'));
  },
  'm-visita': () => {
    doBloco({ nivel: 9, estilo: 'praia', seed: 4 }, [18, 21, 29], [5.2, 0, 5.4], 31);
    fecha();
    marca(8.5, 1.5, 8.5, 'bolha alerta', pil('Droplets', 'Regar'));
    marca(2.6, 1.7, 5.2, 'bolha alerta', pil('Trash2', 'Limpar'));
  },
  'm-mudanca': () => {
    const r = [...RECEITA];
    doBloco({ nivel: 2, receita: r }, [16, 12, 24], [5, 0, 6.6], 22);
    fecha();
  },
  ...Object.fromEntries(
    (['classico', 'colonial', 'campo', 'praia', 'moderno', 'futuro'] as B.Estilo[]).map((s) => [
      `e-${s}`,
      () => {
        doBloco({ nivel: 9, estilo: s, seed: s.length }, [13.5, 6.6, 18.5], [4.8, 0.35, 7.2], 25, [
          { nivel: 9, estilo: s, simples: true },
          { nivel: 9, estilo: s, simples: true, seed: 2 },
        ]);
        fecha();
      },
    ]),
  ),
  visita: () => {
    doBloco({ nivel: 9, estilo: 'campo', seed: 1 }, [15, 7.5, 21], [5.2, 0.2, 7.4], 23);
    fecha();
    gente(7.2, 10, C.pink, -0.3, 0.42);
    marca(5.5, 3, 8, 'bolha', pil('Heart', 'Curtir'));
    marca(8.5, 1.4, 8.3, 'bolha', pil('Droplets', 'Regar'));
  },
  coleta: () => {
    doBloco({ nivel: 7 }, [16, 11, 22], [5.4, 0, 6.2], 24);
    fecha();
    marca(8.5, 1.6, 8.3, 'bolha', pil('Sprout', '2'));
    marca(2.5, 1.9, 5.3, 'bolha', pil('BrickWall', '6'));
    marca(5.5, 2.7, 8.1, 'bolha ouro', 'Đ 30');
  },
  ...Object.fromEntries(
    (['horta', 'olaria', 'atelie', 'lojinha', 'postinho', 'pracinha', 'escolinha', 'lago'] as const).map(
      (k) => [`p-${k}`, () => retrato(() => g0(B.PECAS[k]('classico'), 0, 0))],
    ),
  ),
  // Os mesmos prédios lado a lado, em cada estilo.
  ...Object.fromEntries(
    (['classico', 'colonial', 'campo', 'praia', 'moderno', 'futuro'] as B.Estilo[]).map((st) => [
      `l-${st}`,
      () => filaDePredios(st),
    ]),
  ),
  ...Object.fromEntries(
    Object.keys(ENFEITES).map((k) => [`f-${k}`, () => miniatura(ENFEITES[k]!().build())]),
  ),
  'p-casa': () => retrato(() => parcela('casa3', -1.5, -1.5, { nivel: 1 })),
  'p-empresa': () => retrato(() => parcela('empresa3', -1.5, -1.5, { nivel: 1 }), 1.05),
  'p-pomar': () => retrato(() => parcela('pomar', -1.5, -1.5, { nivel: 1 })),
  'p-jardim': () => retrato(() => parcela('jardim', -1.5, -1.5, { nivel: 1 })),
  ...Object.fromEntries(
    (['inverno', 'junina', 'primavera', 'patria'] as const).map((k) => [
      `s-${k}`,
      () => {
        retrato(() => {
          if (k === 'inverno') put(box(60, 0.3, 60, '#eef4f8', 0.02), 0, -0.14, 0);
          parcela('casa3', -1.5, -1.5, { nivel: 1, estilo: 'classico' });
          g0(B.TEMPORADAS[k](), 0, 0);
        }, 1.05);
      },
    ]),
  ),
};

await document.fonts.load(F(20, 800), 'aĐ');
await document.fonts.ready;
cenas[cena]!();
if (bag.length) fecha();
renderer.render(scene, cam);
document.title = 'pronto';
