// Peças novas do bairro que evolui (doc 52), no mesmo estilo e com as mesmas cores dos modelos do Mundo.
import * as THREE from 'three';
import { C, Mb } from '../../apps/web/src/world/models';

const deitado = (r: number, l: number, seg = 14) =>
  new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2);

/** Caixa d'água em três fases da obra: fundação, estrutura e pronta. */
export function caixa(fase = 3) {
  const m = new Mb().box(1.9, 0.05, 1.9, fase < 3 ? C.dirt : C.grassDark, 1, 0, 1);
  const pes = [
    [0.55, 0.55],
    [1.45, 0.55],
    [0.55, 1.45],
    [1.45, 1.45],
  ] as const;
  for (const [x, z] of pes) m.box(0.26, 0.12, 0.26, C.stoneDark, x, 0.05, z);
  if (fase >= 2) {
    for (const [x, z] of pes) m.cyl(0.05, 0.07, 1.3, C.metal, x, 0.15, z, 8);
    for (const y of [0.6, 1.1]) {
      for (const z of [0.55, 1.45]) m.box(0.9, 0.04, 0.04, C.metal, 1, y, z);
      for (const x of [0.55, 1.45]) m.box(0.04, 0.04, 0.9, C.metal, x, y, 1);
    }
    m.box(1.2, 0.06, 1.2, C.stone, 1, 1.43, 1);
  }
  if (fase === 3) {
    m.cyl(0.62, 0.62, 0.75, '#5b9bd8', 1, 1.49, 1, 20).cyl(0.635, 0.635, 0.12, C.white, 1, 1.8, 1, 20);
    m.cone(0.68, 0.3, C.roofBlue, 1, 2.24, 1, 20).cyl(0.07, 0.07, 1.4, C.white, 1, 0.05, 1, 10);
    m.tree(0.2, 1.75, 0.7).tree(1.8, 0.25, 0.6);
  } else {
    for (let i = 0; i < 9; i++) m.box(0.18, 0.14, 0.03, i % 2 ? C.dark : C.gold, 0.2 + i * 0.2, 0.05, 1.9);
    for (let i = 0; i < 4; i++) m.box(0.5, 0.05, 0.14, C.wood, 1.62, 0.05 + i * 0.05, 1);
    for (let i = 0; i < 3; i++) m.box(0.45, 0.05, 0.08, C.metal, 0.35, 0.05 + i * 0.05, 1);
  }
  return m.build();
}
export function saude(grande = false) {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  const h = grande ? 1.5 : 0.55;
  m.box(1.7, h, 1, C.white, 1.2, 0.05, 0.8).windows(1.2, 0.8, 1.7, 1, 0.1, grande ? 4 : 1, 0.36);
  m.box(1.76, 0.07, 1.06, C.roofTeal, 1.2, h + 0.05, 0.8);
  m.box(0.7, h * 0.65, 1.1, C.wallGreen, 2.4, 0.05, 0.85).box(
    0.76,
    0.06,
    1.16,
    C.roofTeal,
    2.4,
    h * 0.65 + 0.05,
    0.85,
  );
  const y = h + 0.14;
  m.box(0.5, 0.5, 0.06, C.white, 1.2, y, 1.25)
    .box(0.34, 0.1, 0.03, '#2f9e5b', 1.2, y + 0.2, 1.29)
    .box(0.1, 0.34, 0.03, '#2f9e5b', 1.2, y + 0.08, 1.29);
  m.box(0.4, 0.34, 0.04, C.glass, 1.2, 0.05, 1.32);
  m.box(0.5, 0.2, 0.26, C.white, 0.5, 0.12, 1.65)
    .box(0.14, 0.12, 0.27, C.glass, 0.3, 0.2, 1.65)
    .box(0.5, 0.04, 0.27, '#2f9e5b', 0.5, 0.17, 1.65);
  return m.tree(2.7, 1.7, 0.8).build();
}
export function feira() {
  const m = new Mb().box(2.9, 0.04, 1.9, C.sidewalk, 1.5, 0, 1);
  const cor = [C.red, C.gold, C.roofTeal, C.orange, C.roofBlue, C.pink];
  const fruta = [C.orange, C.red, C.leaf, C.gold, C.purple, C.leafLight];
  for (let i = 0; i < 6; i++) {
    const [x, z] = [0.5 + (i % 3), i < 3 ? 0.5 : 1.4];
    m.box(0.62, 0.2, 0.34, C.wood, x, 0.04, z + 0.1);
    for (let k = 0; k < 5; k++) m.ball(0.06, fruta[(i + (k % 2)) % 6]!, x - 0.24 + k * 0.12, 0.27, z + 0.12);
    for (const s of [-0.34, 0.34]) m.box(0.03, 0.55, 0.03, C.white, x + s, 0.04, z - 0.12);
    for (let k = 0; k < 5; k++)
      m.box(0.15, 0.04, 0.55, k % 2 ? C.white : cor[i]!, x - 0.3 + k * 0.15, 0.58, z + 0.02);
  }
  return m.build();
}
export function coreto() {
  const m = new Mb().cyl(0.95, 0.98, 0.05, C.stone, 1, 0, 1, 20).cyl(0.5, 0.55, 0.16, C.cream, 1, 0.05, 1, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    m.cyl(0.03, 0.03, 0.55, C.white, 1 + 0.42 * Math.cos(a), 0.21, 1 + 0.42 * Math.sin(a), 6);
    m.ball(
      0.07,
      [C.pink, C.gold, C.red, C.purple][i % 4]!,
      1 + 0.75 * Math.cos(a),
      0.1,
      1 + 0.75 * Math.sin(a),
    );
  }
  return m.cone(0.62, 0.4, C.roofRed, 1, 0.76, 1, 8).ball(0.06, C.gold, 1, 1.2, 1).build();
}
export function estadio() {
  const m = new Mb().box(3.9, 0.05, 2.9, C.sidewalk, 2, 0, 1.5);
  const oval = (r: number, h: number, c: string, y: number) => {
    const g = new THREE.CylinderGeometry(r, r * 1.06, h, 28).scale(1.35, 1, 1);
    m.add(g, c, 2, y + h / 2, 1.5);
  };
  oval(1.3, 0.5, C.white, 0.05);
  oval(1.2, 0.02, C.roofBlue, 0.55);
  oval(1.02, 0.02, C.gold, 0.56);
  oval(0.85, 0.02, C.court, 0.58);
  m.box(0.03, 0.01, 1.3, C.white, 2, 0.6, 1.5);
  for (const [x, z] of [
    [0.3, 0.3],
    [3.7, 0.3],
    [0.3, 2.7],
    [3.7, 2.7],
  ] as const)
    m.cyl(0.03, 0.04, 1.3, C.metal, x, 0.05, z, 6).box(0.3, 0.16, 0.06, C.white, x, 1.3, z);
  return m.build();
}
export function trilho(x = true) {
  const m = new Mb().box(x ? 1 : 0.7, 0.03, x ? 0.7 : 1, C.stoneDark, 0.5, 0, 0.5);
  for (let i = 0; i < 4; i++)
    m.box(
      x ? 0.1 : 0.56,
      0.03,
      x ? 0.56 : 0.1,
      C.wood,
      x ? 0.125 + i * 0.25 : 0.5,
      0.03,
      x ? 0.5 : 0.125 + i * 0.25,
    );
  for (const s of [-0.18, 0.18])
    m.box(x ? 1 : 0.04, 0.04, x ? 0.04 : 1, C.metal, x ? 0.5 : 0.5 + s, 0.06, x ? 0.5 + s : 0.5);
  return m.build();
}
/** Locomotiva e vagões ao longo de X, de frente para +X, com a ponta em x = 0. */
export function trem(cargas: string[]) {
  const m = new Mb();
  const rodas = (x: number, n: number) => {
    for (let i = 0; i < n; i++)
      for (const z of [-0.18, 0.18])
        m.add(
          new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10).rotateX(Math.PI / 2),
          C.dark,
          x + i * 0.3,
          0.17,
          z,
        );
  };
  rodas(-1.05, 4);
  m.box(1.3, 0.08, 0.5, C.dark, -0.6, 0.2, 0).box(0.8, 0.34, 0.44, C.roofRed, -0.42, 0.28, 0);
  m.box(0.42, 0.56, 0.5, C.roofRed, -1, 0.28, 0).box(0.48, 0.05, 0.56, C.dark, -1, 0.84, 0);
  m.box(0.26, 0.18, 0.51, C.glass, -1, 0.56, 0).box(0.82, 0.06, 0.46, C.gold, -0.42, 0.4, 0);
  m.cyl(0.07, 0.05, 0.2, C.dark, -0.2, 0.62, 0, 10).ball(0.06, C.gold, 0.01, 0.42, 0);
  cargas.forEach((c, i) => {
    const x = -1.95 - i * 1.25;
    rodas(x - 0.4, 2);
    rodas(x + 0.15, 2);
    m.box(1.1, 0.08, 0.48, C.dark, x, 0.2, 0).box(0.2, 0.04, 0.06, C.dark, x + 0.63, 0.22, 0);
    if (c === 'trigo' || c === 'minerio') {
      m.box(1.04, 0.24, 0.46, C.navy, x, 0.28, 0);
      for (let k = 0; k < 5; k++)
        m.ball(0.14, c === 'trigo' ? C.gold : C.stoneDark, x - 0.38 + k * 0.19, 0.52, 0);
    } else if (c === 'tabua') {
      for (let k = 0; k < 3; k++) m.box(0.98, 0.09, 0.42, k % 2 ? C.wood : '#c08850', x, 0.28 + k * 0.1, 0);
    } else m.box(1.02, 0.42, 0.46, c, x, 0.28, 0).box(1.03, 0.03, 0.47, C.white, x, 0.46, 0);
  });
  return m.build();
}
export function estacao() {
  const m = new Mb().box(5.8, 0.14, 1.1, C.sidewalk, 3, 0, 1.4).box(5.8, 0.02, 0.08, C.gold, 3, 0.14, 1.9);
  m.box(2.4, 0.6, 0.8, C.wallYellow, 3, 0, 0.55).windows(3, 0.55, 2.4, 0.8, 0.06, 1, 0.5);
  m.gable(2.6, 0.34, 1, C.roofRed, 3, 0.6, 0.55);
  m.box(0.5, 1.15, 0.5, C.cream, 3, 0, 0.6)
    .cone(0.42, 0.35, C.roofRed, 3, 1.15, 0.6, 4)
    .cyl(0.16, 0.16, 0.54, C.white, 3, 0.75, 0.6, 14);
  m.add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 18).rotateX(Math.PI / 2), C.white, 3, 0.92, 0.87);
  m.box(0.02, 0.12, 0.02, C.dark, 3, 0.92, 0.9).box(0.09, 0.02, 0.02, C.dark, 3.04, 0.92, 0.9);
  for (let i = 0; i < 6; i++) m.box(0.04, 0.62, 0.04, C.dark, 0.5 + i, 0.14, 1.6);
  m.box(5.6, 0.05, 0.75, C.roofTeal, 3, 0.76, 1.5);
  return m.build();
}
const CX = [C.red, C.roofBlue, C.gold, C.roofTeal, C.orange, C.white];
export function patio(w: number, d: number, seed = 1) {
  const m = new Mb();
  for (let x = 0; x < w; x++)
    for (let z = 0; z < d; z++) {
      const n = 1 + ((x * 7 + z * 5 + seed) % 3);
      for (let y = 0; y < n; y++)
        m.box(
          0.94,
          0.3,
          0.4,
          CX[(x * 3 + z * 5 + y * 2 + seed) % 6]!,
          x * 1.05 + 0.5,
          y * 0.31,
          z * 0.52 + 0.25,
        );
    }
  return m.build();
}
/** Navio cargueiro ao longo de Z, com a proa em +Z. `cheio` de 0 a 1. */
export function navio(cheio = 1, casco: string = C.navy) {
  const m = new Mb();
  const f = new THREE.Shape();
  f.moveTo(-0.95, -4);
  f.lineTo(0.95, -4);
  f.lineTo(0.95, 2.6);
  f.quadraticCurveTo(0.8, 3.8, 0, 4.6);
  f.quadraticCurveTo(-0.8, 3.8, -0.95, 2.6);
  const ex = (h: number) =>
    new THREE.ExtrudeGeometry(f, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2);
  m.add(ex(0.3), C.red, 0, -0.1, 0)
    .add(ex(0.75), casco, 0, 0.65, 0)
    .add(ex(0.08).scale(1.03, 1, 1.01), C.white, 0, 0.73, 0);
  m.box(1.5, 1.2, 1, C.white, 0, 0.7, -3.2).windows(0, -3.2, 1.5, 1, 0.9, 3, 0.36, C.window, 0.3);
  m.box(1.9, 0.12, 0.7, C.white, 0, 1.9, -3.1)
    .box(1.4, 0.2, 0.6, C.glass, 0, 2.02, -3.1)
    .box(1.5, 0.06, 0.7, C.white, 0, 2.22, -3.1);
  m.cyl(0.18, 0.2, 0.6, casco, 0, 1.9, -3.75, 12).cyl(0.185, 0.185, 0.14, C.gold, 0, 2.2, -3.75, 12);
  let k = 0;
  const total = 10 * 3 * 3;
  for (let y = 0; y < 3; y++)
    for (let z = 0; z < 10; z++)
      for (let x = 0; x < 3; x++)
        if (k++ < total * cheio)
          m.box(
            0.5,
            0.36,
            0.46,
            CX[(x * 5 + z * 3 + y * 4) % 6]!,
            -0.54 + x * 0.54,
            0.74 + y * 0.37,
            -2.3 + z * 0.49,
          );
  return m.build();
}
/** Guindaste do cais: pernas sobre o cais e lança para o mar (+X). */
export function guindaste() {
  const m = new Mb();
  for (const x of [0, 1.1]) for (const z of [0, 1]) m.box(0.12, 2.4, 0.12, C.orange, x, 0, z);
  for (const y of [1.2, 2.3]) for (const z of [0, 1]) m.box(1.2, 0.1, 0.1, C.orange, 0.55, y, z);
  for (const x of [0, 1.1]) m.box(0.1, 0.1, 1, C.orange, x, 2.3, 0.5);
  m.box(4.6, 0.14, 0.26, C.orange, 1.5, 2.45, 0.5)
    .box(0.5, 0.36, 0.5, C.white, 0.2, 2.6, 0.5)
    .box(0.08, 0.9, 0.08, C.orange, 1.1, 2.55, 0.5);
  m.box(0.36, 0.1, 0.36, C.dark, 2.6, 2.38, 0.5)
    .box(0.02, 0.8, 0.02, C.dark, 2.5, 1.6, 0.5)
    .box(0.02, 0.8, 0.02, C.dark, 2.7, 1.6, 0.5);
  return m.box(0.5, 0.32, 0.46, C.gold, 2.6, 1.28, 0.5).build();
}
export function farol() {
  const m = new Mb().cyl(0.8, 1, 0.3, C.stoneDark, 0, -0.2, 0, 9);
  for (let i = 0; i < 5; i++)
    m.cyl(0.3 - i * 0.03, 0.33 - i * 0.03, 0.4, i % 2 ? C.red : C.white, 0, 0.1 + i * 0.4, 0, 14);
  return m
    .cyl(0.28, 0.28, 0.05, C.dark, 0, 2.1, 0, 14)
    .cyl(0.14, 0.14, 0.26, C.gold, 0, 2.15, 0, 12)
    .cone(0.24, 0.2, C.red, 0, 2.41, 0, 14)
    .build();
}
/** Avião de frente para +X. */
export function aviao(cor: string = C.roofBlue) {
  const m = new Mb().add(deitado(0.24, 1.9), C.white, 0, 0, 0);
  m.add(new THREE.SphereGeometry(0.24, 14, 10).scale(1.7, 1, 1), C.white, 0.95, 0, 0);
  m.add(new THREE.ConeGeometry(0.24, 0.8, 14).rotateZ(Math.PI / 2), C.white, -1.35, 0.03, 0);
  m.add(deitado(0.245, 0.5), cor, -0.7, 0, 0).box(0.2, 0.1, 0.34, C.glassDark, 1.12, 0.06, 0);
  for (let i = 0; i < 7; i++) m.box(0.08, 0.08, 0.485, C.window, -0.35 + i * 0.18, 0.03, 0);
  for (const s of [-1, 1]) {
    const f = new THREE.Shape(
      [
        [0.35, 0],
        [-0.15, 0],
        [-0.6, 1.7],
        [-0.35, 1.7],
      ].map(([a, b]) => new THREE.Vector2(a, b! * s)),
    );
    m.add(
      new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2),
      C.white,
      0.05,
      -0.08,
      0,
    );
    m.add(deitado(0.1, 0.36, 12), cor, 0.12, -0.2, s * 0.62);
    m.box(0.26, 0.04, 0.55, cor, -1.45, 0.08, s * 0.3);
  }
  const c = new THREE.Shape([
    new THREE.Vector2(0.1, 0),
    new THREE.Vector2(-0.4, 0),
    new THREE.Vector2(-0.6, 0.65),
    new THREE.Vector2(-0.35, 0.65),
  ]);
  return m
    .add(new THREE.ExtrudeGeometry(c, { depth: 0.05, bevelEnabled: false }), cor, -1.2, 0.12, -0.025)
    .build();
}
export function terminal() {
  const m = new Mb().box(7.8, 0.05, 2.4, C.sidewalk, 4, 0, 1.2);
  m.box(6.6, 0.7, 1.3, C.white, 4, 0.05, 0.9).box(6.62, 0.36, 1.32, C.glass, 4, 0.2, 0.9);
  for (let i = 0; i < 12; i++) m.box(0.05, 0.4, 1.34, C.white, 0.98 + i * 0.55, 0.18, 0.9);
  for (let i = 0; i < 6; i++)
    m.gable(1.1, 0.24, 1.6, i % 2 ? C.white : C.roofBlue, 1.25 + i * 1.1, 0.75, 0.9, true);
  for (const x of [2.2, 5.8]) m.box(0.3, 0.26, 1.1, C.metal, x, 0.3, 2);
  return m.build();
}
export function torre() {
  const m = new Mb()
    .cyl(0.26, 0.36, 1.9, C.white, 0.5, 0, 0.5, 12)
    .cyl(0.52, 0.36, 0.2, C.stone, 0.5, 1.9, 0.5, 12);
  return m
    .cyl(0.6, 0.5, 0.34, C.glassDark, 0.5, 2.1, 0.5, 12)
    .cyl(0.62, 0.62, 0.08, C.roofBlue, 0.5, 2.44, 0.5, 12)
    .cyl(0.02, 0.02, 0.5, C.red, 0.5, 2.5, 0.5, 6)
    .build();
}
export function pista(l: number) {
  const m = new Mb().box(l, 0.03, 2, C.asphalt, l / 2, 0, 1);
  for (let i = 1; i < l - 1; i += 1.5) m.box(0.8, 0.01, 0.08, C.line, i + 0.5, 0.03, 1);
  for (const x of [0.6, l - 0.6])
    for (let k = 0; k < 6; k++) m.box(0.8, 0.01, 0.12, C.line, x, 0.03, 0.3 + k * 0.28);
  for (let i = 0; i < l; i += 1.5)
    for (const z of [0.04, 1.96]) m.box(0.08, 0.06, 0.08, C.gold, i + 0.4, 0.03, z);
  return m.build();
}
export function turbina(a = 0.3) {
  const m = new Mb().cyl(0.05, 0.1, 2.6, C.white, 0, 0, 0, 10).box(0.16, 0.16, 0.36, C.white, 0, 2.54, 0.04);
  for (let i = 0; i < 3; i++)
    m.add(
      new THREE.BoxGeometry(0.12, 1.15, 0.03).translate(0, 0.6, 0).rotateZ(a + (i * Math.PI * 2) / 3),
      C.white,
      0,
      2.62,
      0.25,
    );
  return m.ball(0.1, C.stoneDark, 0, 2.62, 0.26).build();
}
export function solar() {
  const m = new Mb().box(1.9, 0.03, 1.9, C.grassDark, 1, 0, 1);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.BoxGeometry(1.6, 0.03, 0.44).rotateX(0.5);
    m.add(g, '#2b4f8c', 1, 0.24, 0.42 + i * 0.6);
    for (let k = 0; k < 5; k++)
      m.add(
        new THREE.BoxGeometry(0.015, 0.035, 0.44).rotateX(0.5),
        C.white,
        0.4 + k * 0.3,
        0.242,
        0.42 + i * 0.6,
      );
    for (const x of [0.4, 1.6]) m.box(0.04, 0.2, 0.04, C.metal, x, 0.03, 0.36 + i * 0.6);
  }
  return m.build();
}
export function estufa() {
  const m = new Mb().box(1.9, 0.03, 1.9, C.dirt, 1, 0, 1);
  for (let i = 0; i < 3; i++) {
    m.add(
      new THREE.CylinderGeometry(0.26, 0.26, 1.6, 12, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(Math.PI),
      '#cdeef0',
      1,
      0.03,
      0.4 + i * 0.6,
    );
    for (let k = 0; k < 7; k++) m.box(0.025, 0.02, 0.4, C.white, 0.3 + k * 0.235, 0.275, 0.4 + i * 0.6);
  }
  return m.build();
}
export function observatorio() {
  const m = new Mb()
    .box(1.9, 0.05, 1.9, C.grassDark, 1, 0, 1)
    .cyl(0.6, 0.66, 0.6, C.white, 1, 0.05, 1, 16)
    .dome(0.62, C.metal, 1, 0.65, 1, 18);
  return m
    .add(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 12).rotateX(0.9), C.dark, 1, 1.1, 1.45)
    .box(0.24, 0.3, 0.05, C.door, 1, 0.05, 1.64)
    .build();
}
export function antena() {
  const m = new Mb()
    .box(0.9, 0.04, 0.9, C.sidewalk, 0.5, 0, 0.5)
    .cyl(0.02, 0.09, 2, C.red, 0.5, 0.04, 0.5, 4);
  for (const [y, s] of [
    [1.1, 1],
    [1.5, -1],
  ] as const)
    m.add(
      new THREE.CylinderGeometry(0.2, 0.08, 0.1, 14).rotateX(Math.PI / 2),
      C.white,
      0.5 + s * 0.12,
      y,
      0.62,
    );
  return m.build();
}
export function foguete() {
  const m = new Mb()
    .box(1.9, 0.08, 1.9, C.stoneDark, 1, 0, 1)
    .cyl(0.2, 0.2, 1.5, C.white, 1, 0.25, 1, 14)
    .cone(0.2, 0.45, C.red, 1, 1.75, 1, 14);
  for (let i = 0; i < 4; i++) m.box(0.34, 0.34, 0.04, C.red, 1, 0.15, 1, (i * Math.PI) / 4);
  for (let i = 0; i < 9; i++) m.box(0.22, 0.05, 0.22, i % 2 ? C.orange : C.metal, 1.5, 0.08 + i * 0.2, 1);
  return m.box(0.3, 0.05, 0.1, C.orange, 1.3, 1.3, 1).build();
}
export function carro(c: string) {
  return new Mb()
    .box(0.36, 0.08, 0.17, c, 0, 0.06, 0)
    .box(0.2, 0.08, 0.15, C.glass, -0.02, 0.14, 0)
    .box(0.2, 0.015, 0.15, c, -0.02, 0.22, 0)
    .box(0.3, 0.05, 0.18, C.dark, 0, 0.03, 0)
    .build();
}
export const predio = (h: number, cor: string) => {
  const m = new Mb().box(1.9, 0.05, 1.9, C.sidewalk, 1, 0, 1).box(1.3, h, 1.3, cor, 1, 0.05, 1);
  return m
    .windows(1, 1, 1.3, 1.3, 0.1, Math.floor(h / 0.36), 0.36, C.window, 0.3)
    .box(1.36, 0.08, 1.36, C.white, 1, h + 0.05, 1)
    .box(0.4, 0.2, 0.4, C.metal, 1.1, h + 0.13, 0.9)
    .build();
};
export function tratamento() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  for (const x of [0.65, 1.75])
    m.cyl(0.48, 0.48, 0.24, C.stone, x, 0.05, 1.2, 20)
      .cyl(0.42, 0.42, 0.02, C.water, x, 0.28, 1.2, 20)
      .box(0.86, 0.04, 0.06, C.metal, x, 0.32, 1.2);
  return m
    .box(0.7, 0.5, 0.6, C.white, 2.45, 0.05, 0.5)
    .box(0.76, 0.06, 0.66, C.roofBlue, 2.45, 0.55, 0.5)
    .windows(2.45, 0.5, 0.7, 0.6, 0.08, 1, 0.4)
    .box(1.8, 0.08, 0.08, '#5b9bd8', 1.2, 0.12, 0.45)
    .build();
}
export function armazem() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  for (const x of [0.45, 1.05])
    m.cyl(0.26, 0.26, 1.1, C.metal, x, 0.05, 0.6, 14).cone(0.28, 0.2, C.roofDark, x, 1.15, 0.6, 14);
  m.box(1.4, 0.55, 1.1, C.wallYellow, 2.05, 0.05, 0.8)
    .gable(1.5, 0.3, 1.2, C.roofRed, 2.05, 0.6, 0.8)
    .box(0.5, 0.4, 0.03, C.wood, 2.05, 0.05, 1.36);
  for (let i = 0; i < 6; i++)
    m.box(
      0.2,
      0.14,
      0.16,
      i % 2 ? C.cream : C.gold,
      0.4 + (i % 3) * 0.24,
      0.05 + Math.floor(i / 3) * 0.14,
      1.5,
    );
  return m.build();
}
export function teatro() {
  const m = new Mb().box(2.9, 0.08, 1.9, C.stone, 1.5, 0, 1).box(2.2, 0.8, 1.1, C.cream, 1.5, 0.08, 0.75);
  m.columns(0.7, 2.3, 1.42, 0.08, 0.72, 6)
    .box(2.3, 0.1, 0.36, C.white, 1.5, 0.8, 1.35)
    .gable(2.3, 0.3, 1.5, C.purple, 1.5, 0.9, 0.85);
  return m
    .box(0.5, 0.42, 0.03, C.red, 1.5, 0.08, 1.31)
    .box(1.2, 0.03, 0.5, C.red, 1.5, 0.08, 1.7)
    .ball(0.1, C.gold, 1.5, 1.24, 1.55)
    .build();
}
export function marcenaria() {
  const m = new Mb()
    .box(0.94, 0.04, 0.94, C.sidewalk, 0.5, 0, 0.5)
    .box(0.66, 0.36, 0.46, C.wallYellow, 0.5, 0.04, 0.36)
    .gable(0.74, 0.2, 0.54, C.wood, 0.5, 0.4, 0.36);
  m.box(0.3, 0.22, 0.02, C.glass, 0.38, 0.1, 0.6).box(0.13, 0.26, 0.02, C.door, 0.7, 0.04, 0.6);
  m.box(0.28, 0.02, 0.16, '#c08850', 0.3, 0.18, 0.8);
  for (const x of [0.18, 0.42]) for (const z of [0.74, 0.86]) m.box(0.02, 0.14, 0.02, C.wood, x, 0.04, z);
  return m
    .box(0.13, 0.02, 0.13, '#c08850', 0.68, 0.13, 0.8)
    .box(0.13, 0.18, 0.02, '#c08850', 0.68, 0.13, 0.74)
    .box(0.1, 0.09, 0.1, C.wood, 0.68, 0.04, 0.8)
    .build();
}
export function maquinas() {
  const m = new Mb()
    .box(0.94, 0.04, 0.94, C.asphalt, 0.5, 0, 0.5)
    .box(0.76, 0.34, 0.44, C.wallBlue, 0.5, 0.04, 0.32);
  for (let i = 0; i < 3; i++) m.gable(0.25, 0.14, 0.46, C.metal, 0.25 + i * 0.25, 0.38, 0.32, true);
  m.box(0.4, 0.24, 0.02, C.dark, 0.5, 0.04, 0.55);
  return m.piece(trator().scale(0.62, 0.62, 0.62).translate(0.5, 0.04, 0.78)).build();
}
export function trator(cor: string = C.leafDark) {
  const m = new Mb()
    .box(0.34, 0.14, 0.18, cor, 0.1, 0.12, 0)
    .box(0.2, 0.26, 0.22, cor, -0.12, 0.12, 0)
    .box(0.19, 0.12, 0.23, C.glass, -0.12, 0.25, 0)
    .box(0.24, 0.03, 0.26, C.white, -0.12, 0.4, 0);
  for (const z of [-0.14, 0.14]) {
    m.add(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 14).rotateX(Math.PI / 2), C.dark, -0.14, 0.13, z);
    m.add(new THREE.CylinderGeometry(0.06, 0.06, 0.075, 10).rotateX(Math.PI / 2), C.gold, -0.14, 0.13, z);
    m.add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14).rotateX(Math.PI / 2), C.dark, 0.2, 0.08, z);
  }
  return m.build();
}
export function campo(w = 3) {
  const m = new Mb().box(w, 0.03, 1.8, C.dirtDark, 0, 0, 0);
  for (let i = 0; i < 6; i++)
    m.box(w - 0.2, 0.13, 0.13, i % 2 ? C.gold : '#e0ab2c', 0, 0.03, -0.75 + i * 0.3);
  return m.build();
}
/** Braço de irrigação sobre rodas. */
export function irriga() {
  const m = new Mb().box(3, 0.05, 0.05, C.white, 0, 0.62, 0);
  for (const x of [-1.4, 0, 1.4]) {
    m.box(0.04, 0.6, 0.04, C.white, x, 0.05, -0.12).box(0.04, 0.6, 0.04, C.white, x, 0.05, 0.12);
    m.add(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10).rotateX(Math.PI / 2), C.dark, x, 0.08, 0.14);
  }
  for (let i = 0; i < 9; i++) m.cone(0.07, 0.26, '#8fdcf5', -1.2 + i * 0.3, 0.34, 0, 6);
  return m.build();
}
export function radar() {
  const m = new Mb()
    .box(1.4, 0.05, 1.4, C.sidewalk, 0, 0, 0)
    .box(0.6, 0.5, 0.6, '#6f7f5a', 0, 0.05, 0)
    .box(0.66, 0.06, 0.66, C.dark, 0, 0.55, 0)
    .cyl(0.05, 0.07, 0.4, C.metal, 0, 0.6, 0, 8);
  m.add(new THREE.CylinderGeometry(0.62, 0.14, 0.24, 20).rotateX(0.95), C.white, 0, 1.3, 0.1);
  m.add(new THREE.CylinderGeometry(0.5, 0.5, 0.01, 20).rotateX(0.95), C.stoneDark, 0, 1.375, 0.205);
  return m.add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6).rotateX(0.95), C.red, 0, 1.46, 0.36).build();
}
export function dados() {
  const m = new Mb()
    .box(1.9, 0.05, 1.5, C.sidewalk, 0, 0, 0)
    .box(1.5, 0.7, 0.9, C.navy, 0, 0.05, -0.1)
    .box(1.56, 0.06, 0.96, C.white, 0, 0.75, -0.1);
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 4; k++)
      m.box(0.16, 0.04, 0.02, (i * 3 + k) % 4 ? '#5fe0c0' : C.gold, -0.6 + i * 0.24, 0.16 + k * 0.14, 0.36);
  return m.build();
}

