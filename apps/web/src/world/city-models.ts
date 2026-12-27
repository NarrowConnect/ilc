import * as THREE from 'three';
import { C, Mb } from './mb';
import * as P from './tech-parts';

/**
 * Prédios da Metrópole e aeroporto (doc 53, etapa 7). Prédio ocupa [0, w] × [0, h]; avião nasce na origem,
 * com o nariz em +X.
 */

const lying = (r: number, l: number, seg = 14) =>
  new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2);

function star(m: Mb, r: number, c: string, x: number, y: number, z: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const q = i % 2 ? r * 0.42 : r;
    if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  s.closePath();
  return m.add(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), c, x, y, z);
}

export function quartel() {
  const green = '#6f8455';
  const wall = '#dfe3cf';
  const m = new Mb()
    .box(4.9, 0.05, 3.9, C.sand, 2.5, 0, 2)
    .box(2.6, 0.015, 1.7, C.stoneDark, 2.5, 0.05, 2.35);
  m.box(1.7, 0.8, 0.8, wall, 2.5, 0.05, 0.7).windows(2.5, 0.7, 1.7, 0.8, 0.12, 2, 0.36);
  m.box(1.78, 0.1, 0.88, green, 2.5, 0.85, 0.7).box(0.5, 0.5, 0.3, green, 2.5, 0.05, 1.18);
  star(m, 0.18, C.gold, 2.5, 1.12, 1.05);
  for (const x of [0.65, 4.35]) {
    m.box(0.75, 0.42, 2.1, wall, x, 0.05, 1.75).windows(x, 1.75, 0.75, 2.1, 0.08, 1, 0.38);
    m.gable(0.88, 0.28, 2.2, green, x, 0.47, 1.75, true);
  }
  // Muro com o portão aberto para a rua.
  for (const [w, d, x, z] of [
    [4.8, 0.06, 2.5, 0.08],
    [0.06, 3.8, 0.08, 2],
    [0.06, 3.8, 4.92, 2],
    [1.9, 0.06, 1, 3.88],
    [1.9, 0.06, 4, 3.88],
  ] as const)
    m.box(w, 0.26, d, C.stone, x, 0.05, z);
  for (const x of [1.95, 3.05])
    m.box(0.34, 0.75, 0.34, C.stone, x, 0.05, 3.8).box(0.44, 0.1, 0.44, green, x, 0.8, 3.8);
  // Tropa em forma no pátio e o jipe ao lado do alojamento.
  for (let i = 0; i < 12; i++) {
    const [x, z] = [1.85 + (i % 4) * 0.34, 2 + Math.floor(i / 4) * 0.32];
    m.cyl(0.035, 0.05, 0.13, green, x, 0.065, z, 7)
      .ball(0.034, '#c98d62', x, 0.225, z, 1)
      .cyl(0.04, 0.042, 0.025, '#55683f', x, 0.235, z, 8);
  }
  m.piece(
    P.jipe()
      .rotateY(Math.PI / 2)
      .translate(3.62, 0.065, 2.9),
  );
  return m.flag(3.35, 1.75, 0.05, 1.8, C.navy);
}

export function teatro() {
  const m = new Mb().box(2.9, 0.08, 1.9, C.stone, 1.5, 0, 1).box(2.2, 0.8, 1.1, C.cream, 1.5, 0.08, 0.75);
  m.columns(0.7, 2.3, 1.42, 0.08, 0.72, 6)
    .box(2.3, 0.1, 0.36, C.white, 1.5, 0.8, 1.35)
    .gable(2.3, 0.3, 1.5, C.purple, 1.5, 0.9, 0.85);
  // Tapete vermelho até a rua, cartazes dos dois lados da porta e a máscara dourada.
  m.box(0.5, 0.42, 0.03, C.red, 1.5, 0.08, 1.31).box(0.5, 0.02, 0.62, C.red, 1.5, 0.08, 1.64);
  for (const [x, c] of [
    [0.98, C.roofTeal],
    [2.02, C.orange],
  ] as const)
    m.box(0.26, 0.36, 0.03, C.gold, x, 0.16, 1.31).box(0.21, 0.31, 0.04, c, x, 0.185, 1.31);
  m.ball(0.1, C.gold, 1.5, 1.26, 1.55, 1);
  for (const x of [0.4, 2.6])
    m.cyl(0.02, 0.025, 0.4, C.dark, x, 0.08, 1.72, 6).add(
      new THREE.IcosahedronGeometry(0.06, 1),
      C.gold,
      x,
      0.52,
      1.72,
      0,
      { glow: 1.4 },
    );
  return m;
}

