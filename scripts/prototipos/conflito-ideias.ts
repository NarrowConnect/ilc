// As vinte ideias da versão 3 do plano do Conflito (doc 59). Só para as imagens do plano.
import * as THREE from 'three';
import { ball, box, cyl, HAIRS, mat, mesh, person, put, rod, SKINS } from '../../apps/web/src/arcade/kit';
import type { Pose, Rank } from '../../apps/web/src/conflict/services/trooper';
import { AZUL, OURO, RUBRO, sorte, type Campo, MEXE, anda, type P } from './conflito-pecas';

const PI = Math.PI;
type V = [number, number, number];
export interface Quadro {
  de: V;
  para: V;
  fov: number;
  luz?: string;
  selos?: { p: V; t?: string; i?: string; c?: 'dg' | 'ini' | 'ami' | 'alvo' | ''; g?: boolean }[];
}
const VIVA: Pose = { right: [-0.2, 0.72, 0.1] };
const FARDO = '#8a5f3d';

function fundo(c: Campo, z = -5, n = 60) {
  c.bosque(n, (x, b) => b < z || (Math.abs(x) > 9 && b < 4), 'arvore', 0.95);
}
export function gente(c: Campo, x: number, z: number, r: number, i: number, viva = true) {
  const p = person({
    skin: SKINS[i % 4]!,
    hair: HAIRS[i % 5]!,
    shirt: ['#4d93e6', '#c86b9a', '#5fae6e', '#a47bd1', '#e08a2e', '#f2f4f7'][i % 6]!,
    pants: i % 2 ? '#3a4766' : '#6b5a4a',
    style: i % 4,
  });
  if (viva) {
    p.joints.arms[i % 2]!.rotation.z = i % 2 ? 2.6 : -2.6;
    if (i % 3 === 0) p.joints.arms[1 - (i % 2)]!.rotation.z = i % 2 ? -2.5 : 2.5;
  }
  if (viva)
    MEXE.push((t) => {
      p.joints.arms[i % 2]!.rotation.z = (i % 2 ? 1 : -1) * (2.6 + Math.sin(t * 9 + i) * 0.35);
      p.position.y = c.alt(x, z) + Math.abs(Math.sin(t * 5 + i * 1.7)) * 0.1;
    });
  return c.por(p, x, z, r, 0.56);
}
function soldado(c: Campo, x: number, z: number, r: number, cor = OURO, p: Pose = {}, k: Rank = 'recruta') {
  return c.heroi(k, x, z, r, cor, 1.4).pose(p);
}
function fogueira(c: Campo, x: number, z: number) {
  for (let i = 0; i < 4; i++)
    c.por(cyl(0.06, 0.06, 0.7, '#6b4a30'), x, z, (i * PI) / 4, 1, 0.08).rotation.z = PI / 2;
  for (const [h, r, cor] of [
    [0.32, 0.24, '#e0662c'],
    [0.38, 0.17, '#ff9a33'],
    [0.42, 0.1, '#ffe27a'],
  ] as const)
    c.por(
      new THREE.Mesh(new THREE.ConeGeometry(r, h * 1.7, 7), new THREE.MeshBasicMaterial({ color: cor })),
      x,
      z + (h - 0.3),
      0,
      1,
      h,
    );
  for (let i = 0; i < 8; i++)
    c.pedra(x + Math.cos((i / 8) * PI * 2) * 0.45, z + Math.sin((i / 8) * PI * 2) * 0.45, 0.11);
  const l = new THREE.PointLight('#ffa04a', 6, 6);
  l.position.set(x, 1.1, z);
  c.g.add(l);
}
function cachorro(c: Campo, x: number, z: number, r: number, cheira = true) {
  const g = new THREE.Group();
  const pelo = '#b9793f';
  put(box(0.34, 0.34, 0.62, pelo, 0.12), 0, 0.42, 0, g);
  put(box(0.37, 0.3, 0.3, '#e0b030', 0.08), 0, 0.45, 0.02, g);
  for (const a of [-0.1, 0.1])
    for (const b of [-0.24, 0.24]) put(box(0.11, 0.28, 0.12, pelo, 0.04), a, 0.14, b, g);
  const h = new THREE.Group();
  put(box(0.27, 0.26, 0.27, pelo, 0.09), 0, 0, 0, h);
  put(box(0.15, 0.13, 0.2, '#ead0a8', 0.05), 0, -0.05, 0.19, h);
  put(ball(0.035, '#20242e'), 0, -0.01, 0.3, h);
  for (const a of [-1, 1]) {
    put(box(0.07, 0.2, 0.12, '#7a4a28', 0.03), a * 0.15, 0.03, -0.02, h).rotation.z = a * 0.2;
    put(ball(0.026, '#20242e'), a * 0.075, 0.05, 0.135, h);
  }
  put(h, 0, cheira ? 0.42 : 0.72, 0.42, g);
  h.rotation.x = cheira ? 0.5 : 0;
  put(cap2(0.045, 0.24, pelo), 0, 0.68, -0.38, g).rotation.x = -0.6;
  return c.por(g, x, z, r, 1.25);
}
const cap2 = (r: number, l: number, cor: string) => mesh(new THREE.CapsuleGeometry(r, l, 4, 10), cor);
function trilhos(c: Campo, z: number) {
  for (let i = 0; i < 44; i++) c.por(box(0.2, 0.08, 1.5, '#6b4a30', 0.01), -13 + i * 0.6, z, 0, 1, 0.04);
  for (const k of [-0.45, 0.45]) put(box(28, 0.09, 0.09, '#8d98a8', 0.01), 0, 0.17, z + k, c.g);
}
function vagao(c: Campo, x: number, z: number, frente: boolean) {
  const g = new THREE.Group();
  const [aco, esc] = ['#6d4a4a', '#4b3638'];
  put(box(3.1, 0.3, 1.4, '#2f3540', 0.03), 0, 0.5, 0, g);
  put(box(2.9, 1.05, 1.3, aco, 0.05), 0, 1.15, 0, g);
  for (let i = 0; i < 5; i++) put(box(0.08, 1.06, 1.36, esc, 0.01), -1.3 + i * 0.65, 1.15, 0, g);
  for (const k of [-1, -0.35, 0.35, 1])
    for (const s of [-0.72, 0.72]) put(cyl(0.3, 0.3, 0.1, '#23282f'), k, 0.34, s, g).rotation.x = PI / 2;
  if (frente) {
    put(cyl(0.5, 0.5, 1.5, esc), 0.75, 1.85, 0, g).rotation.z = PI / 2;
    put(cyl(0.18, 0.13, 0.6, '#23282f'), 1.1, 2.5, 0, g);
    put(box(1, 1, 1.2, aco, 0.04), -0.85, 2.1, 0, g);
    put(box(1.2, 0.12, 1.4, RUBRO, 0.03), -0.85, 2.66, 0, g);
    put(new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.9, 4), mat('#8d98a8')), 1.85, 0.55, 0, g).rotation.set(
      0,
      PI / 4,
      -PI / 2,
    );
  } else {
    put(cyl(0.6, 0.66, 0.42, esc), 0, 1.88, 0, g);
    const b = put(cyl(0.1, 0.12, 1.5, '#8d98a8'), 0, 2.05, 0.85, g);
    b.rotation.x = 1.35;
    put(box(0.5, 0.36, 0.06, RUBRO, 0.02), -0.85, 1.25, 0.7, g);
  }
  return c.por(g, x, z, 0, 1, 0.1);
}
export function ourico(c: Campo, x: number, z: number) {
  const g = new THREE.Group();
  for (const [a, b] of [
    [
      [-0.45, 0, -0.3],
      [0.45, 0.85, 0.3],
    ],
    [
      [0.45, 0, -0.3],
      [-0.45, 0.85, 0.3],
    ],
    [
      [0, 0, 0.55],
      [0, 0.85, -0.45],
    ],
  ] as [V, V][])
    g.add(rod(a, b, 0.075, '#5d6676'));
  c.por(g, x, z, sorte(x, z) * 2);
}
export function obra(c: Campo, x: number, z: number, r: number) {
  const g = new THREE.Group();
  put(box(2.5, 0.14, 2, '#b3ab9c', 0.02), 0, 0.07, 0, g);
  for (const a of [-1.1, 0, 1.1])
    for (const b of [-0.85, 0.85]) put(box(0.12, 1.5, 0.12, '#d9a45f', 0.01), a, 0.85, b, g);
  for (const b of [-0.85, 0.85]) put(box(2.4, 0.12, 0.12, '#d9a45f', 0.01), 0, 1.62, b, g);
  put(box(1.1, 1.2, 0.09, '#e9dcc0', 0.01), -0.55, 0.76, 0.85, g);
  for (const a of [-1.1, 0, 1.1])
    for (const s of [-1, 1]) g.add(rod([a, 1.62, s * 0.9], [a, 2.35, 0], 0.055, '#c98f4c'));
  g.add(rod([-1.2, 2.35, 0], [1.2, 2.35, 0], 0.055, '#c98f4c'));
  for (let i = 0; i < 4; i++)
    put(box(1.05, 0.06, 0.24, '#c0563f', 0.01), -0.6, 1.75 + i * 0.17, 0.78 - i * 0.21, g).rotation.x = 0.68;
  c.por(g, x, z, r);
}
function ruina(c: Campo, x: number, z: number, r = 0) {
  const g = new THREE.Group();
  for (const [a, h, b, w] of [
    [-1, 1.3, -0.8, 0.5],
    [-0.5, 0.9, -0.8, 0.5],
    [0.5, 0.6, -0.8, 0.5],
    [1, 1, -0.8, 0.5],
    [-1.1, 0.7, 0, 0.25],
    [1.1, 0.4, 0.3, 0.25],
  ] as const)
    put(box(w, h, w < 0.4 ? 1.1 : 0.2, '#d8c9ae', 0.02), a, h / 2, b, g);
  for (let i = 0; i < 12; i++)
    put(
      box(0.3, 0.2, 0.24, i % 3 ? '#b9ab92' : '#a5523f', 0.02),
      (sorte(i, x) - 0.5) * 2.4,
      0.1,
      (sorte(i, 4) - 0.4) * 1.7,
      g,
    ).rotation.set(0, i, sorte(i, 2) * 0.6);
  c.por(g, x, z, r);
}
function tinta(c: Campo, x: number, z: number, cor: string, s: number) {
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const d = i ? s * (0.75 + sorte(i, x) * 0.7) : 0;
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(i ? s * 0.25 * (0.5 + sorte(i, z)) : s, 20).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({ color: cor }),
    );
    c.por(m, x + Math.cos(a) * d, z + Math.sin(a) * d, 0, 1, 0.05 + i * 0.002);
  }
}
function aviao(c: Campo, x: number, y: number, z: number, r: number) {
  const g = new THREE.Group();
  put(mesh(new THREE.CapsuleGeometry(0.42, 2.6, 6, 16), '#f2f4f7'), 0, 0, 0, g).rotation.x = PI / 2;
  put(box(5.2, 0.1, 0.8, '#e0b030', 0.03), 0, 0.2, 0.3, g);
  put(box(1.8, 0.08, 0.45, '#e0b030', 0.03), 0, 0.2, -1.5, g);
  put(box(0.08, 0.8, 0.55, '#1f3a68', 0.03), 0, 0.6, -1.5, g);
  put(box(0.5, 0.22, 0.4, '#2c3f5c', 0.05), 0, 0.3, 1.2, g);
  for (const a of [-1.4, 1.4]) {
    put(cyl(0.17, 0.17, 0.7, '#8d98a8'), a, 0.12, 0.6, g).rotation.x = PI / 2;
    put(
      new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 24),
        new THREE.MeshBasicMaterial({ color: '#dfe6ee', transparent: true, opacity: 0.5, side: 2 }),
      ),
      a,
      0.12,
      0.97,
      g,
    );
  }
  put(g, x, y, z, c.g);
  g.rotation.set(0, r, 0.12);
  anda([g], r, 1);
}
function paraquedas(c: Campo, x: number, y: number, z: number, cor = OURO) {
  const g = new THREE.Group();
  put(
    mesh(
      new THREE.SphereGeometry(0.85, 14, 7, 0, PI * 2, 0, PI / 2),
      new THREE.MeshLambertMaterial({ color: cor, side: 2, flatShading: true }),
    ),
    0,
    1.2,
    0,
    g,
  ).scale.y = 0.75;
  for (const a of [-0.8, 0.8])
    for (const b of [-0.3, 0.3]) g.add(rod([a, 1.22, b], [0, 0.3, 0], 0.014, '#f2f4f7'));
  put(box(0.55, 0.45, 0.55, '#b98a50', 0.02), 0, 0.1, 0, g);
  put(box(0.57, 0.1, 0.57, '#f2f4f7', 0.01), 0, 0.1, 0, g);
  put(g, x, y, z, c.g);
  MEXE.push((t) => {
    g.position.y = y - (t - 1.2) * 0.35;
    g.rotation.z = Math.sin(t * 2 + x) * 0.12;
  });
}
function mesaMapa(c: Campo) {
  const g = new THREE.Group();
  put(box(6.4, 0.3, 4, FARDO, 0.05), 0, 1, 0, g);
  for (const a of [-2.9, 2.9])
    for (const b of [-1.7, 1.7]) put(box(0.3, 1, 0.3, '#6b4a30', 0.02), a, 0.5, b, g);
  put(box(6, 0.06, 3.6, '#f3e6c4', 0.02), 0, 1.18, 0, g);
  for (const [x, z, w, d, k] of [
    [-1.7, -0.6, 2.2, 1.8, '#b8d48a'],
    [0.6, 0.6, 2.2, 1.7, '#cfe0a0'],
    [2, -0.7, 1.7, 1.6, '#e3b0a0'],
  ] as const)
    put(box(w, 0.03, d, k, 0.012), x, 1.22, z, g);
  put(box(6, 0.035, 0.24, '#7cc3e6', 0.01), 0, 1.23, 0.05, g).rotation.y = 0.24;
  return c.por(g, 0, 0);
}
const NOMES = {
  muralha: '#7c8694',
  neblina: '#5f8f6a',
  trovao: '#c0504d',
  ferrugem: '#b5652f',
  pressa: '#8a5cc2',
  espelho: '#2f3f63',
};
export type Coronel = keyof typeof NOMES;
/** Retrato de cada coronel, com o jeito dele em volta. */
export const RETRATO =
  (k: Coronel) =>
  (c: Campo): Quadro => {
    const cor = NOMES[k];
    c.chao();
    fundo(c, -3.6, 70);
    const p: Record<Coronel, Pose> = {
      muralha: { left: [0.06, 0.4, 0.15], right: [-0.06, 0.38, 0.15] },
      neblina: { right: [-0.03, 0.62, 0.14], face: 0.3 },
      trovao: { right: [-0.14, 0.78, 0.1] },
      ferrugem: { left: [0.2, 0.33, 0.05], right: [-0.2, 0.33, 0.05] },
      pressa: {
        right: [-0.1, 0.5, 0.28],
        lean: 0.15,
        leftFoot: [0.07, 0, 0.12],
        rightFoot: [-0.07, 0, -0.1],
      },
      espelho: { left: [0.2, 0.33, 0.05], right: [-0.06, 0.52, 0.17] },
    };
    c.heroi('comandante', 0, 1.2, 0.15, cor, 2.5).pose(p[k]);
    if (k === 'muralha') {
      c.muro([-5, -0.9], [5, -0.9]);
      c.torre(-2.3, -1.2, cor);
      c.torre(2.4, -1.2, cor);
    }
    if (k === 'neblina') {
      for (const [x, z] of [
        [-2, 0.2],
        [2.1, -0.2],
        [-1.2, -1.4],
        [1.1, -1.9],
      ] as P[])
        c.fumo(x, 0.1, z, 6, '#e8ecef', 0.55, 1.1);
      c.mata([
        [-2.6, 0.9, 0.7, 'pinheiro'],
        [2.7, 0.9, 0.7, 'pinheiro'],
      ]);
    }
    if (k === 'trovao') {
      c.canhao(-1.8, 0.2, 0.3, cor).scale.setScalar(1.7);
      c.canhao(1.9, 0, -0.1, cor).scale.setScalar(1.7);
      c.explosao(-1.35, 1.5, 1.3, 0.3);
    }
    if (k === 'ferrugem') {
      c.carro('blindada', 1.9, -0.9, 0.3, cor, false, 3.2);
      c.carro('motorizada', -2, -0.7, 0.2, cor, false, 3);
      c.tambor(-1.3, 1.3, '#8a5f3d');
    }
    if (k === 'pressa') {
      c.pelotao(-1.7, -0.6, 0.1, cor, 6, 'marcha', false);
      c.pelotao(1.8, -0.7, -0.1, cor, 6, 'marcha', false);
      for (const x of [-1.8, 1.8]) c.fumo(x, 0, -1.6, 4, '#efe6cf', 0.3, 0.5);
    }
    if (k === 'espelho') {
      const m = new THREE.Group();
      put(box(3.4, 1.9, 0.1, '#7a5235', 0.02), 0, 1.5, 0, m);
      put(box(3.2, 1.7, 0.12, '#f3e6c4', 0.02), 0, 1.5, 0.01, m);
      for (const [x, y, q] of [
        [-1.2, 1.1, OURO],
        [-0.9, 1.95, RUBRO],
        [1.1, 1.2, OURO],
        [1.25, 1.9, RUBRO],
      ] as const)
        put(box(0.32, 0.22, 0.06, q, 0.02), x, y, 0.08, m);
      for (const [a, b] of [
        [
          [-1.2, 1.1, 0.09],
          [-0.9, 1.95, 0.09],
        ],
        [
          [1.1, 1.2, 0.09],
          [1.25, 1.9, 0.09],
        ],
      ] as [V, V][])
        m.add(rod(a, b, 0.025, '#23282f'));
      c.por(m, 0, -0.7);
    }
    return { de: [0.5, 1.9, 5.4], para: [0, 1.05, 0.4], fov: 32 };
  };

