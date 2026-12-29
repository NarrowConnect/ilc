// Pontes estaiadas, ilhas e barcos do plano da cidade por blocos (doc 58).
import * as THREE from 'three';
import { C, Mb } from '../../apps/web/src/world/models';

const TORRE = '#e9edf2';
const CABO = '#ffffff';
/** Barra fina entre dois pontos. */
function fio(m: Mb, a: [number, number, number], b: [number, number, number], r: number, cor = CABO) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const d = q.clone().sub(p);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 3);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  p.add(q).multiplyScalar(0.5);
  return m.add(g, cor, p.x, p.y, p.z);
}
type Ponte = {
  /** Comprimento entre as margens. */
  l: number;
  grande?: boolean;
  /** Vista de longe: só a pista e as torres. */
  simples?: boolean;
  /** Obra: 0 a 1 do tabuleiro pronto, a partir das margens. */
  obra?: number;
};
/** Ponte ao longo de X, com o meio na origem. */
export function ponte({ l, grande, simples, obra = 1 }: Ponte) {
  const m = new Mb();
  const w = grande ? 1.7 : 1.05;
  const alto = grande ? 4.6 : 3.1;
  const y = (x: number) => 0.02 + (grande ? 0.42 : 0.3) * Math.cos((Math.PI * x) / l);
  const n = simples ? 2 : 12;
  const passo = l / n;
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + passo * (i + 0.5);
    if (Math.abs(x) < (l / 2) * (1 - obra)) continue;
    const [a, b] = [y(x - passo / 2), y(x + passo / 2)];
    const peca = (h: number, d: number, cor: string, dy: number, z: number) => {
      const g = new THREE.BoxGeometry(Math.hypot(passo, b - a) + 0.01, h, d);
      g.rotateZ(Math.atan2(b - a, passo));
      m.add(g, cor, x, (a + b) / 2 + dy, z);
    };
    peca(0.1, w, C.asphalt, -0.05, 0);
    if (simples) continue;
    for (const s of [-1, 1]) peca(0.17, 0.07, TORRE, 0, (s * w) / 2);
    if (i % 2) peca(0.012, 0.05, C.gold, 0.006, 0);
  }
  const torres = grande ? [-l * 0.24, l * 0.24] : [0];
  const vao = grande ? l * 0.23 : l * 0.46;
  for (const t of torres) {
    for (const s of [-1, 1]) {
      const z = s * (w / 2 + 0.1);
      m.box(0.24, 0.9, 0.24, C.stoneDark, t, -0.85, z).box(0.17, alto, 0.17, TORRE, t, 0, z);
      if (!simples) m.box(0.2, 0.1, 0.2, C.gold, t, alto, z);
      const c = simples ? 1 : grande ? 5 : 6;
      if (obra >= 1)
        for (let k = 1; k <= c; k++)
          for (const lado of [-1, 1]) {
            const x = t + (lado * vao * k) / c;
            fio(m, [t, alto * (0.5 + (0.46 * k) / c), z], [x, y(x) + 0.05, z], simples ? 0.02 : 0.019);
          }
    }
    for (const h of simples ? [0.93] : [0.5, 0.93]) m.box(0.13, 0.14, w + 0.2, TORRE, t, alto * h, 0);
  }
  if (obra < 1) {
    // Guindaste numa balsa, no vão que falta.
    m.box(1.5, 0.2, 1.1, C.gold, 1, -0.65, 2.2).box(0.13, 2.7, 0.13, C.red, 1, -0.5, 2.2);
    m.box(0.4, 0.35, 0.4, C.white, 1.4, -0.45, 2.2);
    fio(m, [1, 1.6, 2.2], [1, 2.9, 0], 0.055, C.red);
    fio(m, [1, 2.2, 2.2], [1, 2.9, 0], 0.02, C.dark);
    fio(m, [1, 2.9, 0], [1, 1.1, 0], 0.016, C.dark);
    m.box(0.6, 0.1, w, C.stoneDark, 1, 1.02, 0);
  }
  return m.build();
}
/** Barco à vela pequeno. */
export function veleiro(cor: string = C.red) {
  const m = new Mb()
    .box(0.95, 0.17, 0.34, cor, 0, 0, 0)
    .box(0.7, 0.05, 0.26, C.white, 0, 0.17, 0)
    .cyl(0.02, 0.02, 1.25, C.wood, 0.05, 0.17, 0, 6);
  const vela = (s: number, h: number) => {
    const f = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s, 0), new THREE.Vector2(0, h)]);
    return new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelEnabled: false });
  };
  return m
    .add(vela(0.42, 0.95), C.white, 0.09, 0.34, 0)
    .add(vela(-0.36, 0.75), '#dfe8f2', 0.01, 0.34, 0)
    .build();
}