/** Estrela de cinco pontas em pé, de frente para +Z. */
function estrela(m: Mb, r: number, cor: string, x: number, y: number, z: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const [a, k] = [(i * Math.PI) / 5, i % 2 ? r * 0.45 : r];
    if (i) s.lineTo(k * Math.sin(a), k * Math.cos(a));
    else s.moveTo(0, r);
  }
  s.closePath();
  return m.add(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), cor, x, y, z);
}
/** Posto do xerife: casa de madeira com varanda e estrela. */
export function xerife() {
  const m = new Mb().box(1.9, 0.05, 1.9, C.sand, 1, 0, 1);
  m.box(1.3, 0.62, 0.9, '#b98455', 1, 0.05, 0.75).box(1.4, 0.42, 0.06, '#a06f45', 1, 0.66, 1.22);
  for (let i = 0; i < 6; i++) m.box(1.32, 0.02, 0.92, '#a06f45', 1, 0.1 + i * 0.1, 0.75);
  m.box(1.5, 0.05, 0.5, C.wood, 1, 0.6, 1.42).box(1.5, 0.05, 0.5, C.wood, 1, 0.05, 1.42);
  for (const x of [0.32, 0.77, 1.23, 1.68]) m.box(0.05, 0.52, 0.05, C.wood, x, 0.08, 1.62);
  m.box(0.26, 0.42, 0.03, C.door, 1, 0.1, 1.21);
  for (const x of [0.6, 1.4]) m.box(0.24, 0.2, 0.03, C.window, x, 0.27, 1.21);
  estrela(m, 0.2, C.gold, 1, 0.88, 1.24);
  return m.flag(1.78, 0.3, 0.05, 1.3).tree(0.2, 0.3, 0.7).build();
}
export function viatura(cor: string = C.white, faixa: string = C.navy) {
  const m = new Mb()
    .box(0.42, 0.09, 0.19, cor, 0, 0.06, 0)
    .box(0.43, 0.035, 0.195, faixa, 0, 0.08, 0)
    .box(0.22, 0.09, 0.17, C.glassDark, -0.02, 0.15, 0)
    .box(0.22, 0.015, 0.17, cor, -0.02, 0.24, 0)
    .box(0.05, 0.035, 0.07, C.red, -0.02, 0.255, 0.045)
    .box(0.05, 0.035, 0.07, '#3b7ff0', -0.02, 0.255, -0.045)
    .box(0.3, 0.03, 0.17, C.dark, 0, 0.04, 0);
  return rodas(m, [-0.13, 0.14], 0.05, 0.085).build();
}
/** Caminhão dos bombeiros, de frente para +X. */
export function autobomba() {
  const m = new Mb()
    .box(0.62, 0.22, 0.26, C.red, -0.08, 0.1, 0)
    .box(0.2, 0.26, 0.26, C.red, 0.33, 0.1, 0)
    .box(0.03, 0.1, 0.2, C.glass, 0.435, 0.23, 0)
    .box(0.1, 0.1, 0.27, C.glass, 0.35, 0.23, 0)
    .box(0.63, 0.04, 0.27, C.white, -0.08, 0.17, 0)
    .box(0.06, 0.04, 0.18, '#3b7ff0', 0.33, 0.36, 0);
  for (const z of [-0.06, 0.06]) m.box(0.7, 0.025, 0.02, C.metal, -0.06, 0.37, z);
  for (let i = 0; i < 7; i++) m.box(0.02, 0.02, 0.12, C.metal, -0.36 + i * 0.1, 0.37, 0);
  for (const x of [-0.27, 0.3])
    for (const z of [-0.13, 0.13])
      m.add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12).rotateX(Math.PI / 2), C.dark, x, 0.08, z);
  return m.build();
}
export function delegacia() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  m.box(2.1, 1, 0.95, C.wallBlue, 1.3, 0.05, 0.7).windows(1.3, 0.7, 2.1, 0.95, 0.12, 2, 0.45);
  m.box(2.16, 0.14, 1.01, C.navy, 1.3, 1.05, 0.7).box(2.12, 0.07, 0.97, C.navy, 1.3, 0.5, 0.7);
  m.box(0.75, 1.3, 0.3, C.navy, 1.3, 0.05, 1.18).box(0.42, 0.42, 0.04, C.glass, 1.3, 0.05, 1.34);
  estrela(m, 0.23, C.gold, 1.3, 0.98, 1.33);
  m.cyl(0.02, 0.03, 0.7, C.metal, 2.1, 1.19, 0.5, 6).ball(0.05, C.red, 2.1, 1.92, 0.5);
  m.box(0.5, 0.02, 1.1, C.asphalt, 2.62, 0.05, 0.75);
  return m.flag(0.2, 1.7, 0.05, 1.4).tree(2.7, 1.7, 0.7).build();
}
export function bombeiros() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  m.box(2, 0.85, 1, C.red, 1.15, 0.05, 0.7).box(2.08, 0.09, 1.08, C.white, 1.15, 0.9, 0.7);
  for (const x of [0.5, 1.15, 1.8]) {
    m.box(0.52, 0.56, 0.03, C.dark, x, 0.05, 1.205).box(0.58, 0.05, 0.05, C.white, x, 0.61, 1.21);
    m.box(0.52, 0.12, 0.04, C.stoneDark, x, 0.49, 1.21);
  }
  m.box(0.56, 1.95, 0.6, C.roofRed, 2.45, 0.05, 0.6).box(0.64, 0.09, 0.68, C.white, 2.45, 2, 0.6);
  m.windows(2.45, 0.6, 0.56, 0.6, 0.2, 4, 0.42).ball(0.1, C.gold, 2.45, 2.2, 0.6, 1);
  return m.box(1.9, 0.015, 0.6, C.asphalt, 1.15, 0.05, 1.55).flag(0.12, 1.75, 0.05, 1.3).build();
}
/** Quartel: portão, dois alojamentos, comando, pátio e guaritas. */
export function quartel() {
  const verde = '#6f8455';
  const m = new Mb()
    .box(4.9, 0.05, 3.9, C.sand, 2.5, 0, 2)
    .box(2.6, 0.015, 1.7, C.stoneDark, 2.5, 0.05, 2.35);
  m.box(1.7, 0.8, 0.8, '#dfe3cf', 2.5, 0.05, 0.7).windows(2.5, 0.7, 1.7, 0.8, 0.12, 2, 0.36);
  m.box(1.78, 0.1, 0.88, verde, 2.5, 0.85, 0.7).box(0.5, 0.5, 0.3, verde, 2.5, 0.05, 1.18);
  estrela(m, 0.18, C.gold, 2.5, 1.12, 1.05);
  for (const x of [0.65, 4.35]) {
    m.box(0.75, 0.42, 2.1, '#dfe3cf', x, 0.05, 1.75).windows(x, 1.75, 0.75, 2.1, 0.08, 1, 0.38);
    m.gable(0.88, 0.28, 2.2, verde, x, 0.47, 1.75, true);
  }
  for (const [w, d, x, z] of [
    [4.8, 0.06, 2.5, 0.08],
    [0.06, 3.8, 0.08, 2],
    [0.06, 3.8, 4.92, 2],
    [1.9, 0.06, 1, 3.88],
    [1.9, 0.06, 4, 3.88],
  ] as const)
    m.box(w, 0.26, d, C.stone, x, 0.05, z);
  for (const x of [1.95, 3.05])
    m.box(0.34, 0.75, 0.34, C.stone, x, 0.05, 3.8).box(0.44, 0.1, 0.44, verde, x, 0.8, 3.8);
  return m.flag(2.5, 1.7, 0.05, 1.8, C.navy).build();
}
export function creche() {
  const m = new Mb()
    .box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1)
    .box(1.2, 0.015, 1.5, '#f2c27a', 2.25, 0.05, 1);
  [C.wallYellow, C.wallPink, C.wallBlue].forEach((c, i) =>
    m
      .box(0.5, 0.45, 0.9, c, 0.42 + i * 0.5, 0.05, 0.7)
      .gable(0.54, 0.22, 0.98, [C.roofRed, C.roofTeal, C.orange][i]!, 0.42 + i * 0.5, 0.5, 0.7, true)
      .box(0.2, 0.18, 0.03, C.window, 0.42 + i * 0.5, 0.2, 1.16),
  );
  // Escorregador, balanço e cerca colorida.
  m.box(0.22, 0.4, 0.22, C.roofBlue, 2.05, 0.05, 0.5).add(
    new THREE.BoxGeometry(0.62, 0.03, 0.18).rotateZ(-0.62),
    C.gold,
    2.42,
    0.26,
    0.5,
  );
  for (const x of [2, 2.6]) m.box(0.04, 0.5, 0.04, C.red, x, 0.05, 1.25);
  m.box(0.64, 0.04, 0.04, C.red, 2.3, 0.55, 1.25).box(0.14, 0.03, 0.1, C.purple, 2.3, 0.2, 1.25);
  for (let i = 0; i < 14; i++)
    m.box(0.09, 0.2, 0.04, [C.red, C.gold, C.roofBlue, C.leaf][i % 4]!, 0.2 + i * 0.2, 0.05, 1.86);
  return m.build();
}
export function tecnica() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  m.box(1.5, 1.05, 0.9, C.cream, 1, 0.05, 0.7).windows(1, 0.7, 1.5, 0.9, 0.1, 2, 0.48);
  m.box(1.58, 0.1, 0.98, C.roofBlue, 1, 1.1, 0.7).box(0.4, 0.4, 0.05, C.glass, 1, 0.05, 1.16);
  m.box(1, 0.6, 1.1, C.orange, 2.3, 0.05, 0.8).box(0.6, 0.42, 0.03, C.stoneDark, 2.3, 0.05, 1.36);
  for (let i = 0; i < 3; i++) m.gable(0.34, 0.2, 1.1, C.glass, 1.97 + i * 0.33, 0.65, 0.8, true);
  // Engrenagem na fachada.
  m.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20).rotateX(Math.PI / 2), C.gold, 1, 0.92, 1.18);
  for (let i = 0; i < 8; i++)
    m.box(
      0.07,
      0.07,
      0.05,
      C.gold,
      1 + 0.18 * Math.cos((i * Math.PI) / 4),
      0.885 + 0.18 * Math.sin((i * Math.PI) / 4),
      1.18,
    );
  m.add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 14).rotateX(Math.PI / 2), C.cream, 1, 0.92, 1.18);
  return m.tree(0.2, 1.65, 0.7).flag(1.75, 1.7, 0.05, 1.2).build();
}
/** Rede de esgoto: vala aberta com o tubo e a tampa da rua. */
export function esgoto() {
  const m = new Mb()
    .box(2.6, 0.12, 1.9, C.asphalt, 1.3, 0, 1)
    .box(2.6, 0.01, 0.62, C.dirtDark, 1.3, 0.121, 0.95);
  for (let i = 0; i < 4; i++)
    m.add(deitado(0.2, 0.56, 18), i % 2 ? '#8f9bab' : C.metal, 0.38 + i * 0.6, 0.24, 0.95);
  for (let i = 0; i < 5; i++) m.ball(0.13, C.dirt, 0.4 + i * 0.44, 0.18, 0.38);
  m.cyl(0.24, 0.24, 0.03, C.dark, 2.05, 0.12, 1.6, 18).cyl(0.18, 0.18, 0.012, C.metal, 2.05, 0.15, 1.6, 18);
  for (const x of [0.25, 0.95])
    m.cone(0.09, 0.26, C.orange, x, 0.12, 1.6, 12).cyl(0.056, 0.064, 0.05, C.white, x, 0.2, 1.6, 12);
  return m.build();
}
export function trataEsgoto() {
  const m = new Mb().box(3.9, 0.05, 2.9, C.grassDark, 2, 0, 1.5);
  for (const [x, z, c] of [
    [0.85, 0.8, '#8a7a55'],
    [0.85, 2.05, '#7f9a6a'],
    [2.15, 1.4, C.water],
  ] as const)
    m.cyl(0.55, 0.55, 0.26, C.stone, x, 0.05, z, 24)
      .cyl(0.48, 0.48, 0.02, c, x, 0.3, z, 24)
      .box(1, 0.04, 0.07, C.metal, x, 0.35, z)
      .cyl(0.06, 0.06, 0.16, C.metal, x, 0.3, z, 10);
  m.box(0.08, 0.08, 1.2, C.leafDark, 1.5, 0.1, 1.4).box(1.2, 0.08, 0.08, '#5b9bd8', 3.1, 0.1, 1.4);
  m.box(0.8, 0.5, 0.6, C.white, 3.3, 0.05, 0.5).box(0.86, 0.07, 0.66, C.leafDark, 3.3, 0.55, 0.5);
  return m.windows(3.3, 0.5, 0.8, 0.6, 0.08, 1, 0.4).tree(3.4, 2.4, 0.9).tree(2.4, 2.6, 0.7).build();
}
export const hidrante = () =>
  new Mb()
    .cyl(0.05, 0.06, 0.18, C.red, 0, 0, 0, 10)
    .dome(0.055, C.gold, 0, 0.18, 0, 10)
    .box(0.16, 0.05, 0.05, C.gold, 0, 0.1, 0)
    .build();