export function estadio() {
  const m = new Mb().box(3.9, 0.05, 2.9, C.sidewalk, 2, 0, 1.5);
  const oval = (r: number, h: number, c: string, y: number, out = 1.06) =>
    m.add(new THREE.CylinderGeometry(r, r * out, h, 32).scale(1.35, 1, 1), c, 2, y + h / 2, 1.5);
  oval(1.3, 0.5, C.white, 0.05);
  // Arquibancada em degraus coloridos, descendo até o campo: cada anel cobre o miolo do anterior.
  oval(1.2, 0.02, C.roofBlue, 0.55, 1);
  oval(1.08, 0.02, C.white, 0.56, 1);
  oval(1.02, 0.02, C.gold, 0.57, 1);
  oval(0.9, 0.02, C.roofBlue, 0.58, 1);
  oval(0.78, 0.02, C.court, 0.59, 1);
  m.box(1.5, 0.008, 0.02, C.white, 2, 0.61, 1.03)
    .box(1.5, 0.008, 0.02, C.white, 2, 0.61, 1.97)
    .box(0.02, 0.008, 0.96, C.white, 1.25, 0.61, 1.5)
    .box(0.02, 0.008, 0.96, C.white, 2.75, 0.61, 1.5)
    .box(0.02, 0.008, 0.96, C.white, 2, 0.61, 1.5);
  m.add(new THREE.TorusGeometry(0.17, 0.01, 4, 20).rotateX(Math.PI / 2), C.white, 2, 0.615, 1.5);
  // Bandeirinhas na borda e refletores nos cantos.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    m.box(
      0.1,
      0.09,
      0.02,
      [C.gold, C.roofBlue, C.red, C.roofTeal][i % 4]!,
      2 + Math.cos(a) * 1.27 * 1.35,
      0.56,
      1.5 + Math.sin(a) * 1.27,
      -a + Math.PI / 2,
    );
  }
  for (const [x, z] of [
    [0.25, 0.3],
    [3.75, 0.3],
    [0.25, 2.7],
    [3.75, 2.7],
  ] as const)
    m.cyl(0.03, 0.04, 1.3, C.metal, x, 0.05, z, 6).add(
      new THREE.BoxGeometry(0.3, 0.16, 0.06),
      C.white,
      x,
      1.38,
      z,
      0,
      { glow: 1.5 },
    );
  return m.box(0.5, 0.28, 0.12, C.roofBlue, 2, 0.05, 2.87).box(0.36, 0.2, 0.13, C.dark, 2, 0.05, 2.875);
}

