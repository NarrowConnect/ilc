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
import { apartamentos, torreAlta } from './cidades-pecas';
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
// ───────────── Lotes, quadras e ruas ─────────────
// Um lote mede 1 nas vistas da cidade. As cenas de perto usam 3 por lote, o tamanho em que as peças foram feitas.
/** Desenha com `f` e leva o resultado, reduzido, para (x, z). */
const escala = (f: () => void, x: number, z: number, s = 1 / 3, y = 0) => {
  const antes = bag;
  bag = [];
  f();
  bag.forEach((g) => g.scale(s, s, s).translate(x, y, z));
  bag = antes.concat(bag);
};
const neve = () => temporada === 'inverno';
/** Chão da cidade, com a praia ao sul e o mar. */
const chaoCidade = (x0: number, z0: number, x1: number, z1: number) => {
  const [w, d] = [x1 - x0, z1 - z0];
  put(box(w, 0.3, d, neve() ? '#edf4fa' : C.grass, 0.02), x0 + w / 2, -0.155, z0 + d / 2);
  put(box(w, 0.5, 2, C.sand, 0.2), x0 + w / 2, -0.45, z1 + 0.3);
  put(box(1600, 0.2, 800, '#4db9e0', 0.01), 20, -0.75, z1 + 399).castShadow = false;
  const m = new Mb();
  for (let i = 0; i < 700; i++)
    m.box(
      0.8 + (i % 3) * 0.5,
      0.02,
      0.08,
      '#8fd8ef',
      ((i * 37.7) % 420) - 190,
      -0.64,
      z1 + 3 + ((i * 6.13) % 90),
    );
  const o = new THREE.Mesh(m.build(), city);
  o.receiveShadow = true;
  scene.add(o);
};
/** Chão sem mar, até o horizonte. */
const campoAberto = (cor: string = C.grass) =>
  put(box(900, 0.3, 900, neve() ? '#edf4fa' : cor, 0.02), 20, -0.16, 0);
