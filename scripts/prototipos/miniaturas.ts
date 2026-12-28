// Miniaturas da aba Jogos (doc 42, seção 7): um objeto grande por jogo, legível em 60 px.
import * as THREE from 'three';
import { modelGeometry } from '../../apps/web/src/world/models';
import { coletor, onibusNovo, taxi } from '../../apps/web/src/world/service-models';
import {
  ball,
  box,
  cam,
  caminhao3d,
  cap,
  city,
  cyl,
  light,
  look,
  mat,
  mesh,
  person,
  placa,
  put,
  renderer,
  scene,
  simbolo,
  sky,
  tex,
  viga,
  type P,
} from './kit';

const GOLD = '#e6b93f';
const PAPER = '#fbfaf6';
const NAVY = '#24365e';
const GREEN = '#34a36a';
const RED = '#d94a43';
const BLUE = '#4a78c4';
const g = new THREE.Group();
const add = <T extends P>(o: T, x = 0, y = 0, z = 0, parent: P = g) => put(o, x, y, z, parent);
const turn = <T extends P>(o: T, x = 0, y = 0, z = 0) => (o.rotation.set(x, y, z), o);
const shape = (pts: number[][], d: number, c: string, bevel = 0.02) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const e = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
  });
  return mesh(e.translate(0, 0, -d / 2), c);
};
const star = (r: number, d: number, c: string) =>
  shape(
    Array.from({ length: 10 }, (_, i) => {
      const [k, a] = [i % 2 ? r * 0.46 : r, (i * Math.PI) / 5 + Math.PI / 2];
      return [k * Math.cos(a), k * Math.sin(a)];
    }),
    d,
    c,
  );
const check = (s: number, c = GREEN) => {
  const k = new THREE.Group();
  viga([-0.5 * s, 0, 0], [-0.15 * s, -0.38 * s, 0], 0.11 * s, c, k);
  viga([-0.15 * s, -0.38 * s, 0], [0.55 * s, 0.45 * s, 0], 0.11 * s, c, k);
  for (const p of [
    [-0.5, 0],
    [-0.15, -0.38],
    [0.55, 0.45],
  ])
    put(ball(0.11 * s, c), p[0]! * s, p[1]! * s, 0, k);
  return k;
};
const cross = (s: number, c = RED) => {
  const k = new THREE.Group();
  for (const a of [1, -1]) put(cap(0.12 * s, 0.95 * s, c), 0, 0, 0, k).rotation.z = (a * Math.PI) / 4;
  return k;
};
/** Interrogação em tubo, com o ponto. */
const ask = (s: number, c = GOLD) => {
  const k = new THREE.Group();
  const v = [
    [-0.3, 0.42],
    [-0.2, 0.66],
    [0.06, 0.74],
    [0.31, 0.58],
    [0.3, 0.3],
    [0.05, 0.1],
    [0, -0.14],
  ].map(([x, y]) => new THREE.Vector3(x! * s, y! * s, 0));
  put(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), 60, 0.125 * s, 16), c), 0, 0, 0, k);
  put(ball(0.125 * s, c), v[0]!.x, v[0]!.y, 0, k);
  put(ball(0.125 * s, c), v[6]!.x, v[6]!.y, 0, k);
  put(ball(0.15 * s, c), 0, -0.52 * s, 0, k);
  return k;
};
const lens = (r: number) => {
  const k = new THREE.Group();
  put(mesh(new THREE.TorusGeometry(r, r * 0.16, 16, 48), NAVY), 0, 0, 0, k);
  const glass = mesh(
    new THREE.CircleGeometry(r, 48),
    new THREE.MeshBasicMaterial({ color: '#dff3ff', transparent: true, opacity: 0.3 }),
  );
  put(glass, 0, 0, 0, k).castShadow = false;
  viga([r * 0.78, -r * 0.78, 0], [r * 1.8, -r * 1.8, 0], r * 0.2, GOLD, k);
  return k;
};
const drawn = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) =>
  mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex(w * 400, h * 400, draw), transparent: true }),
  );
const gear = (r: number, c: string, broken = false) => {
  const pts: number[][] = [];
  for (let i = 0; i < 10; i++)
    for (const [k, o] of [
      [0.76, -0.3],
      [1, -0.18],
      [1, 0.18],
      [0.76, 0.3],
    ]) {
      const a = ((i + o!) * Math.PI) / 5;
      const q = broken && (i === 2 || i === 3) ? 0.7 : k!;
      pts.push([r * q * Math.cos(a), r * q * Math.sin(a)]);
    }
  const k = new THREE.Group();
  put(shape(pts, 0.2 * r, c), 0, 0, 0, k);
  put(cyl(0.34 * r, 0.34 * r, 0.36 * r, '#39445a'), 0, 0, 0, k).rotation.x = Math.PI / 2;
  return k;
};
const house = (kind: string, s: number) => {
  const geo = modelGeometry(kind, 0).clone();
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  geo.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
  const m = new THREE.Mesh(geo, city);
  m.scale.setScalar(s);
  return m;
};
const bread = (s: number) => {
  const k = new THREE.Group();
  put(turn(cap(0.24 * s, 0.42 * s, '#d28a3c'), 0, 0, Math.PI / 2), 0, 0, 0, k);
  for (const x of [-0.2, 0, 0.2])
    put(turn(cap(0.03 * s, 0.2 * s, '#f6d9a0'), 0, 0, 0.5), x * s, 0.05 * s, 0.225 * s, k);
  return k;
};
const fam = {
  a: { skin: '#c98d62', hair: '#2a2023', shirt: '#e87a2c', pants: '#2f3b52' },
  b: { skin: '#7d4f34', hair: '#2a2023', shirt: '#2f9c84', pants: '#39445a' },
  c: { skin: '#f0c39c', hair: '#6b4128', shirt: '#7a5bc0', pants: '#2f3b52' },
};

