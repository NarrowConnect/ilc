// Marinha, Aeronáutica e o novo conceito de jogo no plano do Conflito (docs 59 e 66). Só para as imagens.
import * as THREE from 'three';
import { ball, box, cyl, mat, mesh, put, rod } from '../../apps/web/src/arcade/kit';
import { AZUL, OURO, RUBRO, sorte, type Campo, MEXE, anda, type P } from './conflito-pecas';
import { gente, obra, ourico, type Quadro } from './conflito-ideias';

const PI = Math.PI;
type V = [number, number, number];
const [CASCO, CLARO, ESC] = ['#8b97a8', '#c3ccd8', '#4b5565'];
type Peca = THREE.Group;

// ── Mar e costa
function mar(c: Campo, cor = '#3f9fd0', onda = 0.1) {
  const g = new THREE.PlaneGeometry(150, 110, 150, 110).rotateX(-PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setY(i, Math.sin(x * 0.9 + z * 0.35) * onda + Math.sin(z * 1.3 - x * 0.4) * onda * 0.7);
  }
  g.computeVertexNormals();
  MEXE.push((t) => {
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      p.setY(
        i,
        Math.sin(x * 0.9 + z * 0.35 + t * 1.7) * onda + Math.sin(z * 1.3 - x * 0.4 + t * 1.1) * onda * 0.7,
      );
    }
    p.needsUpdate = true;
  });
  c.alt = () => 0;
  const m = new THREE.Mesh(g, mat(cor, { flatShading: true }));
  m.receiveShadow = true;
  put(m, 0, 0, -20, c.g);
  for (let i = 0; i < 70; i++)
    put(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.5 + sorte(i, 3) * 0.9, 0.05).rotateX(-PI / 2),
        new THREE.MeshBasicMaterial({ color: '#d8f0fa', transparent: true, opacity: 0.55 }),
      ),
      (sorte(i, 1) - 0.5) * 34,
      onda * 1.6 + 0.02,
      (sorte(i, 2) - 0.5) * 26,
      c.g,
    );
}
/** Terra com praia: uma ilha redonda, ou a costa quando é grande. */
function terra(c: Campo, x: number, z: number, r: number, h = 0.6, arv = 10) {
  for (const [q, y, a, cor] of [
    [1 + Math.min(0.12, 1.7 / r), 0.02, 0.24, '#e6cf98'],
    [1, 0.1, h, '#a3cf72'],
  ] as const) {
    const m = mesh(new THREE.CylinderGeometry(r * q * 0.94, r * q, a, 26), mat(cor, { flatShading: true }));
    put(m, x, y + a / 2, z, c.g);
  }
  const antes = c.alt;
  c.alt = (a, b) => (Math.hypot(a - x, b - z) < r * 0.96 ? h + 0.1 : antes(a, b));
  if (arv)
    c.mata(
      Array.from({ length: arv }, (_, i): [number, number, number, string] => {
        const [a, d] = [sorte(i, x + 3) * PI * 2, r * (0.35 + sorte(i, z + 5) * 0.5)];
        return [x + Math.cos(a) * d, z + Math.sin(a) * d, 0.5 + sorte(i, 9) * 0.4, 'arvore'];
      }),
    );
}
function esteira(c: Campo, x: number, z: number, r: number, l: number, w: number) {
  for (let i = 0; i < 16; i++) {
    const u = i / 16;
    for (const s of [-1, 1]) {
      const [a, b] = [-l * 0.35 - u * l * 1.1, s * (w * 0.5 + u * w * 0.8)];
      const o = new THREE.Mesh(
        new THREE.CircleGeometry(0.16 + 0.12 * (1 - u), 8).rotateX(-PI / 2),
        new THREE.MeshBasicMaterial({ color: '#eef9fd', transparent: true, opacity: 0.8 * (1 - u) }),
      );
      put(o, x + a * Math.cos(r) + b * Math.sin(r), 0.2, z - a * Math.sin(r) + b * Math.cos(r), c.g);
    }
  }
}
/** Casco de proa fina: a frente é +X. */
function casco(l: number, w: number, h: number, cor: string, fundo = '#8c3f3b') {
  const g = new THREE.Group();
  const f = (k: number) => {
    const s = new THREE.Shape();
    s.moveTo((-l / 2) * k, (-w / 2) * k);
    s.lineTo(l * 0.22 * k, (-w / 2) * k);
    s.quadraticCurveTo(l * 0.4 * k, (-w / 2) * k, (l / 2) * k, 0);
    s.quadraticCurveTo(l * 0.4 * k, (w / 2) * k, l * 0.22 * k, (w / 2) * k);
    s.lineTo((-l / 2) * k, (w / 2) * k);
    return s;
  };
  const camada = (k: number, y: number, a: number, q: string) =>
    put(
      mesh(
        new THREE.ExtrudeGeometry(f(k), { depth: a, bevelEnabled: false }).rotateX(-PI / 2),
        mat(q, { flatShading: true }),
      ),
      0,
      y,
      0,
      g,
    );
  camada(0.95, -0.2, 0.34, fundo);
  camada(1, 0.12, h, cor);
  camada(0.95, h + 0.1, 0.05, '#aab4c2');
  return g;
}
const torreta = (g: THREE.Object3D, x: number, y: number, s: number, cor: string, r = 0) => {
  const t = new THREE.Group();
  put(box(0.55, 0.3, 0.5, cor, 0.06), 0, 0.15, 0, t);
  for (const k of [-0.1, 0.1]) put(cyl(0.04, 0.05, 0.75, ESC), 0.55, 0.22, k, t).rotation.z = -PI / 2 + 0.16;
  put(t, x, y, 0, g);
  t.rotation.y = r;
  t.scale.setScalar(s);
};
const mastro = (g: THREE.Object3D, x: number, y: number, h: number, cor: string) => {
  put(cyl(0.04, 0.07, h, ESC), x, y + h / 2, 0, g);
  put(box(0.05, 0.05, h * 0.6, ESC, 0.01), x, y + h * 0.7, 0, g);
  put(box(0.1, 0.2, 0.5, CLARO, 0.02), x, y + h, 0, g);
  put(box(0.42, 0.26, 0.02, cor, 0.005), x - 0.24, y + h * 0.45, 0, g);
};
const janelas = (g: THREE.Object3D, x: number, y: number, w: number, l: number) => {
  for (const s of [-1, 1]) put(box(l, 0.12, 0.02, '#1d2a3d', 0.005), x, y, (s * w) / 2, g);
  put(box(0.02, 0.14, w * 0.85, '#1d2a3d', 0.005), x + l / 2 + 0.06, y, 0, g);
};
const Navio: Record<string, (cor: string) => Peca> = {
  lancha(cor) {
    const g = casco(2.5, 0.85, 0.3, CLARO, cor);
    put(box(0.9, 0.42, 0.55, '#f2f4f7', 0.08), -0.2, 0.66, 0, g);
    janelas(g, -0.2, 0.72, 0.56, 0.7);
    put(box(1, 0.06, 0.62, cor, 0.02), -0.25, 0.9, 0, g);
    mastro(g, -0.5, 0.92, 0.7, cor);
    torreta(g, 0.62, 0.46, 0.6, cor);
    return g;
  },
  transporte(cor) {
    const g = casco(5, 1.7, 0.5, CASCO, cor);
    put(box(1, 0.9, 1.3, CLARO, 0.06), -1.85, 1.1, 0, g);
    janelas(g, -1.85, 1.3, 1.32, 0.9);
    put(box(1.1, 0.07, 1.4, cor, 0.02), -1.85, 1.58, 0, g);
    mastro(g, -2, 1.6, 0.9, cor);
    for (const s of [-0.78, 0.78]) put(box(3, 0.3, 0.08, ESC, 0.01), 0.1, 0.8, s, g);
    for (const [x, k] of [
      [-0.8, '#5f7f4a'],
      [0.3, '#b98a50'],
      [1.2, '#5f7f4a'],
    ] as const) {
      put(box(0.8, 0.5, 0.9, k, 0.05), x, 0.95, 0, g);
      put(box(0.5, 0.25, 0.6, k, 0.05), x, 1.3, 0, g);
    }
    return g;
  },
  cacaminas(cor) {
    const g = casco(3.2, 1.1, 0.36, '#d9a25f', cor);
    put(box(0.9, 0.55, 0.75, '#f2f4f7', 0.06), 0.35, 0.8, 0, g);
    janelas(g, 0.35, 0.9, 0.76, 0.8);
    put(box(1, 0.06, 0.82, cor, 0.02), 0.35, 1.1, 0, g);
    mastro(g, 0.3, 1.12, 0.8, cor);
    g.add(
      rod([-0.9, 0.5, 0], [-1.9, 1.5, 0], 0.055, ESC),
      rod([-1.9, 1.5, 0], [-1.9, 0.6, 0], 0.02, '#20242e'),
    );
    for (const x of [-0.5, -0.85, -1.2]) put(ball(0.14, '#e0662c'), x, 0.62, 0.3, g);
    return g;
  },
  fragata(cor) {
    const g = casco(5.6, 1.15, 0.5, CASCO, cor);
    put(box(1.5, 0.55, 0.85, CLARO, 0.05), 0.1, 0.9, 0, g);
    put(box(0.8, 0.45, 0.75, CLARO, 0.05), 0.35, 1.38, 0, g);
    janelas(g, 0.35, 1.44, 0.76, 0.7);
    put(box(0.9, 0.06, 0.84, cor, 0.02), 0.35, 1.63, 0, g);
    mastro(g, 0.2, 1.64, 1.1, cor);
    put(cyl(0.2, 0.26, 0.7, ESC), -0.85, 1.2, 0, g);
    torreta(g, 1.6, 0.66, 0.95, cor);
    put(cyl(0.42, 0.42, 0.02, '#f2f4f7'), -2, 0.68, 0, g);
    put(cyl(0.34, 0.34, 0.025, CASCO), -2, 0.68, 0, g);
    put(box(0.34, 0.03, 0.08, '#f2f4f7', 0.005), -2, 0.69, 0, g);
    return g;
  },
  submarino(cor) {
    const g = new THREE.Group();
    put(mesh(new THREE.CapsuleGeometry(0.52, 3.4, 8, 20), '#3a4658'), 0, 0.12, 0, g).rotation.z = PI / 2;
    put(box(0.95, 0.75, 0.34, '#3a4658', 0.12), 0.25, 0.9, 0, g);
    put(box(0.97, 0.1, 0.36, cor, 0.03), 0.25, 1.08, 0, g);
    put(box(0.3, 0.05, 1.1, '#2c3644', 0.02), 0.35, 0.95, 0, g);
    put(cyl(0.03, 0.03, 0.7, '#8d98a8'), 0.4, 1.55, 0, g);
    put(box(0.18, 0.1, 0.1, '#8d98a8', 0.02), 0.46, 1.9, 0, g);
    put(box(0.5, 0.75, 0.08, '#2c3644', 0.03), -2.05, 0.45, 0, g);
    return g;
  },
  portaavioes(cor) {
    const g = casco(8.6, 2, 0.75, CASCO, cor);
    put(box(8.3, 0.14, 2.7, '#5a6474', 0.04), -0.15, 0.98, 0, g);
    for (let i = 0; i < 9; i++) put(box(0.5, 0.01, 0.07, '#f2f4f7', 0.002), -3.8 + i * 0.9, 1.06, -0.25, g);
    put(box(1.4, 0.95, 0.5, CLARO, 0.05), 0.4, 1.5, 1.05, g);
    janelas(g, 0.4, 1.72, 0.5, 1.2);
    g.children.slice(-3).forEach((o) => (o.position.z += 1.05));
    put(box(1.1, 0.07, 0.6, cor, 0.02), 0.4, 2, 1.05, g);
    mastro(g, 0.3, 2, 1, cor);
    g.children.slice(-4).forEach((o) => (o.position.z += 1.05));
    for (const [x, z, r] of [
      [2.6, -0.25, 0],
      [-1.2, 0.75, 0.5],
      [-2.4, 0.75, 0.5],
      [-3.5, -0.6, 0.1],
    ] as const) {
      const a = Aviao.caca!(cor);
      a.scale.setScalar(0.42);
      put(a, x, 1.2, z, g).rotation.y = r;
    }
    return g;
  },
};
/** Aviões: a frente é +X. */
const helice = (g: THREE.Object3D, p: V, r: number, eixo: 'x' | 'y') => {
  const d = new THREE.Mesh(
    new THREE.CircleGeometry(r, 26),
    new THREE.MeshBasicMaterial({
      color: '#e6edf4',
      transparent: true,
      opacity: 0.45,
      side: 2,
      depthWrite: false,
    }),
  );
  if (eixo === 'x') d.rotation.y = PI / 2;
  else d.rotation.x = -PI / 2;
  put(d, ...p, g);
  const pa = put(
    box(eixo === 'x' ? 0.03 : r * 1.95, eixo === 'x' ? r * 1.95 : 0.03, 0.09, '#2c3644', 0.01),
    ...p,
    g,
  );
  if (eixo === 'y') pa.rotation.y = 0.5;
  MEXE.push((t) => (pa.rotation[eixo] = t * 21));
};
const asa = (pts: P[], h: number, cor: string) =>
  mesh(
    new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), {
      depth: h,
      bevelEnabled: false,
    }).rotateX(-PI / 2),
    mat(cor, { flatShading: true, side: 2 }),
  );
