import { ball, beam, box, city, cyl, mat, mesh, put, Scene3D, THREE } from '../../arcade/kit';
import { modelGeometry } from '../../world/models';
import { loadTrooper, Trooper, type Pose, type Rank } from './trooper';

/**
 * As 20 cenas dos serviços militares (doc 49). Cada uma é uma função do tempo: `u` vai de 0 a 1 e a cena
 * volta ao começo sem salto. Uma cena por vez na tela; quem monta tem de desmontar.
 */
type V = [number, number, number];
type Animate = (u: number) => void;
const GOLD = '#e0b030';
const CLOTH = '#7d8a57';
const WOOD = '#a8764a';
const STEEL = '#8d98a8';
/** Saúde em verde: a cruz vermelha é um emblema protegido por lei. */
const GREEN = '#23885c';
const TAU = Math.PI * 2;
const wave = (u: number, n = 1, f = 0) => Math.sin((u * n + f) * TAU);
const ramp = (u: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V, b: V, k: number): V => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

let g = new THREE.Group();
const add = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, parent: THREE.Object3D = g) =>
  put(o, x, y, z, parent);
const face = <T extends THREE.Object3D>(o: T, y: number) => ((o.rotation.y = y), o);
const trooper = (rank: Rank, x: number, z: number, r = 0, tint = GOLD, armed = false) =>
  face(add(new Trooper(rank, tint, armed), x, 0, z), r);

function ground(color = '#94c46c', w = 3.3, d = 2.1) {
  add(box(w, 0.16, d, color, 0.06), 0, -0.08, 0);
  add(box(w - 0.04, 0.24, d - 0.04, '#8f6644', 0.06), 0, -0.24, 0);
}
const nature = (kind: string, x: number, z: number, s = 0.55) => {
  const geo = modelGeometry(kind).clone().translate(-0.5, 0, -0.5);
  add(new THREE.Mesh(geo, city), x, 0, z).scale.setScalar(s);
};
const woods = (...l: [number, number, number?, string?][]) =>
  l.forEach(([x, z, s, k]) => nature(k ?? 'pinheiro', x, z, s));
const crate = (s = 0.2, color = '#b98a50') => {
  const c = new THREE.Group();
  add(box(s, s * 0.8, s, color, 0.01), 0, s * 0.4, 0, c);
  for (const y of [0.1, 0.7]) add(box(s * 1.05, s * 0.1, s * 1.05, '#8a5f3d', 0.005), 0, s * y, 0, c);
  return c;
};
const sandbags = (x: number, z: number, n: number, r = 0, h = 2) => {
  const s = new THREE.Group();
  for (let y = 0; y < h; y++)
    for (let i = 0; i < n - y; i++)
      add(
        box(0.21, 0.1, 0.14, (i + y) % 2 ? '#cdb489' : '#bfa478', 0.045),
        (i - (n - 1 - y) / 2) * 0.2,
        0.05 + y * 0.09,
        0,
        s,
      );
  return face(add(s, x, 0, z), r);
};
const tent = (w = 0.8, h = 0.55, d = 0.75, color = CLOTH) => {
  const f = new THREE.Shape([
    new THREE.Vector2(-w / 2, 0),
    new THREE.Vector2(0, h),
    new THREE.Vector2(w / 2, 0),
  ]);
  const t = new THREE.Group();
  const c = mesh(
    new THREE.ExtrudeGeometry(f, { depth: d, bevelEnabled: false }),
    mat(color, { flatShading: true }),
  );
  add(c, 0, 0, -d / 2, t);
  const door = new THREE.Shape([
    new THREE.Vector2(-w * 0.17, 0),
    new THREE.Vector2(0, h * 0.72),
    new THREE.Vector2(w * 0.17, 0),
  ]);
  add(mesh(new THREE.ShapeGeometry(door), '#3c4330'), 0, 0.002, d / 2 + 0.006, t);
  return t;
};
const wheel = (x: number, z: number, p: THREE.Object3D, r = 0.12) => {
  const w = new THREE.Group();
  add(cyl(r, r, 0.1, '#2a303b', 18), 0, 0, 0, w).rotation.z = Math.PI / 2;
  for (const a of [0, Math.PI / 2]) add(box(0.105, r * 1.1, 0.03, STEEL, 0.005), 0, 0, 0, w).rotation.x = a;
  return add(w, x, r, z, p);
};
function truck(cover = true) {
  const c = new THREE.Group();
  const wheels = [-0.38, 0.1, 0.36].flatMap((z) => [-0.24, 0.24].map((x) => wheel(x, -z, c)));
  add(box(0.46, 0.1, 1.15, '#4b4f43', 0.02), 0, 0.2, 0, c);
  add(box(0.48, 0.34, 0.34, GOLD, 0.05), 0, 0.4, 0.38, c);
  add(box(0.4, 0.14, 0.02, '#9fd3ea', 0.01), 0, 0.47, 0.555, c);
  for (const x of [-0.16, 0.16]) add(ball(0.035, '#fff4c4'), x, 0.3, 0.555, c);
  if (cover) add(box(0.5, 0.42, 0.72, CLOTH, 0.1), 0, 0.46, -0.2, c);
  else add(box(0.5, 0.14, 0.72, WOOD, 0.02), 0, 0.31, -0.2, c);
  return { c, roll: (d: number) => wheels.forEach((r) => (r.rotation.x = d / 0.12)) };
}
function tank() {
  const c = new THREE.Group();
  for (const x of [-0.24, 0.24]) add(box(0.14, 0.2, 0.9, '#2d333d', 0.08), x, 0.1, 0, c);
  add(box(0.42, 0.18, 0.82, GOLD, 0.05), 0, 0.22, 0, c);
  const t = new THREE.Group();
  add(cyl(0.17, 0.21, 0.17, GOLD, 10), 0, 0.08, 0, t);
  add(cyl(0.028, 0.028, 0.55, STEEL, 12), 0, 0.09, 0.42, t).rotation.x = Math.PI / 2;
  add(t, 0, 0.31, -0.06, c);
  return { c, t };
}
/** Bandeira que balança; devolve a função que a move. */
function flag(parent: THREE.Object3D, y: number, w = 0.5, h = 0.3) {
  const geo = new THREE.PlaneGeometry(w, h, 14, 4).translate(w / 2, 0, 0);
  const colors = new Float32Array(geo.getAttribute('position').count * 3);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++)
    new THREE.Color(Math.abs(p.getY(i)) < h * 0.2 ? '#f1bf3b' : '#1f3a68').toArray(colors, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const m = add(
    new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 })),
    0,
    y,
    0,
    parent,
  );
  return (u: number, ny = y) => {
    for (let i = 0; i < p.count; i++) p.setZ(i, wave(u, 2, -p.getX(i) * 1.6) * 0.05 * (p.getX(i) / w) * 1.4);
    p.needsUpdate = true;
    geo.computeVertexNormals();
    m.position.y = ny;
  };
}
const smoke = (x: number, y: number, z: number, color = '#ffffff', n = 5, r = 0.07) => {
  const bs = Array.from({ length: n }, () => {
    const b = add(
      mesh(
        new THREE.SphereGeometry(r, 12, 8),
        new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.6 }),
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
      b.position.set(x + wave(k, 1, i * 0.3) * 0.04, y + k * 0.5, z);
      b.scale.setScalar(Math.sin(k * Math.PI) * (0.6 + k));
    });
};
const table = (w: number, d: number, h: number, color = WOOD) => {
  const m = new THREE.Group();
  add(box(w, 0.04, d, color, 0.01), 0, h, 0, m);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      add(box(0.04, h, 0.04, '#7a5235', 0.005), (x * (w - 0.08)) / 2, h / 2, (z * (d - 0.08)) / 2, m);
  return m;
};
const person = (x: number, z: number, shirt: string, hair: string, skin = '#c98d5f') => {
  const c = new THREE.Group();
  const legs = [-1, 1].map((k) => {
    const j = new THREE.Group();
    add(box(0.07, 0.24, 0.08, '#3d4a63', 0.03), 0, -0.12, 0, j);
    return add(j, k * 0.05, 0.25, 0, c);
  });
  add(box(0.2, 0.24, 0.13, shirt, 0.05), 0, 0.35, 0, c);
  add(ball(0.1, skin), 0, 0.56, 0, c);
  add(ball(0.105, hair), 0, 0.59, -0.02, c);
  add(c, x, 0, z);
  return { c, walk: (f: number) => legs.forEach((p, i) => (p.rotation.x = wave(f, 1, i / 2) * 0.6)) };
};
const backdrop = (n: number, step: number, make: (i: number) => THREE.Object3D) => {
  const w = new THREE.Group();
  for (let i = 0; i < n; i++) add(make(i), (i - (n - 1) / 2) * step, 0, 0, w);
  return add(w);
};