/** Desenha as ruas de um conjunto de lotes "x,z". `u` é o tamanho do lote. */
const ruasDe = (r: Set<string>, u = 1, dx = 0, dz = 0) => {
  const t = (a: number, b: number) => r.has(`${a},${b}`);
  for (const k of r) {
    const [x, z] = k.split(',').map(Number) as [number, number];
    kind('rua', x * u + dx, z * u + dz, {
      s: u,
      mask: (t(x, z - 1) ? 1 : 0) | (t(x + 1, z) ? 2 : 0) | (t(x, z + 1) ? 4 : 0) | (t(x - 1, z) ? 8 : 0),
    });
  }
};
type Tipo = 'p' | 'm' | 'g';
/** Bloco de 1 × 2 lotes (6 × 3 nas medidas de perto): a casa e mais uma construção. */
function pequeno(x: number, z: number, o: Opc) {
  const faz = () => {
    plano(x, z, 6, 3, C.grass, 0.004);
    parcela(o.nivel < 5 ? 'casa1' : 'casa2', x, z, o);
    parcela(
      (['empresa1', 'horta', 'lojinha', 'empresa2', 'atelie', 'empresa1'] as const)[(o.seed ?? 0) % 6]!,
      x + 3,
      z,
      o,
    );
  };
  faz();
}
/** As dez partes do bloco grande, da frente para o fundo: [coluna, fileira]. */
const PARTES: [number, number][] = [
  [2, 1],
  [1, 1],
  [3, 1],
  [2, 0],
  [1, 0],
  [3, 0],
  [0, 1],
  [4, 1],
  [0, 0],
  [4, 0],
];
const GRANDE: Parcela[] = [
  'casa3',
  'empresa3',
  'horta',
  'pracinha',
  'olaria',
  'atelie',
  'pomar',
  'lago',
  'postinho',
  'escolinha',
];
/** Bloco de 15 × 10 lotes (45 × 30 nas medidas de perto), aberto em dez partes de 3 × 5. */
function grande(x: number, z: number, o: Opc & { partes?: number }) {
  const abertas = o.partes ?? 10;
  plano(x, z, 45, 30, C.grass, 0.004);
  const enf = Object.values(ENFEITES);
  PARTES.forEach(([c, l], i) => {
    const px = x + c * 9;
    const [pz, faixa] = l ? [z + 21, z + 15] : [z, z + 9];
    if (i >= abertas) {
      plano(px + 0.1, z + l * 15 + 0.1, 8.8, 14.8, C.grassDark);
      for (let k = 0; k < 20; k++) {
        const [a, b] = [((k * 3.7 + i) % 7.4) + 0.8, ((k * 5.3 + i * 2) % 13) + 1];
        g0(k % 3 ? new Mb().tree(0, 0, 2.6).build() : new Mb().pine(0, 0, 3).build(), px + a, z + l * 15 + b);
      }
      return;
    }
    const p = GRANDE[(i + (o.seed ?? 0) * 0) % 10]!;
    const quatro = p === 'horta' || p === 'pomar';
    if (quatro)
      for (const [a, b] of [
        [0, 0],
        [4.5, 0],
        [0, 4.5],
        [4.5, 4.5],
      ] as const)
        escala(() => parcela(p, 0, 0, o), px + a, pz + b, 1.45);
    else {
      plano(px + 0.3, pz + 0.3, 8.4, 8.4, C.grassDark, 0.008);
      escala(() => parcela(p, 0, 0, o), px + 0.9, pz + 1, 2.4);
      for (const [a, b] of [
        [0.9, 0.9],
        [8.1, 0.9],
        [0.9, 8.1],
        [8.1, 8.1],
      ] as const)
        g0(new Mb().tree(0, 0, 2.4).build(), px + a, pz + b);
    }
    // O parque do meio: caminho, enfeites, canteiros e mais duas construções pequenas.
    plano(px, faixa + (l ? 0 : 5.1), 9, 0.9, '#e6d3a8', 0.02);
    const fundo = faixa + (l ? 4.3 : 1.5);
    const beira = faixa + (l ? 2 : 3.9);
    for (let k = 0; k < 4; k++) {
      const a = px + 1.2 + k * 2.2;
      if (k < 3) g0(enf[(i * 7 + k * 11 + 3) % enf.length]!().build(), a + 1, fundo, { s: 1.6 });
      g0(k % 2 ? new Mb().tree(0, 0, 2).build() : B.canteiro(i + k), a, beira, { s: k % 2 ? 1 : 1.25 });
    }
  });
}
/** Lotes de rua que cercam e cortam uma quadra de 15 × 10. */
const ruasQuadra = (r: Set<string>, x: number, z: number, tipo: Tipo | 'n') => {
  for (let i = 0; i <= 16; i++) for (const b of [0, 11]) r.add(`${x + i},${z + b}`);
  for (let j = 0; j <= 11; j++) for (const a of [0, 16]) r.add(`${x + a},${z + j}`);
  const meio = tipo === 'm' ? [4, 8, 12] : tipo === 'p' ? [3, 8, 13] : [];
  for (const a of meio) for (let j = 1; j <= 10; j++) r.add(`${x + a},${z + j}`);
};
/** Onde fica cada bloco dentro da quadra, em lotes a partir do canto de dentro. */
const LUGARES: Record<Tipo, [number, number][]> = {
  g: [[0, 0]],
  m: [0, 4, 8, 12].flatMap((x) => [0, 3, 7].map((z) => [x, z] as [number, number])),
  p: [0, 3, 5, 8, 10, 13].flatMap((x) => Array.from({ length: 10 }, (_, z) => [x, z] as [number, number])),
};
function quadra(x: number, z: number, tipo: Tipo, seed: number, cheio = 1) {
  LUGARES[tipo].forEach(([a, b], i) => {
    const s = seed * 7 + i * 3;
    const [px, pz] = [x + 1 + a, z + 1 + b];
    if (((s * 13) % 10) / 10 >= cheio) {
      if (tipo !== 'p') kind('arvore', px + 1, pz + 1);
      else if (i % 3 === 0) kind('arvore', px, pz);
      return;
    }
    const o: Opc = { nivel: 4 + (s % 6), seed: s % 11, estilo: ESTILOS[s % 5], simples: true };
    if (tipo === 'g') escala(() => grande(0, 0, { ...o, partes: 7 + (seed % 4) }), px, pz);
    else if (tipo === 'm') {
      const rec = RECEITA.map((_, k) => RECEITA[(k * 2 + (s % 9)) % 9]!);
      escala(() => bloco(0, 0, { ...o, nivel: 6 + (s % 4), receita: rec }), px, pz);
    } else escala(() => pequeno(0, 0, o), px, pz);
  });
  if (tipo === 'm') plano(x + 1, z + 7, 15, 1, '#c9e3a4', 0.006);
}
/** Um bloco de 3 × 3 de perto, com a rua, os vizinhos e a quadra da frente. */
function cenaBloco(o: Opc, viz: Opc[] = []) {
  bloco(1, 1, o);
  const r = new Set<string>();
  for (let i = -13; i <= 15; i++) r.add(`${i},3`);
  for (let j = -7; j <= 10; j++) for (const i of [-9, -5, -1, 3, 7, 11]) r.add(`${i},${j}`);
  ruasDe(r, 3, 1, 1);
  let n = 0;
  for (const a of [0, -1, 1, 2, -2])
    for (const z of [-3, 0, -7, 4, 7]) {
      if (!a && !z) continue;
      const i = n++;
      bloco(
        1 + a * 12,
        1 + z * 3,
        viz[i] ?? {
          nivel: [5, 8, 6, 9, 7, 4, 7, 6][i % 8]!,
          seed: i + 1,
          estilo: ESTILOS[i % 5],
          simples: true,
        },
      );
    }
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
/** Oito quadras de 11 × 10 lotes, entre ruas a cada 12 e 11. */
function centro() {
  CENTRO.forEach((l, i) => {
    const [x, z] = [(i % 4) * 12 + 2, Math.floor(i / 4) * 11 + 1];
    plano(x - 1, z, 11, 10, '#c9e3a4', 0.004);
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
      for (const a of [0, 3.1, 6.2]) g0(B.reserva(2.6, 2.3), x + a + 1.4, z + 7.6);
    } else if (i === 7) {
      for (let k = 0; k < 6; k++)
        g0(B.reserva(2.6, 3.9), x + 1.5 + (k % 3) * 3, z + 2.4 + Math.floor(k / 3) * 4.6);
    } else
      for (let a = -1; a < 10; a++)
        for (let b = 0; b < 10; b++)
          if (!cheio.has(`${a},${b}`) && (a * 5 + b * 3 + 70) % 7 === 0) kind('arvore', x + a, z + b);
  });
}
const ruasCentro = (r: Set<string>) => {
  for (let x = 0; x <= 48; x++) for (const z of [0, 11, 22]) r.add(`${x},${z}`);
  for (let z = 0; z <= 22; z++) for (const x of [0, 12, 24, 36, 48]) r.add(`${x},${z}`);
};
// ───────────── A costa: aeroporto e porto ─────────────
/** Tamanho do porto e do aeroporto pelas faixas da cidade: 1, 2, 4 e 6 ou mais. */
const tamanhoCosta = (n: number) => (n >= 6 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1);
function costa(x0: number, x1: number, t: number) {
  const i = t - 1;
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
/** Largura da faixa do porto e do aeroporto, em cada tamanho: [esquerda, direita]. */
const LADOS: [number, number][] = [
  [-3, 43],
  [-13, 54],
  [-27, 67],
  [-43, 93],
];
/** Base militar reservada na costa: o que há dentro fica no plano do Conflito. */
function base(x: number, z: number, naval: boolean) {
  plano(x, z, 13, 9, '#b9c79a', 0.01);
  for (const [a, b, w, d] of [
    [0, 0, 13, 0.1],
    [0, 8.9, 13, 0.1],
    [0, 0, 0.1, 9],
    [12.9, 0, 0.1, 9],
  ] as const)
    g0(new Mb().box(w, 0.4, d, C.stoneDark, w / 2, 0, d / 2).build(), x + a, z + b);
  g0(E.quartel(), x + 1, z + 1, { s: 1 });
  g0(E.radar(), x + 8, z + 1.2, { s: 1.1 });
  if (naval) g0(E.navio(0, '#6f7d8a'), x + 6.5, z + 12, { y: -0.35, s: 1.05 });
  else {
    plano(x + 1, z + 6, 11, 1.8, C.asphalt, 0.02);
    for (const a of [3, 6.5, 10]) g0(E.helicoptero(), x + a, z + 6.9, { s: 0.9 });
  }
}
type Mistura = (bx: number, by: number, seed: number) => Tipo;
const MISTURA: Mistura = (_, __, s) => (['g', 'm', 'p', 'm', 'g'] as const)[s % 5]!;
/** A Capital com `n` faixas de quadras em volta do centro e `cheio` de donos na última. */
function cidade(n: number, cheio = 1, semCarro = false, fundo = n, tipo = MISTURA, bases = false) {
  const [a, b, t] = [-n, 2 + n, -fundo];
  const tc = tamanhoCosta(n);
  const [l0, l1] = LADOS[tc - 1]!;
  const x0 = Math.min(a * 16 - 2, l0 - (bases ? 16 : 2));
  const x1 = Math.max(b * 16 + 19, l1 + 4 + (bases ? 18 : 2));
  chaoCidade(x0, t * 11 - 2, x1, 36);
  centro();
  const antes = bag;
  bag = [];
  costa(l0, l1, tc);
  bag.forEach((g) => g.translate(4, 0, 2));
  bag = antes.concat(bag);
  if (bases) {
    base(l1 + 7, 25.5, true);
    base(l0 - 12, 25.5, false);
  }
  const r = new Set<string>();
  ruasCentro(r);
  const cheias: [number, number][] = [];
  let pessoas = 0;
  for (let by = t; by <= 1; by++)
    for (let bx = a; bx <= b; bx++) {
      if (bx >= 0 && bx <= 2 && by >= 0) continue;
      const faixa = Math.max(-bx, bx - 2, -by);
      const [x, z] = [bx * 16, by * 11];
      const seed = Math.abs(bx * 13 + by * 29 + 3);
      if (faixa === n && ((seed * 7) % 10) / 10 >= cheio) {
        for (let k = 0; k < 16; k++)
          kind(k % 2 ? 'pinheiro' : 'arvore', x + 1.5 + ((k * 3.7) % 13), z + 1.5 + ((k * 5.3) % 8.2));
        continue;
      }
      const q = tipo(bx, by, seed);
      ruasQuadra(r, x, z, q);
      quadra(x, z, q, seed, q === 'g' ? 1 : 0.9);
      cheias.push([x, z]);
      pessoas += LUGARES[q].length;
    }
  ruasDe(r);
  if (!semCarro) {
    for (let k = 0; k < 46; k++) {
      const g = k % 9 === 0 ? taxi() : E.carro([C.red, C.white, C.gold, C.roofBlue, C.roofTeal][k % 5]!);
      const geo = g instanceof Mb ? g.build() : g;
      if (k % 2) g0(geo, 1 + ((k * 17.3) % 46), ((k * 3) % 3) * 11 + 0.68);
      else g0(geo, ((k * 5) % 5) * 12 + 0.32, 1 + ((k * 11.9) % 20), { r: Math.PI / 2 });
    }
    cheias.forEach(([x, z], j) => {
      g0(E.carro([C.red, C.white, C.gold, C.roofBlue][j % 4]!), x + 2 + ((j * 3) % 13), z + 11.68);
      if (j % 2)
        g0(E.carro([C.roofTeal, C.gold, C.white][j % 3]!), x + 0.32, z + 2 + (j % 8), { r: Math.PI / 2 });
    });
  }
  console.log(
    'cidade',
    n,
    'quadras',
    cheias.length,
    'lugares',
    pessoas,
    'triângulos',
    fecha(),
    'públicos',
    ocupados,
  );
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
  campoAberto();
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
    for (const z of [0, 11, 22])
      for (const d of [2, 5.5, 9]) {
        const m = new Mb();
        for (const s of [-0.62, 0.62]) m.cyl(0.03, 0.04, 0.95, k === 'junina' ? C.wood : C.white, s, 0, 0, 6);
        g0(varal(m, 1.24, 0.95, 0, pal, 8).build(), i * 12 + d + 0.5, z + 1, { s: 2.1 });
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
  g0(g.build(), 6.5, 7.8);
}
/** Blocos de 3 × 3 em volta de `aqui`: completos até `raio` e os que `sigo` diz; o resto é silhueta. */
function mapaPerto(
  aqui: [number, number],
  raio: number,
  sigo: (a: number, b: number) => boolean = () => false,
) {
  dia();
  sol([22 + aqui[0] * 12, 40, 30], [aqui[0] * 12 + 5, 0, 5], 62);
  campoAberto('#a9cf7c');
  const Z = [-7, -3, 0, 4, 7];
  const r = new Set<string>();
  for (let i = -21; i <= 27; i++) for (const j of [-8, 3, 11]) r.add(`${i},${j}`);
  for (let j = -19; j <= 17; j++) for (let i = -21; i <= 27; i += 4) r.add(`${i},${j}`);
  ruasDe(r, 3, 1, 1);
  const linha = [-18, -15, -11, ...Z, 12, 15];
  let n = 0;
  for (let a = -5; a <= 6; a++)
    linha.forEach((z, l) => {
      const b = l - linha.indexOf(0);
      const [x, zz] = [1 + a * 12, 1 + z * 3];
      const seed = Math.abs(a * 13 + b * 29);
      const meu = !a && !b;
      if (meu || sigo(a, b) || Math.abs(a - aqui[0]) + Math.abs(b - aqui[1]) <= raio) {
        n++;
        bloco(x, zz, {
          nivel: meu ? 7 : 5 + (seed % 5),
          seed,
          estilo: meu ? 'classico' : ESTILOS[seed % 5],
          receita: meu ? undefined : RECEITA.map((_, k) => RECEITA[(k * 2 + (seed % 9)) % 9]!),
          simples: true,
        });
      } else silhueta(x, zz, seed, 5 + (seed % 5));
    });
  console.log('completos', n, 'triângulos', fecha());
}
/** Os três tamanhos de bloco, cada um na própria rua. */
const TAM_CENA: Record<Tipo, () => void> = {
  p: () => {
    const r = new Set<string>();
    for (let j = -8; j <= 8; j++) for (const i of [-3, 2, 7]) r.add(`${i},${j}`);
    for (let i = -8; i <= 12; i++) r.add(`${i},1`);
    ruasDe(r, 3);
    for (const j of [-7, -6, -5, -4, -3, -2, -1, 0, 2, 3, 4])
      [-5, -2, 0, 3, 5, 8].forEach((i, k) =>
        pequeno(i * 3, j * 3, {
          nivel: 3 + ((k + j + 20) % 6),
          seed: !i && !j ? 0 : k + j * 2 + 40,
          estilo: !i && !j ? 'classico' : ESTILOS[(k * 2 + j + 20) % 5],
          simples: !!i || !!j,
        }),
      );
  },
  m: () => cenaBloco({ nivel: 9 }),
  g: () => {
    const r = new Set<string>();
    for (let i = -18; i <= 31; i++) for (const j of [-12, -1, 10]) r.add(`${i},${j}`);
    for (let j = -12; j <= 16; j++) for (const i of [-17, -1, 15, 31]) r.add(`${i},${j}`);
    ruasDe(r, 3);
    grande(0, 0, { nivel: 9 });
    grande(-48, 0, { nivel: 9, simples: true, estilo: 'campo' });
    grande(48, 0, { nivel: 9, simples: true, estilo: 'praia' });
    grande(0, -33, { nivel: 9, simples: true, estilo: 'colonial' });
  },
};
const contorno = (x: number, z: number, w: number, d: number, l = 0.22) => {
  for (const [a, b, c, e] of [
    [0, 0, w, l],
    [0, d - l, w, l],
    [0, 0, l, d],
    [w - l, 0, l, d],
  ] as const)
    g0(new Mb().box(c, 0.16, e, C.gold, c / 2, 0, e / 2).build(), x + a, z + b);
};
// ───────────── A cidade simulada, do povoado à metrópole (doc 65) ─────────────
const at = (k: number, n: number) => Math.abs(Math.sin(k * 12.9898 + 4.1) * 43758.5453) % n;
/** Casa de morador simulado, num lote. */
const casinha = (x: number, z: number, k: number, max = 2) =>
  escala(
    () => g0(B.casa(ESTILOS[Math.floor(at(k, 5))]!, 1 + Math.floor(at(k + 9, max))), 1.5, 1.5),
    x,
    z,
    0.42,
  );
/**
 * Uma quadra de 15 × 10 ocupada por moradores simulados. `d` vai de 0 (roça) a 4 (arranha-céus).
 * `dono` põe blocos de jogadores no lugar.
 */
function quadraViva(x: number, z: number, d: number, seed: number, alto = 1) {
  if (d === 0) {
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 3; b++) {
        const k = seed + a * 3 + b * 7;
        if (at(k, 3) < 1.6)
          escala(
            () => parcela(at(k, 2) < 1 ? 'horta' : 'pomar', 0, 0, { nivel: 1, simples: true }),
            x + 1 + a * 3,
            z + 1 + b * 3.2,
            0.9,
          );
        else
          for (let t = 0; t < 4; t++) kind('arvore', x + 1 + a * 3 + (t % 2) * 1.3, z + 1 + b * 3 + t * 0.6);
      }
    return;
  }
  for (let a = 0; a < 15; a += d > 2 ? 2.14 : 1)
    for (let b = 0; b < 10; b += d > 2 ? 2 : 1) {
      const k = seed * 31 + a * 17 + b * 5;
      const [px, pz] = [x + 1 + a, z + 1 + b];
      if (d === 1) {
        if (b % 3 === 2) continue;
        if (at(k, 10) < 4) casinha(px, pz, k, 1);
        else if (at(k, 10) < 6) kind('arvore', px, pz);
      } else if (d === 2) {
        if (b === 2 || b === 7) continue;
        if (at(k, 10) < 8) casinha(px, pz, k);
        else kind('arvore', px, pz);
      } else if (at(k, 10) < 1) {
        for (let t = 0; t < 3; t++) kind('arvore', px + (t % 2), pz + t * 0.5);
      } else {
        const n = d === 3 ? 2 + Math.floor(at(k, 5)) : Math.floor((5 + at(k, 9)) * alto);
        g0(
          d === 4 && n > 9 ? torreAlta(n, Math.floor(at(k + 3, 30))) : apartamentos(n, Math.floor(at(k, 30))),
          px + 1,
          pz + 1,
        );
      }
    }
}
/** Serviços e fábricas de cada fase, em lotes a partir do centro da cidade. */
const SERVICOS: [string, number, number][][] = [
  [
    ['praca', 6, 3],
    ['escola', 1, 1],
    ['mercado', 11, 1],
  ],
  [
    ['praca', 6, 4],
    ['escola', 0, 0],
    ['mercado', 11, 0],
    ['posto_saude', 0, 6],
    ['coreto', 11, 6],
  ],
  [
    ['praca', 6, 4],
    ['escola', 0, 0],
    ['hospital', 10, 0],
    ['banco_central', 0, 6],
    ['feira', 11, 6],
    ['ministerio', 6, 0],
  ],
  [
    ['praca', 6, 5],
    ['congresso', 5, 0],
    ['hospital', 0, 0],
    ['universidade', 11, 0],
    ['banco_central', 0, 6],
    ['teatro', 11, 6],
  ],
];
/** Densidade de cada quadra, por distância do centro, em cada fase. */
const DENS = [
  [1, 0, 0],
  [2, 1, 0],
  [3, 2, 1],
  [4, 3, 2],
];
/** Cidade simulada na fase `f` (0 povoado a 3 metrópole), centrada na quadra (0, 0). */
function urbana(f: number, lx = 2, lz = 2) {
  const r = new Set<string>();
  for (let bx = -lx; bx <= lx; bx++)
    for (let by = -lz; by <= lz; by++) {
      const [x, z] = [bx * 16, by * 11];
      const dist = Math.max(Math.abs(bx), Math.abs(by));
      if (!bx && !by) {
        plano(x + 1, z + 1, 15, 10, '#c9e3a4', 0.004);
        for (const [k, a, b] of SERVICOS[f]!) kind(k, x + 1 + a, z + 1 + b);
        ruasQuadra(r, x, z, 'n');
        continue;
      }
      const d = dist > 2 || (!f && bx * by < 0) ? 0 : DENS[f]![dist - 1]!;
      const seed = Math.abs(bx * 7 + by * 13 + 5);
      if (d) ruasQuadra(r, x, z, 'n');
      // Blocos de jogadores no meio dos simulados.
      if (d && bx === 1 && by === 1) quadra(x, z, f > 1 ? 'm' : 'g', seed, 0.9);
      else if (f > 0 && bx === -2 && by === 1) {
        for (let k = 0; k < (f > 1 ? 4 : 2); k++)
          kind((['fabrica', 'siderurgica', 'serraria', 'armazem'] as const)[k]!, x + 2 + k * 3.5, z + 3);
        if (f < 3) quadraViva(x, z + 5, 0, seed);
      } else if (f === 3 && bx === 2 && by === 1) {
        kind('estadio', x + 3, z + 2);
        kind('parque', x + 10, z + 2);
      } else quadraViva(x, z, d, seed, dist === 1 ? 1 : 0.7);
    }
  ruasDe(r);
  let i = 0;
  for (const k of r)
    if (i++ % (f < 1 ? 30 : 13) === 0) {
      const [x, z] = k.split(',').map(Number) as [number, number];
      const dir = r.has(`${x + 1},${z}`) && r.has(`${x - 1},${z}`);
      g0(
        E.carro([C.red, C.white, C.gold, C.roofBlue, C.roofTeal][i % 5]!),
        x + (dir ? 0.5 : 0.32),
        z + (dir ? 0.68 : 0.5),
        {
          r: dir ? 0 : Math.PI / 2,
        },
      );
    }
}
/** As sete cidades, nas posições do mapa de guerra, com as estradas entre elas. */
function nacao() {
  chaoCidade(-130, -140, 170, 42);
  for (const [f, x, z, e] of [
    [1, 10, 8, 0.85],
    [0, -66, 12, 0.85],
    [0, 88, -12, 0.85],
    [0, -24, -62, 0.6],
    [0, 38, -66, 0.6],
    [0, 98, -60, 0.6],
    [0, -90, -64, 0.6],
  ] as const)
    escala(() => urbana(f, 1, 1), x, z, e);
  const via = (a: number[], b: number[]) => {
    const [dx, dz] = [b[0]! - a[0]!, b[1]! - a[1]!];
    const l = Math.hypot(dx, dz);
    g0(
      new Mb().box(l, 0.05, 1.1, C.asphalt, 0, 0, 0).box(l, 0.06, 0.08, C.gold, 0, 0, 0).build(),
      (a[0]! + b[0]!) / 2,
      (a[1]! + b[1]!) / 2,
      { r: -Math.atan2(dz, dx) },
    );
  };
  via([-36, 17], [-2, 15]);
  via([40, 14], [70, -8]);
  via([12, 0], [-14, -52]);
  via([26, 0], [43, -58]);
  via([54, -62], [90, -55]);
  via([-28, -56], [-74, -58]);
  for (let k = 0; k < 260; k++) {
    const [x, z] = [at(k, 250) - 110, at(k + 500, 140) - 105];
    if (
      [
        [19, 14, 30],
        [-47, 16, 28],
        [89, -8, 28],
        [-17, -58, 16],
        [43, -64, 16],
        [98, -56, 16],
        [-82, -60, 16],
      ].some(([a, b, d]) => Math.hypot(x - a!, (z - b!) * 1.3) < d!)
    )
      continue;
    if (k % 9 === 0 && z < -25)
      g0(
        new Mb()
          .cone(5 + (k % 4), 7 + (k % 5), '#8fa08a', 0, 0, 0, 6)
          .cone(2, 2.8, C.white, 0, 4.8 + (k % 5) * 0.9, 0, 6)
          .build(),
        x,
        z,
      );
    else g0(new Mb().tree(0, 0, 4.5).build(), x, z);
  }
  g0(E.navio(1, C.navy), 40, 50, { y: -0.4, s: 1.7, r: 1.2 });
  g0(E.navio(0.5, '#8a3530'), -52, 49, { y: -0.4, s: 1.4, r: 1.9 });
  g0(E.farol(), -24, 38, { s: 2 });
}
const cenas: Record<string, () => void> = {
  ...Object.fromEntries(
    ['povoado', 'vila', 'cidade', 'metropole'].map((n, f) => [
      `u-${n}`,
      () => {
        dia();
        sol([40, 60, 44], [8, 0, 6], 55);
        campoAberto();
        urbana(f);
        console.log(n, 'triângulos', fecha());
        look([38, 22, 42], [9, f === 3 ? 1 : 0, 6], 25);
      },
    ]),
  ),
  // As cidades da nação, com a estrada e o trem entre elas.
  nacao: () => {
    dia();
    sol([60, 100, 80], [20, 0, 10], 110);
    nacao();
    console.log('nação triângulos', fecha());
    look([22, 118, 138], [13, 0, -16], 36);
    for (const [x, z, t] of [
      [20, 30, 'Capital Democrática'],
      [-47, 33, 'Costa do Poente'],
      [95, 8, 'Campos do Leste'],
      [-17, -48, 'Vale Cívico'],
      [43, -54, 'Passo do Norte'],
      [98, -46, 'Bosque da União'],
      [-82, -50, 'Serra da Aliança'],
    ] as const)
      marca(x, 0, z, 'rotulo', t);
  },
  // Retratos para a página do que o sistema constrói sozinho.
  ...Object.fromEntries(
    (
      [
        [
          'casas',
          () =>
            [0, 1, 2].forEach((i) => g0(B.casa(ESTILOS[i]!, 1 + (i % 2)), -2.2 + i * 2.2, 0, { s: 0.85 })),
          1.25,
        ],
        ['predio', () => g0(apartamentos(5, 1), 0, 0), 1.15],
        ['torre', () => g0(torreAlta(11, 0), 0, 0), 1.75],
      ] as [string, () => void, number][]
    ).map(([n, f, z]) => [
      `a-${n}`,
      () => {
        retrato(f, z);
        const y = n === 'torre' ? 2.3 : n === 'predio' ? 1.1 : 0.45;
        look([5.2 * z, 4.6 * z + y, 6.6 * z], [0, y, 0], n === 'casas' ? 21 : 26);
      },
    ]),
  ),
  // Os três tamanhos à mesma distância, para comparar.
  tamanhos: () => {
    dia();
    sol([30, 60, 50], [28, 0, 6], 60);
    campoAberto();
    pequeno(-13, 24, { nivel: 6, seed: 0 });
    contorno(-13.4, 23.6, 6.8, 3.8);
    bloco(0, 18, { nivel: 9 });
    contorno(-0.4, 17.6, 9.8, 9.8);
    grande(17, -3, { nivel: 9 });
    contorno(16.6, -3.4, 45.8, 30.8);
    fecha();
    look([23, 42, 66], [23.5, 0, 13], 36);
    marca(-10, 0, 29.6, 'rotulo', 'Pequeno: 1 × 2');
    marca(4.5, 0, 29.6, 'rotulo', 'Médio: 3 × 3');
    marca(39.5, 0, 29.6, 'rotulo', 'Grande: 10 × 15');
  },
  'tam-p': () => {
    dia();
    sol([14, 30, 22], [3, 0, 2], 30);
    campoAberto();
    TAM_CENA.p();
    contorno(0, 0, 6, 3, 0.14);
    console.log('pequeno triângulos', fecha());
    look([11, 8.5, 15], [3.4, 0, 0.6], 29);
    gente(4.7, 2.75, C.red, 0.3, 0.33);
    gente(7.2, 1.9, C.gold, 1.2, 0.33);
  },
  'tam-m': () => {
    doBloco({ nivel: 9 }, [18, 13, 25], [5.4, 0, 6.1], 25);
    contorno(1, 1, 9, 9, 0.14);
    fecha();
  },
  'tam-g': () => {
    dia();
    sol([50, 70, 60], [22, 0, 14], 70);
    campoAberto();
    TAM_CENA.g();
    contorno(0, 0, 45, 30, 0.3);
    fecha();
    look([42, 38, 66], [22.5, 0, 14.6], 34);
    for (const [x, z, c] of [
      [13, 15.5, C.red],
      [20, 14.3, C.gold],
      [24, 20, C.purple],
      [31, 15.2, C.roofBlue],
      [22, 29.4, C.red],
      [36, 14.6, C.white],
    ] as const)
      gente(x, z, c, x, 0.55);
  },
  // O bloco grande abre em dez partes.
  ...Object.fromEntries(
    [1, 4, 7, 10].map((n, i) => [
      `partes-${i + 1}`,
      () => {
        dia();
        sol([50, 70, 60], [22, 0, 14], 70);
        campoAberto();
        const r = new Set<string>();
        for (let x = -4; x <= 18; x++) for (const j of [-1, 10]) r.add(`${x},${j}`);
        for (let j = -4; j <= 13; j++) for (const x of [-1, 15]) r.add(`${x},${j}`);
        ruasDe(r, 3);
        grande(0, 0, { nivel: 9, partes: n });
        console.log('partes', n, 'triângulos', fecha());
        look([22.5, 62, 62], [22.5, 0, 14.5], 30);
      },
    ]),
  ),
  // Como cada tamanho cabe numa quadra de 15 × 10.
  ...Object.fromEntries(
    (['p', 'm', 'g'] as Tipo[]).map((k) => [
      `quadra-${k}`,
      () => {
        dia();
        sol([20, 40, 24], [8.5, 0, 6], 20);
        campoAberto();
        const r = new Set<string>();
        ruasQuadra(r, 0, 0, k);
        ruasDe(r);
        quadra(0, 0, k, 3);
        console.log('quadra', k, 'triângulos', fecha());
        look([8.5, 30, 20], [8.5, 0, 5.7], 26);
      },
    ]),
  ),
  // Vender o bloco e comprar outro: antes e depois.
  'troca-1': () => {
    doBloco({ nivel: 9, estilo: 'colonial' }, [18, 13, 25], [5.4, 0, 6.1], 25);
    fecha();
  },
  'troca-2': () => {
    dia();
    sol([50, 70, 60], [22, 0, 14], 70);
    campoAberto();
    const r = new Set<string>();
    for (let x = -12; x <= 28; x++) for (const j of [-1, 10]) r.add(`${x},${j}`);
    for (let j = -12; j <= 16; j++) for (const x of [-1, 15]) r.add(`${x},${j}`);
    ruasDe(r, 3);
    grande(0, 0, { nivel: 9, partes: 3, estilo: 'colonial' });
    fecha();
    look([40, 36, 62], [22.5, 0, 15], 32);
  },
  // Gente e carros vivendo nos blocos e nas ruas.
  vida: () => {
    doBloco({ nivel: 9 }, [19, 9, 26], [7.6, 0.3, 7.2], 27, [
      { nivel: 8, simples: true },
      { nivel: 9, estilo: 'praia', simples: true, seed: 4 },
    ]);
    const carro = (c: string, x: number, z: number, r = 0) => g0(E.carro(c), x, z, { r, s: 2.5 });
    carro(C.red, 4.5, 12.15);
    carro(C.gold, 9, 10.9, Math.PI);
    carro(C.white, 16, 12.15);
    carro(C.roofTeal, 12.1, 4.5, Math.PI / 2);
    carro(C.roofBlue, -3, 10.9, Math.PI);
    g0(taxi().build(), 21.5, 10.9, { r: Math.PI, s: 2.5 });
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
      [14.4, 9.6, C.red, 0.4],
      [17.3, 9.6, C.roofBlue, -0.6],
      [13.6, 5, C.purple, 0.8],
      [2.6, 13.5, C.gold, 2.4],
      [12.5, 13.5, C.roofTeal, 2],
    ] as const)
      gente(x, z, c, r);
  },
  ...Object.fromEntries(
    [0, 1, 2].map((a) => [
      `perto-${a + 1}`,
      () => {
        mapaPerto([a, 0], 1);
        look([a * 12 + 5.5, 52, 44], [a * 12 + 5.5, 0, 4], 34);
        marca(5.5, 2, 5.5, 'rotulo', 'Seu bloco');
      },
    ]),
  ),
  'm-forte': () => {
    mapaPerto([0, 0], 1);
    look([12, 34, 36], [5.5, 0, 3.5], 38);
  },
  'm-leve': () => {
    mapaPerto([0, 0], 0);
    look([12, 34, 36], [5.5, 0, 3.5], 38);
    marca(17.5, 2, 5.5, 'bolha', pil('Download', 'Mostrar'));
  },
  // Contas de peso de cada peça.
  pesos: () => {
    for (const [n, f] of [
      ['pequeno', () => pequeno(0, 0, { nivel: 6, seed: 3, simples: true })],
      ['médio', () => bloco(0, 0, { nivel: 9, simples: true })],
      ['grande', () => grande(0, 0, { nivel: 9, simples: true })],
      ['grande com enfeites', () => grande(0, 0, { nivel: 9 })],
      ['um lote de rua', () => kind('rua', 0, 0, { mask: 5 })],
      ['silhueta', () => silhueta(1, 1, 1, 9)],
      ['centro', () => centro()],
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
    look([66, 30, 68], [27, 0, 13], 28);
  },
  planta: () => {
    dia();
    sol([40, 100, 45], [24, 0, 2], 90);
    cidade(3, 0.8, true, 3, MISTURA, true);
    look([24.5, 300, 1.7], [24.5, 0, 1.5], 15.6);
    CENTRO.forEach((_, i) =>
      marca(
        (i % 4) * 12 + 6.5,
        1,
        Math.floor(i / 4) * 11 + 6,
        i % 4 === 3 ? 'num livre' : 'num',
        String(i + 1),
      ),
    );
    marca(-24, 0, 11, 'rotulo', 'Blocos dos cidadãos');
    marca(73, 0, 11, 'rotulo', 'Blocos dos cidadãos');
    marca(24.5, 0, -16, 'rotulo', 'Blocos dos cidadãos');
    marca(6, 0, 34, 'rotulo', 'Aeroporto');
    marca(43, 0, 27, 'rotulo', 'Porto');
    marca(-18.5, 0, 37.5, 'rotulo', 'Base aérea');
    marca(67.5, 0, 24.5, 'rotulo', 'Base naval');
  },
  centro: () => {
    dia();
    sol([50, 70, 50], [20, 0, 10], 42);
    cidade(1);
    look([24.5, 50, 55], [24.5, 0, 11.6], 26);
    CENTRO.forEach((_, i) =>
      marca((i % 4) * 12 + 6.5, 0, Math.floor(i / 4) * 11 + 10.4, 'rotulo', `${i + 1}. ${NOMES[i]}`),
    );
  },
  costa: () => {
    dia();
    sol([50, 60, 70], [20, 0, 20], 50);
    cidade(3, 1, false, 2);
    look([64, 24, 70], [26, 0, 24], 28);
  },
  // Só carregam o próprio bloco e os de quem a pessoa segue.
  ...Object.fromEntries(
    (['silhueta', 'm-silhueta'] as const).map((k) => [
      k,
      () => {
        mapaPerto([0, 0], 0, (a, b) => a === 1 && b === 0);
        if (k === 'silhueta') look([30, 24, 42], [8, 0, 4], 25);
        else look([-6, 26, 29], [-6, 0, 5.4], 31);
        marca(5.5, 3, 5.5, 'rotulo', 'Seu bloco');
        if (k === 'silhueta') marca(17.5, 3, 5.5, 'rotulo', 'Você segue');
        marca(-6.5, 1.6, 5.5, 'bolha', pil('Lock', 'Pedir para seguir'));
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
          look([40, 26, 52], [22, 0, 10.5], 25);
        },
      ],
    ]),
  ),
  ...Object.fromEntries(Object.keys(JUNINA).map((k) => [`j-${k}`, () => miniatura(JUNINA[k]!().build())])),
  ...Object.fromEntries(
    [1, 2, 4, 6].map((n, i) => [
      `costa-${i + 1}`,
      () => {
        dia();
        sol([60, 90, 80], [24, 0, 20], 110);
        cidade(n, 1, false, 1);
        look([30, 150, 215], [30, 0, 25], 6.1);
      },
    ]),
  ),
  ...Object.fromEntries(
    [1, 2, 4].map((n, i) => [
      `cresce-${i + 1}`,
      () => {
        dia();
        sol([70, 110, 80], [20, 0, -5], 150);
        cidade(n, n === 4 ? 0.8 : 1);
        look([24.5, 120, 150], [24.5, 0, -2], 27);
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

/** O que o vídeo do bairro (`blocos-video.ts`) usa daqui. */
const PECAS = {
  at,
  base,
  bloco,
  campoAberto,
  centro,
  chaoCidade,
  contorno,
  costa,
  dia,
  g0,
  grande,
  kind,
  LADOS,
  parcela,
  pequeno,
  plano,
  quadra,
  quadraViva,
  RECEITA,
  ruasCentro,
  ruasDe,
  ruasQuadra,
  sol,
  silhueta,
  urbana,
  ORDEM,
  /** Junta o que `f` desenha numa malha só, apoiada em (x, z), para mover ou aparecer sozinha. */
  nacao() {
    nacao();
    return fecha();
  },
  malha(f: () => void, x = 0, z = 0) {
    const antes = bag;
    bag = [];
    f();
    const g = mergeGeometries(bag, false)!.translate(-x, 0, -z);
    bag = antes;
    const m = new THREE.Mesh(g, city);
    m.castShadow = m.receiveShadow = true;
    return put(m, x, 0, z);
  },
};
export type Pecas = typeof PECAS;

await document.fonts.load(F(20, 800), 'aĐ');
await document.fonts.ready;
if (cena.startsWith('v-')) {
  const { filma } = await import('./blocos-video');
  await filma(cena.slice(2), PECAS);
} else {
  cenas[cena]!();
  if (bag.length) fecha();
}
renderer.render(scene, cam);
document.title = 'pronto';