function bimotor(cor: string, n = 2, l = 3.4) {
  const g = new THREE.Group();
  put(mesh(new THREE.CapsuleGeometry(0.48, l - 1, 8, 18), '#eef1f5'), 0, 0, 0, g).rotation.z = PI / 2;
  put(box(0.95, 0.1, 6, cor, 0.04), 0.1, 0.4, 0, g);
  put(box(0.55, 0.08, 2.1, cor, 0.03), -l / 2 + 0.1, 0.5, 0, g);
  put(box(0.6, 0.95, 0.08, cor, 0.03), -l / 2 + 0.05, 0.75, 0, g);
  put(box(0.35, 0.22, 0.66, '#22324a', 0.06), l / 2 - 0.35, 0.28, 0, g);
  for (const s of [-1, 1])
    for (let i = 0; i < n / 2; i++) {
      const z = s * (1.25 + i * 1.05);
      put(cyl(0.18, 0.16, 0.8, '#8d98a8'), 0.45, 0.3, z, g).rotation.z = PI / 2;
      helice(g, [0.9, 0.3, z], 0.44, 'x');
    }
  return g;
}
const Aviao: Record<string, (cor: string) => Peca> = {
  drone(cor) {
    const g = new THREE.Group();
    put(box(0.95, 0.3, 0.6, '#eef1f5', 0.1), 0, 0, 0, g);
    put(box(0.4, 0.32, 0.62, cor, 0.08), -0.1, 0, 0, g);
    put(ball(0.17, '#22324a'), 0.35, -0.17, 0, g);
    for (const x of [-0.75, 0.75])
      for (const z of [-0.75, 0.75]) {
        g.add(rod([x * 0.3, 0, z * 0.3], [x, 0.12, z], 0.05, '#5d6676'));
        put(cyl(0.1, 0.1, 0.2, '#5d6676'), x, 0.16, z, g);
        helice(g, [x, 0.29, z], 0.46, 'y');
      }
    return g;
  },
  helicoptero(cor) {
    const g = new THREE.Group();
    put(ball(0.72, cor), 0.15, 0, 0, g).scale.set(1.35, 0.95, 0.9);
    put(ball(0.6, '#22324a'), 0.62, 0.08, 0, g).scale.set(1, 0.85, 0.95);
    put(cyl(0.11, 0.22, 2.3, cor), -1.7, 0.15, 0, g).rotation.z = PI / 2;
    put(box(0.35, 0.8, 0.08, '#eef1f5', 0.03), -2.75, 0.4, 0, g);
    put(cyl(0.07, 0.07, 0.4, ESC), 0.05, 0.8, 0, g);
    helice(g, [0.05, 1, 0], 2, 'y');
    for (const s of [-0.5, 0.5]) {
      put(box(1.9, 0.07, 0.08, ESC, 0.02), 0.2, -0.95, s, g);
      for (const x of [-0.3, 0.6]) g.add(rod([x, -0.95, s], [x, -0.5, s * 0.6], 0.035, ESC));
    }
    return g;
  },
  cargueiro: (cor) => bimotor(cor, 4, 4.4),
  caca(cor) {
    const g = new THREE.Group();
    put(mesh(new THREE.ConeGeometry(0.3, 1.5, 12), '#dfe5ec'), 1.75, 0, 0, g).rotation.z = -PI / 2;
    put(cyl(0.3, 0.34, 2.2, '#dfe5ec'), -0.1, 0, 0, g).rotation.z = PI / 2;
    put(cyl(0.3, 0.24, 0.4, ESC), -1.35, 0, 0, g).rotation.z = PI / 2;
    put(
      asa(
        [
          [1, 0],
          [-0.9, 2],
          [-1.25, 2],
          [-1.1, 0],
          [-1.25, -2],
          [-0.9, -2],
        ],
        0.08,
        cor,
      ),
      0,
      -0.04,
      0,
      g,
    );
    for (const s of [-0.3, 0.3]) put(box(0.6, 0.65, 0.06, cor, 0.02), -1.05, 0.5, s, g).rotation.x = s * 0.8;
    put(ball(0.24, '#22324a'), 0.7, 0.24, 0, g).scale.set(1.9, 0.9, 0.9);
    return g;
  },
  bombardeiro(cor) {
    const g = new THREE.Group();
    put(
      asa(
        [
          [1.9, 0],
          [-0.6, 3.3],
          [-1.3, 3.3],
          [-0.8, 1.6],
          [-1.3, 0.8],
          [-0.9, 0],
          [-1.3, -0.8],
          [-0.8, -1.6],
          [-1.3, -3.3],
          [-0.6, -3.3],
        ],
        0.16,
        '#5f6b7d',
      ),
      0,
      0,
      0,
      g,
    );
    put(ball(0.62, '#6d7a8d'), 0.25, 0.18, 0, g).scale.set(2, 0.65, 0.95);
    put(ball(0.3, '#22324a'), 1, 0.4, 0, g).scale.set(1.2, 0.6, 1.1);
    for (const s of [-1.3, 1.3]) put(box(0.9, 0.2, 0.45, cor, 0.07), -0.15, 0.22, s, g);
    return g;
  },
  radar(cor) {
    const g = bimotor(cor, 2, 3.8);
    for (const s of [-0.3, 0.3]) g.add(rod([-0.6, 0.4, s], [-0.6, 1.1, s * 0.6], 0.06, '#8d98a8'));
    put(cyl(1.15, 1.15, 0.2, '#eef1f5', 30), -0.6, 1.2, 0, g);
    put(box(2.3, 0.21, 0.28, cor, 0.01), -0.6, 1.2, 0, g);
    return g;
  },
};
function navega(c: Campo, k: string, x: number, z: number, r: number, cor = OURO, s = 1, rasto = true) {
  const de = c.g.children.length;
  const n = Navio[k]!(cor);
  put(n, x, 0.05, z, c.g);
  n.rotation.y = r;
  n.scale.setScalar(s);
  if (rasto) esteira(c, x, z, r, { lancha: 2.5, transporte: 5, portaavioes: 8.6 }[k] ?? 4, s);
  // A frente é +X: some um quarto de volta à direção.
  if (rasto) anda(c.g.children.slice(de), r + PI / 2, 0.5);
  MEXE.push((t) => {
    n.position.y = 0.05 + Math.sin(t * 1.9 + x) * 0.05;
    n.rotation.z = Math.sin(t * 1.5 + z) * 0.025;
  });
  return n;
}
function voa(
  c: Campo,
  k: string,
  x: number,
  y: number,
  z: number,
  r: number,
  cor = OURO,
  s = 1,
  vira = 0.15,
) {
  const a = Aviao[k]!(cor);
  put(a, x, y, z, c.g);
  a.rotation.set(vira, r, 0, 'YXZ');
  a.scale.setScalar(s);
  if (y > 1) {
    anda([a], r + PI / 2, k === 'helicoptero' || k === 'drone' ? 0.25 : 0.9);
    MEXE.push((t) => {
      a.position.y = y + Math.sin(t * 2.3 + x) * 0.07;
      a.rotation.x = vira + Math.sin(t * 1.7) * 0.05;
    });
  }
  return a;
}
function rota(c: Campo, pts: V[], cor: string, r = 0.07) {
  const q = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const n = Math.round(q.getLength() / 0.55);
  const m = new THREE.MeshBasicMaterial({ color: cor });
  for (let i = 0; i < n; i++) {
    const [a, b] = [q.getPointAt(i / n), q.getPointAt((i + 0.55) / n)];
    c.g.add(rod([a.x, a.y, a.z], [b.x, b.y, b.z], r, m));
  }
  const [f, t] = [q.getPointAt(1), q.getTangentAt(1)];
  const p = new THREE.Mesh(new THREE.ConeGeometry(r * 3.4, r * 8, 12), m);
  put(p, f.x, f.y, f.z, c.g).quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t);
}
function circulo(c: Campo, x: number, z: number, r: number, cor: string, y = 0.25, cheio = 0.18) {
  for (const [g, o] of [
    [new THREE.RingGeometry(r * 0.94, r, 48), 0.95],
    [new THREE.CircleGeometry(r * 0.94, 48), cheio],
  ] as const)
    put(
      new THREE.Mesh(
        g.rotateX(-PI / 2),
        new THREE.MeshBasicMaterial({
          color: cor,
          transparent: true,
          opacity: o,
          side: 2,
          depthWrite: false,
        }),
      ),
      x,
      y,
      z,
      c.g,
    );
}
function nuvem(c: Campo, x: number, y: number, z: number, s = 1, cor = '#ffffff') {
  for (const [a, b, r] of [
    [-0.9, 0, 0.6],
    [0, 0.22, 0.85],
    [0.95, 0, 0.62],
    [0.35, -0.12, 0.6],
  ] as const)
    put(
      mesh(
        new THREE.IcosahedronGeometry(r * s, 1),
        new THREE.MeshLambertMaterial({ color: cor, flatShading: true }),
      ),
      x + a * s,
      y + b * s,
      z,
      c.g,
    ).castShadow = false;
}
function mina(c: Campo, x: number, z: number) {
  const g = new THREE.Group();
  put(ball(0.34, '#3a3f4b'), 0, 0.1, 0, g);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    put(cyl(0.04, 0.05, 0.18, '#c8483c'), Math.cos(a) * 0.34, 0.22, Math.sin(a) * 0.34, g).rotation.set(
      0,
      -a,
      -1.1,
    );
  }
  put(g, x, 0.1, z, c.g);
}
function farol(c: Campo, x: number, z: number, s = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++)
    put(cyl(0.42 - i * 0.05, 0.47 - i * 0.05, 0.75, i % 2 ? RUBRO : '#f2f4f7'), 0, 0.37 + i * 0.75, 0, g);
  put(cyl(0.26, 0.26, 0.4, new THREE.MeshBasicMaterial({ color: '#ffe79a' })), 0, 3.2, 0, g);
  put(cyl(0.02, 0.4, 0.35, RUBRO), 0, 3.57, 0, g);
  return c.por(g, x, z, 0, s);
}
function cais(c: Campo, x: number, z: number, l: number, r = 0) {
  const g = new THREE.Group();
  put(box(l, 0.24, 1.3, '#b9b2a4', 0.02), 0, 0.5, 0, g);
  for (let i = 0; i <= l / 1.4; i++)
    for (const s of [-0.5, 0.5]) put(cyl(0.11, 0.11, 0.9, '#7a5235'), -l / 2 + 0.2 + i * 1.35, 0.15, s, g);
  put(g, x, 0, z, c.g);
  g.rotation.y = r;
}
function guindaste(c: Campo, x: number, y: number, z: number, r = 0, s = 1) {
  const g = new THREE.Group();
  for (const a of [-0.35, 0.35])
    for (const b of [-0.35, 0.35]) put(box(0.1, 2.4, 0.1, '#e08a2e', 0.01), a, 1.2, b, g);
  put(box(0.9, 0.5, 0.9, '#e08a2e', 0.03), 0, 2.6, 0, g);
  put(box(3.4, 0.16, 0.2, '#e08a2e', 0.02), 1.3, 2.95, 0, g);
  g.add(rod([2.7, 2.9, 0], [2.7, 1.6, 0], 0.02, '#20242e'));
  put(box(0.5, 0.4, 0.5, '#4d93e6', 0.02), 2.7, 1.4, 0, g);
  put(g, x, y, z, c.g);
  g.rotation.y = r;
  g.scale.setScalar(s);
}
function hangar(c: Campo, x: number, z: number, r = 0, cor = '#8fa3bd', s = 1) {
  const g = new THREE.Group();
  const t = mesh(
    new THREE.CylinderGeometry(1.7, 1.7, 3.6, 22, 1, true, PI / 2, PI).rotateX(PI / 2),
    new THREE.MeshLambertMaterial({ color: cor, side: 2, flatShading: true }),
  );
  put(t, 0, 0, 0, g);
  const f = put(
    new THREE.Mesh(new THREE.CircleGeometry(1.68, 22, 0, PI), mat('#c9d3df', { side: 2 })),
    0,
    0,
    -1.78,
    g,
  );
  f.castShadow = true;
  put(box(3.5, 0.05, 3.7, '#9aa1ab', 0.01), 0, 0.03, 0, g);
  return c.por(g, x, z, r, s);
}
function torreControle(c: Campo, x: number, z: number, s = 1) {
  const g = new THREE.Group();
  put(box(1.7, 0.8, 1.3, '#eef1f5', 0.04), 0.7, 0.4, 0, g);
  put(cyl(0.34, 0.42, 2.6, '#d5dbe4'), 0, 1.3, 0, g);
  put(cyl(0.85, 0.6, 0.6, '#22405f', 8), 0, 2.85, 0, g);
  put(cyl(0.9, 0.9, 0.12, OURO, 8), 0, 3.2, 0, g);
  put(cyl(0.03, 0.03, 0.8, ESC), 0, 3.6, 0, g);
  return c.por(g, x, z, 0, s);
}
function pista(c: Campo, z: number, l = 30, w = 2.2, x = 0) {
  c.por(box(l, 0.05, w, '#5a6270', 0.01), x, z, 0, 1, 0.07);
  for (let i = 0; i < l / 1.6; i++)
    c.por(box(0.8, 0.02, 0.11, '#f2f4f7', 0.005), x - l / 2 + 0.8 + i * 1.6, z, 0, 1, 0.11);
}
function antiaerea(c: Campo, x: number, z: number, r = 0, cor = RUBRO) {
  const g = new THREE.Group();
  put(cyl(0.7, 0.8, 0.3, ESC), 0, 0.15, 0, g);
  put(box(0.7, 0.5, 0.6, cor, 0.05), 0, 0.55, 0, g);
  for (const s of [-0.18, 0.18]) put(cyl(0.05, 0.07, 1.5, '#8d98a8'), 0.35, 1.15, s, g).rotation.z = -0.55;
  c.por(g, x, z, r);
  c.sacos(x, z + 1, 5);
}
const campoVerde = (c: Campo, estr: P[][] = []) => {
  const a = c.alt;
  c.alt = (x, z) => THREE.MathUtils.lerp(0, a(x, z), THREE.MathUtils.smoothstep(-z, 4.5, 8));
  c.chao(estr);
};
export const CEU_F: Record<string, [string, string]> = {
  'mn-6': ['#3d4a5f', '#8796a8'],
  'mn-4': ['#17305a', '#4f7fae'],
  'ma-3': ['#4e6fa8', '#f4c79a'],
  'i-24': ['#4e88c2', '#f6d9b0'],
  'f-enchente': ['#7e8ea3', '#c5ced8'],
  'f-capa': ['#4e88c2', '#f6d9b0'],
};
/** Cenas em que a câmera vê longe: mais sombra e menos névoa. */
export const LONGE = /^(n-|a-|x-|f-|mn-|ma-)/;