export const SCENES: Record<string, () => Animate> = {
  // ── Soldado
  mantimentos() {
    ground();
    woods([-1.35, -0.75], [1.35, -0.8, 0.6]);
    const { c } = truck(false);
    face(add(c, -0.75, 0, -0.35), Math.PI / 2);
    [-0.3, -0.05].forEach((x) => add(crate(0.2), -0.6 + x, 0.38, -0.35));
    [
      [0.95, 0],
      [1.2, 0],
      [1.08, 0.16],
    ].forEach(([x, y]) => add(crate(0.22), x, y, -0.4));
    const s = trooper('recruta', 0, 0.3);
    const cx = add(crate(0.24), 0, 0, 0, s);
    return (u) => {
      const going = u < 0.5;
      const k = going ? u * 2 : (u - 0.5) * 2;
      s.position.x = going ? mix(-0.55, 0.85, k) : mix(0.85, -0.55, k);
      s.rotation.y = going ? Math.PI / 2 : -Math.PI / 2;
      cx.visible = going;
      cx.position.set(0, 0.3, 0.2);
      s.walk(k * 4, going ? { left: [0.13, 0.36, 0.17], right: [-0.13, 0.36, 0.17], lean: -0.05 } : {});
    };
  },
  manutencao() {
    ground('#c9c3b2');
    const { c } = truck(false);
    face(add(c, -0.1, 0.1, -0.35), Math.PI / 2);
    for (const x of [-0.42, 0.36]) add(box(0.14, 0.12, 0.3, '#5d6878', 0.01), x, 0.06, -0.35);
    const hood = add(box(0.3, 0.02, 0.42, GOLD, 0.01), 0.32, 0.82, -0.35);
    hood.rotation.z = 0.9;
    const s = trooper('recruta', 0.86, 0.02, -Math.PI / 2 - 0.5);
    add(box(0.022, 0.2, 0.014, STEEL, 0.004), 0, 0.09, 0, s.hand);
    add(mesh(new THREE.TorusGeometry(0.035, 0.013, 8, 18, 4.6), STEEL), 0, 0.21, 0, s.hand).rotation.z = 2.2;
    const cx = add(box(0.3, 0.16, 0.18, '#c8483c', 0.02), 1.15, 0.08, 0.35);
    add(box(0.16, 0.03, 0.03, '#2d333d', 0.01), 0, 0.12, 0, cx);
    const r = add(new THREE.Group(), -0.85, 0, 0.45);
    [0, 0.1].forEach((y) => add(cyl(0.15, 0.15, 0.09, '#2a303b'), 0, y + 0.05, 0, r));
    const sparks = Array.from({ length: 6 }, () => add(ball(0.018, '#ffd75e'), 0, 0, 0));
    return (u) => {
      const a = wave(u, 3);
      s.pose({
        right: [-0.06 + a * 0.06, 0.47 + Math.cos(u * 3 * TAU) * 0.04, 0.24],
        left: [0.13, 0.42, 0.22],
        lean: 0.22,
        head: [0.1, 0.15],
      });
      s.hand.rotation.set(0.5, 0, a * 0.7);
      sparks.forEach((f, i) => {
        const k = (u * 3 + i / 6) % 1;
        f.position.set(
          0.6 + wave(i / 6) * k * 0.25,
          0.62 + k * 0.25 - k * k * 0.4,
          -0.12 + Math.cos(i) * k * 0.15,
        );
        f.scale.setScalar(1 - k);
      });
    };
  },
  acampamento() {
    ground();
    woods([-1.4, -0.8], [-1.1, -0.9, 0.7], [1.4, -0.75, 0.65]);
    add(tent(), -0.85, 0, -0.35);
    const fresh = add(tent(0.9, 0.62, 0.8), 0.45, 0, -0.35);
    const s = trooper('recruta', 0.98, 0.42, -Math.PI / 2 - 0.4);
    add(cyl(0.011, 0.011, 0.24, WOOD), 0, 0.06, 0.05, s.hand).rotation.x = Math.PI / 2 - 0.4;
    add(box(0.07, 0.07, 0.12, STEEL, 0.01), 0, 0.12, 0.16, s.hand);
    const stake = add(cyl(0.02, 0.008, 0.22, '#7a5235', 8), 0.72, 0.08, 0.34);
    beam([0.72, 0.17, 0.34], [0.5, 0.56, 0.05], 0.006, '#f2ead6', g);
    const fire = add(new THREE.Group(), -0.35, 0, 0.55);
    for (let i = 0; i < 3; i++)
      add(cyl(0.025, 0.025, 0.3, '#7a5235', 8), 0, 0.04, 0, fire).rotation.set(Math.PI / 2, 0, (i * TAU) / 6);
    const flame = add(
      mesh(new THREE.ConeGeometry(0.07, 0.2, 7), new THREE.MeshBasicMaterial({ color: '#ffa338' })),
      0,
      0.15,
      0,
      fire,
    );
    return (u) => {
      const k = (u * 3) % 1;
      const hit = k < 0.65 ? ramp(k, 0, 0.65) : 1 - ramp(k, 0.65, 0.82);
      s.pose({
        right: mix3([-0.09, 0.26, 0.2], [-0.13, 0.62, 0.06], hit),
        left: [0.12, 0.3, 0.16],
        lean: mix(0.45, 0.05, hit),
        y: -0.03,
        leftFoot: [0.08, 0, 0.09],
        rightFoot: [-0.08, 0, -0.07],
      });
      s.hand.rotation.x = mix(0.5, -1.1, hit);
      stake.position.y = 0.1 - ramp(u, 0, 1) * 0.05;
      fresh.scale.set(1, 1 + wave(u, 3) * 0.015, 1);
      flame.scale.set(1 + wave(u, 5) * 0.15, 1 + wave(u, 4) * 0.2, 1);
    };
  },
  cozinha() {
    ground('#d8c89c');
    add(tent(1.3, 0.85, 0.7, '#c9b98c'), -0.55, 0, -0.6);
    const stove = add(new THREE.Group(), 0.1, 0, 0.25);
    for (let i = 0; i < 6; i++)
      add(ball(0.06, '#7f8794'), Math.cos((i * TAU) / 6) * 0.2, 0.04, Math.sin((i * TAU) / 6) * 0.2, stove);
    add(cyl(0.22, 0.17, 0.24, '#4a5261'), 0, 0.26, 0, stove);
    add(cyl(0.2, 0.2, 0.02, '#d9853b'), 0, 0.38, 0, stove);
    const flame = add(
      mesh(new THREE.ConeGeometry(0.12, 0.16, 8), new THREE.MeshBasicMaterial({ color: '#ffa338' })),
      0,
      0.09,
      0,
      stove,
    );
    const s = trooper('recruta', -0.34, 0.25, Math.PI / 2);
    add(cyl(0.011, 0.011, 0.36, WOOD), 0, -0.06, 0.05, s.hand).rotation.x = -0.3;
    const desk = add(table(0.8, 0.36, 0.28), 1.0, 0, 0.1);
    [-0.25, 0, 0.25].forEach((x) => {
      add(cyl(0.075, 0.05, 0.05, '#f2f4f7'), x, 0.33, 0, desk);
      add(cyl(0.062, 0.062, 0.01, '#d9853b'), x, 0.355, 0, desk);
    });
    const f1 = smoke(0.1, 0.45, 0.25);
    const line = [0, 1].map((i) => trooper('recruta', 0.85 + i * 0.4, 0.62, Math.PI));
    return (u) => {
      s.pose({
        right: [wave(u, 2) * 0.07 - 0.02, 0.47, 0.32 + Math.cos(u * 2 * TAU) * 0.06],
        left: [0.14, 0.33, 0.12],
        lean: 0.12,
        head: [0, 0.25],
      });
      flame.scale.y = 1 + wave(u, 5) * 0.25;
      f1(u);
      line.forEach((b, i) =>
        b.pose({
          y: Math.max(0, wave(u, 2, i / 2)) * -0.012,
          left: [0.09, 0.35, 0.16],
          right: [-0.09, 0.35, 0.16],
          head: [wave(u, 1, i / 3) * 0.4, 0],
        }),
      );
    };
  },
  // ── Cabo
  guarda() {
    ground('#a9b08a');
    const tower = add(new THREE.Group(), -1.0, 0, -0.35);
    for (const x of [-0.2, 0.2])
      for (const z of [-0.2, 0.2]) add(box(0.05, 0.8, 0.05, '#7a5235', 0.005), x, 0.4, z, tower);
    add(box(0.56, 0.05, 0.56, WOOD, 0.01), 0, 0.8, 0, tower);
    add(box(0.52, 0.18, 0.52, '#b98a5e', 0.01), 0, 0.91, 0, tower);
    add(cyl(0.02, 0.45, 0.24, CLOTH, 4), 0, 1.38, 0, tower).rotation.y = Math.PI / 4;
    for (const x of [-0.2, 0.2]) add(box(0.04, 0.3, 0.04, '#7a5235', 0.005), x, 1.12, 0.2, tower);
    const lamp = add(new THREE.Group(), 0, 1.06, 0.2, tower);
    add(cyl(0.07, 0.05, 0.1, STEEL), 0, 0, 0, lamp).rotation.x = Math.PI / 2;
    const cone = add(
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
      lamp,
    );
    cone.rotation.x = -0.95;
    cone.castShadow = false;
    for (const x of [0.05, 1.35]) add(box(0.1, 0.42, 0.1, '#5d6878', 0.01), x, 0.21, -0.45);
    const barrier = add(new THREE.Group(), 0.05, 0.4, -0.36);
    for (let i = 0; i < 6; i++)
      add(box(0.215, 0.06, 0.04, i % 2 ? '#f6f3ea' : '#d9493f', 0.005), 0.1 + i * 0.215, 0, 0, barrier);
    sandbags(-0.3, 0.75, 3);
    const s = trooper('recruta', 0, 0.35, 0, GOLD, true);
    return (u) => {
      const going = u < 0.5;
      const k = going ? u * 2 : u * 2 - 1;
      s.position.x = going ? mix(-0.5, 1.2, k) : mix(1.2, -0.5, k);
      s.rotation.y = going ? Math.PI / 2 : -Math.PI / 2;
      s.walk(k * 5, { left: [0.02, 0.4, 0.18], right: [-0.06, 0.315, 0.145] });
      lamp.rotation.y = wave(u) * 0.7 + 0.3;
    };
  },
  patrulha() {
    ground('#8fbf6a');
    add(box(3.3, 0.02, 0.55, '#c9ab78', 0.005), 0, 0.005, 0.35);
    const back = backdrop(9, 0.62, (i) => {
      const o = new THREE.Group();
      const geo = modelGeometry(i % 3 ? 'pinheiro' : 'arvore')
        .clone()
        .translate(-0.5, 0, -0.5);
      add(new THREE.Mesh(geo, city), 0, 0, i % 2 ? -0.45 : -0.75, o).scale.setScalar(0.55 + (i % 3) * 0.1);
      if (i % 3 === 0) add(box(0.05, 0.42, 0.05, '#f6f3ea', 0.01), 0.3, 0.21, 0, o);
      if (i % 3 === 0) add(box(0.056, 0.1, 0.056, '#d9493f', 0.01), 0.3, 0.36, 0, o);
      return o;
    });
    const s = [0, 1].map((i) => trooper('recruta', 0.45 - i * 0.7, 0.35, Math.PI / 2, GOLD, true));
    return (u) => {
      back.children.forEach((o, i) => {
        const x = (((((i - 4) * 0.62 - u * 1.86 + 2.79) % 5.58) + 5.58) % 5.58) - 2.79;
        o.position.x = x;
        o.visible = Math.abs(x) < 1.42;
      });
      s.forEach((b, i) =>
        b.walk(u * 4 + i * 0.25, {
          left: [0.02, 0.4, 0.18],
          right: [-0.06, 0.315, 0.145],
          head: [wave(u, 1, i / 2) * 0.7, 0],
        }),
      );
    };
  },
  radio() {
    ground('#b9bd98');
    add(tent(1.0, 0.7, 0.7), -0.85, 0, -0.45);
    const desk = add(table(0.75, 0.34, 0.3), 0.15, 0, 0.1);
    const rd = add(box(0.36, 0.2, 0.18, '#4c5a45', 0.02), -0.1, 0.42, 0, desk);
    add(mesh(new THREE.CircleGeometry(0.05, 20), '#e8e2c8'), 0.09, 0.03, 0.093, rd);
    [-0.1, -0.03].forEach((x) =>
      add(cyl(0.018, 0.018, 0.02, '#e0b030'), x, 0.03, 0.095, rd).rotation.set(Math.PI / 2, 0, 0),
    );
    const mast = add(new THREE.Group(), 1.1, 0, -0.35);
    add(cyl(0.025, 0.035, 1.25, STEEL), 0, 0.62, 0, mast);
    [
      [0.35, 0.3],
      [-0.35, 0.3],
      [0, -0.4],
    ].forEach(([x, z]) => beam([0, 0.9, 0], [x!, 0, z!], 0.008, '#e9edf3', mast));
    const dish = add(new THREE.Group(), 0, 1.28, 0, mast);
    add(
      mesh(new THREE.SphereGeometry(0.26, 24, 10, 0, TAU, 0, 0.95), mat('#f2f4f7', { side: 2 })),
      0,
      0,
      0.2,
      dish,
    ).rotation.x = -Math.PI / 2;
    add(cyl(0.01, 0.01, 0.2, STEEL), 0, 0, 0.14, dish).rotation.x = Math.PI / 2;
    const waves = Array.from({ length: 3 }, () => {
      const o = add(
        mesh(
          new THREE.TorusGeometry(0.16, 0.012, 8, 40),
          new THREE.MeshBasicMaterial({ color: '#4fa3ff', transparent: true }),
        ),
        0,
        0,
        0,
        dish,
      );
      o.castShadow = false;
      return o;
    });
    const s = trooper('recruta', 0.12, 0.48, Math.PI);
    add(box(0.03, 0.07, 0.03, '#2d333d', 0.01), 0, 0.02, 0.01, s.hand);
    return (u) => {
      s.pose({
        right: [-0.09, 0.56, 0.12],
        left: [0.1 + wave(u, 2) * 0.03, 0.42, 0.24],
        head: [0.25, 0.08],
        lean: 0.08,
      });
      dish.rotation.y = wave(u) * 0.6 + 0.5;
      waves.forEach((o, i) => {
        const k = (u * 2 + i / 3) % 1;
        o.position.z = 0.25 + k * 0.6;
        o.scale.setScalar(0.5 + k * 1.1);
        (o.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      });
    };
  },
  socorros() {
    ground('#a8c98a');
    const t = add(tent(1.2, 0.8, 0.75, '#f0efe8'), -0.7, 0, -0.5);
    for (const [w, h] of [
      [0.2, 0.06],
      [0.06, 0.2],
    ])
      add(box(w!, h!, 0.012, GREEN, 0.004), 0.6, 0.98, 0, t);
    add(cyl(0.012, 0.012, 1.1, STEEL), 0.6, 0.55, -0.01, t);
    const stretcher = add(new THREE.Group(), 0.35, 0, 0.12);
    add(box(1.0, 0.03, 0.34, '#f2ead6', 0.01), 0, 0.2, 0, stretcher);
    for (const z of [-0.18, 0.18])
      add(cyl(0.014, 0.014, 1.25, '#7a5235'), 0, 0.2, z, stretcher).rotation.z = Math.PI / 2;
    for (const x of [-0.4, 0.4])
      for (const z of [-0.15, 0.15]) add(box(0.03, 0.2, 0.03, '#7a5235', 0.005), x, 0.1, z, stretcher);
    const p = new Trooper('recruta', '#6f9ad8');
    add(p, 0.38, 0.27, 0, stretcher).rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    const band = add(
      mesh(new THREE.TorusGeometry(0.042, 0.016, 8, 20), '#ffffff'),
      0.12,
      0.31,
      0.09,
      stretcher,
    );
    band.rotation.y = Math.PI / 2;
    const s = trooper('recruta', 0.45, 0.55, Math.PI);
    const roll2 = add(cyl(0.035, 0.035, 0.06, '#ffffff'), 0, 0.01, 0.02, s.hand);
    roll2.rotation.z = Math.PI / 2;
    const bag = add(box(0.26, 0.18, 0.14, GREEN, 0.03), 1.05, 0.09, 0.55);
    for (const [w, h] of [
      [0.1, 0.03],
      [0.03, 0.1],
    ])
      add(box(w!, h!, 0.01, '#ffffff', 0.003), 0, 0, 0.073, bag);
    return (u) => {
      const a = u * 3 * TAU;
      s.pose({
        right: [-0.02 + Math.cos(a) * 0.07, 0.34 + Math.sin(a) * 0.07, 0.3],
        left: [0.12, 0.33, 0.26],
        y: -0.1,
        lean: 0.35,
        leftFoot: [0.08, 0, 0.12],
        rightFoot: [-0.08, 0, -0.12],
        head: [0, 0.2],
      });
      roll2.rotation.x = -a;
      band.scale.set(1, 1, 0.6 + ramp(u, 0, 0.9) * 1.4);
      p.pose({ left: [0.13, 0.25, 0.04], right: [-0.13, 0.25, 0.04], head: [wave(u) * 0.3, 0] });
    };
  },
  // ── Sargento
  trincheira() {
    ground('#a58a62');
    add(box(3.3, 0.3, 0.55, '#8d7350', 0.05), 0, 0.1, -0.75);
    for (let i = 0; i < 8; i++)
      add(box(0.35, 0.02, 0.36, i % 2 ? '#b98a5e' : '#a8764a', 0.005), -1.4 + i * 0.4, 0.01, 0.15);
    sandbags(-0.95, -0.45, 5, 0, 3);
    sandbags(0.95, -0.45, 5, 0, 3);
    sandbags(0, 0.75, 6);
    [
      [-1.3, 0],
      [-1.3, 0.18],
    ].forEach(([x, y]) => add(crate(0.22), x, y, 0.55));
    const f1 = smoke(0.75, 0.3, -0.85, '#4c4f58', 6, 0.13);
    const f2 = smoke(-0.55, 0.3, -0.9, '#6b6e78', 5, 0.1);
    const lookout = trooper('recruta', 0.95, -0.18, Math.PI, GOLD, true);
    const s = trooper('veterano', 0, 0.15, Math.PI / 2);
    add(crate(0.23, '#6f7b4c'), 0, 0.3, 0.2, s);
    return (u) => {
      s.position.x = mix(-1.35, 1.35, u);
      s.scale.setScalar(Math.min(1, u * 14, (1 - u) * 14) || 0.001);
      s.walk(u * 6, { left: [0.13, 0.36, 0.17], right: [-0.13, 0.36, 0.17], lean: 0.3, y: -0.04 }, 0.13);
      lookout.pose({
        left: [0.02, 0.4, 0.18],
        right: [-0.06, 0.315, 0.145],
        y: Math.abs(wave(u)) * -0.05,
        head: [wave(u) * 0.5, 0],
      });
      f1(u);
      f2((u + 0.4) % 1);
    };
  },
  recrutas() {
    ground('#c7b98d');
    woods([-1.4, -0.8], [1.4, -0.8, 0.6]);
    const b = add(new THREE.Group(), 1.2, 0, -0.5);
    add(cyl(0.016, 0.02, 1.1, '#f2f4f7'), 0, 0.55, 0, b);
    const wind = flag(b, 0.92, 0.42, 0.26);
    const r = [-0.95, -0.4, 0.15, 0.7].map((x) => trooper('recruta', x, -0.2));
    const s = trooper('veterano', -0.1, 0.62, Math.PI);
    return (u) => {
      const k = (1 - Math.cos(u * 4 * TAU)) / 2;
      const hop = Math.abs(wave(u, 2)) * 0.07;
      const p: Pose = {
        left: [mix(0.15, 0.17, k), mix(0.24, 0.66, k), 0.02],
        right: [mix(-0.15, -0.17, k), mix(0.24, 0.66, k), 0.02],
        leftFoot: [mix(0.05, 0.12, k), 0, 0],
        rightFoot: [mix(-0.05, -0.12, k), 0, 0],
        y: -k * 0.012,
      };
      r.forEach((x) => {
        x.pose(p);
        x.position.y = hop;
      });
      s.pose({
        right: [-0.17, mix(0.42, 0.62, k), 0.14],
        left: [0.14, 0.3, -0.03],
        head: [wave(u) * 0.35, 0],
      });
      wind(u);
    };
  },
  ponte() {
    ground('#8fbf6a');
    add(box(1.3, 0.03, 2.12, '#58b7e0', 0.005), 0.1, 0.005, 0);
    const ripples = Array.from({ length: 5 }, (_, i) =>
      add(box(0.24, 0.006, 0.025, '#d8f1fb', 0.002), -0.3 + (i % 3) * 0.35, 0.026, -0.8 + i * 0.38),
    );
    for (const z of [-0.12, 0.42]) add(box(1.7, 0.07, 0.06, '#7a5235', 0.01), 0.1, 0.12, z);
    for (const x of [-0.28, 0.48])
      for (const z of [-0.12, 0.42]) add(cyl(0.035, 0.035, 0.2, '#5f4630', 10), x, 0.05, z);
    const planks = Array.from({ length: 8 }, (_, i) =>
      add(box(0.19, 0.035, 0.66, i % 2 ? '#c99a62' : '#b98a50', 0.008), -0.63 + i * 0.21, 0.17, 0.15),
    );
    woods([-1.4, -0.75], [1.4, -0.75, 0.65], [1.35, 0.8, 0.45, 'arvore']);
    const s = trooper('veterano', -0.85, 0.15, Math.PI / 2);
    const m = add(box(0.17, 0.03, 0.6, '#c99a62', 0.008), 0, 0.33, 0.2, s);
    m.rotation.y = Math.PI / 2;
    const helper = trooper('recruta', -1.2, 0.62, Math.PI / 2 + 0.4);
    return (u) => {
      const n = u * 9;
      planks.forEach((t, i) => {
        const k = u > 0.95 ? 1 - (u - 0.95) * 20 : ramp(n, i, i + 0.7);
        t.position.y = mix(0.75, 0.17, k);
        t.scale.setScalar(Math.max(0.001, Math.min(1, k * 2)));
      });
      s.position.set(-0.9, 0, 0.15);
      s.pose({
        left: [0.12, 0.38 + wave(u, 8) * 0.03, 0.18],
        right: [-0.12, 0.38 + wave(u, 8) * 0.03, 0.18],
        lean: 0.15 + wave(u, 8) * 0.1,
      });
      m.position.y = 0.36 + wave(u, 8) * 0.03;
      helper.pose({ right: [-0.2, 0.5 + wave(u, 4) * 0.08, 0.1], left: [0.14, 0.3, 0] });
      ripples.forEach((e, i) => (e.position.z = ((-0.8 + i * 0.38 + u * 0.76 + 1.0) % 1.9) - 1.0));
    };
  },
  reconhecimento() {
    ground('#86b564');
    woods([-1.35, -0.7, 0.75], [-0.95, -0.85, 0.6], [1.4, -0.6, 0.7], [1.1, -0.85, 0.55]);
    [
      [-0.55, 0.5, 0.17],
      [-0.25, 0.62, 0.2],
      [0.1, 0.56, 0.18],
      [0.36, 0.66, 0.15],
      [-0.05, 0.72, 0.13],
    ].forEach(([x, z, r], i) => add(ball(r!, i % 2 ? '#4f9a4a' : '#5fae52'), x, r! * 0.6, z));
    const s = trooper('veterano', -0.1, 0.22, 0.25);
    const glasses = add(new THREE.Group(), 0, 0, 0, s);
    for (const x of [-0.03, 0.03])
      add(cyl(0.028, 0.022, 0.1, '#2d333d'), x, 0, 0, glasses).rotation.x = Math.PI / 2;
    const drone = add(new THREE.Group());
    add(box(0.2, 0.06, 0.12, '#e9edf3', 0.03), 0, 0, 0, drone);
    add(ball(0.035, '#4fa3ff'), 0, -0.03, 0.05, drone);
    const props = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([x, z]) => {
      beam([0, 0.01, 0], [x! * 0.15, 0.03, z! * 0.11], 0.01, '#5d6878', drone);
      return add(box(0.15, 0.006, 0.02, '#2d333d', 0.002), x! * 0.15, 0.05, z! * 0.11, drone);
    });
    return (u) => {
      const look2 = wave(u) * 0.55;
      s.pose({
        left: [0.045 + look2 * 0.08, 0.6, 0.19],
        right: [-0.045 + look2 * 0.08, 0.6, 0.19],
        y: -0.05,
        face: look2 * 0.8,
        head: [look2 * 0.2, 0],
        leftFoot: [0.09, 0, 0.05],
        rightFoot: [-0.09, 0, -0.06],
      });
      glasses.position.set(look2 * 0.17, 0.585, 0.18);
      glasses.rotation.y = look2;
      drone.position.set(wave(u) * 0.75 + 0.15, 1.15 + wave(u, 2) * 0.06, -0.25 + Math.cos(u * TAU) * 0.2);
      drone.rotation.z = -Math.cos(u * TAU) * 0.18;
      props.forEach((h) => (h.rotation.y = u * TAU * 12 + 0.5));
    };
  },
  // ── Capitão
  resgate() {
    ground('#c5ad7c');
    add(box(3.3, 0.02, 0.72, '#6a7382', 0.005), 0, 0.005, 0.1);
    const lines = Array.from({ length: 8 }, () => add(box(0.2, 0.004, 0.03, '#f2f4f7', 0.001), 0, 0.02, 0.1));
    const back = backdrop(6, 0.95, (i) => {
      const o = new THREE.Group();
      const h = 0.35 + (i % 3) * 0.16;
      add(
        mesh(new THREE.ConeGeometry(0.4, h, 6), mat(i % 2 ? '#a58a62' : '#947a55', { flatShading: true })),
        0,
        h / 2,
        -0.72,
        o,
      );
      return o;
    });
    const v = [0, 1].map((i) => {
      const x = truck();
      face(add(x.c, -0.25 - i * 1.25 + 0.05, 0, 0.1), Math.PI / 2).scale.setScalar(0.85);
      return x;
    });
    const s = trooper('comandante', 1.0, 0.3, Math.PI / 2);
    const dust = smoke(-0.85, 0.05, 0.4, '#e2d2a8', 5, 0.06);
    return (u) => {
      lines.forEach((r, i) => {
        r.position.x = ((((i * 0.4 - u * 1.6) % 3.2) + 3.2) % 3.2) - 1.6;
        r.visible = Math.abs(r.position.x) < 1.5;
      });
      back.children.forEach((o, i) => {
        const x = ((((i * 0.95 - u * 0.95) % 5.7) + 5.7) % 5.7) - 2.85;
        o.position.x = x;
        o.visible = Math.abs(x) < 1.25;
      });
      v.forEach((x, i) => {
        x.roll(u * TAU * 0.12 * 2);
        x.c.position.y = Math.abs(wave(u, 3, i / 3)) * 0.018;
      });
      s.walk(u * 4, { right: [-0.18, 0.62 + wave(u, 2) * 0.05, 0.04] });
      dust(u);
    };
  },
  mapa() {
    ground('#b7a98a');
    add(tent(2.4, 1.25, 0.5, '#6f7b4c'), 0, 0, -0.78);
    const desk = add(table(1.35, 0.72, 0.3), 0, 0, 0.05);
    const colors = ['#8fbf6a', '#d8b25e', '#7fb1d8', '#c98a6b'];
    for (let i = 0; i < 14; i++) {
      const l = Math.floor(i / 5);
      add(
        cyl(0.115, 0.115, 0.025, colors[(i * 3 + l) % 4]!, 6),
        -0.42 + (i % 5) * 0.205 + (l % 2) * 0.1,
        0.335,
        -0.18 + l * 0.18,
        desk,
      );
    }
    const pawn = (c: string) => {
      const p = new THREE.Group();
      add(cyl(0.02, 0.045, 0.1, c), 0, 0.05, 0, p);
      add(ball(0.032, c), 0, 0.12, 0, p);
      return p;
    };
    const p1 = add(pawn(GOLD), 0, 0, 0, desk);
    [
      [-0.3, 0.1],
      [-0.42, -0.1],
    ].forEach(([x, z]) => add(pawn(GOLD), x, 0.35, z, desk));
    [
      [0.32, -0.12],
      [0.42, 0.06],
    ].forEach(([x, z]) => add(pawn('#4b7fd0'), x, 0.35, z, desk));
    const s = trooper('comandante', -0.2, 0.66, Math.PI);
    const o1 = trooper('veterano', -0.95, 0.05, Math.PI / 2);
    const o2 = trooper('veterano', 0.95, 0.05, -Math.PI / 2);
    return (u) => {
      const k = ramp(u, 0.1, 0.45) - ramp(u, 0.6, 0.95);
      const x = mix(-0.22, 0.16, k);
      p1.position.set(x, 0.35 + Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * 0.09, 0.02);
      s.pose({
        right: [-(x + 0.2), 0.47, 0.32],
        left: [0.14, 0.34, 0.14],
        lean: 0.25,
        head: [-k * 0.4 + 0.2, 0.2],
      });
      o1.pose({
        lean: 0.12,
        left: [0.1, 0.34, 0.16],
        right: [-0.1, 0.34, 0.16],
        head: [-0.2 + k * 0.2, 0.2 + Math.max(0, wave(u, 2)) * 0.15],
      });
      o2.pose({ left: [0.12, 0.42, 0.1], right: [-0.05, 0.5, 0.14], head: [0.2 - k * 0.2, 0.2] });
    };
  },
  fortificacao() {
    ground('#b5aa8c');
    const bl = (x: number, y: number, c = '#a9b0bb') =>
      add(box(0.42, 0.24, 0.24, c, 0.02), x, y + 0.12, -0.45);
    for (let i = 0; i < 6; i++) bl(-1.2 + i * 0.44, 0, i % 2 ? '#a9b0bb' : '#9ba3b0');
    for (let i = 0; i < 3; i++) bl(-0.98 + i * 0.44, 0.24, i % 2 ? '#9ba3b0' : '#b3bac4');
    const block = bl(0, 0, '#c2c8d1');
    const crane = add(new THREE.Group(), 1.35, 0, -0.75);
    add(box(0.12, 1.45, 0.12, '#f1bf3b', 0.01), 0, 0.72, 0, crane);
    const arm = add(new THREE.Group(), 0, 1.42, 0, crane);
    add(box(1.7, 0.09, 0.09, '#f1bf3b', 0.01), -0.6, 0, 0, arm);
    add(box(0.2, 0.18, 0.16, '#5d6878', 0.02), 0.26, -0.04, 0, arm);
    const cable = add(cyl(0.008, 0.008, 1, '#2d333d', 6));
    const s = trooper('comandante', -0.15, 0.4, Math.PI - 0.3);
    const o = trooper('recruta', 0.8, 0.45, Math.PI);
    sandbags(-1.1, 0.6, 3, 0.3);
    return (u) => {
      const down = ramp(u, 0.05, 0.5);
      const gone = ramp(u, 0.88, 0.99);
      const x = mix(0.75, 0.34, down);
      const y = mix(0.85, 0.24, down);
      block.position.set(x, y + 0.12, -0.45);
      block.scale.setScalar(Math.max(0.001, Math.min(1, u * 20) - gone));
      const top = 1.4;
      const hold = u < 0.6 ? y + 0.24 : mix(0.48, 1.1, ramp(u, 0.6, 0.85));
      cable.position.set(x, (top + hold) / 2, -0.45);
      cable.scale.y = top - hold;
      arm.rotation.y = -Math.atan2(0.3, 1.35 - x);
      s.pose({
        right: [-0.17, 0.62 - down * 0.18 + wave(u, 4) * 0.03, 0.12],
        left: [0.17, 0.62 - down * 0.18 + wave(u, 4) * 0.03, 0.12],
        head: [-0.1, -0.2 + down * 0.2],
      });
      o.pose({ left: [0.13, 0.35, 0.14], right: [-0.13, 0.35, 0.14], head: [0.3, -0.25 + down * 0.25] });
    };
  },
  civis() {
    ground('#9cc77f');
    const h = add(new THREE.Group(), 0.85, 0, -0.3);
    add(box(0.95, 0.4, 0.42, GOLD, 0.16), 0, 0.36, 0, h);
    add(box(0.3, 0.24, 0.36, '#9fd3ea', 0.1), 0.38, 0.42, 0, h);
    add(box(0.3, 0.32, 0.02, '#2d333d', 0.01), -0.08, 0.33, 0.21, h);
    add(box(0.8, 0.1, 0.1, GOLD, 0.04), -0.75, 0.46, 0, h);
    const tail = add(box(0.26, 0.03, 0.015, '#2d333d', 0.003), -1.12, 0.52, 0.07, h);
    for (const z of [-0.17, 0.17]) add(box(0.85, 0.03, 0.03, '#5d6878', 0.01), 0, 0.03, z, h);
    for (const x of [-0.25, 0.25])
      for (const z of [-0.17, 0.17]) beam([x, 0.04, z], [x, 0.2, z * 0.8], 0.012, '#5d6878', h);
    add(cyl(0.025, 0.025, 0.12, STEEL), 0, 0.6, 0, h);
    const rotor = add(new THREE.Group(), 0, 0.67, 0, h);
    for (const a of [0, Math.PI / 2])
      add(box(1.7, 0.014, 0.07, '#2d333d', 0.004), 0, 0, 0, rotor).rotation.y = a;
    h.rotation.y = -0.12;
    nature('casa', -1.25, -0.55, 0.85);
    const crowd = (
      [
        ['#5f94e0', '#33241c', '#e0ac7e'],
        ['#f0a7a0', '#6b4a2b', '#f0c9a4'],
        ['#f1f3f6', '#20242e', '#8a5a3a'],
        ['#7fc79a', '#8a5f3d', '#c98d5f'],
      ] as const
    ).map(([a, b, p]) => person(0, 0, a, b, p));
    const s = trooper('comandante', 0.25, 0.72, Math.PI + 0.5);
    return (u) => {
      crowd.forEach((p, i) => {
        const k = (u + i / 4) % 1;
        p.c.position.set(mix(-1.15, 0.74, k), 0, mix(0.2, 0.05, k));
        p.c.rotation.y = Math.PI / 2;
        p.c.scale.setScalar(Math.max(0.001, Math.min(1, k * 10, (1 - k) * 10)) * (i === 3 ? 0.75 : 1));
        p.walk(k * 7);
      });
      s.pose({
        right: [-0.2 - wave(u, 3) * 0.06, 0.52, 0.12 + wave(u, 3) * 0.05],
        left: [0.2, 0.42, 0.1],
        head: [-0.3 + wave(u) * 0.3, 0],
      });
      rotor.rotation.y = u * TAU * 8 + 0.95;
      tail.rotation.z = u * TAU * 9;
    };
  },
  // ── General
  revista() {
    ground('#c9c3b2');
    add(box(3.1, 0.02, 0.5, '#b5403a', 0.005), 0, 0.006, 0.4);
    const b = [-1.35, 1.35].map((x) => {
      const m = add(new THREE.Group(), x, 0, -0.7);
      add(cyl(0.016, 0.02, 1.2, '#f2f4f7'), 0, 0.6, 0, m);
      return flag(m, 1.02, x < 0 ? 0.42 : -0.42, 0.26);
    });
    const xs = [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0];
    const line = xs.map((x) => trooper('veterano', x, -0.2));
    const s = trooper('comandante', 0, 0.42, Math.PI / 2);
    return (u) => {
      const x = mix(-1.35, 1.35, u);
      s.position.x = x;
      s.scale.setScalar(Math.max(0.001, Math.min(1, u * 14, (1 - u) * 14)));
      s.walk(u * 6, { head: [0.7, 0], right: [-0.1, 0.55, 0.1] });
      line.forEach((f, i) => {
        const k = Math.max(0, 1 - Math.abs(x - xs[i]!) / 0.42);
        const e = ramp(k, 0, 0.6);
        f.pose({
          right: mix3([-0.13, 0.22, 0.02], [-0.085, 0.63, 0.09], e),
          left: [0.13, 0.22, 0.02],
          head: [Math.max(-0.7, Math.min(0.7, (x - xs[i]!) * 0.9)), 0],
        });
      });
      b.forEach((f) => f(u));
    };
  },
  cerimonia() {
    ground('#bcd09a');
    add(cyl(0.42, 0.48, 0.1, '#e8e2d4', 32), 0, 0.05, -0.35);
    add(cyl(0.3, 0.34, 0.08, '#f6f3ea', 32), 0, 0.13, -0.35);
    const m = add(new THREE.Group(), 0, 0.15, -0.35);
    add(cyl(0.018, 0.026, 1.46, '#f2f4f7'), 0, 0.73, 0, m);
    add(ball(0.04, '#f1bf3b'), 0, 1.47, 0, m);
    const raise = flag(m, 0.5, 0.72, 0.44);
    const s = trooper('comandante', -0.3, 0.42, Math.PI - 0.35);
    const line = [-1.15, -0.8, 0.75, 1.1].map((x) => trooper('veterano', x, 0.15, x < 0 ? 0.9 : -0.9));
    const puller = trooper('recruta', 0.14, -0.02, Math.PI);
    nature('flores', -1.2, -0.7, 0.6);
    nature('flores', 1.2, -0.7, 0.6);
    return (u) => {
      const k = ramp(u, 0.05, 0.7);
      raise(u, u > 0.94 ? mix(1.2, 0.45, (u - 0.94) / 0.06) : mix(0.45, 1.2, k));
      const a = wave(u, 5) * 0.08 * (u < 0.7 ? 1 : 0);
      puller.pose({ left: [0.05, 0.5 + a, 0.16], right: [-0.05, 0.5 - a, 0.16], head: [0, -0.3 * k] });
      s.pose({
        right: mix3([-0.13, 0.22, 0.02], [-0.085, 0.63, 0.09], ramp(u, 0.05, 0.2) - ramp(u, 0.88, 1)),
        left: [0.13, 0.22, 0.02],
        head: [0.1, -0.25 * k],
      });
      line.forEach((f) =>
        f.pose({
          right: mix3([-0.13, 0.22, 0.02], [-0.085, 0.63, 0.09], ramp(u, 0.12, 0.27) - ramp(u, 0.9, 1)),
          left: [0.13, 0.22, 0.02],
          head: [0, -0.2 * k],
        }),
      );
    };
  },
  exercicio() {
    ground('#b8b27a');
    woods([-1.4, -0.8], [0.0, -0.9, 0.6], [1.45, -0.8]);
    const marks = Array.from({ length: 10 }, () =>
      add(box(0.12, 0.004, 0.5, '#a39c66', 0.001), 0, 0.004, -0.2),
    );
    const t = [0, 1, 2].map((i) => {
      const x = tank();
      face(add(x.c, 0.75 - i * 0.95, 0, -0.2 + (i % 2) * -0.12), Math.PI / 2).scale.setScalar(0.85);
      return x;
    });
    const s = trooper('comandante', 0.55, 0.62, Math.PI);
    add(cyl(0.01, 0.01, 0.26, '#7a5235'), 0, 0.1, 0, s.hand);
    add(box(0.16, 0.11, 0.008, '#d9493f', 0.002), -0.08, 0.18, 0, s.hand);
    const dust = [0, 1, 2].map((i) => smoke(0.3 - i * 0.95, 0.05, -0.1, '#e2d9b0', 4, 0.05));
    sandbags(1.15, 0.7, 3, -0.2);
    return (u) => {
      marks.forEach((r, i) => {
        r.position.x = ((((i * 0.3 - u * 0.9) % 3) + 3) % 3) - 1.5;
      });
      t.forEach((x, i) => {
        x.c.position.y = Math.abs(wave(u, 4, i / 3)) * 0.012;
        x.c.rotation.z = wave(u, 2, i / 3) * 0.02;
        x.t.rotation.y = (ramp(u, 0.1, 0.35) - ramp(u, 0.65, 0.9)) * 0.9;
      });
      s.pose({
        right: [-0.17 - wave(u, 2) * 0.05, 0.6 + wave(u, 2) * 0.06, 0.05],
        left: [0.15, 0.3, 0.02],
        head: [wave(u) * 0.3, 0],
      });
      s.hand.rotation.z = wave(u, 2) * 0.6;
      dust.forEach((f, i) => f((u * 2 + i / 3) % 1));
    };
  },
  ajuda() {
    ground('#9cc77f');
    nature('casa', -1.2, -0.6, 0.85);
    nature('sobrado', 1.2, -0.65, 0.85);
    const q = [0, 1, 2].map((i) => {
      const p = add(new THREE.Group());
      const canopy = add(
        mesh(
          new THREE.SphereGeometry(0.3, 16, 8, 0, TAU, 0, Math.PI / 2),
          mat(['#e0b030', '#f6f3ea', '#4b7fd0'][i]!, { flatShading: true, side: 2 }),
        ),
        0,
        0.42,
        0,
        p,
      );
      canopy.scale.y = 0.75;
      for (let a = 0; a < 4; a++)
        beam(
          [Math.cos((a * TAU) / 4) * 0.29, 0.42, Math.sin((a * TAU) / 4) * 0.29],
          [0, 0.18, 0],
          0.005,
          '#f2ead6',
          p,
        );
      const c = add(crate(0.2, '#e8e2d4'), 0, 0, 0, p);
      for (const [w, h] of [
        [0.1, 0.03],
        [0.03, 0.1],
      ])
        add(box(w!, h!, 0.01, GREEN, 0.002), 0, 0.08, 0.108, c);
      return { p, canopy };
    });
    const s = trooper('comandante', -0.55, 0.5, 0.5);
    const g1 = [
      person(0.65, 0.55, '#5f94e0', '#33241c', '#8a5a3a'),
      person(0.95, 0.35, '#f0a7a0', '#6b4a2b', '#f0c9a4'),
      person(1.2, 0.6, '#7fc79a', '#20242e'),
    ];
    return (u) => {
      q.forEach(({ p, canopy }, i) => {
        const k = (u + i / 3) % 1;
        const fall = Math.min(1, k / 0.75);
        p.position.set(
          -0.35 + i * 0.42 + wave(k, 1.5) * 0.08 * (1 - fall),
          mix(1.55, 0, fall),
          0.0 + (i % 2) * 0.32,
        );
        p.rotation.z = wave(k, 2) * 0.12 * (1 - fall);
        p.scale.setScalar(Math.max(0.001, Math.min(1, k * 8, (1 - k) * 10)));
        canopy.scale.set(1, 0.75 * (1 - ramp(k, 0.75, 0.9)) + 0.02, 1);
      });
      s.pose({ right: [-0.17, 0.62 + wave(u, 3) * 0.04, 0.1], left: [0.14, 0.42, 0.14], head: [-0.2, -0.3] });
      g1.forEach((c, i) => {
        c.c.position.y = Math.max(0, wave(u, 4, i / 3)) * 0.06;
        c.c.rotation.y = -1.2 + i * -0.2;
      });
    };
  },
};