/** Avião de passageiros e carga. `color`: a faixa e a cauda, com a cor do país. */
export function jet(color: string = C.roofBlue) {
  const m = new Mb().add(lying(0.24, 1.9), C.white, 0, 0, 0);
  m.add(new THREE.SphereGeometry(0.24, 14, 10).scale(1.7, 1, 1), C.white, 0.95, 0, 0);
  m.add(new THREE.ConeGeometry(0.24, 0.8, 14).rotateZ(Math.PI / 2), C.white, -1.35, 0.03, 0);
  m.add(lying(0.245, 0.5), color, -0.7, 0, 0).box(0.2, 0.1, 0.34, C.glassDark, 1.12, 0.06, 0);
  for (let i = 0; i < 7; i++) m.box(0.08, 0.08, 0.485, C.window, -0.35 + i * 0.18, 0.03, 0);
  for (const s of [-1, 1]) {
    const wing = new THREE.Shape(
      (
        [
          [0.35, 0],
          [-0.15, 0],
          [-0.6, 1.7],
          [-0.35, 1.7],
        ] as const
      ).map(([a, b]) => new THREE.Vector2(a, b * s)),
    );
    m.add(
      new THREE.ExtrudeGeometry(wing, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2),
      C.white,
      0.05,
      -0.08,
      0,
    );
    m.add(lying(0.1, 0.36, 12), color, 0.12, -0.2, s * 0.62);
    m.box(0.26, 0.04, 0.55, color, -1.45, 0.08, s * 0.3);
  }
  const tail = new THREE.Shape([
    new THREE.Vector2(0.1, 0),
    new THREE.Vector2(-0.4, 0),
    new THREE.Vector2(-0.6, 0.65),
    new THREE.Vector2(-0.35, 0.65),
  ]);
  m.add(new THREE.ExtrudeGeometry(tail, { depth: 0.05, bevelEnabled: false }), color, -1.2, 0.12, -0.025);
  for (const [x, z] of [
    [0.85, 0],
    [-0.15, 0.2],
    [-0.15, -0.2],
  ] as const)
    m.box(0.05, 0.16, 0.05, C.metal, x, -0.36, z).add(
      new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2),
      C.dark,
      x,
      -0.36,
      z,
    );
  return m;
}
/** Altura do centro do avião parado: as rodas encostam no chão. */
export const JET_Y = 0.45;

/** Medidas do aeroporto, em lotes: o avião parado, a pista e o pátio usam as mesmas. */
export const AIR = {
  w: 29,
  h: 9,
  apronZ: 3.85,
  runway: [6.1, 8] as const,
  scale: 0.72,
  /** Vagas na frente do terminal, na ordem em que enchem. */
  gates: [10.4, 13.2, 7.6, 16, 18.8, 4.8],
};

function strip(m: Mb, x0: number, l: number, z: number, d: number) {
  m.box(l, 0.03, d, C.asphalt, x0 + l / 2, 0.02, z);
  for (let i = 1.6; i < l - 1.8; i += 1.5) m.box(0.8, 0.008, 0.07, C.line, x0 + i + 0.4, 0.05, z);
  for (const x of [x0 + 0.65, x0 + l - 0.65])
    for (let k = 0; k < 6; k++)
      m.box(0.8, 0.008, 0.1, C.line, x, 0.05, z - d / 2 + 0.22 + k * ((d - 0.44) / 5));
  // Luzes da pista: acendem à noite.
  for (let i = 0.4; i < l; i += 1.5)
    for (const s of [-1, 1])
      m.add(new THREE.BoxGeometry(0.08, 0.06, 0.08), C.gold, x0 + i, 0.08, z + (s * d) / 2, 0, { glow: 1.6 });
}

function terminal(m: Mb, x0: number, z0: number) {
  const x = x0 + 3.5;
  m.box(6.6, 0.75, 1.3, C.white, x, 0.05, z0 + 0.85).box(6.62, 0.38, 1.32, C.glass, x, 0.2, z0 + 0.85);
  for (let i = 0; i < 12; i++) m.box(0.05, 0.42, 1.34, C.white, x - 3 + i * 0.545, 0.18, z0 + 0.85);
  for (let i = 0; i < 6; i++)
    m.gable(1.1, 0.26, 1.6, i % 2 ? C.white : C.roofBlue, x - 2.75 + i * 1.1, 0.8, z0 + 0.85, true);
}

function tower(m: Mb, x: number, z: number, s = 1) {
  return m
    .cyl(0.26 * s, 0.36 * s, 1.9 * s, C.white, x, 0, z, 12)
    .cyl(0.52 * s, 0.36 * s, 0.2 * s, C.stone, x, 1.9 * s, z, 12)
    .cyl(0.6 * s, 0.5 * s, 0.34 * s, C.glassDark, x, 2.1 * s, z, 12)
    .cyl(0.62 * s, 0.62 * s, 0.08 * s, C.roofBlue, x, 2.44 * s, z, 12)
    .cyl(0.02 * s, 0.02 * s, 0.5 * s, C.red, x, 2.5 * s, z, 6);
}
export const controlTower = tower;

