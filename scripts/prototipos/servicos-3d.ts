// As 20 cenas dos serviços militares propostos (doc 49). Cada uma é uma função do tempo: `u` vai de 0 a 1
// e a cena volta ao começo sem salto.
import * as THREE from 'three';
import { modelGeometry } from '../../apps/web/src/world/models';
import { ball, box, cam, city, cyl, light, look, mat, mesh, put, renderer, scene, sky, viga } from './kit';
import { Soldado, type Posto, type Pose } from './soldado';

type V = [number, number, number];
type Anima = (u: number) => void;
const OURO = '#e0b030';
const LONA = '#7d8a57';
const MADEIRA = '#a8764a';
const ACO = '#8d98a8';
/** Saúde em verde: a cruz vermelha é um emblema protegido por lei. */
const VERDE = '#23885c';
const TAU = Math.PI * 2;
const seno = (u: number, n = 1, f = 0) => Math.sin((u * n + f) * TAU);
const entre = (u: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const misto = (a: V, b: V, k: number): V => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

const g = new THREE.Group();
const poe = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, pai: THREE.Object3D = g) =>
  put(o, x, y, z, pai);
const gira = <T extends THREE.Object3D>(o: T, y: number) => ((o.rotation.y = y), o);
const boneco = (posto: Posto, x: number, z: number, r = 0, tinta = OURO, arma = false) =>
  gira(poe(new Soldado(posto, tinta, arma), x, 0, z), r);

function chao(cor = '#94c46c', w = 3.3, d = 2.1) {
  poe(box(w, 0.16, d, cor, 0.06), 0, -0.08, 0);
  poe(box(w - 0.04, 0.24, d - 0.04, '#8f6644', 0.06), 0, -0.24, 0);
}
const natureza = (kind: string, x: number, z: number, s = 0.55) => {
  const geo = modelGeometry(kind).clone().translate(-0.5, 0, -0.5);
  poe(new THREE.Mesh(geo, city), x, 0, z).scale.setScalar(s);
};
const mato = (...l: [number, number, number?, string?][]) =>
  l.forEach(([x, z, s, k]) => natureza(k ?? 'pinheiro', x, z, s));
const caixa = (s = 0.2, cor = '#b98a50') => {
  const c = new THREE.Group();
  poe(box(s, s * 0.8, s, cor, 0.01), 0, s * 0.4, 0, c);
  for (const y of [0.1, 0.7]) poe(box(s * 1.05, s * 0.1, s * 1.05, '#8a5f3d', 0.005), 0, s * y, 0, c);
  return c;
};
const sacos = (x: number, z: number, n: number, r = 0, h = 2) => {
  const s = new THREE.Group();
  for (let y = 0; y < h; y++)
    for (let i = 0; i < n - y; i++)
      poe(
        box(0.21, 0.1, 0.14, (i + y) % 2 ? '#cdb489' : '#bfa478', 0.045),
        (i - (n - 1 - y) / 2) * 0.2,
        0.05 + y * 0.09,
        0,
        s,
      );
  return gira(poe(s, x, 0, z), r);
};
const barraca = (w = 0.8, h = 0.55, d = 0.75, cor = LONA) => {
  const f = new THREE.Shape([
    new THREE.Vector2(-w / 2, 0),
    new THREE.Vector2(0, h),
    new THREE.Vector2(w / 2, 0),
  ]);
  const t = new THREE.Group();
  const c = mesh(
    new THREE.ExtrudeGeometry(f, { depth: d, bevelEnabled: false }),
    mat(cor, { flatShading: true }),
  );
  poe(c, 0, 0, -d / 2, t);
  const porta = new THREE.Shape([
    new THREE.Vector2(-w * 0.17, 0),
    new THREE.Vector2(0, h * 0.72),
    new THREE.Vector2(w * 0.17, 0),
  ]);
  poe(mesh(new THREE.ShapeGeometry(porta), '#3c4330'), 0, 0.002, d / 2 + 0.006, t);
  return t;
};
const roda = (x: number, z: number, p: THREE.Object3D, r = 0.12) => {
  const w = new THREE.Group();
  poe(cyl(r, r, 0.1, '#2a303b', 18), 0, 0, 0, w).rotation.z = Math.PI / 2;
  for (const a of [0, Math.PI / 2]) poe(box(0.105, r * 1.1, 0.03, ACO, 0.005), 0, 0, 0, w).rotation.x = a;
  return poe(w, x, r, z, p);
};
function viatura(lona = true) {
  const c = new THREE.Group();
  const rodas = [-0.38, 0.1, 0.36].flatMap((z) => [-0.24, 0.24].map((x) => roda(x, -z, c)));
  poe(box(0.46, 0.1, 1.15, '#4b4f43', 0.02), 0, 0.2, 0, c);
  poe(box(0.48, 0.34, 0.34, OURO, 0.05), 0, 0.4, 0.38, c);
  poe(box(0.4, 0.14, 0.02, '#9fd3ea', 0.01), 0, 0.47, 0.555, c);
  for (const x of [-0.16, 0.16]) poe(ball(0.035, '#fff4c4'), x, 0.3, 0.555, c);
  if (lona) poe(box(0.5, 0.42, 0.72, LONA, 0.1), 0, 0.46, -0.2, c);
  else poe(box(0.5, 0.14, 0.72, MADEIRA, 0.02), 0, 0.31, -0.2, c);
  return { c, rola: (d: number) => rodas.forEach((r) => (r.rotation.x = d / 0.12)) };
}
function tanque() {
  const c = new THREE.Group();
  for (const x of [-0.24, 0.24]) poe(box(0.14, 0.2, 0.9, '#2d333d', 0.08), x, 0.1, 0, c);
  poe(box(0.42, 0.18, 0.82, OURO, 0.05), 0, 0.22, 0, c);
  const t = new THREE.Group();
  poe(cyl(0.17, 0.21, 0.17, OURO, 10), 0, 0.08, 0, t);
  poe(cyl(0.028, 0.028, 0.55, ACO, 12), 0, 0.09, 0.42, t).rotation.x = Math.PI / 2;
  poe(t, 0, 0.31, -0.06, c);
  return { c, t };
}
/** Bandeira que balança; devolve a função que a move. */
function bandeira(pai: THREE.Object3D, y: number, w = 0.5, h = 0.3) {
  const geo = new THREE.PlaneGeometry(w, h, 14, 4).translate(w / 2, 0, 0);
  const cores = new Float32Array(geo.getAttribute('position').count * 3);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++)
    new THREE.Color(Math.abs(p.getY(i)) < h * 0.2 ? '#f1bf3b' : '#1f3a68').toArray(cores, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  const m = poe(
    new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 })),
    0,
    y,
    0,
    pai,
  );
  return (u: number, ny = y) => {
    for (let i = 0; i < p.count; i++) p.setZ(i, seno(u, 2, -p.getX(i) * 1.6) * 0.05 * (p.getX(i) / w) * 1.4);
    p.needsUpdate = true;
    geo.computeVertexNormals();
    m.position.y = ny;
  };
}
const fumaca = (x: number, y: number, z: number, cor = '#ffffff', n = 5, r = 0.07) => {
  const bs = Array.from({ length: n }, () => {
    const b = poe(
      mesh(
        new THREE.SphereGeometry(r, 12, 8),
        new THREE.MeshLambertMaterial({ color: cor, transparent: true, opacity: 0.6 }),
      ),
      x,
      y,
      z,
    );
    b.castShadow = false;
    return b;
  });
  return (u: number) =>
    bs.forEach((b, i) => {
      const k = (u + i / n) % 1;
      b.position.set(x + seno(k, 1, i * 0.3) * 0.04, y + k * 0.5, z);
      b.scale.setScalar(Math.sin(k * Math.PI) * (0.6 + k));
    });
};
const mesa = (w: number, d: number, h: number, cor = MADEIRA) => {
  const m = new THREE.Group();
  poe(box(w, 0.04, d, cor, 0.01), 0, h, 0, m);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      poe(box(0.04, h, 0.04, '#7a5235', 0.005), (x * (w - 0.08)) / 2, h / 2, (z * (d - 0.08)) / 2, m);
  return m;
};
const civil = (x: number, z: number, camisa: string, cabelo: string, pele = '#c98d5f') => {
  const c = new THREE.Group();
  const pernas = [-1, 1].map((k) => {
    const j = new THREE.Group();
    poe(box(0.07, 0.24, 0.08, '#3d4a63', 0.03), 0, -0.12, 0, j);
    return poe(j, k * 0.05, 0.25, 0, c);
  });
  poe(box(0.2, 0.24, 0.13, camisa, 0.05), 0, 0.35, 0, c);
  poe(ball(0.1, pele), 0, 0.56, 0, c);
  poe(ball(0.105, cabelo), 0, 0.59, -0.02, c);
  poe(c, x, 0, z);
  return { c, anda: (f: number) => pernas.forEach((p, i) => (p.rotation.x = seno(f, 1, i / 2) * 0.6)) };
};
const paisagem = (n: number, passo: number, faz: (i: number) => THREE.Object3D) => {
  const w = new THREE.Group();
  for (let i = 0; i < n; i++) poe(faz(i), (i - (n - 1) / 2) * passo, 0, 0, w);
  return poe(w);
};