const SKY: Record<string, [string, string]> = {
  guarda: ['#27395f', '#7d8fb8'],
  trincheira: ['#8a93a5', '#d8c9ae'],
};
/** Segundos de uma volta da cena. */
const LOOP = 7;

/** Monta a cena de um serviço. `boost` acelera por um instante, quando a pessoa acerta a ajuda. */
export async function mountService(host: HTMLElement, id: string, cancelled = () => false) {
  await loadTrooper();
  // Fechou antes de o modelo chegar: não abre uma cena 3D à toa.
  if (cancelled()) return null;
  const night = id === 'guarda';
  const stage = new Scene3D(host, {
    sky: SKY[id] ?? ['#a9d5ee', '#eaf3e2'],
    shadow: 2.6,
    amb: night ? 1.1 : 1.7,
  });
  stage.sun.intensity = night ? 1.3 : 2.3;
  stage.light([2.2, 4.5, 3.2]);
  g = new THREE.Group();
  stage.scene.add(g);
  const animate = SCENES[id]!();
  const tall = ['cerimonia', 'ajuda', 'fortificacao', 'guarda', 'radio'].includes(id);
  stage.look([0.85, 2.05, 4.6], [0, tall ? 0.6 : 0.36, 0], id === 'cerimonia' ? 29 : tall ? 26.5 : 23.5);
  let u = 0;
  let fast = 0;
  return {
    play() {
      stage.run((dt) => {
        fast = Math.max(0, fast - dt);
        u = (u + (dt / 1000 / LOOP) * (fast ? 2.5 : 1)) % 1;
        animate(u);
      });
    },
    /** Um instante parado, para fotos. */
    draw(at: number) {
      animate(at);
      stage.render();
    },
    boost: () => (fast = 900),
    resize: stage.resize,
    dispose: () => stage.dispose(),
  };
}
export type ServiceStage = NonNullable<Awaited<ReturnType<typeof mountService>>>;