const vitrine =
  (k: string) =>
  (c: Campo): Quadro => {
    if (Navio[k]) {
      mar(c);
      const s = {
        lancha: 1.75,
        transporte: 0.95,
        cacaminas: 1.45,
        fragata: 0.95,
        submarino: 1.1,
        portaavioes: 0.62,
      }[k]!;
      navega(c, k, 0, 0, 0.5, OURO, s);
      return { de: [0.6, 2.6, 6.6], para: [0, 0.5, 0], fov: 34 };
    }
    c.chao();
    c.bosque(50, (_, z) => z < -3, 'arvore', 0.8);
    nuvem(c, -3.4, 4.5, -5, 0.9);
    nuvem(c, 3.6, 5.2, -6, 0.8);
    const s = { drone: 1.5, helicoptero: 1, cargueiro: 0.66, caca: 1.15, bombardeiro: 0.78, radar: 0.68 }[k]!;
    voa(c, k, 0, 3.2, 0, 0.55, OURO, s, 0.28);
    return { de: [0.6, 4.3, 6.4], para: [0, 3.15, 0], fov: 36 };
  };

function cidade(n: number) {
  return (c: Campo): Quadro => {
    const ruas: P[][] = [
      [
        [-15, 2.2],
        [15, 2.2],
      ],
      [
        [0, 13],
        [0, -9],
      ],
    ];
    if (n > 2) {
      c.manchas = [
        [0, 2.2, 40, 1.5, '#7b8492'],
        [0, 0, 1.5, 40, '#7b8492'],
      ];
      c.chao();
    } else c.chao(ruas);
    const casas: [string, number, number, number][] =
      n === 1
        ? [
            ['casa_grande', -3.6, -0.6, 1.3],
            ['casa_grande', 3, -1, 1.3],
          ]
        : n === 2
          ? [
              ['casa_grande', -5.8, -0.6, 1.5],
              ['casa_grande', -2.7, -1, 1.5],
              ['casa_grande', 3, -0.8, 1.5],
              ['posto_saude', 6.4, -1, 1.2],
              ['feira', -4.4, 4.4, 1.2],
            ]
          : n === 3
            ? [
                ['escola_tecnica', -7, -1.1, 1.3],
                ['casa_grande', -3, -1, 1.7],
                ['hospital', 3.4, -1.1, 1.4],
                ['armazem', 7.6, -1.2, 1.3],
                ['casa_grande', -6.4, 4.8, 1.6],
                ['casa_grande', -3, 4.8, 1.6],
                ['teatro', -3.4, -4.6, 1.5],
                ['casa_grande', 3.2, -4.6, 1.8],
                ['casa_grande', 7, -4.6, 1.8],
              ]
            : [
                ['banco_central', -7.2, -1.2, 1.6],
                ['hospital', -3, -1.1, 1.5],
                ['escola_tecnica', 3.2, -1.1, 1.5],
                ['teatro', 7.6, -1.2, 1.5],
                ['casa_grande', -7, 4.8, 1.7],
                ['casa_grande', -3.2, 4.8, 1.7],
                ['casa_grande', -7, -4.8, 2],
                ['casa_grande', -3.2, -4.8, 2],
                ['casa_grande', 3.2, -4.8, 2],
                ['armazem', 7.4, -4.8, 1.5],
              ];
    for (const [k, x, z, s] of casas) c.casa(k, x, z, 0, s);
    if (n === 4)
      for (let i = 0; i < 11; i++) {
        const h = 3.5 + sorte(i, 4) * 3.6;
        const [x, z] = [-11 + i * 2.2, -7.6 - (i % 2) * 1.6];
        const t = c.por(box(1.5, h, 1.5, ['#8fb0d0', '#c9d3df', '#e3d4b8'][i % 3]!, 0.03), x, z, 0, 1, h / 2);
        for (let y = 0; y < h / 0.5 - 1; y++)
          put(box(1.2, 0.2, 0.02, '#2c4a6e', 0.005), 0, -h / 2 + 0.45 + y * 0.5, 0.76, t);
      }
    // A parte militar, à direita da rua, na frente.
    const [x, z] = [4.2, 5];
    if (n === 1) {
      c.barraca(x - 1.4, z, 0.2, 1.1);
      c.bandeira(x, z - 0.4, OURO, 2.1);
      c.torre(x + 1.4, z, OURO);
      c.pelotao(x - 0.1, z + 1.1, 0, OURO, 3, 'parado', false);
    }
    if (n === 2) {
      c.muro([x - 2.6, z - 1.3], [x + 2.6, z - 1.3], '#a8764a');
      c.barraca(x - 1.5, z, 0.2, 1.1);
      c.barraca(x + 1.3, z, -0.1, 1.1);
      c.bandeira(x - 0.1, z - 0.5, OURO, 2.3);
      c.torre(x + 2.7, z - 0.4, OURO);
      c.carro('motorizada', x + 0.2, z + 1.3, PI / 2, OURO);
    }
    if (n > 2) {
      c.muro([x - 3.2, z - 1.5], [x + 4, z - 1.5], '#b3ab9c');
      c.casa('quartel', x - 0.8, z - 0.1, 0, 0.85);
      c.bandeira(x + 1.5, z - 0.8, OURO, 2.5);
      c.carro('blindada', x + 2.6, z + 0.5, -0.5, OURO, false, 2);
      c.pelotao(x - 1, z + 2, 0, OURO, 6, 'marcha', false);
    }
    if (n === 4) {
      torreControle(c, x + 4.2, z - 0.4, 0.75);
      voa(c, 'caca', 1.6, 6.2, 0, 0.3, OURO, 0.55);
      voa(c, 'caca', -0.4, 5.6, 0.6, 0.3, OURO, 0.55);
    }
    for (let i = 0; i < n * 3 + 1; i++)
      gente(c, -7 + i * (13 / (n * 3 + 1)), 3.3 + sorte(i) * 0.3, sorte(i, 2) * 6, i, false);
    c.bosque(
      [0, 90, 70, 50, 34][n]!,
      (a, b) => b < (n === 4 ? -11 : -6.4) || (Math.abs(a) > 10.5 && Math.abs(b - 2) > 1.6),
      'arvore',
      0.95,
    );
    return {
      de: [-2.6, n === 4 ? 8.6 : 9.4, 16],
      para: [0.9, n === 4 ? 1.9 : 0.6, 0.6],
      fov: n === 4 ? 43 : 38,
    };
  };
}