export const CENAS: Record<string, () => Anima> = {
  // ── Soldado
  mantimentos() {
    chao();
    mato([-1.35, -0.75], [1.35, -0.8, 0.6]);
    const { c } = viatura(false);
    gira(poe(c, -0.75, 0, -0.35), Math.PI / 2);
    [-0.3, -0.05].forEach((x) => poe(caixa(0.2), -0.6 + x, 0.38, -0.35));
    [
      [0.95, 0],
      [1.2, 0],
      [1.08, 0.16],
    ].forEach(([x, y]) => poe(caixa(0.22), x, y, -0.4));
    const s = boneco('recruta', 0, 0.3);
    const cx = poe(caixa(0.24), 0, 0, 0, s);
    return (u) => {
      const ida = u < 0.5;
      const k = ida ? u * 2 : (u - 0.5) * 2;
      s.position.x = ida ? mix(-0.55, 0.85, k) : mix(0.85, -0.55, k);
      s.rotation.y = ida ? Math.PI / 2 : -Math.PI / 2;
      cx.visible = ida;
      cx.position.set(0, 0.3, 0.2);
      s.anda(k * 4, ida ? { me: [0.13, 0.36, 0.17], md: [-0.13, 0.36, 0.17], inclina: -0.05 } : {});
    };
  },
  manutencao() {
    chao('#c9c3b2');
    const { c } = viatura(false);
    gira(poe(c, -0.1, 0.1, -0.35), Math.PI / 2);
    for (const x of [-0.42, 0.36]) poe(box(0.14, 0.12, 0.3, '#5d6878', 0.01), x, 0.06, -0.35);
    const capo = poe(box(0.3, 0.02, 0.42, OURO, 0.01), 0.32, 0.82, -0.35);
    capo.rotation.z = 0.9;
    const s = boneco('recruta', 0.86, 0.02, -Math.PI / 2 - 0.5);
    poe(box(0.022, 0.2, 0.014, ACO, 0.004), 0, 0.09, 0, s.punho);
    poe(mesh(new THREE.TorusGeometry(0.035, 0.013, 8, 18, 4.6), ACO), 0, 0.21, 0, s.punho).rotation.z = 2.2;
    const cx = poe(box(0.3, 0.16, 0.18, '#c8483c', 0.02), 1.15, 0.08, 0.35);
    poe(box(0.16, 0.03, 0.03, '#2d333d', 0.01), 0, 0.12, 0, cx);
    const r = poe(new THREE.Group(), -0.85, 0, 0.45);
    [0, 0.1].forEach((y) => poe(cyl(0.15, 0.15, 0.09, '#2a303b'), 0, y + 0.05, 0, r));
    const faisca = Array.from({ length: 6 }, () => poe(ball(0.018, '#ffd75e'), 0, 0, 0));
    return (u) => {
      const a = seno(u, 3);
      s.pose({
        md: [-0.06 + a * 0.06, 0.47 + Math.cos(u * 3 * TAU) * 0.04, 0.24],
        me: [0.13, 0.42, 0.22],
        inclina: 0.22,
        cabeca: [0.1, 0.15],
      });
      s.punho.rotation.set(0.5, 0, a * 0.7);
      faisca.forEach((f, i) => {
        const k = (u * 3 + i / 6) % 1;
        f.position.set(
          0.6 + seno(i / 6) * k * 0.25,
          0.62 + k * 0.25 - k * k * 0.4,
          -0.12 + Math.cos(i) * k * 0.15,
        );
        f.scale.setScalar(1 - k);
      });
    };
  },
  acampamento() {
    chao();
    mato([-1.4, -0.8], [-1.1, -0.9, 0.7], [1.4, -0.75, 0.65]);
    poe(barraca(), -0.85, 0, -0.35);
    const nova = poe(barraca(0.9, 0.62, 0.8), 0.45, 0, -0.35);
    const s = boneco('recruta', 0.98, 0.42, -Math.PI / 2 - 0.4);
    poe(cyl(0.011, 0.011, 0.24, MADEIRA), 0, 0.06, 0.05, s.punho).rotation.x = Math.PI / 2 - 0.4;
    poe(box(0.07, 0.07, 0.12, ACO, 0.01), 0, 0.12, 0.16, s.punho);
    const est = poe(cyl(0.02, 0.008, 0.22, '#7a5235', 8), 0.72, 0.08, 0.34);
    viga([0.72, 0.17, 0.34], [0.5, 0.56, 0.05], 0.006, '#f2ead6', g);
    const fogo = poe(new THREE.Group(), -0.35, 0, 0.55);
    for (let i = 0; i < 3; i++)
      poe(cyl(0.025, 0.025, 0.3, '#7a5235', 8), 0, 0.04, 0, fogo).rotation.set(Math.PI / 2, 0, (i * TAU) / 6);
    const chama = poe(
      mesh(new THREE.ConeGeometry(0.07, 0.2, 7), new THREE.MeshBasicMaterial({ color: '#ffa338' })),
      0,
      0.15,
      0,
      fogo,
    );
    return (u) => {
      const k = (u * 3) % 1;
      const bate = k < 0.65 ? entre(k, 0, 0.65) : 1 - entre(k, 0.65, 0.82);
      s.pose({
        md: misto([-0.09, 0.26, 0.2], [-0.13, 0.62, 0.06], bate),
        me: [0.12, 0.3, 0.16],
        inclina: mix(0.45, 0.05, bate),
        y: -0.03,
        pe: [0.08, 0, 0.09],
        pd: [-0.08, 0, -0.07],
      });
      s.punho.rotation.x = mix(0.5, -1.1, bate);
      est.position.y = 0.1 - entre(u, 0, 1) * 0.05;
      nova.scale.set(1, 1 + seno(u, 3) * 0.015, 1);
      chama.scale.set(1 + seno(u, 5) * 0.15, 1 + seno(u, 4) * 0.2, 1);
    };
  },
  cozinha() {
    chao('#d8c89c');
    poe(barraca(1.3, 0.85, 0.7, '#c9b98c'), -0.55, 0, -0.6);
    const fg = poe(new THREE.Group(), 0.1, 0, 0.25);
    for (let i = 0; i < 6; i++)
      poe(ball(0.06, '#7f8794'), Math.cos((i * TAU) / 6) * 0.2, 0.04, Math.sin((i * TAU) / 6) * 0.2, fg);
    poe(cyl(0.22, 0.17, 0.24, '#4a5261'), 0, 0.26, 0, fg);
    poe(cyl(0.2, 0.2, 0.02, '#d9853b'), 0, 0.38, 0, fg);
    const chama = poe(
      mesh(new THREE.ConeGeometry(0.12, 0.16, 8), new THREE.MeshBasicMaterial({ color: '#ffa338' })),
      0,
      0.09,
      0,
      fg,
    );
    const s = boneco('recruta', -0.34, 0.25, Math.PI / 2);
    poe(cyl(0.011, 0.011, 0.36, MADEIRA), 0, -0.06, 0.05, s.punho).rotation.x = -0.3;
    const mz = poe(mesa(0.8, 0.36, 0.28), 1.0, 0, 0.1);
    [-0.25, 0, 0.25].forEach((x) => {
      poe(cyl(0.075, 0.05, 0.05, '#f2f4f7'), x, 0.33, 0, mz);
      poe(cyl(0.062, 0.062, 0.01, '#d9853b'), x, 0.355, 0, mz);
    });
    const f1 = fumaca(0.1, 0.45, 0.25);
    const fila = [0, 1].map((i) => boneco('recruta', 0.85 + i * 0.4, 0.62, Math.PI));
    return (u) => {
      s.pose({
        md: [seno(u, 2) * 0.07 - 0.02, 0.47, 0.32 + Math.cos(u * 2 * TAU) * 0.06],
        me: [0.14, 0.33, 0.12],
        inclina: 0.12,
        cabeca: [0, 0.25],
      });
      chama.scale.y = 1 + seno(u, 5) * 0.25;
      f1(u);
      fila.forEach((b, i) =>
        b.pose({
          y: Math.max(0, seno(u, 2, i / 2)) * -0.012,
          me: [0.09, 0.35, 0.16],
          md: [-0.09, 0.35, 0.16],
          cabeca: [seno(u, 1, i / 3) * 0.4, 0],
        }),
      );
    };
  },
  // ── Cabo
  guarda() {
    chao('#a9b08a');
    const torre = poe(new THREE.Group(), -1.0, 0, -0.35);
    for (const x of [-0.2, 0.2])
      for (const z of [-0.2, 0.2]) poe(box(0.05, 0.8, 0.05, '#7a5235', 0.005), x, 0.4, z, torre);
    poe(box(0.56, 0.05, 0.56, MADEIRA, 0.01), 0, 0.8, 0, torre);
    poe(box(0.52, 0.18, 0.52, '#b98a5e', 0.01), 0, 0.91, 0, torre);
    poe(cyl(0.02, 0.45, 0.24, LONA, 4), 0, 1.38, 0, torre).rotation.y = Math.PI / 4;
    for (const x of [-0.2, 0.2]) poe(box(0.04, 0.3, 0.04, '#7a5235', 0.005), x, 1.12, 0.2, torre);
    const luz = poe(new THREE.Group(), 0, 1.06, 0.2, torre);
    poe(cyl(0.07, 0.05, 0.1, ACO), 0, 0, 0, luz).rotation.x = Math.PI / 2;
    const feixe = poe(
      mesh(
        new THREE.ConeGeometry(0.34, 1.52, 24, 1, true).translate(0, -0.76, 0),
        new THREE.MeshBasicMaterial({
          color: '#fff3b0',
          transparent: true,
          opacity: 0.3,
          side: 2,
          depthWrite: false,
        }),
      ),
      0,
      0,
      0.05,
      luz,
    );
    feixe.rotation.x = -0.95;
    feixe.castShadow = false;
    for (const x of [0.05, 1.35]) poe(box(0.1, 0.42, 0.1, '#5d6878', 0.01), x, 0.21, -0.45);
    const canc = poe(new THREE.Group(), 0.05, 0.4, -0.36);
    for (let i = 0; i < 6; i++)
      poe(box(0.215, 0.06, 0.04, i % 2 ? '#f6f3ea' : '#d9493f', 0.005), 0.1 + i * 0.215, 0, 0, canc);
    sacos(-0.3, 0.75, 3);
    const s = boneco('recruta', 0, 0.35, 0, OURO, true);
    return (u) => {
      const ida = u < 0.5;
      const k = ida ? u * 2 : u * 2 - 1;
      s.position.x = ida ? mix(-0.5, 1.2, k) : mix(1.2, -0.5, k);
      s.rotation.y = ida ? Math.PI / 2 : -Math.PI / 2;
      s.anda(k * 5, { me: [0.02, 0.4, 0.18], md: [-0.06, 0.315, 0.145] });
      luz.rotation.y = seno(u) * 0.7 + 0.3;
    };
  },
  patrulha() {
    chao('#8fbf6a');
    poe(box(3.3, 0.02, 0.55, '#c9ab78', 0.005), 0, 0.005, 0.35);
    const fundo = paisagem(9, 0.62, (i) => {
      const o = new THREE.Group();
      const geo = modelGeometry(i % 3 ? 'pinheiro' : 'arvore')
        .clone()
        .translate(-0.5, 0, -0.5);
      poe(new THREE.Mesh(geo, city), 0, 0, i % 2 ? -0.45 : -0.75, o).scale.setScalar(0.55 + (i % 3) * 0.1);
      if (i % 3 === 0) poe(box(0.05, 0.42, 0.05, '#f6f3ea', 0.01), 0.3, 0.21, 0, o);
      if (i % 3 === 0) poe(box(0.056, 0.1, 0.056, '#d9493f', 0.01), 0.3, 0.36, 0, o);
      return o;
    });
    const s = [0, 1].map((i) => boneco('recruta', 0.45 - i * 0.7, 0.35, Math.PI / 2, OURO, true));
    return (u) => {
      fundo.children.forEach((o, i) => {
        const x = (((((i - 4) * 0.62 - u * 1.86 + 2.79) % 5.58) + 5.58) % 5.58) - 2.79;
        o.position.x = x;
        o.visible = Math.abs(x) < 1.42;
      });
      s.forEach((b, i) =>
        b.anda(u * 4 + i * 0.25, {
          me: [0.02, 0.4, 0.18],
          md: [-0.06, 0.315, 0.145],
          cabeca: [seno(u, 1, i / 2) * 0.7, 0],
        }),
      );
    };
  },
  radio() {
    chao('#b9bd98');
    poe(barraca(1.0, 0.7, 0.7), -0.85, 0, -0.45);
    const mz = poe(mesa(0.75, 0.34, 0.3), 0.15, 0, 0.1);
    const rd = poe(box(0.36, 0.2, 0.18, '#4c5a45', 0.02), -0.1, 0.42, 0, mz);
    poe(mesh(new THREE.CircleGeometry(0.05, 20), '#e8e2c8'), 0.09, 0.03, 0.093, rd);
    [-0.1, -0.03].forEach((x) =>
      poe(cyl(0.018, 0.018, 0.02, '#e0b030'), x, 0.03, 0.095, rd).rotation.set(Math.PI / 2, 0, 0),
    );
    const mast = poe(new THREE.Group(), 1.1, 0, -0.35);
    poe(cyl(0.025, 0.035, 1.25, ACO), 0, 0.62, 0, mast);
    [
      [0.35, 0.3],
      [-0.35, 0.3],
      [0, -0.4],
    ].forEach(([x, z]) => viga([0, 0.9, 0], [x!, 0, z!], 0.008, '#e9edf3', mast));
    const prato = poe(new THREE.Group(), 0, 1.28, 0, mast);
    poe(
      mesh(new THREE.SphereGeometry(0.26, 24, 10, 0, TAU, 0, 0.95), mat('#f2f4f7', { side: 2 })),
      0,
      0,
      0.2,
      prato,
    ).rotation.x = -Math.PI / 2;
    poe(cyl(0.01, 0.01, 0.2, ACO), 0, 0, 0.14, prato).rotation.x = Math.PI / 2;
    const ondas = Array.from({ length: 3 }, () => {
      const o = poe(
        mesh(
          new THREE.TorusGeometry(0.16, 0.012, 8, 40),
          new THREE.MeshBasicMaterial({ color: '#4fa3ff', transparent: true }),
        ),
        0,
        0,
        0,
        prato,
      );
      o.castShadow = false;
      return o;
    });
    const s = boneco('recruta', 0.12, 0.48, Math.PI);
    poe(box(0.03, 0.07, 0.03, '#2d333d', 0.01), 0, 0.02, 0.01, s.punho);
    return (u) => {
      s.pose({
        md: [-0.09, 0.56, 0.12],
        me: [0.1 + seno(u, 2) * 0.03, 0.42, 0.24],
        cabeca: [0.25, 0.08],
        inclina: 0.08,
      });
      prato.rotation.y = seno(u) * 0.6 + 0.5;
      ondas.forEach((o, i) => {
        const k = (u * 2 + i / 3) % 1;
        o.position.z = 0.25 + k * 0.6;
        o.scale.setScalar(0.5 + k * 1.1);
        (o.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      });
    };
  },
  socorros() {
    chao('#a8c98a');
    const t = poe(barraca(1.2, 0.8, 0.75, '#f0efe8'), -0.7, 0, -0.5);
    for (const [w, h] of [
      [0.2, 0.06],
      [0.06, 0.2],
    ])
      poe(box(w!, h!, 0.012, VERDE, 0.004), 0.6, 0.98, 0, t);
    poe(cyl(0.012, 0.012, 1.1, ACO), 0.6, 0.55, -0.01, t);
    const maca = poe(new THREE.Group(), 0.35, 0, 0.12);
    poe(box(1.0, 0.03, 0.34, '#f2ead6', 0.01), 0, 0.2, 0, maca);
    for (const z of [-0.18, 0.18])
      poe(cyl(0.014, 0.014, 1.25, '#7a5235'), 0, 0.2, z, maca).rotation.z = Math.PI / 2;
    for (const x of [-0.4, 0.4])
      for (const z of [-0.15, 0.15]) poe(box(0.03, 0.2, 0.03, '#7a5235', 0.005), x, 0.1, z, maca);
    const p = new Soldado('recruta', '#6f9ad8');
    poe(p, 0.38, 0.27, 0, maca).rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    const faixa = poe(mesh(new THREE.TorusGeometry(0.042, 0.016, 8, 20), '#ffffff'), 0.12, 0.31, 0.09, maca);
    faixa.rotation.y = Math.PI / 2;
    const s = boneco('recruta', 0.45, 0.55, Math.PI);
    const rolo = poe(cyl(0.035, 0.035, 0.06, '#ffffff'), 0, 0.01, 0.02, s.punho);
    rolo.rotation.z = Math.PI / 2;
    const mala = poe(box(0.26, 0.18, 0.14, VERDE, 0.03), 1.05, 0.09, 0.55);
    for (const [w, h] of [
      [0.1, 0.03],
      [0.03, 0.1],
    ])
      poe(box(w!, h!, 0.01, '#ffffff', 0.003), 0, 0, 0.073, mala);
    return (u) => {
      const a = u * 3 * TAU;
      s.pose({
        md: [-0.02 + Math.cos(a) * 0.07, 0.34 + Math.sin(a) * 0.07, 0.3],
        me: [0.12, 0.33, 0.26],
        y: -0.1,
        inclina: 0.35,
        pe: [0.08, 0, 0.12],
        pd: [-0.08, 0, -0.12],
        cabeca: [0, 0.2],
      });
      rolo.rotation.x = -a;
      faixa.scale.set(1, 1, 0.6 + entre(u, 0, 0.9) * 1.4);
      p.pose({ me: [0.13, 0.25, 0.04], md: [-0.13, 0.25, 0.04], cabeca: [seno(u) * 0.3, 0] });
    };
  },
  // ── Sargento
  trincheira() {
    chao('#a58a62');
    poe(box(3.3, 0.3, 0.55, '#8d7350', 0.05), 0, 0.1, -0.75);
    for (let i = 0; i < 8; i++)
      poe(box(0.35, 0.02, 0.36, i % 2 ? '#b98a5e' : '#a8764a', 0.005), -1.4 + i * 0.4, 0.01, 0.15);
    sacos(-0.95, -0.45, 5, 0, 3);
    sacos(0.95, -0.45, 5, 0, 3);
    sacos(0, 0.75, 6);
    [
      [-1.3, 0],
      [-1.3, 0.18],
    ].forEach(([x, y]) => poe(caixa(0.22), x, y, 0.55));
    const f1 = fumaca(0.75, 0.3, -0.85, '#4c4f58', 6, 0.13);
    const f2 = fumaca(-0.55, 0.3, -0.9, '#6b6e78', 5, 0.1);
    const guarita = boneco('recruta', 0.95, -0.18, Math.PI, OURO, true);
    const s = boneco('veterano', 0, 0.15, Math.PI / 2);
    poe(caixa(0.23, '#6f7b4c'), 0, 0.3, 0.2, s);
    return (u) => {
      s.position.x = mix(-1.35, 1.35, u);
      s.scale.setScalar(Math.min(1, u * 14, (1 - u) * 14) || 0.001);
      s.anda(u * 6, { me: [0.13, 0.36, 0.17], md: [-0.13, 0.36, 0.17], inclina: 0.3, y: -0.04 }, 0.13);
      guarita.pose({
        me: [0.02, 0.4, 0.18],
        md: [-0.06, 0.315, 0.145],
        y: Math.abs(seno(u)) * -0.05,
        cabeca: [seno(u) * 0.5, 0],
      });
      f1(u);
      f2((u + 0.4) % 1);
    };
  },
  recrutas() {
    chao('#c7b98d');
    mato([-1.4, -0.8], [1.4, -0.8, 0.6]);
    const b = poe(new THREE.Group(), 1.2, 0, -0.5);
    poe(cyl(0.016, 0.02, 1.1, '#f2f4f7'), 0, 0.55, 0, b);
    const tremula = bandeira(b, 0.92, 0.42, 0.26);
    const r = [-0.95, -0.4, 0.15, 0.7].map((x) => boneco('recruta', x, -0.2));
    const s = boneco('veterano', -0.1, 0.62, Math.PI);
    return (u) => {
      const k = (1 - Math.cos(u * 4 * TAU)) / 2;
      const salto = Math.abs(seno(u, 2)) * 0.07;
      const p: Pose = {
        me: [mix(0.15, 0.17, k), mix(0.24, 0.66, k), 0.02],
        md: [mix(-0.15, -0.17, k), mix(0.24, 0.66, k), 0.02],
        pe: [mix(0.05, 0.12, k), 0, 0],
        pd: [mix(-0.05, -0.12, k), 0, 0],
        y: -k * 0.012,
      };
      r.forEach((x) => {
        x.pose(p);
        x.position.y = salto;
      });
      s.pose({ md: [-0.17, mix(0.42, 0.62, k), 0.14], me: [0.14, 0.3, -0.03], cabeca: [seno(u) * 0.35, 0] });
      tremula(u);
    };
  },
  ponte() {
    chao('#8fbf6a');
    poe(box(1.3, 0.03, 2.12, '#58b7e0', 0.005), 0.1, 0.005, 0);
    const esp = Array.from({ length: 5 }, (_, i) =>
      poe(box(0.24, 0.006, 0.025, '#d8f1fb', 0.002), -0.3 + (i % 3) * 0.35, 0.026, -0.8 + i * 0.38),
    );
    for (const z of [-0.12, 0.42]) poe(box(1.7, 0.07, 0.06, '#7a5235', 0.01), 0.1, 0.12, z);
    for (const x of [-0.28, 0.48])
      for (const z of [-0.12, 0.42]) poe(cyl(0.035, 0.035, 0.2, '#5f4630', 10), x, 0.05, z);
    const tab = Array.from({ length: 8 }, (_, i) =>
      poe(box(0.19, 0.035, 0.66, i % 2 ? '#c99a62' : '#b98a50', 0.008), -0.63 + i * 0.21, 0.17, 0.15),
    );
    mato([-1.4, -0.75], [1.4, -0.75, 0.65], [1.35, 0.8, 0.45, 'arvore']);
    const s = boneco('veterano', -0.85, 0.15, Math.PI / 2);
    const m = poe(box(0.17, 0.03, 0.6, '#c99a62', 0.008), 0, 0.33, 0.2, s);
    m.rotation.y = Math.PI / 2;
    const aj = boneco('recruta', -1.2, 0.62, Math.PI / 2 + 0.4);
    return (u) => {
      const n = u * 9;
      tab.forEach((t, i) => {
        const k = u > 0.95 ? 1 - (u - 0.95) * 20 : entre(n, i, i + 0.7);
        t.position.y = mix(0.75, 0.17, k);
        t.scale.setScalar(Math.max(0.001, Math.min(1, k * 2)));
      });
      s.position.set(-0.9, 0, 0.15);
      s.pose({
        me: [0.12, 0.38 + seno(u, 8) * 0.03, 0.18],
        md: [-0.12, 0.38 + seno(u, 8) * 0.03, 0.18],
        inclina: 0.15 + seno(u, 8) * 0.1,
      });
      m.position.y = 0.36 + seno(u, 8) * 0.03;
      aj.pose({ md: [-0.2, 0.5 + seno(u, 4) * 0.08, 0.1], me: [0.14, 0.3, 0] });
      esp.forEach((e, i) => (e.position.z = ((-0.8 + i * 0.38 + u * 0.76 + 1.0) % 1.9) - 1.0));
    };
  },
  reconhecimento() {
    chao('#86b564');
    mato([-1.35, -0.7, 0.75], [-0.95, -0.85, 0.6], [1.4, -0.6, 0.7], [1.1, -0.85, 0.55]);
    [
      [-0.55, 0.5, 0.17],
      [-0.25, 0.62, 0.2],
      [0.1, 0.56, 0.18],
      [0.36, 0.66, 0.15],
      [-0.05, 0.72, 0.13],
    ].forEach(([x, z, r], i) => poe(ball(r!, i % 2 ? '#4f9a4a' : '#5fae52'), x, r! * 0.6, z));
    const s = boneco('veterano', -0.1, 0.22, 0.25);
    const bin = poe(new THREE.Group(), 0, 0, 0, s);
    for (const x of [-0.03, 0.03])
      poe(cyl(0.028, 0.022, 0.1, '#2d333d'), x, 0, 0, bin).rotation.x = Math.PI / 2;
    const dr = poe(new THREE.Group());
    poe(box(0.2, 0.06, 0.12, '#e9edf3', 0.03), 0, 0, 0, dr);
    poe(ball(0.035, '#4fa3ff'), 0, -0.03, 0.05, dr);
    const hel = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([x, z]) => {
      viga([0, 0.01, 0], [x! * 0.15, 0.03, z! * 0.11], 0.01, '#5d6878', dr);
      return poe(box(0.15, 0.006, 0.02, '#2d333d', 0.002), x! * 0.15, 0.05, z! * 0.11, dr);
    });
    return (u) => {
      const olha = seno(u) * 0.55;
      s.pose({
        me: [0.045 + olha * 0.08, 0.6, 0.19],
        md: [-0.045 + olha * 0.08, 0.6, 0.19],
        y: -0.05,
        gira: olha * 0.8,
        cabeca: [olha * 0.2, 0],
        pe: [0.09, 0, 0.05],
        pd: [-0.09, 0, -0.06],
      });
      bin.position.set(olha * 0.17, 0.585, 0.18);
      bin.rotation.y = olha;
      dr.position.set(seno(u) * 0.75 + 0.15, 1.15 + seno(u, 2) * 0.06, -0.25 + Math.cos(u * TAU) * 0.2);
      dr.rotation.z = -Math.cos(u * TAU) * 0.18;
      hel.forEach((h) => (h.rotation.y = u * TAU * 12 + 0.5));
    };
  },
  // ── Capitão
  comboio() {
    chao('#c5ad7c');
    poe(box(3.3, 0.02, 0.72, '#6a7382', 0.005), 0, 0.005, 0.1);
    const riscos = Array.from({ length: 8 }, () =>
      poe(box(0.2, 0.004, 0.03, '#f2f4f7', 0.001), 0, 0.02, 0.1),
    );
    const fundo = paisagem(6, 0.95, (i) => {
      const o = new THREE.Group();
      const h = 0.35 + (i % 3) * 0.16;
      poe(
        mesh(new THREE.ConeGeometry(0.4, h, 6), mat(i % 2 ? '#a58a62' : '#947a55', { flatShading: true })),
        0,
        h / 2,
        -0.72,
        o,
      );
      return o;
    });
    const v = [0, 1].map((i) => {
      const x = viatura();
      gira(poe(x.c, -0.25 - i * 1.25 + 0.05, 0, 0.1), Math.PI / 2).scale.setScalar(0.85);
      return x;
    });
    const s = boneco('comandante', 1.0, 0.3, Math.PI / 2);
    const po = fumaca(-0.85, 0.05, 0.4, '#e2d2a8', 5, 0.06);
    return (u) => {
      riscos.forEach((r, i) => {
        r.position.x = ((((i * 0.4 - u * 1.6) % 3.2) + 3.2) % 3.2) - 1.6;
        r.visible = Math.abs(r.position.x) < 1.5;
      });
      fundo.children.forEach((o, i) => {
        const x = ((((i * 0.95 - u * 0.95) % 5.7) + 5.7) % 5.7) - 2.85;
        o.position.x = x;
        o.visible = Math.abs(x) < 1.25;
      });
      v.forEach((x, i) => {
        x.rola(u * TAU * 0.12 * 2);
        x.c.position.y = Math.abs(seno(u, 3, i / 3)) * 0.018;
      });
      s.anda(u * 4, { md: [-0.18, 0.62 + seno(u, 2) * 0.05, 0.04] });
      po(u);
    };
  },
  mapa() {
    chao('#b7a98a');
    poe(barraca(2.4, 1.25, 0.5, '#6f7b4c'), 0, 0, -0.78);
    const mz = poe(mesa(1.35, 0.72, 0.3), 0, 0, 0.05);
    const cores = ['#8fbf6a', '#d8b25e', '#7fb1d8', '#c98a6b'];
    for (let i = 0; i < 14; i++) {
      const l = Math.floor(i / 5);
      poe(
        cyl(0.115, 0.115, 0.025, cores[(i * 3 + l) % 4]!, 6),
        -0.42 + (i % 5) * 0.205 + (l % 2) * 0.1,
        0.335,
        -0.18 + l * 0.18,
        mz,
      );
    }
    const peca = (c: string) => {
      const p = new THREE.Group();
      poe(cyl(0.02, 0.045, 0.1, c), 0, 0.05, 0, p);
      poe(ball(0.032, c), 0, 0.12, 0, p);
      return p;
    };
    const p1 = poe(peca(OURO), 0, 0, 0, mz);
    [
      [-0.3, 0.1],
      [-0.42, -0.1],
    ].forEach(([x, z]) => poe(peca(OURO), x, 0.35, z, mz));
    [
      [0.32, -0.12],
      [0.42, 0.06],
    ].forEach(([x, z]) => poe(peca('#4b7fd0'), x, 0.35, z, mz));
    const s = boneco('comandante', -0.2, 0.66, Math.PI);
    const o1 = boneco('veterano', -0.95, 0.05, Math.PI / 2);
    const o2 = boneco('veterano', 0.95, 0.05, -Math.PI / 2);
    return (u) => {
      const k = entre(u, 0.1, 0.45) - entre(u, 0.6, 0.95);
      const x = mix(-0.22, 0.16, k);
      p1.position.set(x, 0.35 + Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * 0.09, 0.02);
      s.pose({
        md: [-(x + 0.2), 0.47, 0.32],
        me: [0.14, 0.34, 0.14],
        inclina: 0.25,
        cabeca: [-k * 0.4 + 0.2, 0.2],
      });
      o1.pose({
        inclina: 0.12,
        me: [0.1, 0.34, 0.16],
        md: [-0.1, 0.34, 0.16],
        cabeca: [-0.2 + k * 0.2, 0.2 + Math.max(0, seno(u, 2)) * 0.15],
      });
      o2.pose({ me: [0.12, 0.42, 0.1], md: [-0.05, 0.5, 0.14], cabeca: [0.2 - k * 0.2, 0.2] });
    };
  },
  fortificacao() {
    chao('#b5aa8c');
    const bl = (x: number, y: number, c = '#a9b0bb') =>
      poe(box(0.42, 0.24, 0.24, c, 0.02), x, y + 0.12, -0.45);
    for (let i = 0; i < 6; i++) bl(-1.2 + i * 0.44, 0, i % 2 ? '#a9b0bb' : '#9ba3b0');
    for (let i = 0; i < 3; i++) bl(-0.98 + i * 0.44, 0.24, i % 2 ? '#9ba3b0' : '#b3bac4');
    const solto = bl(0, 0, '#c2c8d1');
    const gr = poe(new THREE.Group(), 1.35, 0, -0.75);
    poe(box(0.12, 1.45, 0.12, '#f1bf3b', 0.01), 0, 0.72, 0, gr);
    const lan = poe(new THREE.Group(), 0, 1.42, 0, gr);
    poe(box(1.7, 0.09, 0.09, '#f1bf3b', 0.01), -0.6, 0, 0, lan);
    poe(box(0.2, 0.18, 0.16, '#5d6878', 0.02), 0.26, -0.04, 0, lan);
    const cabo = poe(cyl(0.008, 0.008, 1, '#2d333d', 6));
    const s = boneco('comandante', -0.15, 0.4, Math.PI - 0.3);
    const o = boneco('recruta', 0.8, 0.45, Math.PI);
    sacos(-1.1, 0.6, 3, 0.3);
    return (u) => {
      const desce = entre(u, 0.05, 0.5);
      const some = entre(u, 0.88, 0.99);
      const x = mix(0.75, 0.34, desce);
      const y = mix(0.85, 0.24, desce);
      solto.position.set(x, y + 0.12, -0.45);
      solto.scale.setScalar(Math.max(0.001, Math.min(1, u * 20) - some));
      const topo = 1.4;
      const pega = u < 0.6 ? y + 0.24 : mix(0.48, 1.1, entre(u, 0.6, 0.85));
      cabo.position.set(x, (topo + pega) / 2, -0.45);
      cabo.scale.y = topo - pega;
      lan.rotation.y = -Math.atan2(0.3, 1.35 - x);
      s.pose({
        md: [-0.17, 0.62 - desce * 0.18 + seno(u, 4) * 0.03, 0.12],
        me: [0.17, 0.62 - desce * 0.18 + seno(u, 4) * 0.03, 0.12],
        cabeca: [-0.1, -0.2 + desce * 0.2],
      });
      o.pose({ me: [0.13, 0.35, 0.14], md: [-0.13, 0.35, 0.14], cabeca: [0.3, -0.25 + desce * 0.25] });
    };
  },
  civis() {
    chao('#9cc77f');
    const h = poe(new THREE.Group(), 0.85, 0, -0.3);
    poe(box(0.95, 0.4, 0.42, OURO, 0.16), 0, 0.36, 0, h);
    poe(box(0.3, 0.24, 0.36, '#9fd3ea', 0.1), 0.38, 0.42, 0, h);
    poe(box(0.3, 0.32, 0.02, '#2d333d', 0.01), -0.08, 0.33, 0.21, h);
    poe(box(0.8, 0.1, 0.1, OURO, 0.04), -0.75, 0.46, 0, h);
    const cauda = poe(box(0.26, 0.03, 0.015, '#2d333d', 0.003), -1.12, 0.52, 0.07, h);
    for (const z of [-0.17, 0.17]) poe(box(0.85, 0.03, 0.03, '#5d6878', 0.01), 0, 0.03, z, h);
    for (const x of [-0.25, 0.25])
      for (const z of [-0.17, 0.17]) viga([x, 0.04, z], [x, 0.2, z * 0.8], 0.012, '#5d6878', h);
    poe(cyl(0.025, 0.025, 0.12, ACO), 0, 0.6, 0, h);
    const rotor = poe(new THREE.Group(), 0, 0.67, 0, h);
    for (const a of [0, Math.PI / 2])
      poe(box(1.7, 0.014, 0.07, '#2d333d', 0.004), 0, 0, 0, rotor).rotation.y = a;
    h.rotation.y = -0.12;
    natureza('casa', -1.25, -0.55, 0.85);
    const gente = (
      [
        ['#5f94e0', '#33241c', '#e0ac7e'],
        ['#f0a7a0', '#6b4a2b', '#f0c9a4'],
        ['#f1f3f6', '#20242e', '#8a5a3a'],
        ['#7fc79a', '#8a5f3d', '#c98d5f'],
      ] as const
    ).map(([a, b, p]) => civil(0, 0, a, b, p));
    const s = boneco('comandante', 0.25, 0.72, Math.PI + 0.5);
    return (u) => {
      gente.forEach((p, i) => {
        const k = (u + i / 4) % 1;
        p.c.position.set(mix(-1.15, 0.74, k), 0, mix(0.2, 0.05, k));
        p.c.rotation.y = Math.PI / 2;
        p.c.scale.setScalar(Math.max(0.001, Math.min(1, k * 10, (1 - k) * 10)) * (i === 3 ? 0.75 : 1));
        p.anda(k * 7);
      });
      s.pose({
        md: [-0.2 - seno(u, 3) * 0.06, 0.52, 0.12 + seno(u, 3) * 0.05],
        me: [0.2, 0.42, 0.1],
        cabeca: [-0.3 + seno(u) * 0.3, 0],
      });
      rotor.rotation.y = u * TAU * 8 + 0.95;
      cauda.rotation.z = u * TAU * 9;
    };
  },
  // ── General
  revista() {
    chao('#c9c3b2');
    poe(box(3.1, 0.02, 0.5, '#b5403a', 0.005), 0, 0.006, 0.4);
    const b = [-1.35, 1.35].map((x) => {
      const m = poe(new THREE.Group(), x, 0, -0.7);
      poe(cyl(0.016, 0.02, 1.2, '#f2f4f7'), 0, 0.6, 0, m);
      return bandeira(m, 1.02, x < 0 ? 0.42 : -0.42, 0.26);
    });
    const xs = [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0];
    const fila = xs.map((x) => boneco('veterano', x, -0.2));
    const s = boneco('comandante', 0, 0.42, Math.PI / 2);
    return (u) => {
      const x = mix(-1.35, 1.35, u);
      s.position.x = x;
      s.scale.setScalar(Math.max(0.001, Math.min(1, u * 14, (1 - u) * 14)));
      s.anda(u * 6, { cabeca: [0.7, 0], md: [-0.1, 0.55, 0.1] });
      fila.forEach((f, i) => {
        const k = Math.max(0, 1 - Math.abs(x - xs[i]!) / 0.42);
        const e = entre(k, 0, 0.6);
        f.pose({
          md: misto([-0.13, 0.22, 0.02], [-0.085, 0.63, 0.09], e),
          me: [0.13, 0.22, 0.02],
          cabeca: [Math.max(-0.7, Math.min(0.7, (x - xs[i]!) * 0.9)), 0],
        });
      });
      b.forEach((f) => f(u));
    };
  },
  cerimonia() {
    chao('#bcd09a');
    poe(cyl(0.42, 0.48, 0.1, '#e8e2d4', 32), 0, 0.05, -0.35);
    poe(cyl(0.3, 0.34, 0.08, '#f6f3ea', 32), 0, 0.13, -0.35);
    const m = poe(new THREE.Group(), 0, 0.15, -0.35);
    poe(cyl(0.018, 0.026, 1.46, '#f2f4f7'), 0, 0.73, 0, m);
    poe(ball(0.04, '#f1bf3b'), 0, 1.47, 0, m);
    const band = bandeira(m, 0.5, 0.72, 0.44);
    const s = boneco('comandante', -0.3, 0.42, Math.PI - 0.35);
    const fila = [-1.15, -0.8, 0.75, 1.1].map((x) => boneco('veterano', x, 0.15, x < 0 ? 0.9 : -0.9));
    const puxa = boneco('recruta', 0.14, -0.02, Math.PI);
    natureza('flores', -1.2, -0.7, 0.6);
    natureza('flores', 1.2, -0.7, 0.6);
    return (u) => {
      const k = entre(u, 0.05, 0.7);
      band(u, u > 0.94 ? mix(1.2, 0.45, (u - 0.94) / 0.06) : mix(0.45, 1.2, k));
      const a = seno(u, 5) * 0.08 * (u < 0.7 ? 1 : 0);
      puxa.pose({ me: [0.05, 0.5 + a, 0.16], md: [-0.05, 0.5 - a, 0.16], cabeca: [0, -0.3 * k] });
      s.pose({
        md: misto([-0.13, 0.22, 0.02], [-0.085, 0.63, 0.09], entre(u, 0.05, 0.2) - entre(u, 0.88, 1)),
        me: [0.13, 0.22, 0.02],
        cabeca: [0.1, -0.25 * k],
      });
      fila.forEach((f) =>
        f.pose({
          md: misto([-0.13, 0.22, 0.02], [-0.085, 0.63, 0.09], entre(u, 0.12, 0.27) - entre(u, 0.9, 1)),
          me: [0.13, 0.22, 0.02],
          cabeca: [0, -0.2 * k],
        }),
      );
    };
  },
  exercicio() {
    chao('#b8b27a');
    mato([-1.4, -0.8], [0.0, -0.9, 0.6], [1.45, -0.8]);
    const marcas = Array.from({ length: 10 }, () =>
      poe(box(0.12, 0.004, 0.5, '#a39c66', 0.001), 0, 0.004, -0.2),
    );
    const t = [0, 1, 2].map((i) => {
      const x = tanque();
      gira(poe(x.c, 0.75 - i * 0.95, 0, -0.2 + (i % 2) * -0.12), Math.PI / 2).scale.setScalar(0.85);
      return x;
    });
    const s = boneco('comandante', 0.55, 0.62, Math.PI);
    poe(cyl(0.01, 0.01, 0.26, '#7a5235'), 0, 0.1, 0, s.punho);
    poe(box(0.16, 0.11, 0.008, '#d9493f', 0.002), -0.08, 0.18, 0, s.punho);
    const po = [0, 1, 2].map((i) => fumaca(0.3 - i * 0.95, 0.05, -0.1, '#e2d9b0', 4, 0.05));
    sacos(1.15, 0.7, 3, -0.2);
    return (u) => {
      marcas.forEach((r, i) => {
        r.position.x = ((((i * 0.3 - u * 0.9) % 3) + 3) % 3) - 1.5;
      });
      t.forEach((x, i) => {
        x.c.position.y = Math.abs(seno(u, 4, i / 3)) * 0.012;
        x.c.rotation.z = seno(u, 2, i / 3) * 0.02;
        x.t.rotation.y = (entre(u, 0.1, 0.35) - entre(u, 0.65, 0.9)) * 0.9;
      });
      s.pose({
        md: [-0.17 - seno(u, 2) * 0.05, 0.6 + seno(u, 2) * 0.06, 0.05],
        me: [0.15, 0.3, 0.02],
        cabeca: [seno(u) * 0.3, 0],
      });
      s.punho.rotation.z = seno(u, 2) * 0.6;
      po.forEach((f, i) => f((u * 2 + i / 3) % 1));
    };
  },
  ajuda() {
    chao('#9cc77f');
    natureza('casa', -1.2, -0.6, 0.85);
    natureza('sobrado', 1.2, -0.65, 0.85);
    const q = [0, 1, 2].map((i) => {
      const p = poe(new THREE.Group());
      const cp = poe(
        mesh(
          new THREE.SphereGeometry(0.3, 16, 8, 0, TAU, 0, Math.PI / 2),
          mat(['#e0b030', '#f6f3ea', '#4b7fd0'][i]!, { flatShading: true, side: 2 }),
        ),
        0,
        0.42,
        0,
        p,
      );
      cp.scale.y = 0.75;
      for (let a = 0; a < 4; a++)
        viga(
          [Math.cos((a * TAU) / 4) * 0.29, 0.42, Math.sin((a * TAU) / 4) * 0.29],
          [0, 0.18, 0],
          0.005,
          '#f2ead6',
          p,
        );
      const c = poe(caixa(0.2, '#e8e2d4'), 0, 0, 0, p);
      for (const [w, h] of [
        [0.1, 0.03],
        [0.03, 0.1],
      ])
        poe(box(w!, h!, 0.01, VERDE, 0.002), 0, 0.08, 0.108, c);
      return { p, cp };
    });
    const s = boneco('comandante', -0.55, 0.5, 0.5);
    const g1 = [
      civil(0.65, 0.55, '#5f94e0', '#33241c', '#8a5a3a'),
      civil(0.95, 0.35, '#f0a7a0', '#6b4a2b', '#f0c9a4'),
      civil(1.2, 0.6, '#7fc79a', '#20242e'),
    ];
    return (u) => {
      q.forEach(({ p, cp }, i) => {
        const k = (u + i / 3) % 1;
        const cai = Math.min(1, k / 0.75);
        p.position.set(
          -0.35 + i * 0.42 + seno(k, 1.5) * 0.08 * (1 - cai),
          mix(1.55, 0, cai),
          0.0 + (i % 2) * 0.32,
        );
        p.rotation.z = seno(k, 2) * 0.12 * (1 - cai);
        p.scale.setScalar(Math.max(0.001, Math.min(1, k * 8, (1 - k) * 10)));
        cp.scale.set(1, 0.75 * (1 - entre(k, 0.75, 0.9)) + 0.02, 1);
      });
      s.pose({ md: [-0.17, 0.62 + seno(u, 3) * 0.04, 0.1], me: [0.14, 0.42, 0.14], cabeca: [-0.2, -0.3] });
      g1.forEach((c, i) => {
        c.c.position.y = Math.max(0, seno(u, 4, i / 3)) * 0.06;
        c.c.rotation.y = -1.2 + i * -0.2;
      });
    };
  },
};

const CEU: Record<string, [string, string]> = {
  guarda: ['#27395f', '#7d8fb8'],
  trincheira: ['#8a93a5', '#d8c9ae'],
};
let feito = false;
/** Prepara a cena uma vez e devolve quem desenha o instante `u`. */
export function monta(id: string) {
  if (feito) throw new Error('uma cena por página');
  feito = true;
  renderer.domElement.style.display = 'block';
  const [a, b] = CEU[id] ?? ['#a9d5ee', '#eaf3e2'];
  sky(a, b);
  light([2.2, 4.5, 3.2], 2.6, [0, 0, 0], id === 'guarda' ? 1.3 : 2.3, id === 'guarda' ? 1.1 : 1.7);
  scene.traverse((o) => o instanceof THREE.DirectionalLight && o.shadow.mapSize.set(1536, 1536));
  scene.add(g);
  const anima = CENAS[id]!();
  const alto = ['cerimonia', 'ajuda', 'fortificacao', 'guarda', 'radio'].includes(id);
  look([0.85, 2.05, 4.6], [0, alto ? 0.6 : 0.36, 0], id === 'cerimonia' ? 29 : alto ? 26.5 : 23.5);
  return (u: number) => {
    anima(u);
    renderer.render(scene, cam);
  };
}