export const bueiro = () =>
  new Mb().cyl(0.11, 0.11, 0.05, C.dark, 0, 0, 0, 14).cyl(0.08, 0.08, 0.055, C.metal, 0, 0, 0, 14).build();
export const onibus = () =>
  rodas(
    new Mb()
      .box(0.8, 0.26, 0.26, C.gold, 0, 0.08, 0)
      .box(0.72, 0.09, 0.27, C.glassDark, 0, 0.2, 0)
      .box(0.81, 0.03, 0.27, C.dark, 0, 0.13, 0),
    [-0.25, 0.26],
  ).build();
/** Marcador de terreno com dono. */
export const alfinete = (cor: string) =>
  new Mb()
    .cyl(0.42, 0, 1.1, cor, 0, 0, 0, 14)
    .ball(0.52, cor, 0, 1.35, 0, 2)
    .ball(0.24, C.white, 0, 1.42, 0.36, 1)
    .build();

/** Rodas dos dois lados, para veículos de frente para +X. */
function rodas(m: Mb, xs: number[], r = 0.07, z = 0.13) {
  for (const x of xs)
    for (const s of [-z, z])
      m.add(new THREE.CylinderGeometry(r, r, 0.05, 12).rotateX(Math.PI / 2), C.dark, x, r, s);
  return m;
}
export function caminhao(cor: string = C.roofBlue, carga: string = C.wood) {
  const m = new Mb()
    .box(0.22, 0.28, 0.26, cor, 0.34, 0.08, 0)
    .box(0.03, 0.11, 0.2, C.glass, 0.45, 0.22, 0)
    .box(0.6, 0.05, 0.27, C.dark, -0.08, 0.08, 0);
  for (let i = 0; i < 3; i++) m.box(0.17, 0.2, 0.24, i % 2 ? C.gold : carga, -0.28 + i * 0.19, 0.13, 0);
  return rodas(m, [-0.26, 0, 0.32]).build();
}
export function lixo() {
  const m = new Mb()
    .box(0.2, 0.27, 0.26, C.white, 0.34, 0.08, 0)
    .box(0.03, 0.11, 0.2, C.glass, 0.44, 0.21, 0)
    .box(0.56, 0.3, 0.27, C.leafDark, -0.05, 0.09, 0)
    .box(0.1, 0.22, 0.24, C.dark, -0.37, 0.1, 0)
    .box(0.57, 0.04, 0.28, C.gold, -0.05, 0.2, 0);
  return rodas(m, [-0.25, 0.3]).build();
}
export function ambulancia() {
  const m = new Mb()
    .box(0.6, 0.27, 0.26, C.white, -0.03, 0.08, 0)
    .box(0.16, 0.18, 0.25, C.white, 0.33, 0.08, 0)
    .box(0.61, 0.05, 0.27, C.red, -0.03, 0.13, 0)
    .box(0.03, 0.1, 0.2, C.glass, 0.28, 0.23, 0)
    .box(0.1, 0.04, 0.16, C.red, 0.12, 0.35, 0);
  m.box(0.14, 0.045, 0.275, C.red, -0.12, 0.24, 0).box(0.045, 0.14, 0.275, C.red, -0.12, 0.19, 0);
  return rodas(m, [-0.22, 0.28]).build();
}
export function jipe() {
  const m = new Mb()
    .box(0.44, 0.1, 0.22, '#6f8455', 0, 0.09, 0)
    .box(0.2, 0.14, 0.21, '#55683f', -0.1, 0.19, 0)
    .box(0.03, 0.1, 0.2, C.glass, 0.05, 0.19, 0);
  return rodas(m, [-0.14, 0.15], 0.075, 0.11).build();
}
export function drone() {
  const m = new Mb().box(0.22, 0.07, 0.22, C.white, 0, 0, 0).box(0.08, 0.05, 0.08, C.dark, 0, -0.05, 0);
  for (const x of [-0.24, 0.24])
    for (const z of [-0.24, 0.24])
      m.box(0.05, 0.03, 0.05, C.dark, x * 0.75, 0.02, z * 0.75).cyl(0.14, 0.14, 0.012, C.red, x, 0.06, z, 14);
  return m
    .box(0.4, 0.025, 0.04, C.dark, 0, 0.02, 0, 0.785)
    .box(0.4, 0.025, 0.04, C.dark, 0, 0.02, 0, -0.785)
    .build();
}
/** Represa com três quedas d'água. */
export function represa() {
  const m = new Mb()
    .box(3.4, 0.62, 1.1, C.waterDeep, 0, 0, -0.9)
    .box(3.4, 0.9, 0.3, C.stone, 0, 0, -0.2)
    .box(3.5, 0.08, 0.42, C.stoneDark, 0, 0.9, -0.2)
    .box(3.4, 0.05, 1.4, C.water, 0, 0, 0.65);
  for (const x of [-0.95, 0, 0.95])
    m.box(0.42, 0.62, 0.1, '#d9f3fb', x, 0.05, 0)
      .ball(0.16, C.white, x - 0.1, 0.1, 0.16)
      .ball(0.13, C.white, x + 0.13, 0.09, 0.2);
  return m
    .box(0.7, 0.4, 0.5, C.cream, 1.3, 0.05, 0.75)
    .box(0.76, 0.06, 0.56, C.roofBlue, 1.3, 0.45, 0.75)
    .build();
}
export function semaforo() {
  const m = new Mb().cyl(0.03, 0.04, 1.1, C.dark, 0, 0, 0, 8).box(0.18, 0.5, 0.14, C.dark, 0, 0.95, 0);
  [C.red, C.gold, C.leaf].forEach((c, i) => m.ball(0.055, c, 0, 1.36 - i * 0.15, 0.08, 1));
  return m.build();
}
/** Painel digital de rua. */
export function painel() {
  const m = new Mb().box(0.1, 0.8, 0.1, C.dark, 0, 0, 0).box(1, 0.62, 0.08, C.dark, 0, 0.75, 0);
  m.box(0.9, 0.52, 0.02, '#1f5fbf', 0, 0.8, 0.05);
  [0.3, 0.42, 0.24, 0.36].forEach((h, i) =>
    m.box(0.12, h, 0.02, i % 2 ? C.gold : '#5fe0c0', -0.27 + i * 0.18, 0.84, 0.065),
  );
  return m.build();
}
export function tenda(cor: string = C.white) {
  const m = new Mb();
  for (const x of [-0.4, 0.4]) for (const z of [-0.3, 0.3]) m.cyl(0.02, 0.02, 0.5, C.metal, x, 0, z, 6);
  m.cyl(0.02, 0.62, 0.34, cor, 0, 0.5, 0, 4);
  m.box(0.5, 0.2, 0.18, C.white, 0, 0, 0.1).box(0.12, 0.035, 0.02, '#2f9e5b', 0, 0.1, 0.2);
  return m.box(0.035, 0.12, 0.02, '#2f9e5b', 0, 0.055, 0.2).build();
}
/** Hospital com heliponto e helicóptero no telhado. */
export function helicoptero() {
  return new Mb()
    .cyl(0.62, 0.62, 0.05, C.asphalt, 0, 0, 0, 24)
    .box(0.09, 0.012, 0.5, C.gold, -0.16, 0.05, 0)
    .box(0.09, 0.012, 0.5, C.gold, 0.16, 0.05, 0)
    .box(0.3, 0.012, 0.09, C.gold, 0, 0.05, 0)
    .box(0.4, 0.22, 0.24, C.red, 0, 0.14, 0)
    .box(0.12, 0.14, 0.2, C.glass, 0.21, 0.19, 0)
    .box(0.45, 0.06, 0.06, C.red, -0.4, 0.26, 0)
    .box(0.04, 0.2, 0.04, C.white, -0.6, 0.24, 0)
    .cyl(0.02, 0.02, 0.1, C.dark, 0, 0.36, 0, 6)
    .box(1.1, 0.015, 0.06, C.dark, 0, 0.46, 0, 0.6)
    .box(1.1, 0.015, 0.06, C.dark, 0, 0.46, 0, 2.17)
    .build();
}
export function forno() {
  const m = new Mb().box(1.4, 0.05, 1.2, C.sidewalk, 0, 0, 0).cyl(0.3, 0.44, 1.1, C.dark, 0, 0.05, 0, 16);
  m.cyl(0.32, 0.32, 0.08, C.orange, 0, 0.72, 0, 16).cyl(0.24, 0.24, 0.03, C.gold, 0, 1.15, 0, 16);
  return m.box(0.2, 0.05, 0.7, C.orange, 0, 0.06, 0.5).box(0.26, 0.24, 0.1, C.orange, 0, 0.06, 0.4).build();
}
/** Esteira com caixas, ao longo de X. */
export function esteira(l = 1.6) {
  const m = new Mb().box(l, 0.06, 0.3, C.dark, 0, 0.26, 0);
  for (let i = 0; i < 4; i++) m.box(0.05, 0.26, 0.26, C.metal, -l / 2 + 0.15 + (i * (l - 0.3)) / 3, 0, 0);
  for (let i = 0; i < 5; i++)
    m.box(0.17, 0.15, 0.17, i % 2 ? C.gold : C.wood, -l / 2 + 0.2 + (i * (l - 0.4)) / 4, 0.32, 0);
  return m.build();
}
export function passarela(l = 1.6) {
  const m = new Mb()
    .box(l, 0.07, 0.3, C.metal, 0, 0.75, 0)
    .box(l, 0.2, 0.26, C.glass, 0, 0.82, 0)
    .box(l, 0.05, 0.32, C.roofBlue, 0, 1.02, 0);
  for (const x of [-l / 3, l / 3]) m.box(0.08, 0.75, 0.08, C.metal, x, 0, 0);
  return m.build();
}
export function parabolica() {
  const m = new Mb().box(1.2, 0.05, 1.2, C.sidewalk, 0, 0, 0).cyl(0.07, 0.12, 0.6, C.metal, 0, 0.05, 0, 8);
  m.add(new THREE.CylinderGeometry(0.6, 0.12, 0.24, 20).rotateX(0.7).rotateY(0.4), C.white, 0.02, 0.85, 0.06);
  return m
    .add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6).rotateX(0.7).rotateY(0.4), C.red, 0.1, 1.05, 0.24)
    .build();
}
export function satelite() {
  const m = new Mb().box(0.26, 0.26, 0.3, C.gold, 0, 0, 0);
  for (const s of [-1, 1]) {
    m.box(0.62, 0.02, 0.28, C.roofBlue, s * 0.5, 0.12, 0);
    for (let i = 0; i < 3; i++) m.box(0.012, 0.024, 0.28, C.white, s * (0.34 + i * 0.16), 0.12, 0);
  }
  return m.cone(0.13, 0.1, C.white, 0, -0.1, 0, 12).build();
}
export function orbital() {
  const m = new Mb();
  m.add(deitado(0.17, 1.3, 16), C.white, 0, 0, 0).add(
    new THREE.CylinderGeometry(0.15, 0.15, 0.7, 14).rotateX(Math.PI / 2),
    C.stone,
    0.2,
    0,
    0.1,
  );
  m.box(0.05, 0.05, 2.3, C.metal, -0.35, 0, 0);
  for (const z of [-0.95, -0.5, 0.5, 0.95]) m.box(0.85, 0.02, 0.3, C.roofBlue, -0.35, 0.02, z);
  return m.ball(0.06, C.red, 0.68, 0.06, 0, 1).build();
}
/** Porta de cofre digital. */
export function cofre() {
  const m = new Mb().box(0.8, 0.85, 0.5, C.dark, 0, 0, 0);
  m.add(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 24).rotateX(Math.PI / 2), C.metal, 0, 0.42, 0.27);
  m.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14).rotateX(Math.PI / 2), C.gold, 0, 0.42, 0.33);
  for (let i = 0; i < 5; i++) m.box(0.06, 0.04, 0.02, '#5fe0c0', -0.2 + i * 0.1, 0.78, 0.255);
  return m.build();
}