/** Galpão da carga, com a porta aberta para o pátio e as caixas esperando. */
function cargo(m: Mb, x0: number, z0: number) {
  m.box(3, 0.8, 1.4, C.wallYellow, x0 + 1.5, 0.05, z0 + 0.8)
    .gable(3.1, 0.34, 1.5, C.roofRed, x0 + 1.5, 0.85, z0 + 0.8)
    .box(1.1, 0.55, 0.04, C.dark, x0 + 1, 0.05, z0 + 1.5)
    .box(0.6, 0.3, 0.03, C.glass, x0 + 2.4, 0.3, z0 + 1.5);
  [C.red, C.roofTeal, C.gold, C.roofBlue, C.orange].forEach((c, i) =>
    m.box(0.34, 0.26, 0.34, c, x0 + 0.5 + (i % 3) * 0.38, 0.05 + Math.floor(i / 3) * 0.26, z0 + 1.85),
  );
}

export function aeroporto(level = 1) {
  const m = new Mb();
  const [x0, l] = level === 1 ? [4, 20.5] : level === 2 ? [2, 24.5] : [0.6, 27.8];
  // Calçada do terminal, pátio, acesso à pista e a pista. O segundo terminal e a segunda pista são do nível III.
  m.box(level === 1 ? 14 : 24, 0.05, 2.1, C.sidewalk, level === 1 ? 12.2 : 14.2, 0, 1.25)
    .box(level === 1 ? 14 : 24, 0.035, 2.9, C.asphalt, level === 1 ? 12.2 : 14.2, 0, AIR.apronZ)
    .box(1.6, 0.03, 1.2, C.asphalt, 12, 0, 5.5);
  for (const g of AIR.gates.slice(0, level === 1 ? 4 : 6))
    m.box(0.05, 0.006, 1.7, C.gold, g, 0.036, AIR.apronZ + 0.35).box(
      0.7,
      0.006,
      0.05,
      C.gold,
      g,
      0.036,
      2.75,
    );
  strip(m, x0, l, AIR.runway[0], 1.5);
  terminal(m, level === 1 ? 7.7 : 7, 0.1);
  if (level >= 2) {
    cargo(m, 2.8, 0.1);
    m.piece(P.caminhao().scale(1.3, 1.3, 1.3).translate(3.2, 0.05, 2.7));
    m.piece(P.caminhao(C.red, C.metal).scale(1.3, 1.3, 1.3).translate(5, 0.05, 2.7));
  }
  if (level >= 3) {
    terminal(m, 14.2, 0.1);
    strip(m, x0, l, AIR.runway[1], 1.5);
    for (const x of [6, 22]) m.box(1.2, 0.03, 0.6, C.asphalt, x, 0.01, 7.05);
  }
  const tx = level === 1 ? 17.4 : level === 2 ? 17 : 23.2;
  m.box(1.5, 0.06, 1.5, C.sidewalk, tx, 0, 1);
  tower(m, tx, 0.95, 1 + level * 0.12);
  // Biruta ao lado da pista e árvores nas pontas.
  m.cyl(0.03, 0.03, 0.8, C.metal, 25.9, 0, 4.3, 6).add(
    new THREE.CylinderGeometry(0.05, 0.12, 0.5, 10).rotateZ(Math.PI / 2),
    C.orange,
    26.2,
    0.76,
    4.3,
  );
  for (let i = 0; i < 9; i++) {
    const x = i < 2 ? 0.7 + i * 1.1 : 24.6 + (i % 4) * 1.15;
    m.tree(x, 0.6 + ((i * 7) % 5) * 0.42, 1.2);
  }
  if (level < 3)
    for (let i = 0; i < 12; i++) m.tree(1.2 + i * 2.4, 7.7 + (i % 3) * 0.4, 1.05 + (i % 2) * 0.25);
  return m;
}