const defesa =
  (larga: boolean) =>
  (c: Campo): Quadro => {
    c.chao([
      [
        [-14, 2.4],
        [14, 2.4],
      ],
    ]);
    for (const [k, x] of [
      ['casa_grande', -4.8],
      ['posto_saude', -1],
      ['escola_tecnica', 3.4],
    ] as const)
      c.casa(k, x, -1, 0, 1.5);
    c.bosque(60, (_, z) => z < -4, 'arvore');
    for (let i = 0; i < 4; i++) gente(c, -3 + i * 1.8, 1.4, 0, i);
    antiaerea(c, 6.4, 1.2, -0.4, OURO);
    voa(c, 'caca', -2.6, 5.4, 0, 0.2, OURO, 0.9);
    voa(c, 'bombardeiro', 3.8, 6.4, -3, PI + 0.3, RUBRO, 0.75);
    c.explosao(1.9, 6.1, -2.6, 0.4);
    if (larga) return { de: [-1.4, 4.6, 12.5], para: [0.4, 3, -0.4], fov: 40 };
    return { de: [-1.4, 3.6, 10], para: [0.4, 2.8, -0.4], fov: 42 };
  };

export const FORCAS: Record<string, (c: Campo) => Quadro> = {
  ...Object.fromEntries(Object.keys(Navio).map((k) => [`b-${k}`, vitrine(k)])),
  ...Object.fromEntries(Object.keys(Aviao).map((k) => [`p-${k}`, vitrine(k)])),
  'n-base'(c) {
    mar(c);
    terra(c, 0, -60, 60, 0.5, 0);
    for (const x of [-6, 0.5, 7]) cais(c, x, 1.4, 5.4, PI / 2);
    navega(c, 'fragata', -3.5, 2, -PI / 2, OURO, 0.95, false);
    navega(c, 'transporte', 3.6, 2, -PI / 2, OURO, 0.85, false);
    navega(c, 'lancha', -7.8, 1.6, -PI / 2, OURO, 0.9, false);
    navega(c, 'submarino', 8.9, 2, -PI / 2, OURO, 0.9, false);
    navega(c, 'lancha', -1, 7.2, 0.3, OURO, 0.9);
    c.casa('armazem', -4.6, -4, 0, 1.6);
    c.casa('quartel', 1, -4.6, 0, 1);
    guindaste(c, 5.6, 0.6, -2.4, -0.5);
    guindaste(c, -8, 0.6, -2.6, 0.2, 0.9);
    farol(c, 10.3, -5.6, 1.1);
    c.bandeira(-1.6, -2.4, '#1f3a68', 2.8);
    c.pelotao(2.4, -2, 0, OURO, 6, 'marcha', false);
    c.bosque(50, (_, z) => z < -8, 'arvore');
    return {
      de: [-3, 11.5, 17],
      para: [0.8, 0.6, -0.8],
      fov: 39,
      selos: [
        { p: [-4.6, 2.6, -4], t: 'Depósito', i: 'Package', g: true },
        { p: [1, 2.4, -4.8], t: 'Escola naval', i: 'GraduationCap', g: true },
        { p: [6.4, 4.2, -2.4], t: 'Estaleiro', i: 'Hammer', g: true },
        { p: [10.3, 5, -5.6], t: 'Farol', i: 'Eye', g: true },
        { p: [-3.5, 3.4, 2], t: 'Cais', i: 'Anchor', g: true },
      ],
    };
  },
  'n-campo'(c) {
    mar(c);
    terra(c, -9.5, -5, 3, 0.7, 12);
    terra(c, 11, 3.5, 2.5, 0.6, 9);
    terra(c, 3, -11, 4, 0.8, 12);
    navega(c, 'fragata', -3, 3.4, 0.5, OURO, 0.95);
    navega(c, 'lancha', 1.2, 4.9, 0.55, OURO, 1);
    navega(c, 'submarino', -6.6, 0.8, 0.2, OURO, 0.75);
    navega(c, 'transporte', -6.6, 5.6, 0.35, OURO, 0.75);
    navega(c, 'fragata', 5.4, -3.4, PI + 0.5, RUBRO, 0.95);
    navega(c, 'lancha', 1.6, -4.2, PI + 0.2, RUBRO, 1);
    circulo(c, -3, 3.4, 2.9, '#ffffff', 0.3, 0.12);
    rota(
      c,
      [
        [-0.6, 0.5, 2.2],
        [1.6, 0.5, 0.6],
        [2.4, 0.5, -1.4],
      ],
      '#ffffff',
      0.09,
    );
    c.tiros([-1, 2.6], [4, -2.6], 4);
    for (const [x, z] of [
      [3.6, -0.6],
      [6.6, -1],
    ] as P[]) {
      put(cyl(0.05, 0.3, 1.5, '#eef9fd'), x, 0.7, z, c.g);
      circulo(c, x, z, 0.7, '#eef9fd', 0.25, 0.4);
    }
    mina(c, 8, -0.2);
    mina(c, 9, 0.9);
    mina(c, 7.4, 1.2);
    return {
      de: [0, 13.5, 17],
      para: [0, 0, -0.4],
      fov: 38,
      selos: [
        { p: [-3, 2.8, 3.4], t: 'Fragata', i: 'Ship', c: 'dg', g: true },
        { p: [1.4, 2, 4.9], t: 'Lancha', i: 'Zap', c: 'dg', g: true },
        { p: [-6.6, 2.2, 0.8], t: 'Submarino', i: 'Waves', c: 'dg', g: true },
        { p: [5.4, 2.8, -3.4], t: 'Fragata', i: 'Ship', c: 'ini', g: true },
        { p: [8.2, 0.9, 0.5], t: 'Minas', i: 'TriangleAlert', c: 'ini', g: true },
        { p: [-9.5, 2.8, -5], t: 'Ilha para tomar', i: 'Flag', c: 'alvo', g: true },
      ],
    };
  },
  'a-base'(c) {
    campoVerde(c);
    pista(c, 4.6, 34, 2.4);
    pista(c, 1.2, 15, 1.2);
    for (const [x, cor] of [
      [-6.6, '#8fa3bd'],
      [-2.4, '#c9a15f'],
      [1.8, '#8fa3bd'],
    ] as const)
      hangar(c, x, -2.6, 0, cor);
    torreControle(c, 6, -2.4, 1.25);
    c.antena(9.2, -4, 3.4);
    voa(c, 'caca', -6.4, 0.55, 0.6, -PI / 2, OURO, 0.7, 0);
    voa(c, 'caca', -2.3, 0.55, 0.9, -PI / 2, OURO, 0.7, 0);
    voa(c, 'helicoptero', 6.3, 1.05, 1.2, -0.5, OURO, 0.75, 0);
    circulo(c, 6.3, 1.2, 1.6, '#ffffff', 0.25, 0.15);
    voa(c, 'cargueiro', -4.6, 0.85, 4.6, 0, OURO, 0.8, 0);
    voa(c, 'caca', 7.4, 3.8, 4.4, 0.05, OURO, 0.8);
    c.pelotao(2.2, 1.4, 0, OURO, 4, 'parado', false);
    c.bosque(60, (_, z) => z < -6.4, 'arvore');
    return {
      de: [-4.6, 9, 15.5],
      para: [0.3, 0.6, 0],
      fov: 38,
      selos: [
        { p: [-6.6, 2.1, -2.6], t: 'Hangar', i: 'Warehouse', g: true },
        { p: [-2.4, 2.1, -2.6], t: 'Oficina', i: 'Wrench', g: true },
        { p: [1.8, 2.1, -2.6], t: 'Escola de voo', i: 'GraduationCap', g: true },
        { p: [6, 5, -2.4], t: 'Torre', i: 'RadioTower', g: true },
        { p: [1, 0.5, 5.4], t: 'Pista', i: 'Plane', g: true },
      ],
    };
  },
  'a-campo'(c) {
    c.rio = (x) => 1 + Math.sin(x * 0.3) * 0.9;
    c.chao([
      [
        [0.6, 13],
        [0.4, -9],
      ],
    ]);
    c.ponte(0.5, 1.1, 3.6, 0.1);
    c.muro([3.4, -3.4], [10, -3.4]);
    c.deposito(7, -5.4);
    c.torre(4, -4);
    antiaerea(c, 1.6, -3.8, 0.4);
    circulo(c, 1.6, -3.8, 2.7, '#ff6b5e', 0.35, 0.2);
    antiaerea(c, -7.4, -2.6, 0.4);
    circulo(c, -7.4, -2.6, 2.7, '#ff6b5e', 0.35, 0.2);
    voa(c, 'caca', -1.4, 4.2, 3.4, 0.75, OURO, 0.85);
    voa(c, 'helicoptero', -6, 2.5, 4.4, 0.4, OURO, 0.7);
    voa(c, 'bombardeiro', 5.4, 5, 3.4, 0.9, OURO, 0.6);
    voa(c, 'caca', -2.4, 4.6, -5, PI + 0.6, RUBRO, 0.85);
    rota(
      c,
      [
        [5.8, 4.8, 2.4],
        [8.8, 4.5, 0],
        [8.8, 3.6, -3],
        [7.4, 2.6, -4.6],
      ],
      '#ffffff',
      0.08,
    );
    c.pelotao(-1.6, 6, PI, OURO, 6, 'marcha', false);
    c.bosque(70, (x, z) => z < -8 || Math.abs(x) > 11.5, 'arvore');
    nuvem(c, -9, 5.6, -5, 1);
    nuvem(c, 10.6, 6, -7, 1.1);
    return {
      de: [0, 13.5, 16.5],
      para: [0, 1, -0.6],
      fov: 38,
      selos: [
        { p: [-1.4, 5.2, 3.4], t: 'Caça', i: 'Plane', c: 'dg', g: true },
        { p: [-6, 3.9, 4.4], t: 'Helicóptero', i: 'LifeBuoy', c: 'dg', g: true },
        { p: [5.4, 5.8, 3.4], t: 'Bombardeiro', i: 'Bomb', c: 'dg', g: true },
        { p: [1.6, 2.4, -3.8], t: 'Antiaérea', i: 'Crosshair', c: 'ini', g: true },
        { p: [7.4, 2, -5.4], t: 'Destruir o depósito', i: 'Target', c: 'alvo', g: true },
      ],
    };
  },
  'x-junto'(c) {
    mar(c);
    terra(c, 4, -61, 60, 0.7, 0);
    c.torre(-1.4, -4.4);
    c.torre(7.8, -4);
    c.muro([-0.6, -4.6], [2.2, -4.6]);
    c.muro([4.4, -4.6], [7, -4.6]);
    c.bandeira(3.3, -6, RUBRO, 3);
    c.explosao(5.8, 0.3, -4.8, 1.1);
    navega(c, 'transporte', -1, 1.2, PI / 2 - 0.2, OURO, 0.85);
    navega(c, 'transporte', 4.4, 1.7, PI / 2, OURO, 0.85);
    navega(c, 'fragata', -6.4, 1, 0.6, OURO, 0.95);
    navega(c, 'portaavioes', -6.4, 5.4, 0.2, OURO, 0.62);
    c.pelotao(-0.4, -2.3, PI, OURO, 6, 'combate', false);
    c.pelotao(4.6, -2.3, PI, OURO, 6, 'combate', false);
    c.carro('blindada', 2.1, -2, PI, OURO);
    c.pelotao(0.6, -5.8, 0, RUBRO, 4, 'combate', false);
    voa(c, 'caca', -2.4, 5, 0, 0.9, OURO, 0.8);
    voa(c, 'caca', -0.2, 4.4, 2.6, 0.9, OURO, 0.8);
    voa(c, 'bombardeiro', 6, 5.6, -1, 1.2, OURO, 0.6);
    c.tiros([-5.4, 0.8], [0.6, -4.2], 3);
    c.bosque(50, (_, z) => z < -8.5, 'arvore');
    return { de: [-4, 10.5, 17], para: [-0.6, 0.6, 0.2], fov: 42 };
  },
  // ── Missões no mar
  'mn-1'(c) {
    mar(c);
    navega(c, 'transporte', -2.2, 0, 0.1, OURO, 0.9);
    navega(c, 'transporte', 2.6, -0.5, 0.1, OURO, 0.9);
    navega(c, 'fragata', 0.6, 3, 0.1, OURO, 0.9);
    navega(c, 'lancha', 6, 1.4, 0.15, OURO, 1);
    navega(c, 'lancha', 7.4, -4, PI + 0.6, RUBRO, 1);
    c.tiros([6, 1], [7.2, -3.4], 3);
    terra(c, -6, -9, 4, 0.8, 12);
    return { de: [-3.6, 5.2, 9.4], para: [1.4, 0.4, -0.2], fov: 38 };
  },
  'mn-2'(c) {
    mar(c);
    terra(c, 0, -13.4, 13, 0.5, 0);
    navega(c, 'transporte', -2.4, 2.2, PI / 2, OURO, 0.9);
    navega(c, 'transporte', 2.6, 2.6, PI / 2, OURO, 0.9);
    c.pelotao(-2.2, -1.5, PI, OURO, 8, 'combate', false);
    c.carro('blindada', 2.6, -1.3, PI, OURO);
    c.pelotao(0.4, -1.8, PI, OURO, 4, 'marcha', false);
    for (const x of [-4, -0.9, 1.4, 4.4]) ourico(c, x, -3.2);
    c.sacos(-2, -5, 6);
    c.pelotao(-2, -5.9, 0, RUBRO, 4, 'combate', false);
    c.torre(3, -5.6);
    c.bosque(50, (x, z) => z < -7.5 && Math.hypot(x, z + 13.4) < 11.5, 'arvore');
    return { de: [-4.4, 5.2, 8], para: [0, 0.4, -1.6], fov: 40 };
  },
  'mn-3'(c) {
    mar(c);
    for (const [x, z] of [
      [-3.4, -1.4],
      [-1.4, -2.4],
      [0.9, -1.7],
      [3.2, -2.5],
      [-2.6, 0.9],
      [3.8, 0.2],
      [5.6, -1.4],
    ] as P[])
      mina(c, x, z);
    navega(c, 'cacaminas', 0.4, 1, 0.25, OURO, 1.25);
    circulo(c, 0.9, -1.7, 1, '#ffffff', 0.25, 0.25);
    navega(c, 'transporte', -5, 3.6, 0.25, OURO, 0.8);
    return { de: [-2, 4, 7.2], para: [0.5, 0.4, -0.4], fov: 38 };
  },
  'mn-4'(c) {
    c.alt = () => 0;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90, 60, 60).rotateX(-PI / 2),
      new THREE.MeshLambertMaterial({ color: '#4f93c4', transparent: true, opacity: 0.5, side: 2 }),
    );
    put(m, 0, 3.3, 0, c.g);
    const solo = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-PI / 2), mat('#3c6f8f'));
    solo.receiveShadow = true;
    put(solo, 0, -1.4, 0, c.g);
    const luz = new THREE.PointLight('#cdeeff', 90, 30);
    put(luz, -1, 5, 5, c.g);
    for (let i = 0; i < 26; i++) {
      const [x, z] = [(sorte(i, 1) - 0.5) * 22, -6 + sorte(i, 2) * 11];
      const p = c.pedra(x, z, 0.3 + sorte(i, 3) * 0.6, '#55798c');
      p.position.y = -1.3;
      if (i % 2) put(cyl(0.02, 0.1, 1 + sorte(i), '#3f9a72'), x + 0.7, -0.9, z, c.g);
    }
    const a = Navio.submarino!(OURO);
    put(a, -1.6, 0.4, 1, c.g).rotation.y = 0.2;
    const b = Navio.submarino!(RUBRO);
    put(b, 4, 0.9, -3.4, c.g).rotation.y = PI + 0.5;
    b.scale.setScalar(0.85);
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.6 + i * 0.5, 0.035, 8, 40, 1.5),
        new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.9 - i * 0.18 }),
      );
      put(r, 0.8 + i * 0.05, 0.5, 0.6 - i * 0.05, c.g).rotation.set(-PI / 2, 0, -0.35);
    }
    for (let i = 0; i < 16; i++)
      put(ball(0.05 + sorte(i) * 0.07, '#d8f2ff'), -3.9 - sorte(i, 2), 0.4 + i * 0.16, 1.5, c.g);
    return {
      de: [-2, 2.6, 7.6],
      para: [0.6, 0.5, -0.6],
      fov: 40,
      selos: [{ p: [4, 2.6, -3.4], t: 'Ouvido pelo sonar', i: 'Radar', c: 'ini', g: true }],
    };
  },
  'mn-5'(c) {
    mar(c);
    terra(c, 7, -9, 6, 0.6, 14);
    for (const [x, z, r] of [
      [-2, -2.6, 1.2],
      [1.4, -2, 1.4],
      [4.6, -1, 1.7],
    ] as const)
      navega(c, x === 1.4 ? 'fragata' : 'lancha', x, z, r, RUBRO, 0.9, false);
    for (let i = 0; i < 14; i++)
      put(ball(0.16, '#e0662c'), -4.6 + i * 0.85, 0.2, -0.4 + Math.sin(i * 0.5) * 0.3 + i * 0.07, c.g);
    navega(c, 'fragata', -3.6, 3.4, 0.5, OURO, 0.95);
    navega(c, 'lancha', 1, 2.4, 0.6, OURO, 1);
    c.explosao(1.2, 0.3, -0.2, 0.9);
    return { de: [-3.4, 5.4, 9], para: [0.6, 0.3, -0.6], fov: 38 };
  },
  'mn-6'(c) {
    mar(c, '#2f6f94', 0.32);
    const t = Navio.transporte!('#4d93e6');
    put(t, 2.6, -0.2, -1.6, c.g).rotation.set(0.28, 0.3, 0.16);
    c.fumo(1, 1.4, -1.6, 7, '#3f434b', 0.35, 2);
    for (const [x, z, k] of [
      [-0.4, 1.6, 0],
      [0.8, 2.2, 1],
    ] as const) {
      const r = put(mesh(new THREE.TorusGeometry(0.42, 0.15, 10, 22), '#e0662c'), x, 0.28, z, c.g);
      r.rotation.x = PI / 2;
      gente(c, x, z, 0.4, k).position.y = -0.1;
    }
    navega(c, 'lancha', -2.6, 1.8, 0.1, OURO, 1.25);
    voa(c, 'helicoptero', 0.2, 3.3, 0.9, 0.3, OURO, 0.6);
    c.g.add(rod([0.2, 2.8, 1], [0.3, 1, 1.9], 0.025, '#f2f4f7'));
    for (let i = 0; i < 110; i++) {
      const p: V = [(sorte(i, 1) - 0.5) * 16, sorte(i, 2) * 7, (sorte(i, 3) - 0.5) * 10 + 1];
      c.g.add(
        rod(p, [p[0] - 0.12, p[1] - 0.55, p[2]], 0.01, new THREE.MeshBasicMaterial({ color: '#c6d6e4' })),
      );
    }
    return { de: [-2, 3.2, 8.6], para: [0.1, 1.7, 0], fov: 42 };
  },
  // ── Missões no ar
  'ma-1'(c) {
    c.rio = (x) => 0.6 + Math.sin(x * 0.3);
    c.chao([
      [
        [-6, -9],
        [6, 9],
      ],
    ]);
    c.bosque(70, (x, z) => z < -5 || Math.abs(x) > 8, 'arvore');
    c.pelotao(2.6, -2.8, 0, RUBRO, 6, 'marcha', false);
    c.barraca(4.4, -3.6, 0, 1.2, '#8b4a45');
    circulo(c, 3, -3, 2.4, '#ffffff', 0.35, 0.3);
    voa(c, 'drone', 0.4, 3.9, 0.9, 0.5, OURO, 1);
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(2, 4.6, 26, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#fff3c0',
        transparent: true,
        opacity: 0.22,
        side: 2,
        depthWrite: false,
      }),
    );
    put(f, 1.7, 2, -1, c.g).rotation.set(0.72, 0, 0.5);
    return { de: [-3.4, 5.6, 7.8], para: [1.2, 1.5, -1], fov: 40 };
  },
  'ma-2'(c) {
    c.chao();
    c.bosque(60, (_, z) => z < -5, 'pinheiro');
    voa(c, 'cargueiro', 2.2, 5.6, -1.6, 0.35, OURO, 0.75);
    for (const [x, y, z, k] of [
      [-0.6, 4, -0.9, OURO],
      [-2.6, 2.9, 0, '#f2f4f7'],
      [-4.2, 1.7, 0.6, OURO],
    ] as const) {
      const g = new THREE.Group();
      put(
        mesh(
          new THREE.SphereGeometry(0.8, 14, 7, 0, PI * 2, 0, PI / 2),
          new THREE.MeshLambertMaterial({ color: k, side: 2, flatShading: true }),
        ),
        0,
        1.1,
        0,
        g,
      ).scale.y = 0.75;
      for (const a of [-0.75, 0.75]) g.add(rod([a, 1.12, 0], [0, 0.3, 0], 0.014, '#f2f4f7'));
      put(box(0.5, 0.42, 0.5, '#b98a50', 0.02), 0, 0.1, 0, g);
      put(g, x, y, z, c.g);
    }
    c.sacos(-1, 1.8, 6);
    c.pelotao(-1, 2.9, PI, OURO, 6, 'combate', false);
    c.pelotao(3.6, 2, PI, OURO, 4, 'parado', false);
    return { de: [-1.4, 2.4, 9.4], para: [-0.4, 2.8, 0], fov: 44 };
  },
  'ma-3'(c) {
    c.chao();
    c.bosque(110, (x, z) => z < -3 || (Math.abs(x) > 4 && z < 3), 'pinheiro');
    const a = voa(c, 'caca', -2.6, 0.5, -1.2, 0.7, AZUL, 0.9);
    a.rotation.set(0.5, 0.7, -0.2);
    c.fumo(-3.2, 0.5, -1.4, 8, '#4c4e55', 0.35, 2.4);
    voa(c, 'helicoptero', 1, 3.3, 0, 0.3, OURO, 0.75);
    c.g.add(rod([1, 2.6, 0.2], [1, 1, 0.6], 0.03, '#f2f4f7'));
    c.heroi('recruta', 1, 0.6, 0.2, AZUL, 1.4).pose({ right: [-0.06, 0.78, 0.05], left: [0.06, 0.74, 0.05] });
    c.pelotao(3.6, 1.4, 1.6, OURO, 4, 'combate', false);
    return { de: [-0.6, 3, 8], para: [0, 1.9, 0], fov: 42 };
  },
  'ma-4'(c) {
    c.chao();
    c.bosque(90, (_, z) => z < -3, 'arvore');
    voa(c, 'cargueiro', 0, 4.4, 0, 0.3, OURO, 0.85);
    voa(c, 'caca', -2.6, 5.3, 2, 0.3, OURO, 0.8);
    voa(c, 'caca', 2, 5.2, -2.6, 0.3, OURO, 0.8);
    voa(c, 'caca', 5.4, 6, -4, PI + 0.9, RUBRO, 0.8);
    nuvem(c, -5, 4.8, -4, 1.1);
    nuvem(c, 4.6, 3.3, 1.4, 0.8);
    nuvem(c, -3, 2.9, 1.5, 0.7);
    return { de: [-1.4, 6.4, 9], para: [0.5, 4.4, -0.4], fov: 42 };
  },
  'ma-5'(c) {
    c.chao();
    c.bosque(70, (_, z) => z < -5, 'arvore');
    antiaerea(c, 3, -1.6, 0.6);
    antiaerea(c, 5.6, -2.8, 0.6);
    c.explosao(3, 0.3, -1.5, 1.3);
    c.pelotao(5, -0.5, 0, RUBRO, 3, 'combate', false);
    voa(c, 'bombardeiro', -1, 4.2, 0.6, 0.6, OURO, 0.8);
    voa(c, 'caca', -3.6, 3.4, 1.6, 0.6, OURO, 0.75);
    return { de: [-3.8, 4, 8], para: [0.9, 1.9, -0.4], fov: 42 };
  },
  'ma-6': defesa(false),
  'f-defesa': defesa(true),
  // ── Ideias 21 a 28
  'i-21'(c) {
    mar(c);
    terra(c, 0, -13, 12, 0.5, 0);
    for (let i = 0; i < 9; i++) gente(c, -5 + i * 1.25, -1.6 - sorte(i) * 0.5, 0, i);
    const r = put(box(7, 0.2, 2, '#8a5f3d', 0.02), 0, 0.25, 0.6, c.g);
    r.rotation.z = -0.07;
    const n = navega(c, 'fragata', 0.6, 1.2, 0, OURO, 1.2, false);
    n.position.y = 0.45;
    for (let i = 0; i < 60; i++)
      put(
        box(0.1, 0.1, 0.02, [OURO, RUBRO, AZUL, '#fff'][i % 4]!, 0.004),
        (sorte(i, 1) - 0.5) * 9,
        0.8 + sorte(i, 2) * 3,
        (sorte(i, 3) - 0.5) * 3,
        c.g,
      ).rotation.set(i, i, i);
    c.bosque(30, (x, z) => z < -5 && Math.hypot(x, z + 13) < 10.5, 'arvore');
    return { de: [1.4, 4, 7.8], para: [0.2, 0.9, -0.6], fov: 34 };
  },
  'i-22'(c) {
    mar(c);
    terra(c, 2.6, -2.6, 3.4, 0.7, 7);
    const m = mesh(new THREE.ConeGeometry(1.5, 2.1, 7), mat('#8f8b83', { flatShading: true }));
    put(m, 3.4, 1.7, -3.6, c.g);
    c.heroi('veterano', 1, -0.4, 0.2, OURO, 1.5).pose({ right: [-0.2, 0.74, 0.1] });
    c.bandeira(1.7, -0.5, '#1f3a68', 2);
    c.caixa(2.5, -0.3);
    navega(c, 'lancha', -2, 1.6, 0.7, OURO, 1.1);
    terra(c, -8, -9, 2.6, 0.7, 7);
    terra(c, 10, -10, 3, 0.7, 7);
    return { de: [-1, 3.6, 7.6], para: [0.5, 0.7, -0.8], fov: 36 };
  },
  'i-23'(c) {
    mar(c);
    navega(c, 'transporte', 0.4, 0, 0.25, '#f2f4f7', 1.15);
    for (const s of [0.85, -0.85]) {
      const q = new THREE.Group();
      put(box(0.9, 0.28, 0.03, '#2f9e5b', 0.01), 0, 0, 0, q);
      put(box(0.28, 0.9, 0.03, '#2f9e5b', 0.01), 0, 0, 0, q);
      const a = 0.25;
      put(q, 0.4 + Math.sin(a) * s * 1.03, 0.75, Math.cos(a) * s * 1.03, c.g).rotation.y = a;
      q.scale.setScalar(0.55);
    }
    voa(c, 'helicoptero', -3.4, 2.1, -0.6, 0.3, '#f2f4f7', 0.5);
    navega(c, 'lancha', 4.4, 2, PI + 0.4, '#2f9e5b', 0.9);
    terra(c, -7, -8, 3.4, 0.7, 9);
    return { de: [-1, 3.4, 7.8], para: [0.4, 1.1, 0], fov: 36 };
  },
  'i-24'(c) {
    mar(c);
    terra(c, 3.6, -3, 3, 0.9, 5);
    farol(c, 3.2, -2.2, 1.1);
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 8, 22, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#ffeeb0',
        transparent: true,
        opacity: 0.35,
        side: 2,
        depthWrite: false,
      }),
    );
    put(f, -0.7, 4, -1.2, c.g).rotation.set(0, 0.25, -PI / 2 - 0.14);
    navega(c, 'fragata', -4, -2.6, PI + 0.4, RUBRO, 0.8);
    navega(c, 'lancha', -0.6, 1.4, 0.3, OURO, 1);
    return {
      de: [-0.8, 3.2, 8.4],
      para: [0, 1.9, -1],
      fov: 38,
      luz: '#ffd9a0',
      selos: [{ p: [-4, 2.6, -2.6], t: 'Visto de longe', i: 'Eye', c: 'ini', g: true }],
    };
  },
  'i-25'(c) {
    c.chao();
    c.bosque(80, (_, z) => z < -3, 'arvore');
    [0, 1, 2, 3, 4].forEach((i) => {
      const [x, y, z] = [3.2 - Math.abs(i - 2) * 1.1, 4.6 + (i - 2) * 0.75, -0.4];
      voa(c, 'caca', x, y, z, 0.1, OURO, 0.5, 0.5);
      for (let k = 0; k < 26; k++) {
        const b = put(
          new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.1 + k * 0.007, 0),
            new THREE.MeshBasicMaterial({
              color: ['#ff6b5e', '#ffd166', '#f2f4f7', '#6bd39a', '#4d93e6'][i]!,
              transparent: true,
              opacity: 0.95 - k * 0.022,
            }),
          ),
          x - 0.9 - k * 0.3,
          y - Math.sin(k * 0.1) * 0.35,
          z,
          c.g,
        );
        b.castShadow = false;
      }
    });
    for (let i = 0; i < 8; i++) gente(c, -4.4 + i * 1.25, 2.6, PI + (sorte(i) - 0.5), i);
    return { de: [0, 1.7, 9.4], para: [0, 3, 0], fov: 42 };
  },
  'i-26'(c) {
    c.chao();
    hangar(c, 0, -2.4, 0, '#8fa3bd', 1.9);
    voa(c, 'caca', 0, 1, 0.8, -PI / 2 + 0.55, '#8a5cc2', 1.3, 0);
    [OURO, '#2f9e6b', RUBRO, AZUL].forEach((k, i) => {
      c.por(cyl(0.2, 0.2, 0.4, k), 2.6 + (i % 2) * 0.55, 1.8 + Math.floor(i / 2) * 0.5, 0, 1, 0.2);
    });
    c.heroi('recruta', -2.1, 1.9, 1.9, OURO, 1.6).pose({ right: [-0.1, 0.62, 0.25] });
    c.heroi('recruta', 2, 2.3, -2.4, OURO, 1.6).pose({ right: [-0.1, 0.5, 0.26] });
    c.bosque(50, (x, z) => z < -5 || Math.abs(x) > 7, 'arvore');
    return { de: [0.6, 2.8, 7.4], para: [0, 1.2, 0], fov: 36 };
  },
  'i-27'(c) {
    c.chao();
    c.bosque(70, (_, z) => z < -2, 'arvore', 0.8);
    for (let i = 0; i < 4; i++) {
      const a = put(
        mesh(new THREE.TorusGeometry(1.05, 0.13, 10, 30), i ? '#f2f4f7' : OURO),
        -1.6 + i * 2.1,
        3 + Math.sin(i * 1.1) * 0.9,
        0.8 - i * 1.7,
        c.g,
      );
      a.rotation.y = PI / 2 - 0.65;
    }
    voa(c, 'helicoptero', -3.8, 2.8, 2.4, 0.65, OURO, 0.62);
    nuvem(c, -5, 5, -4, 1);
    nuvem(c, 6, 5.4, -5, 1);
    return {
      de: [-5.4, 4, 7.6],
      para: [0.6, 2.8, -1],
      fov: 38,
      selos: [{ p: [-1.5, 4.7, 0.8], t: 'Passe por dentro', i: 'Target', c: 'alvo', g: true }],
    };
  },
  'i-28'(c) {
    c.chao([
      [
        [-14, 2.2],
        [14, 2.2],
      ],
    ]);
    voa(c, 'cargueiro', -1, 1.02, -0.6, 0.25, OURO, 1, 0);
    for (const [x, z, y] of [
      [2.6, 1, 0],
      [3.1, 1, 0],
      [2.85, 1, 0.36],
      [3.5, 1.5, 0],
    ] as const)
      c.caixa(x, z, y, 0.5);
    gente(c, 1.8, 1.8, 0.8, 1);
    gente(c, -3.2, 2, 0.4, 2);
    gente(c, -2.4, 2.2, -0.3, 4);
    c.heroi('recruta', 0.9, 1.5, 1.2, OURO, 1.5).walk(0.3);
    c.casa('casa_grande', 5.8, -1.6, 0, 1.7);
    c.casa('casa_grande', -6.4, -1.8, 0, 1.7);
    c.bosque(60, (_, z) => z < -4, 'arvore');
    return { de: [0, 3, 8], para: [0, 1.1, 0], fov: 38 };
  },
  // ── Novo conceito de jogo
  'f-1': cidade(1),
  'f-2': cidade(2),
  'f-3': cidade(3),
  'f-4': cidade(4),
  'f-capa'(c) {
    mar(c);
    terra(c, 2, -61, 62, 0.6, 0);
    c.bosque(40, (x, z) => z < -3.5 && Math.abs(x) > 11, 'arvore');
    for (const [k, x, z, s] of [
      ['banco_central', -3.4, -4.4, 1.6],
      ['hospital', 0.6, -4.3, 1.4],
      ['teatro', 4.6, -4.4, 1.5],
      ['casa_grande', 8.6, -4.6, 1.9],
      ['casa_grande', -7, -5.4, 1.9],
    ] as const)
      c.casa(k, x, z, 0, s);
    for (let i = 0; i < 9; i++) {
      const h = 3 + sorte(i, 4) * 3.4;
      const t = c.por(
        box(1.5, h, 1.5, ['#8fb0d0', '#c9d3df', '#e3d4b8'][i % 3]!, 0.03),
        -7 + i * 2.1,
        -8.4 - (i % 2) * 1.5,
        0,
        1,
        h / 2,
      );
      for (let y = 0; y < h / 0.5 - 1; y++)
        put(box(1.2, 0.2, 0.02, '#2c4a6e', 0.005), 0, -h / 2 + 0.45 + y * 0.5, 0.76, t);
    }
    cais(c, -6, 0.3, 4.6, PI / 2);
    navega(c, 'fragata', -3.2, 3.2, 0.25, OURO, 1);
    navega(c, 'lancha', -8.4, 2.2, 0.3, OURO, 1);
    c.carro('blindada', 3.4, -1.3, 0.2, OURO);
    c.pelotao(6, -1.2, 0, OURO, 8, 'marcha', false);
    c.heroi('comandante', 1.2, 1.1 - 1.9, 0.1, OURO, 1.6).pose({ right: [-0.08, 0.62, 0.12] });
    c.bandeira(0.1, -1.4, '#1f3a68', 2.7);
    voa(c, 'caca', -2, 5.4, -1, 0.35, OURO, 0.9);
    voa(c, 'caca', -5, 4.8, 0, 0.35, OURO, 0.9);
    voa(c, 'caca', 0.2, 6.2, -2.6, 0.35, OURO, 0.9);
    return { de: [-1.4, 5, 13.4], para: [0.6, 2.2, -1.6], fov: 38, luz: '#ffd9a0' };
  },
  'f-encomenda'(c) {
    c.chao([
      [
        [-14, 2.6],
        [14, 2.6],
      ],
    ]);
    c.casa('armazem', -4.6, -1.4, 0, 1.9);
    hangar(c, 1.4, -1.6, 0, '#b8653f', 1.4);
    c.carro('blindada', 1.3, 0.7, 0.2, OURO);
    c.carro('motorizada', 5.4, 2.6, PI / 2, OURO);
    c.carro('motorizada', -2, 2.6, PI / 2, OURO);
    guindaste(c, 5.4, 0.1, -1.4, -0.6, 0.9);
    for (let i = 0; i < 6; i++) c.caixa(-2.4 + (i % 3) * 0.5, 0.6 + Math.floor(i / 3) * 0.5, 0, 0.45);
    gente(c, -0.9, 1.5, 0.6, 4, false);
    gente(c, 3.2, 1.3, -0.5, 1, false);
    c.heroi('veterano', 2.5, 1.5, 0.7, OURO, 1.4);
    c.bosque(60, (_, z) => z < -5, 'arvore');
    return { de: [-1.6, 4.4, 9], para: [0.3, 0.9, -0.2], fov: 38 };
  },
  'f-recruta'(c) {
    c.chao();
    c.casa('quartel', 2.8, -2.4, 0, 1.3);
    c.bandeira(-0.6, -1.4, OURO, 2.8);
    for (let i = 0; i < 6; i++) gente(c, -5 + i * 0.95, 1.2 + (i % 2) * 0.15, PI / 2, i, false);
    const m = new THREE.Group();
    put(box(1.3, 0.08, 0.7, '#8a5f3d', 0.01), 0, 0.6, 0, m);
    for (const a of [-0.55, 0.55]) put(box(0.08, 0.6, 0.6, '#6b4a30', 0.01), a, 0.3, 0, m);
    put(box(0.5, 0.02, 0.36, '#fff3cf', 0.005), 0, 0.65, 0, m);
    c.por(m, 1.5, 1.2, PI / 2);
    c.heroi('veterano', 2.3, 1.2, -PI / 2, OURO, 1.4).pose({ right: [-0.1, 0.5, 0.25] });
    c.pelotao(5, 1.4, 0, OURO, 6, 'parado', false);
    c.bosque(60, (_, z) => z < -5, 'arvore');
    return { de: [-0.4, 3.2, 8], para: [0.2, 0.8, 0], fov: 38 };
  },
  'f-adesao'(c) {
    c.chao([
      [
        [-14, 2.4],
        [14, 2.4],
      ],
    ]);
    c.casa('casa_grande', -4.8, -1.2, 0, 1.5);
    c.casa('casa_grande', 4.8, -1.2, 0, 1.5);
    c.casa('feira', 0, -2, 0, 1.3);
    c.bandeira(-0.2, 0.3, '#1f3a68', 3);
    for (let i = 0; i < 8; i++) gente(c, -3.4 + i, 1.3 + Math.sin(i) * 0.3, 0, i);
    c.heroi('comandante', 1.3, 0.3, -0.2, OURO, 1.5).pose({ right: [-0.08, 0.62, 0.12] });
    obra(c, -8.4, -1, 0.1);
    c.bosque(70, (_, z) => z < -4, 'arvore');
    return { de: [0, 3.4, 8.6], para: [0, 0.9, 0], fov: 38 };
  },
  'f-enchente'(c) {
    c.chao();
    const a = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 9).rotateX(-PI / 2),
      new THREE.MeshLambertMaterial({ color: '#8fa67f', transparent: true, opacity: 0.93 }),
    );
    put(a, 0, 0.45, 0.6, c.g);
    c.casa('casa_grande', -3.8, -1.6, 0, 1.7);
    c.casa('casa_grande', 3.8, -1.8, 0, 1.7);
    const b = casco(2.6, 1, 0.3, '#e0662c', '#e0662c');
    put(b, -0.4, 0.5, 1.4, c.g).rotation.y = 0.2;
    for (const [x, k] of [
      [-1, 0],
      [-0.4, 1],
      [0.1, 2],
    ] as const)
      gente(c, x, 1.4, 0.2, k, false).position.y = 0.85;
    c.heroi('recruta', 0.7, 1.2, -1.2, OURO, 1.4).position.y = 0.9;
    voa(c, 'helicoptero', 2.4, 3.1, 0.4, 0.3, OURO, 0.58);
    c.bosque(60, (_, z) => z < -5, 'arvore');
    for (let i = 0; i < 70; i++) {
      const p: V = [(sorte(i, 1) - 0.5) * 15, 0.6 + sorte(i, 2) * 6, (sorte(i, 3) - 0.5) * 8 + 1];
      c.g.add(
        rod(p, [p[0] - 0.1, p[1] - 0.45, p[2]], 0.009, new THREE.MeshBasicMaterial({ color: '#dbe5ee' })),
      );
    }
    return { de: [-1.2, 3.4, 8.2], para: [0.2, 1.5, 0], fov: 40 };
  },
};
