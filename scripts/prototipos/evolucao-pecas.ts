// Peças novas do bairro que evolui (doc 50), no mesmo estilo e com as mesmas cores dos modelos do Mundo.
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