/** Canteiro do aeroporto: grande demais para o andaime dos outros prédios. */
export function airportSite(stage: number) {
  const m = new Mb().box(28.6, 0.04, 8.6, C.dirt, 14.5, 0, 4.5);
  m.box(20.5, 0.02, 1.5, C.dirtDark, 14.2, 0.04, AIR.runway[0]);
  if (stage >= 2) strip(m, 4, stage === 2 ? 11 : 20.5, AIR.runway[0], 1.5);
  if (stage === 3) terminal(m, 7.7, 0.1);
  else {
    m.box(6.8, 0.08, 1.6, C.stoneDark, 11.2, 0.04, 0.95);
    if (stage === 2)
      for (let i = 0; i < 7; i++)
        for (const z of [0.3, 1.5]) m.box(0.12, 0.9, 0.12, C.stone, 8.1 + i * 1.03, 0.1, z);
  }
  m.piece(craneTower().build().translate(16.4, 0, 1.4));
  m.piece(P.caminhao(C.gold, C.dirtDark).scale(1.5, 1.5, 1.5).translate(20, 0.04, 3.6));
  m.piece(P.caminhao(C.gold, C.stoneDark).scale(1.5, 1.5, 1.5).translate(7, 0.04, 4));
  for (let i = 0; i < 46; i++)
    if (Math.abs(i - 23) > 2) m.box(0.5, 0.2, 0.04, i % 2 ? C.dark : C.gold, 0.6 + i * 0.62, 0.04, 8.75);
  return m;
}

/** Grua amarela. Também marca o prédio pronto que está subindo de nível. */
export function craneTower() {
  const m = new Mb().box(0.7, 0.08, 0.7, C.stoneDark, 0, 0, 0);
  for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) m.box(0.045, 2.2, 0.045, C.gold, x, 0.08, z);
  for (let i = 0; i < 7; i++) m.box(0.26, 0.03, 0.26, C.goldDark, 0, 0.2 + i * 0.31, 0);
  return m
    .box(2.4, 0.08, 0.12, C.gold, 0.55, 2.3, 0)
    .box(0.36, 0.26, 0.26, C.stoneDark, -0.62, 2.14, 0)
    .box(0.22, 0.2, 0.22, C.glass, 0.05, 2.08, 0.18)
    .box(0.06, 0.4, 0.06, C.gold, 0, 2.38, 0)
    .box(0.015, 0.9, 0.015, C.dark, 1.4, 1.4, 0)
    .box(0.36, 0.05, 0.16, C.wood, 1.4, 1.36, 0);
}

/** Cena parada para a foto da tela do Aeroporto. `tails`: a cor de cada avião no pátio. */
export function airScene(level: number, tails: string[]) {
  const m = new Mb().box(17.5, 0.2, 9, C.grass, 11.6, -0.2, 4.4);
  terminal(m.box(16, 0.05, 2.1, C.sidewalk, 11.6, 0, 1.25), level >= 2 ? 6.6 : 7.7, 0.1);
  m.box(16, 0.035, 2.9, C.asphalt, 11.6, 0, AIR.apronZ);
  strip(m, 3.4, 16.4, AIR.runway[0], 1.5);
  if (level >= 2) cargo(m, 3.4, 0.1);
  if (level >= 3) strip(m, 3.4, 16.4, AIR.runway[1], 1.5);
  tower(m, 15.6, 0.95, 1 + level * 0.12);
  for (let i = 0; i < 5; i++) m.tree(17.2 + (i % 2) * 1.4, 0.5 + i * 0.8, 1.2);
  tails.forEach((c, i) =>
    m.piece(
      jet(c)
        .build()
        .scale(AIR.scale, AIR.scale, AIR.scale)
        .rotateY(Math.PI / 2)
        .translate(AIR.gates[i]!, JET_Y * AIR.scale + 0.03, AIR.apronZ + 0.2),
    ),
  );
  return m;
}