/** O céu entra antes da cena; quem não está aqui usa o de sempre. */
export const CEU: Record<string, [string, string]> = {
  'i-2': ['#4e6fa8', '#f4c79a'],
  'i-18': ['#4e88c2', '#f6d9b0'],
  'r-antes': ['#9aa7b5', '#d8d6cf'],
};
export const IDEIAS: Record<string, (c: Campo) => Quadro> = {
  'i-1'(c) {
    c.chao();
    fundo(c);
    c.bandeira(0.55, -0.7, '#2f9e6b', 2.3, 1.2);
    for (let i = 0; i < 5; i++) soldado(c, -1.7 + i * 0.85, -0.1, 0, OURO, i % 2 ? VIVA : {});
    soldado(c, -1.1, 0.85, 0.15, OURO, { left: [0.2, 0.33, 0.05], right: [-0.2, 0.33, 0.05] });
    soldado(c, 1.15, 0.85, -0.15);
    c.heroi('veterano', 0, 1.15, 0, OURO, 1.75).pose({ right: [-0.08, 0.62, 0.12] });
    c.caixa(2.6, 0.2, 0, 0.6);
    c.caixa(-2.6, 0.1, 0, 0.6);
    return {
      de: [-0.6, 2.1, 6.4],
      para: [0, 1.15, 0],
      fov: 38,
      selos: [{ p: [-0.3, 2, 1.15], t: 'Sargento Brasa', i: 'Star', c: 'dg', g: true }],
    };
  },
  'i-2'(c) {
    c.chao();
    fundo(c, -4.5);
    c.barraca(-2.9, -2, 0.4, 1.7);
    c.barraca(2.9, -2.3, -0.3, 1.7);
    fogueira(c, -1.5, 0.7);
    const senta: Pose = {
      y: -0.15,
      leftFoot: [0.09, 0, 0.2],
      rightFoot: [-0.09, 0, 0.2],
      left: [0.1, 0.25, 0.2],
      right: [-0.1, 0.25, 0.2],
    };
    soldado(c, -2.7, 0.8, PI / 2, OURO, senta);
    soldado(c, -1.7, -0.5, 0, OURO, senta);
    soldado(c, -0.5, 0.2, -PI / 2 + 0.4, OURO, senta);
    put(ball(0.17, '#f7f9fb'), 2, 0.2, 1.2, c.g);
    c.heroi('recruta', 1.3, 1.4, 1.5, OURO, 1.4).walk(0.25);
    c.heroi('recruta', 3.1, 0.5, -1.2, OURO, 1.4).walk(0.7);
    c.heroi('recruta', 2.6, 2.2, -2.6, OURO, 1.4).pose({ right: [-0.2, 0.72, 0.1], left: [0.2, 0.72, 0.1] });
    return { de: [-0.4, 3.6, 7.6], para: [0.2, 0.6, 0], fov: 38, luz: '#ffcf9a' };
  },
  'i-3'(c) {
    c.chao([
      [
        [0, 13],
        [0, -9],
      ],
    ]);
    fundo(c);
    cachorro(c, -0.3, 1.3, PI - 0.6);
    c.anel(0.75, -0.2, 0.75, '#ff6b5e', 0.35);
    c.por(cyl(0.3, 0.34, 0.12, '#4a4d55'), 0.75, -0.2, 0, 1, 0.08);
    c.por(cyl(0.08, 0.08, 0.1, '#c8483c'), 0.75, -0.2, 0, 1, 0.17);
    soldado(c, -1.7, 1.9, PI - 0.7, OURO, { right: [-0.1, 0.5, 0.25] });
    c.pelotao(-0.6, 4, PI, OURO, 4, 'parado', false);
    return {
      de: [2.9, 2.2, 5.2],
      para: [-0.2, 0.45, 0.5],
      fov: 36,
      selos: [{ p: [0.75, 0.75, -0.2], t: 'Armadilha', i: 'TriangleAlert', c: 'ini', g: true }],
    };
  },
  'i-4'(c) {
    c.chao();
    const s = new THREE.Group();
    put(box(9, 4.4, 0.2, '#46546e', 0.02), 0, 2.2, -0.6, s);
    put(box(9, 0.12, 6, '#a8764a', 0.01), 0, 0.02, 2, s);
    for (const y of [1, 2.3]) put(box(6.4, 0.12, 0.9, '#7a5235', 0.02), 0, y, 0, s);
    c.por(s, 0, 0);
    const pe = (x: number, y: number, o: THREE.Object3D) => put(o, x, y, 0.1, s);
    [-2.6, -1.6].forEach((x, i) => {
      const m = new THREE.Group();
      put(cyl(0.3, 0.3, 0.08, i ? '#c9ced6' : OURO), 0, 0.45, 0, m).rotation.x = PI / 2;
      put(cyl(0.17, 0.17, 0.1, i ? '#eef1f5' : '#ffe08a'), 0, 0.45, 0.01, m).rotation.x = PI / 2;
      put(box(0.2, 0.34, 0.05, RUBRO, 0.01), 0, 0.85, 0, m);
      put(box(0.5, 0.12, 0.3, '#2f3540', 0.02), 0, 0.08, 0, m);
      pe(x, 1.05, m);
    });
    const t = new THREE.Group();
    put(cyl(0.38, 0.2, 0.5, OURO), 0, 0.75, 0, t);
    put(cyl(0.06, 0.06, 0.3, OURO), 0, 0.35, 0, t);
    put(cyl(0.26, 0.3, 0.16, '#2f3540'), 0, 0.12, 0, t);
    for (const k of [-0.42, 0.42]) put(mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 18), OURO), k, 0.78, 0, t);
    pe(0, 1.05, t);
    [1.5, 2.6].forEach((x, i) => {
      const m = new THREE.Group();
      const cr = i ? NOMES.trovao : NOMES.muralha;
      put(cyl(0.34, 0.3, 0.2, cr), 0, 0.42, 0, m);
      put(cyl(0.44, 0.42, 0.13, cr), 0, 0.58, 0, m);
      put(box(0.42, 0.04, 0.28, '#20242e', 0.02), 0, 0.34, 0.32, m);
      put(ball(0.07, OURO), 0, 0.46, 0.33, m);
      put(cyl(0.2, 0.24, 0.3, '#2f3540'), 0, 0.15, 0, m);
      pe(x, 1.05, m);
    });
    for (const [x, cor] of [
      [-2.2, RUBRO],
      [0, '#8a5cc2'],
      [2.2, '#5f8f6a'],
    ] as const) {
      put(box(1.3, 0.85, 0.05, cor, 0.01), x, 3.4, -0.44, s);
      put(ball(0.14, '#fff3cf'), x, 3.4, -0.42, s).scale.z = 0.3;
      put(cyl(0.035, 0.035, 1.7, '#e6d3a8'), x, 3.86, -0.42, s).rotation.z = PI / 2;
    }
    c.carro('blindada', 0, 0, 0.8, OURO, false, 1.3);
    c.g.children.at(-1)!.position.y = 2.33;
    c.g.children.at(-2)!.position.y = 2.33;
    soldado(c, -2.2, 2.1, PI - 0.4, OURO, {}, 'veterano');
    return { de: [0.6, 2.7, 7.6], para: [0, 2, 0], fov: 34 };
  },
  'i-5'(c) {
    c.chao();
    fundo(c);
    c.muro([-6, -1.5], [6, -1.5]);
    for (const [k, x, z, r] of [
      ['muralha', -2.3, 0, 0.3],
      ['trovao', 0, 0.8, 0],
      ['neblina', 2.3, 0, -0.3],
    ] as const)
      c.heroi('comandante', x, z, r, NOMES[k], 2).pose(
        k === 'trovao'
          ? { right: [-0.14, 0.78, 0.1] }
          : { left: [0.06, 0.4, 0.15], right: [-0.06, 0.38, 0.15] },
      );
    return {
      de: [0, 1.5, 6.2],
      para: [0, 1.05, 0],
      fov: 38,
      selos: [
        { p: [-2.3, 2.1, 0], t: 'Muralha', c: 'ini', i: 'Shield', g: true },
        { p: [0, 2.15, 0.8], t: 'Trovão', c: 'ini', i: 'Zap', g: true },
        { p: [2.3, 2.1, 0], t: 'Neblina', c: 'ini', i: 'CloudFog', g: true },
      ],
    };
  },
  'i-6'(c) {
    c.chao([
      [
        [0, 13],
        [0, -9],
      ],
    ]);
    fundo(c, -6);
    for (const [x, z] of [
      [-2.4, -0.4],
      [-1.2, -0.1],
      [0, -0.4],
      [1.2, -0.1],
      [2.4, -0.4],
      [-0.6, -1.3],
      [0.7, -1.4],
    ] as P[])
      ourico(c, x, z);
    c.pelotao(-2, -3.4, 0, RUBRO, 6, 'combate', false);
    c.canhao(1.8, -3.2, -0.1, RUBRO);
    c.sacos(1.8, -2.4, 5);
    c.carro('blindada', -1.1, 2.7, PI, OURO);
    c.carro('blindada', 1.4, 3, PI, OURO);
    return {
      de: [-3.6, 4.2, 7.4],
      para: [0.1, 0.4, -0.4],
      fov: 38,
      selos: [{ p: [0.2, 1.4, -0.6], t: 'Barreira contra veículos', i: 'Shield', c: 'ini', g: true }],
    };
  },
  'i-7'(c) {
    c.chao();
    trilhos(c, 0);
    vagao(c, 3.3, 0, true);
    vagao(c, 0, 0, false);
    vagao(c, -3.3, 0, false);
    c.explosao(-0.9, 0.9, 0.9, 0.75);
    c.fumo(4.45, 2.9, 0, 8, '#4c4e55', 0.3, 2);
    c.pelotao(-2.4, 3.4, PI - 0.3, OURO, 6, 'combate', false);
    c.carro('blindada', 2.4, 3.6, PI + 0.3, OURO);
    c.tiros([2.3, 3], [0.6, 0.8], 3);
    fundo(c, -4);
    return {
      de: [6, 4, 8.4],
      para: [0.4, 0.9, 0.4],
      fov: 38,
      selos: [{ p: [0, 2.8, 0], t: 'Torre 2 de 3', i: 'Target', c: 'ini', g: true }],
    };
  },
  'i-8'(c) {
    c.chao([
      [
        [0, 13],
        [0, -12],
      ],
    ]);
    c.muro([-5.4, 0], [-1, 0], '#b3ab9c');
    c.muro([1, 0], [5.4, 0], '#b3ab9c');
    c.torre(-1.4, 0.7, OURO);
    c.torre(1.4, 0.7, OURO);
    c.barraca(-3.8, 3, 0.2, 1.4);
    c.casa('armazem', 4, 3, 0, 1.6);
    c.bandeira(0, 3.2, '#1f3a68', 3);
    c.pelotao(-3, 1, PI, OURO, 6, 'combate', false);
    c.pelotao(3, 1, PI, OURO, 6, 'combate', false);
    for (const x of [-3.2, -2, 2, 3.2]) ourico(c, x, -1.8);
    c.pelotao(-2.6, -4.4, 0, RUBRO, 8, 'marcha', false);
    c.pelotao(2.8, -4.2, 0, RUBRO, 8, 'marcha', false);
    c.carro('mecanizada', 0, -4.8, 0, RUBRO);
    c.tiros([-2.8, 0.6], [-2.6, -3.8], 4);
    c.tiros([2.8, 0.6], [2.8, -3.6], 4, 2);
    fundo(c, -7);
    return { de: [-4.6, 7, 9.6], para: [0, 0.2, -0.6], fov: 40 };
  },
  'i-9'(c) {
    c.chao([
      [
        [0, 13],
        [0, 1],
        [4, -4],
      ],
      [
        [0, 1],
        [-4.4, -1.6],
      ],
    ]);
    c.casa('casa_grande', -4.4, -2.4, 0.2, 2);
    c.fumo(-4, 1.6, -2.6, 8, '#5b5d63', 0.45, 2.6);
    gente(c, -3, -0.4, 0.6, 0);
    gente(c, -3.7, 0.1, 0.4, 3);
    c.torre(4.6, -3.6);
    c.deposito(3, -5, -0.2);
    c.pelotao(0, 3.2, PI, OURO, 8, 'parado', false);
    c.seta(
      [
        [-0.5, 1.9],
        [-1.4, 0.9],
        [-2.4, 0.3],
      ],
      '#ffffff',
      0.4,
    );
    c.seta(
      [
        [0.5, 1.9],
        [1.6, 0.2],
        [2.8, -2.2],
      ],
      '#ff6b5e',
      0.4,
    );
    fundo(c, -6);
    return {
      de: [-0.4, 5, 8.6],
      para: [0, 0.5, -1],
      fov: 38,
      selos: [
        { p: [-3.4, 1.3, -0.2], t: 'Ajudar: +1 aliado', i: 'HeartHandshake', c: 'alvo', g: true },
        { p: [3.2, 1.9, -4.6], t: 'Seguir: chega antes', i: 'Bomb', c: 'ini', g: true },
      ],
    };
  },
  'i-10'(c) {
    c.chao();
    aviao(c, 1.6, 5.5, -2.8, -1.1);
    paraquedas(c, -1.6, 2.7, -0.6);
    paraquedas(c, 0.4, 1.5, 0.4, '#f2f4f7');
    paraquedas(c, -3.6, 3.8, -1.6, '#4d93e6');
    c.anel(0.4, 0.4, 1, '#ffffff', 0.35);
    soldado(c, -0.9, 2, PI - 0.5, OURO, { right: [-0.2, 0.72, 0.1], left: [0.2, 0.72, 0.1] });
    soldado(c, 1.9, 1.7, PI + 0.7, OURO, VIVA);
    c.pelotao(-3, 2.6, PI, OURO, 4, 'parado', false);
    fundo(c, -5);
    return { de: [-1.2, 1.8, 8.8], para: [-0.4, 2.5, 0], fov: 44 };
  },
  'i-11'(c) {
    c.chao([
      [
        [0, 13],
        [0, -9],
      ],
    ]);
    c.muro([-6, -1.6], [-2.4, -1.6]);
    c.muro([1.6, -1.6], [6, -1.6]);
    for (let i = 0; i < 18; i++) {
      const b = c.por(
        box(0.4, 0.34, 0.5, '#a8a194', 0.03),
        (sorte(i, 3) - 0.6) * 4,
        -1.6 + (sorte(i, 4) - 0.35) * 2.2,
        i,
        1,
        0.14,
      );
      b.rotation.x = i * 0.7;
    }
    const t = new THREE.Group();
    put(cyl(0.16, 0.26, 3.6, '#7a5235'), 0, 0.3, 0, t).rotation.z = PI / 2;
    for (const [a, r] of [
      [-1.3, 0.75],
      [-2, 0.85],
      [-2.7, 0.6],
    ] as const)
      put(mesh(new THREE.IcosahedronGeometry(r, 1), mat('#6aa556', { flatShading: true })), a, 0.6, 0, t);
    c.por(t, 2, 1.7, 0.35);
    for (const [x, z] of [
      [-2.6, 1.6],
      [-3.6, 2.4],
      [-3.4, 0.9],
    ] as P[]) {
      for (const [h, r, cor] of [
        [0.4, 0.4, '#e0662c'],
        [0.46, 0.27, '#ff9a33'],
        [0.5, 0.15, '#ffe27a'],
      ] as const)
        c.por(
          new THREE.Mesh(new THREE.ConeGeometry(r, h * 2.2, 7), new THREE.MeshBasicMaterial({ color: cor })),
          x,
          z + (h - 0.4) * 2,
          0,
          1,
          h,
        );
      c.fumo(x, 1, z, 5, '#5b5d63', 0.3, 1.6);
    }
    const cr = c.por(cyl(0.95, 0.95, 0.05, '#5d4a38'), -0.4, 0.5, 0, 1, 0.05);
    cr.receiveShadow = true;
    for (let i = 0; i < 12; i++)
      c.pedra(-0.4 + Math.cos(i * 0.53) * 1.05, 0.5 + Math.sin(i * 0.53) * 1.05, 0.2, '#8a6f52');
    c.pelotao(0.6, 4, PI, OURO, 6, 'marcha', false);
    fundo(c, -4.5);
    return { de: [-3.4, 4.6, 8], para: [0, 0.4, 0], fov: 38 };
  },
  'i-12'(c) {
    c.chao([
      [
        [0, 13],
        [0.4, -12],
      ],
    ]);
    c.muro([-7, -6], [-1.2, -6]);
    c.muro([1.6, -6], [7, -6]);
    c.torre(-1.6, -6.4);
    c.torre(2, -6.4);
    c.bandeira(0.4, -8, RUBRO, 3);
    c.explosao(3.4, 0.3, -4.4, 0.9);
    c.pelotao(-1.6, -4.6, 0, RUBRO, 4, 'combate', false);
    c.tiros([-0.2, 0.2], [-1.6, -4.2], 4);
    c.heroi('veterano', 0.55, 2.5, PI - 0.05, OURO, 1.5, true).pose({
      left: [0.02, 0.4, 0.18],
      right: [-0.06, 0.315, 0.145],
      lean: 0.1,
    });
    for (const [x, z] of [
      [-0.7, 1.4],
      [1.6, 1.2],
      [-0.2, 0.2],
      [1, -0.2],
    ] as P[])
      c.heroi('recruta', x, z, PI, OURO, 1.45, true).walk(x, {
        left: [0.02, 0.4, 0.18],
        right: [-0.06, 0.315, 0.145],
      });
    fundo(c, -8);
    return { de: [-0.5, 1.7, 5.2], para: [0.4, 0.75, -3], fov: 48 };
  },
  'i-13'(c) {
    c.chao();
    fundo(c);
    mesaMapa(c);
    const pt: [number, number, string][] = [
      [-2.5, 0.9, OURO],
      [-1.4, -0.7, OURO],
      [-0.1, 0.7, OURO],
      [1.1, -0.5, '#f2f4f7'],
      [2.4, -1, RUBRO],
    ];
    pt.forEach(([x, z, cor], i) => {
      const f = new THREE.Group();
      put(cyl(0.035, 0.035, 0.95, '#23282f'), 0, 0.47, 0, f);
      put(box(0.5, 0.3, 0.04, cor, 0.01), 0.26, 0.8, 0, f);
      put(cyl(0.17, 0.2, 0.07, cor), 0, 0.03, 0, f);
      put(f, x, c.alt(0, 0) + 1.26, z, c.g);
      const n = pt[i + 1];
      if (n)
        for (let k = 1; k < 7; k++)
          put(
            box(0.12, 0.03, 0.08, i < 2 ? '#1b2230' : '#8d867a', 0.01),
            x + ((n[0] - x) * k) / 7,
            c.alt(0, 0) + 1.27,
            z + ((n[1] - z) * k) / 7,
            c.g,
          ).rotation.y = -Math.atan2(n[1] - z, n[0] - x);
    });
    c.heroi('veterano', -2.2, -2.5, 0.2, OURO, 3.6).pose({ right: [-0.1, 0.5, 0.28], lean: 0.2 });
    c.heroi('comandante', 0.5, -2.6, -0.1, OURO, 3.6).pose({ right: [-0.03, 0.6, 0.14] });
    return { de: [-0.6, 4.8, 7], para: [0, 1.25, -0.6], fov: 38 };
  },
  'i-14'(c) {
    c.chao();
    fundo(c);
    for (const [x, h, cor, t] of [
      [0, 1.3, OURO, 0],
      [-1.6, 0.9, '#c9ced6', 1],
      [1.6, 0.6, '#b98556', 2],
    ] as const) {
      c.por(box(1.5, h, 1.3, '#eef1f5', 0.04), x, 0, 0, 1, h / 2);
      c.por(box(1.5, 0.14, 1.32, cor, 0.02), x, 0, 0, 1, h - 0.05);
      const s = c.heroi('recruta', x, 0, 0, [OURO, AZUL, '#2f9e6b'][t]!, 1.7);
      s.position.y += h;
      s.pose(t ? VIVA : { right: [-0.2, 0.74, 0.1], left: [0.2, 0.74, 0.1] });
    }
    for (let i = 0; i < 46; i++)
      put(
        box(0.09, 0.09, 0.02, [OURO, RUBRO, AZUL, '#2f9e6b'][i % 4]!, 0.005),
        (sorte(i, 1) - 0.5) * 7,
        0.6 + sorte(i, 2) * 3.4,
        (sorte(i, 3) - 0.3) * 2,
        c.g,
      ).rotation.set(i, i * 2, i);
    for (let i = 0; i < 4; i++) {
      gente(c, -3.9 + i * 0.7, 1.6 - i * 0.15, 2.4, i);
      gente(c, 3.9 - i * 0.7, 1.6 - i * 0.15, -2.4, i + 2);
    }
    return { de: [0, 2.2, 7.6], para: [0, 1.5, 0], fov: 36 };
  },
  'i-15'(c) {
    c.chao();
    for (const [x, z, h] of [
      [-2.4, -1.6, 2.2],
      [-1.2, -2, 1.4],
      [1.4, -2, 2.4],
      [2.6, -1.4, 1.1],
    ] as const) {
      c.por(cyl(0.26, 0.3, h, '#d8c9ae', 10), x, z, 0, 1, h / 2);
      c.por(box(0.75, 0.2, 0.75, '#c9b896', 0.02), x, z, 0.1, 1, h);
    }
    c.por(box(1.6, 0.2, 0.7, '#c9b896', 0.02), 0.2, -2.1, 0.2, 1, 0.15);
    const b = new THREE.Group();
    put(box(1, 0.5, 0.65, FARDO, 0.03), 0, 0.25, 0, b);
    const tp = put(box(1, 0.12, 0.65, '#a8764a', 0.03), 0, 0.72, -0.3, b);
    tp.rotation.x = -1;
    for (const k of [-0.36, 0.36]) put(box(0.09, 0.52, 0.68, OURO, 0.01), k, 0.25, 0, b);
    put(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 10),
        new THREE.MeshBasicMaterial({ color: '#ffe79a' }),
      ),
      0,
      0.46,
      0,
      b,
    ).scale.y = 0.5;
    c.por(b, 0.2, -0.3, 0.2, 1.3);
    const l = new THREE.PointLight('#ffdf80', 12, 5);
    l.position.set(0.2, 1.3, 0.3);
    c.g.add(l);
    soldado(c, -1.2, 1, 2.4, '#6f9a4c', { right: [-0.1, 0.5, 0.25] });
    c.heroi('recruta', 1.7, 0.9, -2.3, '#6f9a4c', 1.4).walk(0.25);
    c.mata([
      [-3.4, 0.4, 0.8, 'pinheiro'],
      [3.6, 0.2, 0.9, 'pinheiro'],
      [-3.8, -1.6, 1, 'pinheiro'],
      [4, -1.8, 1, 'pinheiro'],
    ]);
    c.bosque(90, (_, z) => z < -3.4, 'pinheiro', 0.95);
    return { de: [-1.4, 2.8, 6.2], para: [0.1, 0.7, -0.6], fov: 38 };
  },
  'i-16'(c) {
    c.chao([
      [
        [-14, 2.6],
        [14, 2.6],
      ],
    ]);
    obra(c, -1.4, -0.8, 0.12);
    c.casa('casa_grande', 3, -1.2, 0, 2);
    ruina(c, -5.4, -1.2, 0.2);
    soldado(c, 0.5, 0.4, -2.2, OURO, { right: [-0.08, 0.6, 0.2], left: [0.08, 0.45, 0.2] });
    soldado(c, -3, 0.7, 2.4, OURO, { right: [-0.08, 0.35, 0.24], left: [0.08, 0.35, 0.24], lean: 0.35 });
    gente(c, 1.5, 1.4, -0.4, 1);
    gente(c, 2.3, 1.2, -0.6, 2, false);
    for (let i = 0; i < 5; i++)
      c.por(box(1.5, 0.09, 0.24, '#d9a45f', 0.01), -0.8, 1.6, 0.2, 1, 0.07 + i * 0.1);
    c.carro('motorizada', 4.6, 2.6, -PI / 2, OURO);
    fundo(c, -4);
    return { de: [-0.6, 3.8, 8], para: [-0.2, 0.7, -0.4], fov: 38 };
  },
  'r-antes'(c) {
    c.chao([
      [
        [-14, 2.6],
        [14, 2.6],
      ],
    ]);
    ruina(c, -3.6, -1, 0.2);
    ruina(c, 0.2, -1.4, -0.15);
    ruina(c, 3.8, -0.9, 0.1);
    c.fumo(-3.4, 0.6, -1.4, 6, '#6b6d73', 0.35, 2);
    c.fumo(3.4, 0.6, -1.4, 6, '#6b6d73', 0.35, 2);
    for (const [x, z] of [
      [-1.4, 1.2],
      [2, 1.4],
      [-4.8, 2.4],
    ] as P[])
      c.por(cyl(0.6, 0.6, 0.05, '#5d4a38'), x, z, 0, 1, 0.04);
    for (let i = 0; i < 14; i++) c.pedra((sorte(i, 1) - 0.5) * 11, sorte(i, 2) * 4, 0.18);
    c.bosque(26, (_, z) => z < -4, 'arvore', 0.7);
    return { de: [-0.4, 5, 9.4], para: [0, 0.5, -0.4], fov: 40 };
  },
  'r-depois'(c) {
    c.chao([
      [
        [-14, 2.6],
        [14, 2.6],
      ],
    ]);
    c.casa('casa_grande', -3.8, -1.2, 0, 2);
    c.casa('posto_saude', 0.2, -1.4, 0, 1.5);
    c.casa('escola_tecnica', 4.2, -1.2, 0, 1.4);
    for (let i = 0; i < 7; i++)
      gente(c, -4 + i * 1.3, 1.1 + sorte(i) * 0.7, (sorte(i, 2) - 0.5) * 2, i, i % 2 === 0);
    c.bandeira(-1.9, 0.4, '#1f3a68', 2.6);
    c.mata([
      [-6, 0.8, 0.7, 'arvore'],
      [2.2, 0.2, 0.5, 'arvore'],
      [6.6, 0.8, 0.7, 'arvore'],
    ]);
    c.carro('motorizada', 3.6, 2.7, PI / 2, OURO);
    fundo(c, -4, 80);
    return { de: [-0.4, 5, 9.4], para: [0, 0.5, -0.4], fov: 40 };
  },
  'i-17'(c) {
    c.chao();
    c.bandeira(0, 0, '#1f3a68', 2.5, 1.2);
    c.anel(0, 0, 1.2, '#ffffff', 0.3);
    for (const [x, z, r, cor] of [
      [-3.2, 0.6, PI / 2, OURO],
      [3.2, 0.6, -PI / 2, AZUL],
      [-1.7, 3, PI - 0.5, '#2f9e6b'],
      [1.8, 3, PI + 0.5, '#8a5cc2'],
    ] as const)
      c.pelotao(x, z, r, cor, 6, 'marcha');
    c.muro([-6, -2.6], [-1.4, -2.6]);
    c.muro([1.4, -2.6], [6, -2.6]);
    fundo(c, -5);
    return {
      de: [-2.4, 6, 9.6],
      para: [0, 0.7, 0.4],
      fov: 38,
      selos: [{ p: [0, 3.5, 0], t: '31 de 40 vitórias', i: 'Users', c: 'alvo', g: true }],
    };
  },
  'i-18'(c) {
    c.rio = (x) => 0.4 + Math.sin(x * 0.3) * 0.5;
    c.chao();
    c.ponte(0, 0.4, 3.6, 0.1, true);
    c.explosao(0, 0.3, 0.4, 1.7);
    c.carro('blindada', -2.4, 3.6, PI - 0.6, OURO);
    c.heroi('veterano', 2, 3.8, PI + 0.5, OURO, 1.6).pose({
      right: [-0.2, 0.74, 0.1],
      left: [0.2, 0.74, 0.1],
    });
    c.pelotao(3.6, 4, PI + 0.4, OURO, 4, 'combate', false);
    fundo(c, -5);
    return {
      de: [1.4, 1.8, 8.4],
      para: [0, 1.4, 0],
      fov: 42,
      luz: '#ffd9a0',
      selos: [{ p: [0, 0.2, 5.4], t: '0:14 de 0:30', i: 'Play', c: 'alvo', g: true }],
    };
  },
  'i-19'(c) {
    c.chao();
    for (let i = 0; i < 16; i++)
      tinta(
        c,
        (sorte(i, 1) - 0.5) * 9,
        (sorte(i, 2) - 0.45) * 5.5,
        i % 2 ? '#3f8df0' : '#ffc21f',
        0.2 + sorte(i, 3) * 0.3,
      );
    c.sacos(-2.4, 1, 6, PI / 2 - 0.3);
    c.sacos(2.4, 0.4, 6, PI / 2 + 0.3);
    c.caixa(0, -0.6, 0, 0.9);
    c.caixa(0.3, 1.8, 0, 0.7);
    c.pelotao(-3.6, 0.9, PI / 2, OURO, 6, 'combate', false);
    c.pelotao(3.6, 0.5, -PI / 2, AZUL, 6, 'combate', false);
    for (let i = 0; i < 12; i++)
      put(
        ball(0.075, i % 2 ? '#3f8df0' : '#ffc21f'),
        (sorte(i, 5) - 0.5) * 4,
        0.6 + sorte(i, 6) * 0.7,
        (sorte(i, 7) - 0.3) * 2,
        c.g,
      );
    fundo(c, -4);
    return { de: [0, 4.8, 7.6], para: [0, 0.4, 0.1], fov: 40 };
  },
  'i-20'(c) {
    c.t = 'cidade';
    c.manchas = [[0, 1, 40, 3, '#7b8492']];
    c.chao();
    for (const [k, x, r] of [
      ['casa_grande', -8, 0],
      ['teatro', -4, 0],
      ['banco_central', 0.4, 0],
      ['casa_grande', 4.6, 0],
      ['escola_tecnica', 8, 0],
    ] as const)
      c.casa(k, x, -3.6, r, 1.9);
    c.heroi('comandante', 4, 1, PI / 2, OURO, 1.6).walk(0.2, VIVA);
    c.pelotao(1.8, 1, PI / 2, OURO, 8, 'marcha', false);
    c.pelotao(-0.6, 1, PI / 2, AZUL, 8, 'marcha', false);
    c.carro('blindada', -3.4, 1, PI / 2, OURO);
    c.bandeira(3.1, 0.2, '#1f3a68', 2.6);
    for (let i = 0; i < 11; i++) {
      gente(c, -5 + i * 1, -1.2, 0, i);
      if (i > 1 && i < 9) gente(c, -5 + i * 1.05, 3.2 + (i % 2) * 0.3, PI, i + 1);
    }
    for (let i = 0; i < 90; i++)
      put(
        box(0.1, 0.1, 0.02, [OURO, RUBRO, AZUL, '#2f9e6b', '#fff'][i % 5]!, 0.005),
        (sorte(i, 1) - 0.5) * 13,
        0.7 + sorte(i, 2) * 3.4,
        -1 + sorte(i, 3) * 4,
        c.g,
      ).rotation.set(i, i * 2, i);
    return { de: [2.6, 3.8, 8.6], para: [0.4, 0.8, 0], fov: 40 };
  },
};
for (const k of Object.keys(NOMES) as Coronel[]) IDEIAS[`k-${k}`] = RETRATO(k);