/** Cor do fundo (alto e baixo) e o desenho. O que importa cabe no quadrado do meio, de -1 a 1. */
const capas: Record<string, [string, string, () => void]> = {
  quiz_diario: [
    '#5aa9e6',
    '#2f6fb7',
    () => {
      add(ball(0.72, '#3f8fd8'), -0.12, 0.05, 0);
      const land = [
        [-0.35, 0.35, 0.3],
        [-0.45, 0.12, 0.22],
        [-0.22, -0.22, 0.26],
        [0.2, 0.42, 0.24],
        [0.38, 0.12, 0.26],
        [0.3, -0.35, 0.17],
      ];
      for (const [x, y, r] of land) {
        const z = Math.sqrt(0.72 ** 2 - x! * x! - y! * y!);
        const m = add(ball(r!, '#5fc27a'), -0.12 + x! * 0.93, 0.05 + y! * 0.93, z * 0.93);
        m.lookAt(-0.12 + x! * 9, y! * 9, z * 9);
        m.scale.z = 0.3;
      }
      add(cyl(0.34, 0.44, 0.1, GOLD), -0.12, -0.86, 0);
      add(cyl(0.07, 0.07, 0.2, GOLD), -0.12, -0.74, 0);
      add(turn(ask(0.85), 0, -0.2, -0.1), 0.52, -0.2, 0.85);
    },
  ],
  quiz: [
    '#f0c75e',
    '#d99a2b',
    () => {
      const b = new THREE.Group();
      add(box(1.12, 1.46, 0.3, NAVY, 0.05), 0, 0, 0, b);
      add(box(1.06, 1.36, 0.22, PAPER, 0.02), 0.05, 0, 0, b);
      add(box(0.14, 1.46, 0.32, '#1a2848', 0.05), -0.5, 0, 0, b);
      for (const y of [-0.6, 0.6]) add(box(0.86, 0.035, 0.02, GOLD, 0.01), 0.06, y, 0.155, b);
      add(star(0.3, 0.05, GOLD), 0.06, 0.2, 0.18, b);
      add(box(0.6, 0.06, 0.02, GOLD, 0.01), 0.06, -0.28, 0.155, b);
      add(box(0.42, 0.06, 0.02, GOLD, 0.01), 0.06, -0.4, 0.155, b);
      add(turn(b, 0, 0.42, 0.05), -0.18, 0, 0);
      add(turn(ask(0.8, PAPER), 0, -0.2, -0.12), 0.6, -0.3, 0.6);
    },
  ],
  despacho: [
    '#f2a35e',
    '#d9742f',
    () => {
      const p = new THREE.Group();
      add(box(1.15, 1.5, 0.04, PAPER, 0.02), 0, 0, 0, p);
      add(box(0.6, 0.1, 0.02, NAVY, 0.01), -0.16, 0.54, 0.025, p);
      for (let i = 0; i < 4; i++)
        add(
          box(i === 3 ? 0.5 : 0.84, 0.055, 0.02, '#b9c0cc', 0.01),
          i === 3 ? -0.17 : 0,
          0.3 - i * 0.15,
          0.025,
          p,
        );
      add(mesh(new THREE.TorusGeometry(0.24, 0.035, 12, 40), GREEN), 0.2, -0.46, 0.04, p);
      add(check(0.3), 0.2, -0.46, 0.05, p);
      add(turn(p, -0.1, 0.25, 0.08), -0.24, 0, 0);
      const s = new THREE.Group();
      add(box(0.62, 0.14, 0.42, '#39445a', 0.04), 0, -0.36, 0, s);
      add(cyl(0.12, 0.24, 0.3, '#b3452f'), 0, -0.14, 0, s);
      add(ball(0.22, '#c9543a'), 0, 0.14, 0, s);
      add(turn(s, 0.35, 0, -0.35), 0.52, 0.32, 0.6);
    },
  ],
  memoria: [
    '#9a7be0',
    '#5f43b0',
    () => {
      const card = (x: number, y: number, up: boolean, t: number) => {
        const k = new THREE.Group();
        add(box(0.74, 0.88, 0.07, up ? PAPER : NAVY, 0.06), 0, 0, 0, k);
        if (up) add(star(0.27, 0.04, GOLD), 0, 0, 0.06, k);
        else {
          add(box(0.58, 0.72, 0.02, '#35508c', 0.05), 0, 0, 0.035, k);
          add(mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 32), '#8fa8dd'), 0, 0, 0.05, k);
        }
        add(turn(k, 0, 0, t), x, y, up ? 0.12 : 0);
      };
      card(-0.43, 0.48, true, 0.05);
      card(0.43, 0.48, false, -0.03);
      card(-0.43, -0.48, false, -0.03);
      card(0.43, -0.48, true, 0.06);
    },
  ],
  infiltrados: [
    '#7a2f45',
    '#2a1526',
    () => {
      const p = person({
        skin: '#c98d62',
        hair: '#1d1a26',
        shirt: '#2b2f42',
        pants: '#1d2030',
        hat: '#23263a',
      });
      p.scale.setScalar(1.75);
      add(p, -0.12, -2.35, 0);
      // Máscara nos olhos: quem é, afinal?
      const m = new THREE.Group();
      add(box(0.86, 0.24, 0.16, '#14131d', 0.1), 0, 0, 0, m);
      for (const x of [-0.17, 0.17]) {
        add(ball(0.085, '#ffffff'), x, 0, 0.07, m).scale.z = 0.4;
        add(ball(0.042, '#14131d'), x + 0.03, 0, 0.11, m).scale.z = 0.4;
      }
      add(m, -0.12, 0.45, 0.42);
      add(turn(lens(0.36), 0, -0.1, 0), 0.46, -0.3, 1);
      add(box(0.36, 0.44, 0.02, GOLD, 0.02), 0.46, -0.3, 0.72);
    },
  ],
  copa: [
    '#3f5fa8',
    '#1c2c58',
    () => {
      const pr = [
        [0, -0.05],
        [0.12, -0.05],
        [0.2, 0.06],
        [0.48, 0.32],
        [0.56, 0.72],
        [0.56, 0.86],
        [0.5, 0.86],
        [0.48, 0.7],
        [0, 0.4],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const metal = mat(GOLD, { roughness: 0.35, side: THREE.DoubleSide });
      add(mesh(new THREE.LatheGeometry(pr, 48), metal), 0, 0, 0);
      for (const s of [-1, 1])
        add(
          turn(mesh(new THREE.TorusGeometry(0.24, 0.06, 14, 36), metal), 0, 0, 0),
          s * 0.6,
          0.5,
          0,
        ).scale.x = 0.9;
      add(cyl(0.08, 0.12, 0.3, metal), 0, -0.18, 0);
      add(cyl(0.3, 0.36, 0.12, metal), 0, -0.36, 0);
      add(box(0.86, 0.42, 0.7, '#7c4a2b', 0.05), 0, -0.64, 0);
      add(placa('1º', 0.5, 0.3, { cor: '#fff', s: 220 }), 0, -0.64, 0.36);
      add(star(0.25, 0.06, PAPER), 0, 0.52, 0.52);
    },
  ],
  fronteira: [
    '#4fb8a5',
    '#1f7a70',
    () => {
      const b = new THREE.Group();
      add(box(1.16, 1.5, 0.1, '#8c2f3d', 0.05), 0, 0, 0, b);
      add(box(1.04, 1.38, 0.04, PAPER, 0.03), 0, 0, 0.05, b);
      add(box(0.56, 0.62, 0.02, '#a9d5ee', 0.03), -0.18, 0.24, 0.08, b);
      const h = person({ ...fam.a, shirt: BLUE });
      h.remove(...h.children.slice(0, 2));
      h.scale.set(0.62, 0.62, 0.12);
      add(h, -0.18, -0.77 + 0.02, 0.1, b);
      add(box(0.6, 0.5, 0.05, PAPER, 0.01), -0.18, -0.33, 0.13, b);
      for (const [y, w] of [
        [-0.24, 0.8],
        [-0.38, 0.8],
        [-0.52, 0.5],
      ])
        add(box(w!, 0.06, 0.02, '#b9c0cc', 0.01), (w! - 0.8) / 2, y!, 0.16, b);
      add(turn(b, 0, 0.22, 0.09), -0.18, 0, 0);
      const s = new THREE.Group();
      add(turn(cyl(0.4, 0.4, 0.07, PAPER, 48), Math.PI / 2), 0, 0, 0, s);
      add(mesh(new THREE.TorusGeometry(0.4, 0.05, 12, 48), GREEN), 0, 0, 0.03, s);
      add(check(0.48), 0, 0, 0.06, s);
      add(turn(s, 0, 0, 0.1), 0.52, -0.46, 0.5);
    },
  ],
  obras: [
    '#8fd0f2',
    '#4c9bd1',
    () => {
      const floor = (y: number, x: number, c: string) => {
        const k = new THREE.Group();
        add(box(0.98, 0.42, 0.8, c, 0.03), 0, 0, 0, k);
        add(box(1.06, 0.08, 0.88, PAPER, 0.02), 0, 0.22, 0, k);
        for (const w of [-0.3, 0, 0.3]) add(box(0.18, 0.22, 0.03, '#2f6fa8', 0.02), w, -0.02, 0.4, k);
        add(turn(k, 0, -0.35, 0), x, y, 0);
      };
      floor(-0.78, 0, '#e8743b');
      floor(-0.28, 0.05, GOLD);
      floor(0.46, -0.08, '#e8743b');
      for (const s of [-1, 1]) viga([-0.08, 1.15, 0], [-0.08 + s * 0.4, 0.72, 0], 0.025, NAVY, g);
      viga([-0.08, 1.15, 0], [-0.08, 1.6, 0], 0.03, NAVY, g);
    },
  ],
  feira: [
    '#ef6f63',
    '#b83a3f',
    () => {
      add(box(1.96, 1.96, 0.1, '#7c4a2b', 0.08), 0, 0, -0.2);
      const jar = () => {
        const k = new THREE.Group();
        add(cyl(0.18, 0.18, 0.34, '#eef4fb'), 0, -0.05, 0, k);
        add(cyl(0.11, 0.15, 0.1, '#eef4fb'), 0, 0.16, 0, k);
        add(cyl(0.13, 0.13, 0.08, BLUE), 0, 0.24, 0, k);
        return k;
      };
      const wheat = () => {
        const k = new THREE.Group();
        for (const a of [-0.35, 0, 0.35]) {
          const e = new THREE.Group();
          add(cyl(0.02, 0.02, 0.45, '#c08a25'), 0, -0.05, 0, e);
          for (let i = 0; i < 4; i++)
            for (const s of [-1, 1])
              add(ball(0.055, GOLD), s * 0.045, 0.02 + i * 0.08, 0.03, e).scale.y = 1.4;
          add(turn(e, 0, 0, -a), a * 0.3, -0.05, 0, k);
        }
        return k;
      };
      const grid = [
        [jar, wheat, jar],
        [bread, bread, bread],
        [wheat, jar, wheat],
      ];
      grid.forEach((r, i) =>
        r.forEach((f, j) => {
          const [x, y] = [(j - 1) * 0.63, (1 - i) * 0.63];
          add(box(0.57, 0.57, 0.08, i === 1 ? '#ffe9a8' : '#a5693f', 0.06), x, y, -0.13);
          add(f(0.62), x, y, 0.08);
        }),
      );
    },
  ],
  baloes: [
    '#a4dcf7',
    '#5fb2e6',
    () => {
      const b: [number, number, string, string][] = [
        [-0.5, 0.5, RED, 'c'],
        [0.08, 0.66, GOLD, 'e'],
        [0.62, 0.42, BLUE, 'q'],
        [-0.22, 0.02, GREEN, 't'],
        [0.38, -0.08, RED, 'c'],
      ];
      b.forEach(([x, y, c, s], i) => {
        const k = new THREE.Group();
        add(ball(0.35, mat(c, { roughness: 0.35 })), 0, 0, 0, k).scale.y = 1.12;
        add(turn(mesh(new THREE.ConeGeometry(0.07, 0.1, 16), c)), 0, -0.42, 0, k);
        const m = mesh(
          new THREE.PlaneGeometry(0.4, 0.4),
          new THREE.MeshBasicMaterial({ map: simbolo(s), transparent: true }),
        );
        add(m, 0, 0, 0.38, k).castShadow = false;
        add(k, x, y, i * 0.12);
        viga([x, y - 0.45, i * 0.12], [0.02, -1.1, 0.2], 0.012, PAPER, g);
      });
    },
  ],
  corrida: [
    '#ffd06b',
    '#ee9a35',
    () => {
      const p = person({
        ...fam.a,
        shirt: RED,
        hat: RED,
        arms: [-1.3, 1.0],
        legs: [-1.15, 0.75],
        lean: 0.16,
      });
      p.scale.setScalar(0.98);
      add(turn(p, 0, 0.75, 0), -0.1, -0.9, 0);
      const s = new THREE.Group();
      add(turn(cyl(0.15, 0.15, 0.62, PAPER), 0, 0, Math.PI / 2), 0, 0, 0, s);
      add(turn(cyl(0.157, 0.157, 0.1, NAVY), 0, 0, Math.PI / 2), 0, 0, 0, s);
      add(turn(s, 0, 0.5, 0.35), 0.52, 0.12, 0.4);
      for (const [y, w] of [
        [0.3, 0.42],
        [-0.02, 0.6],
        [-0.34, 0.4],
      ])
        add(turn(cap(0.028, w!, PAPER), 0, 0, Math.PI / 2), -0.82, y!, -0.2);
    },
  ],
  carga: [
    '#8ed08a',
    '#4d9a58',
    () => {
      add(box(9, 0.04, 1.8, '#566074', 0.01), 0, -0.72, 0);
      for (let i = -4; i < 5; i++) add(box(0.4, 0.02, 0.07, PAPER, 0.01), i * 0.8, -0.69, 0.72);
      const c = caminhao3d();
      c.scale.setScalar(0.76);
      add(turn(c, 0, 0.8, 0), -0.04, -0.7, 0);
    },
  ],
  dados: [
    '#7cc4ea',
    '#3b7fb8',
    () => {
      add(box(1.9, 0.1, 0.6, PAPER, 0.03), 0, -0.82, 0);
      [0.55, 0.95, 0.75, 1.45].forEach((h, i) =>
        add(box(0.36, h, 0.36, [GOLD, RED, BLUE, GREEN][i]!, 0.04), -0.69 + i * 0.46, -0.77 + h / 2, 0),
      );
      add(turn(lens(0.4), 0, 0, 0), -0.32, 0.38, 0.7);
    },
  ],
  mistura: [
    '#8edbc0',
    '#2f9080',
    () => {
      const flask = (s: number, c: string, x: number, y: number, z: number, sym: string) => {
        const k = new THREE.Group();
        const vidro = new THREE.MeshStandardMaterial({
          color: '#f4fbff',
          transparent: true,
          opacity: 0.38,
          roughness: 0.1,
        });
        const pr = (q: number[][]) => q.map(([a, b]) => new THREE.Vector2(a, b));
        const out = pr([
          [0, -0.7],
          [0.56, -0.7],
          [0.64, -0.6],
          [0.2, 0.2],
          [0.2, 0.66],
          [0.27, 0.72],
        ]);
        const inn = pr([
          [0, -0.66],
          [0.53, -0.66],
          [0.58, -0.58],
          [0.29, -0.05],
          [0, -0.05],
        ]);
        add(mesh(new THREE.LatheGeometry(inn, 40), mat(c)), 0, 0, 0, k);
        add(mesh(new THREE.LatheGeometry(out, 40), vidro), 0, 0, 0, k).castShadow = false;
        add(turn(mesh(new THREE.TorusGeometry(0.24, 0.045, 12, 32), PAPER), Math.PI / 2), 0, 0.7, 0, k);
        const m = mesh(
          new THREE.PlaneGeometry(0.42, 0.42),
          new THREE.MeshBasicMaterial({ map: simbolo(sym), transparent: true, depthTest: false }),
        );
        add(m, 0, -0.42, 0.62, k).castShadow = false;
        k.scale.setScalar(s);
        add(k, x, y, z);
      };
      flask(0.72, RED, -0.52, -0.36, -0.3, 'c');
      flask(1.08, '#8b5cd6', 0.3, -0.12, 0.2, 't');
      for (const [x, y, r] of [
        [0.2, 0.86, 0.09],
        [0.44, 0.98, 0.06],
        [0.3, 0.34, 0.06],
      ])
        add(ball(r!, '#c9adf5'), x!, y!, 0.3);
    },
  ],
  rede: [
    '#a8dc8c',
    '#5ba65a',
    () => {
      const w = '#3b9be8';
      for (const [a, b] of [
        [
          [-1.5, -0.55],
          [0.1, -0.55],
        ],
        [
          [0.1, -0.55],
          [0.1, 0.2],
        ],
        [
          [0.1, 0.2],
          [1.5, 0.2],
        ],
      ])
        viga([...a!, 0], [...b!, 0], 0.17, w, g);
      for (const [x, y] of [
        [0.1, -0.55],
        [0.1, 0.2],
      ])
        add(ball(0.19, w), x, y, 0);
      for (const [x, y, v] of [
        [-0.45, -0.55, 0],
        [0.1, -0.18, 1],
        [0.62, 0.2, 0],
      ])
        add(turn(cyl(0.23, 0.23, 0.13, '#2468a8'), 0, 0, v ? 0 : Math.PI / 2), x!, y!, 0);
      const d = mesh(
        new THREE.LatheGeometry(
          [
            [0, -0.32],
            [0.18, -0.27],
            [0.27, -0.1],
            [0.22, 0.1],
            [0.08, 0.32],
            [0, 0.46],
          ].map(([a, b]) => new THREE.Vector2(a, b)),
          36,
        ),
        mat('#58b7ff', { roughness: 0.25 }),
      );
      add(d, 0.6, -0.42, 0.4);
      add(turn(house('residencia', 0.62), 0.25, -0.5, 0), -0.42, 0.05, 0);
    },
  ],
  ponte: [
    '#9ad6ee',
    '#4d9fc4',
    () => {
      add(box(0.7, 1.2, 1.1, '#7fb765', 0.05), -1.25, -1.05, 0);
      add(box(0.7, 1.2, 1.1, '#7fb765', 0.05), 1.25, -1.05, 0);
      add(box(2.4, 0.09, 0.8, '#8a5f3d', 0.02), 0, -0.42, 0);
      for (const z of [-0.42, 0.42]) {
        const base = [-0.96, -0.32, 0.32, 0.96].map((x) => [x, -0.4, z]);
        const top = [-0.64, 0, 0.64].map((x) => [x, 0.62, z]);
        for (let i = 0; i < 3; i++) {
          viga(base[i]!, base[i + 1]!, 0.055, z > 0 ? RED : '#a93a36', g);
          viga(base[i]!, top[i]!, 0.055, z > 0 ? GOLD : '#b48d29', g);
          viga(top[i]!, base[i + 1]!, 0.055, z > 0 ? GOLD : '#b48d29', g);
          if (i < 2) viga(top[i]!, top[i + 1]!, 0.055, z > 0 ? RED : '#a93a36', g);
        }
        for (const q of [...base, ...top]) add(ball(0.09, PAPER), q[0], q[1], q[2]);
      }
      const c = caminhao3d();
      c.scale.setScalar(0.46);
      add(turn(c, 0, -Math.PI / 2, 0), 0, -0.38, 0);
    },
  ],
  bau: [
    '#7fb0e8',
    '#3f69ad',
    () => {
      add(box(1.8, 1.8, 0.1, '#2c3442', 0.03), 0, -0.02, -0.35);
      for (const x of [-0.92, 0.92]) add(box(0.12, 1.9, 0.8, RED, 0.03), x, 0, 0);
      for (const y of [-0.92, 0.92]) add(box(1.96, 0.12, 0.8, RED, 0.03), 0, y, 0);
      const b = (x: number, y: number, w: number, h: number, c: string) => {
        add(box(w - 0.03, h - 0.03, 0.55, c, 0.04), x, y, 0);
        add(box(0.09, h - 0.02, 0.56, '#f4e3bd', 0.01), x, y, 0.005);
      };
      b(-0.43, -0.6, 0.84, 0.5, '#e08a3a');
      b(0.42, -0.6, 0.84, 0.5, '#2f9c84');
      b(-0.57, -0.08, 0.56, 0.5, '#7a5bc0');
      b(0.57, -0.08, 0.56, 0.5, BLUE);
      b(0, 0.42, 0.52, 0.5, GOLD);
      add(mesh(new THREE.ConeGeometry(0.16, 0.2, 3), PAPER), 0, 0.02, 0.3).rotation.set(Math.PI, 0, 0);
    },
  ],
  linha: [
    '#c3cbd8',
    '#7e8aa0',
    () => {
      add(box(6, 0.34, 1.1, '#39445a', 0.1), 0, -0.86, 0);
      add(box(6, 0.1, 1.24, BLUE, 0.03), 0, -0.82, 0);
      for (let i = -6; i < 7; i++) add(box(0.04, 0.02, 1.08, '#5b6780', 0.005), i * 0.35, -0.685, 0);
      add(gear(0.56, '#eef1f6'), -0.48, -0.06, 0.1);
      const x = add(turn(gear(0.42, '#c2763f', true), 0, 0, 0.3), 0.52, -0.2, 0.25);
      add(cross(0.5), x.position.x + 0.06, 0.55, 0.4);
    },
  ],
  preco: [
    '#f7d774',
    '#dba032',
    () => {
      const t = new THREE.Group();
      add(
        shape(
          [
            [-0.92, 0],
            [-0.55, 0.5],
            [0.92, 0.5],
            [0.92, -0.5],
            [-0.55, -0.5],
          ],
          0.1,
          RED,
          0.04,
        ),
        0,
        0,
        0,
        t,
      );
      add(mesh(new THREE.TorusGeometry(0.1, 0.045, 12, 28), PAPER), -0.62, 0, 0.09, t);
      add(placa('Đ 5', 1.2, 0.8, { cor: '#fff', s: 205 }), 0.2, 0, 0.1, t);
      add(turn(t, 0, -0.12, 0.2), 0.02, 0.3, 0);
      add(bread(1.15), -0.42, -0.62, 0.5);
      add(ball(0.27, '#d5372f'), 0.36, -0.62, 0.5);
      add(cyl(0.02, 0.02, 0.14, '#5a3a22'), 0.36, -0.32, 0.5);
      add(turn(ball(0.09, GREEN), 0, 0, 0.6), 0.45, -0.3, 0.5).scale.set(1.3, 0.5, 0.6);
    },
  ],
  banco: [
    '#7fc79a',
    '#2f7d5b',
    () => {
      const q = new THREE.Group();
      add(turn(cyl(0.86, 0.86, 0.2, GOLD, 64), Math.PI / 2), 0, 0, 0, q);
      add(turn(cyl(0.75, 0.75, 0.22, PAPER, 64), Math.PI / 2), 0, 0, 0, q);
      const arc = (a: number, b: number, c: string) =>
        add(turn(mesh(new THREE.TorusGeometry(0.56, 0.09, 12, 40, b - a), c), 0, 0, a), 0, 0, 0.11, q);
      arc(0.05, 1.0, RED);
      arc(1.05, 2.1, GREEN);
      arc(2.15, 3.1, GOLD);
      viga([0, -0.05, 0.2], [0.13, 0.52, 0.2], 0.05, NAVY, q);
      add(ball(0.12, NAVY), 0, -0.05, 0.18, q);
      add(turn(q, 0, 0.12, 0), 0, 0.1, 0);
      const coin = (x: number, n: number) => {
        for (let i = 0; i < n; i++)
          add(cyl(0.27, 0.27, 0.1, i % 2 ? '#d5a32c' : GOLD, 40), x, -0.92 + i * 0.11, 0.6);
      };
      coin(-0.5, 2);
      coin(0.5, 4);
    },
  ],
  contradicao: [
    '#a98ad8',
    '#5b3f96',
    () => {
      const p = person({ ...fam.b, bravo: true });
      p.scale.setScalar(1.15);
      add(p, 0, -2.0, 0);
      const bubble = (x: number, mark: P, s: number) => {
        const k = new THREE.Group();
        add(box(0.84, 0.68, 0.1, PAPER, 0.16), 0, 0, 0, k);
        const t = shape(
          [
            [-0.12, 0],
            [0.12, 0],
            [s * 0.18, -0.24],
          ],
          0.05,
          PAPER,
        );
        add(t, s * 0.12, -0.3, 0, k);
        add(mark, 0, 0, 0.1, k);
        add(k, x, 0.58, 0.3);
      };
      bubble(-0.5, check(0.44), 1);
      bubble(0.5, cross(0.44), -1);
    },
  ],
  acordo: [
    '#f3b48a',
    '#c86f4c',
    () => {
      for (const s of [-1, 1]) {
        const p = person({ ...(s < 0 ? fam.a : fam.c), long: s > 0, arms: s < 0 ? [0, -1.35] : [-1.35, 0] });
        p.scale.setScalar(1.2);
        add(turn(p, 0, -s * 1.05, 0), s * 0.58, -1.3, 0);
      }
      const k = new THREE.Group();
      add(turn(cyl(0.3, 0.3, 0.08, PAPER, 48), Math.PI / 2), 0, 0, 0, k);
      add(mesh(new THREE.TorusGeometry(0.3, 0.04, 12, 48), GREEN), 0, 0, 0.03, k);
      add(check(0.36), 0, 0, 0.07, k);
      add(k, 0, -0.66, 0.6);
    },
  ],
  campo: [
    '#e9cf94',
    '#c49a55',
    () => {
      const tile = (x: number, y: number, up: boolean) =>
        add(
          box(0.88, 0.88, up ? 0.3 : 0.1, up ? '#6fbf5b' : '#f6e8c6', 0.06),
          x * 0.47,
          y * 0.47,
          up ? 0 : -0.1,
        );
      tile(-1, 1, true);
      tile(1, 1, false);
      tile(-1, -1, false);
      tile(1, -1, false).material = mat('#f0a79a');
      add(placa('2', 0.7, 0.7, { cor: '#2f7d3b', s: 225 }), 0.47, 0.46, 0.02);
      add(placa('1', 0.7, 0.7, { cor: '#2458b8', s: 225 }), -0.47, -0.48, 0.02);
      add(cyl(0.035, 0.035, 0.62, PAPER), -0.6, 0.5, 0.3);
      add(
        shape(
          [
            [0, 0.17],
            [0.44, 0],
            [0, -0.17],
          ],
          0.03,
          RED,
        ),
        -0.58,
        0.64,
        0.3,
      );
      add(ball(0.23, '#2a3142'), 0.47, -0.47, 0.15);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        viga(
          [0.47, -0.47, 0.15],
          [0.47 + 0.33 * Math.cos(a), -0.47 + 0.33 * Math.sin(a), 0.15],
          0.04,
          '#2a3142',
          g,
        );
      }
      add(ball(0.05, '#ff6b5e'), 0.47, -0.42, 0.37);
    },
  ],
  radar: [
    '#5a6f92',
    '#26344f',
    () => {
      add(turn(cyl(0.95, 0.95, 0.14, '#aeb8c8', 64), Math.PI / 2), 0, 0, 0);
      const d = drawn(1.72, 1.72, (x) => {
        const m = 344;
        x.fillStyle = '#0c3a2c';
        x.beginPath();
        x.arc(m, m, m, 0, 7);
        x.fill();
        const s = x.createConicGradient(-2.2, m, m);
        s.addColorStop(0, 'rgba(70,220,130,0)');
        s.addColorStop(0.2, 'rgba(70,220,130,.85)');
        s.addColorStop(0.201, 'rgba(70,220,130,0)');
        x.fillStyle = s;
        x.fill();
        x.strokeStyle = '#4fae83';
        x.lineWidth = 9;
        for (const r of [0.34, 0.68]) {
          x.beginPath();
          x.arc(m, m, m * r, 0, 7);
          x.stroke();
        }
        x.beginPath();
        x.moveTo(0, m);
        x.lineTo(2 * m, m);
        x.moveTo(m, 0);
        x.lineTo(m, 2 * m);
        x.stroke();
      });
      add(d, 0, 0, 0.08).castShadow = false;
      const plane = (x: number, y: number, s: number, c: string, a: number) => {
        const q = [
          [0, 0.5],
          [0.09, 0.2],
          [0.48, -0.08],
          [0.48, -0.2],
          [0.09, -0.08],
          [0.07, -0.34],
          [0.2, -0.46],
          [-0.2, -0.46],
          [-0.07, -0.34],
          [-0.09, -0.08],
          [-0.48, -0.2],
          [-0.48, -0.08],
          [-0.09, 0.2],
        ];
        add(
          turn(
            shape(
              q.map(([u, v]) => [u! * s, v! * s]),
              0.05,
              c,
            ),
            0,
            0,
            a,
          ),
          x,
          y,
          0.2,
        );
      };
      plane(0.3, 0.28, 0.85, GOLD, -0.8);
      plane(-0.42, -0.36, 0.5, '#ff7b6b', 0.7);
    },
  ],
  coleta: [
    '#a5dc7c',
    '#5fae5a',
    () => {
      const c = add(new THREE.Mesh(coletor().build(), city), 0.02, -0.42, 0);
      c.scale.setScalar(1.75);
      c.rotation.y = -0.5;
      for (const [x, z, s] of [
        [-0.62, 0.75, 1],
        [-0.12, 0.95, 0.8],
      ] as const) {
        add(ball(0.27 * s, '#2b3242'), x, -0.6, z).scale.y = 0.9;
        add(cyl(0.05 * s, 0.13 * s, 0.16 * s, '#2b3242'), x, -0.6 + 0.28 * s, z);
        add(cyl(0.09 * s, 0.09 * s, 0.05, GOLD), x, -0.6 + 0.24 * s, z);
      }
    },
  ],
  separacao: [
    '#cfe6dc',
    '#8fbfae',
    () => {
      [BLUE, RED, '#3f9a48'].forEach((c, i) => {
        const x = (i - 1) * 0.66;
        add(cyl(0.31, 0.25, 0.86, c), x, -0.42, 0);
        add(cyl(0.34, 0.34, 0.1, c), x, 0.02, 0);
        add(cyl(0.27, 0.27, 0.11, '#20242e'), x, 0.022, 0);
      });
      const b = new THREE.Group();
      const v = mat('#4fae62', { roughness: 0.2 });
      put(cyl(0.17, 0.17, 0.44, v), 0, 0, 0, b);
      put(cyl(0.06, 0.17, 0.16, v), 0, 0.3, 0, b);
      put(cyl(0.06, 0.06, 0.18, v), 0, 0.45, 0, b);
      put(cyl(0.178, 0.178, 0.2, PAPER), 0, 0, 0, b);
      add(turn(b, 0, 0, -0.45), 0.5, 0.52, 0.1);
    },
  ],
  plantao: [
    '#bfe3e6',
    '#6fb3b4',
    () => {
      const p = person({
        skin: '#c98d5f',
        hair: '#33241c',
        shirt: PAPER,
        pants: '#3b4a66',
        arms: [0, -0.5],
      });
      p.scale.setScalar(1.42);
      add(p, 0, -1.45, 0);
      add(box(0.42, 0.12, 0.08, '#2f9e5b', 0.02), 0.78, 0.6, 0.2);
      add(box(0.12, 0.42, 0.08, '#2f9e5b', 0.02), 0.78, 0.6, 0.21);
      const s = mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24, Math.PI), '#2a3142');
      add(turn(s, 0, 0, Math.PI), 0, -0.18, 0.36);
      add(cyl(0.08, 0.08, 0.05, '#c9d1dc'), 0.12, -0.42, 0.4).rotation.x = Math.PI / 2;
    },
  ],
  raiox: [
    '#5a7396',
    '#22344f',
    () => {
      add(box(1.75, 1.75, 0.12, '#c9d1dc', 0.1), 0, 0, -0.1);
      const flat = (c: string) => new THREE.MeshBasicMaterial({ color: c });
      add(box(1.6, 1.6, 0.06, flat('#0d1a2b'), 0.05), 0, 0, 0);
      const b = new THREE.Group();
      const half = (s: number) => {
        const h = new THREE.Group();
        put(cyl(0.13, 0.13, 0.55, flat('#d6ecf8')), 0, 0.33 * s, 0, h);
        for (const x of [-0.12, 0.12]) put(ball(0.17, flat('#d6ecf8')), x, 0.64 * s, 0, h);
        return h;
      };
      put(turn(half(1), 0, 0, 0.16), 0.05, 0.06, 0, b);
      put(turn(half(-1), 0, 0, -0.1), -0.05, -0.06, 0, b);
      add(turn(b, 0, 0, -0.7), 0, 0, 0.15).scale.z = 0.3;
      add(mesh(new THREE.TorusGeometry(0.36, 0.055, 10, 36), GOLD), 0, 0, 0.35);
    },
  ],
  trajeto: [
    '#ffe2a3',
    '#eda94f',
    () => {
      const m = new THREE.Group();
      put(box(1.75, 1.75, 0.12, '#9fd47c', 0.06), 0, 0, 0, m);
      for (const k of [-0.58, 0, 0.58]) {
        put(box(1.75, 0.13, 0.02, PAPER, 0.004), 0, k, 0.065, m);
        put(box(0.13, 1.75, 0.02, PAPER, 0.004), k, 0, 0.065, m);
      }
      const line = [
        [-0.58, -0.58],
        [-0.58, 0.58],
        [0, 0.58],
        [0, 0],
        [0.58, 0],
        [0.58, -0.58],
        [-0.58, -0.58],
      ];
      line.slice(1).forEach(([x, y], i) => {
        const [a, b] = line[i]!;
        const w = Math.abs(x! - a!) + 0.17;
        put(box(w, Math.abs(y! - b!) + 0.17, 0.06, BLUE, 0.02), (x! + a!) / 2, (y! + b!) / 2, 0.1, m);
      });
      for (const [x, y] of [line[1]!, line[3]!, line[5]!])
        turn(put(cyl(0.19, 0.19, 0.12, PAPER), x, y, 0.13, m), Math.PI / 2);
      turn(put(cyl(0.27, 0.27, 0.16, GOLD), -0.58, -0.58, 0.14, m), Math.PI / 2);
      add(turn(m, -0.35, 0.28, 0.06));
    },
  ],
  ponto: [
    '#a9dcf2',
    '#5f9fcb',
    () => {
      const c = add(new THREE.Mesh(onibusNovo().build(), city), -0.12, -0.62, 0);
      c.scale.setScalar(1.75);
      c.rotation.y = -0.95;
      add(cyl(0.035, 0.035, 1.5, '#2a3142'), 0.7, 0.05, -0.5);
      add(turn(cyl(0.27, 0.27, 0.06, GOLD), Math.PI / 2), 0.7, 0.78, -0.47);
      add(turn(cyl(0.2, 0.2, 0.07, BLUE), Math.PI / 2), 0.7, 0.78, -0.46);
    },
  ],
  indicacao: [
    '#cfd9ea',
    '#7f93b8',
    () => {
      const c = add(new THREE.Mesh(taxi().build(), city), -0.05, -0.72, 0.1);
      c.scale.setScalar(2.9);
      c.rotation.y = -0.55;
      const s = add(
        shape(
          [
            [-0.75, -0.13],
            [0.2, -0.13],
            [0.2, -0.36],
            [0.75, 0],
            [0.2, 0.36],
            [0.2, 0.13],
            [-0.75, 0.13],
          ],
          0.1,
          GREEN,
        ),
        0.05,
        0.68,
        0,
      );
      turn(s, 0, -0.25, 0.05);
    },
  ],
  troco: [
    '#d6ecc4',
    '#7fb27a',
    () => {
      [BLUE, RED, '#1f8a78'].forEach((c, i) => {
        const n = new THREE.Group();
        put(box(1.35, 0.72, 0.03, c, 0.02), 0, 0, 0, n);
        put(box(1.2, 0.57, 0.035, PAPER, 0.02), 0, 0, 0, n);
        put(box(1.12, 0.49, 0.04, c, 0.02), 0, 0, 0, n);
        put(turn(cyl(0.17, 0.17, 0.045, PAPER), Math.PI / 2), 0, 0, 0.002, n);
        add(turn(n, 0, 0, 0.5 - i * 0.32), -0.3 + i * 0.24, 0.42 - i * 0.12, i * 0.08);
      });
      for (const [x, y, c] of [
        [-0.42, -0.5, GOLD],
        [0.12, -0.62, '#d5dae2'],
        [0.6, -0.42, GOLD],
      ] as const) {
        add(turn(cyl(0.29, 0.29, 0.09, c), Math.PI / 2 - 0.25), x, y, 0.5);
        add(turn(cyl(0.21, 0.21, 0.1, mat(c, { roughness: 0.25 })), Math.PI / 2 - 0.25), x, y, 0.51);
      }
    },
  ],
};

export function capa(id: string, larga = false) {
  const [top, bottom, draw] = capas[id]!;
  sky(top, bottom);
  // O meio (quadrado) mostra de -1,08 a 1,08; os lados são só respiro para a capa larga.
  look([0, 0.7, 7], [0, 0, 0], larga ? 26 : 17.6);
  light([-3, 5, 6], 3, [0, 0, 0], 2.4, 1.9);
  draw();
  scene.add(g);
  renderer.render(scene, cam);
}
