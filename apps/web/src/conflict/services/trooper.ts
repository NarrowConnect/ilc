import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import url from '../assets/tropas.glb?url';

export type Rank = 'recruta' | 'veterano' | 'comandante';
type V = [number, number, number];
const v = (a: V) => new THREE.Vector3(...a);
const sides = (n: string) => [`${n}:L`, `${n}:R`];
const bodyParts = (p: Rank) => [
  ...['cabeca', 'cabeca', 'cabeca', 'cabeca', 'cabeca', 'tronco', 'tronco'],
  ...(p === 'recruta' ? [] : ['tronco']),
  ...Array<string>(8).fill('tronco'),
  ...['braco', 'braco', 'mao', ...(p === 'recruta' ? [] : ['mao']), 'mao', 'coxa', 'coxa'].flatMap(sides),
  ...['canela', 'canela', 'canela', 'pe', 'pe'].flatMap(sides),
  ...(p === 'comandante' ? ['cabeca'] : []),
  ...Array<string>(4).fill('arma'),
];
const teamParts = (p: Rank) => [
  ...['cabeca', 'tronco', 'tronco', 'tronco', ...sides('braco'), ...sides('canela')],
  ...(p === 'comandante' ? ['tronco', 'tronco', 'tronco'] : []),
];
let glb: THREE.Group;
/** Baixa o modelo uma vez. Chame antes de criar qualquer boneco. */
export async function loadTrooper() {
  glb ??= (await new GLTFLoader().loadAsync(url)).scene;
}

/** Separa as cascas de uma malha, na ordem dos vértices. */
function shells(name: string, tint?: THREE.Color) {
  const g = (glb.getObjectByName(name) as THREE.Mesh).geometry;
  const [pos, col, ix] = [g.getAttribute('position'), g.getAttribute('color'), g.index!];
  const parent = Array.from({ length: pos.count }, (_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
  const join = (a: number, b: number) => {
    const [x, y] = [root(a), root(b)];
    parent[Math.max(x, y)] = Math.min(x, y);
  };
  for (let t = 0; t < ix.count; t += 3) {
    join(ix.getX(t), ix.getX(t + 1));
    join(ix.getX(t), ix.getX(t + 2));
  }
  const out = new Map<number, { p: number[]; c: number[] }>();
  for (let t = 0; t < ix.count; t++) {
    const i = ix.getX(t);
    const o = out.get(root(i)) ?? { p: [], c: [] };
    out.set(root(i), o);
    o.p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    const k = tint ?? { r: 1, g: 1, b: 1 };
    o.c.push(col.getX(i) * k.r, col.getY(i) * k.g, col.getZ(i) * k.b);
  }
  return [...out.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, o]) => {
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
      b.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3));
      b.computeVertexNormals();
      return b;
    });
}

const skin = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const SHOULDER: V = [0.115, 0.475, 0];
const ELBOW: V = [0.115, 0.385, 0.01];
const PALM = { L: [0.02, 0.4, 0.18] as V, R: [-0.06, 0.315, 0.145] as V };
const HIP: V = [0.05, 0.285, 0];
const KNEE: V = [0.06, 0.165, 0.02];
const ANKLE: V = [0.07, 0.04, 0];
const WAIST = 0.31;

export interface Pose {
  /** Mãos e pés, no espaço do boneco (frente em +Z, esquerda em +X). */
  left?: V;
  right?: V;
  leftFoot?: V;
  rightFoot?: V;
  y?: number;
  lean?: number;
  face?: number;
  head?: [number, number];
}

const cache = new Map<string, Map<string, THREE.BufferGeometry>>();
/** As partes prontas de uma patente com uma cor: os bonecos iguais dividem as mesmas. */
function partsOf(rank: Rank, tint: string) {
  const key = rank + tint;
  const old = cache.get(key);
  if (old) return old;
  const lists = new Map<string, THREE.BufferGeometry[]>();
  const collect = (names: string[], gs: THREE.BufferGeometry[]) =>
    gs.forEach((g, i) => lists.set(names[i]!, [...(lists.get(names[i]!) ?? []), g]));
  collect(bodyParts(rank), shells(`${rank}-parado-body`));
  collect(teamParts(rank), shells(`${rank}-parado-team`, new THREE.Color(tint)));
  const made = new Map([...lists].map(([name, gs]) => [name, mergeGeometries(gs)]));
  cache.set(key, made);
  return made;
}

/**
 * O boneco do dono com juntas (doc 49): cada parte da armadura já é uma casca separada em `tropas.glb`,
 * na ordem de `PARTS` em scripts/modelos/tropas.py. Aqui elas viram braços e pernas que se mexem.
 */
export class Trooper extends THREE.Group {
  /** O que a mão direita segura: fica na palma, com a rotação que a cena quiser. */
  hand = new THREE.Group();
  private torso = new THREE.Group();
  private headGroup = new THREE.Group();
  private feet: { L?: THREE.Group; R?: THREE.Group } = {};
  private bones: Record<string, { g: THREE.Group; dir: THREE.Vector3 }> = {};

  constructor(rank: Rank = 'recruta', tint = '#e0b030', armed = false) {
    super();
    const parts = partsOf(rank, tint);
    const make = (name: string, pivot: V, parent: THREE.Object3D, to?: V) => {
      const m = new THREE.Mesh(parts.get(name)!, skin);
      m.castShadow = m.receiveShadow = true;
      m.position.set(-pivot[0], -pivot[1], -pivot[2]);
      const g = new THREE.Group();
      g.add(m);
      g.position.set(...pivot);
      parent.add(g);
      if (to) this.bones[name] = { g, dir: v(to).sub(v(pivot)).normalize() };
      return g;
    };
    const waist: V = [0, WAIST, 0];
    this.torso = make('tronco', waist, this);
    const inner = new THREE.Group();
    inner.position.y = -WAIST;
    this.torso.add(inner);
    this.headGroup = make('cabeca', [0, 0.53, 0], inner);
    if (armed) make('arma', waist, this.torso).position.set(0, 0, 0);
    for (const l of ['L', 'R'] as const) {
      const s = (p: V): V => (l === 'L' ? p : [-p[0], p[1], p[2]]);
      make(`braco:${l}`, s(SHOULDER), inner, s(ELBOW));
      make(`mao:${l}`, s(ELBOW), inner, PALM[l]);
      make(`coxa:${l}`, s(HIP), this, s(KNEE));
      make(`canela:${l}`, s(KNEE), this, s(ANKLE));
      this.feet[l] = make(`pe:${l}`, s(ANKLE), this);
    }
    this.add(this.hand);
    this.pose({});
  }

  /** Dois ossos até o alvo: devolve a junta do meio, dobrada para o lado de `polo`. */
  private bend(a: THREE.Vector3, goal: THREE.Vector3, la: number, lb: number, pole: THREE.Vector3) {
    const d = goal.clone().sub(a);
    const n = Math.min(Math.max(d.length(), Math.abs(la - lb) + 0.004), la + lb - 0.002);
    d.normalize();
    const x = (la * la - lb * lb + n * n) / (2 * n);
    const h = Math.sqrt(Math.max(0, la * la - x * x));
    const p = pole
      .clone()
      .sub(d.clone().multiplyScalar(pole.dot(d)))
      .normalize();
    return {
      mid: a.clone().addScaledVector(d, x).addScaledVector(p, h),
      end: a.clone().addScaledVector(d, n),
    };
  }
  private link(name: string, from: THREE.Vector3, till: THREE.Vector3) {
    const s = this.bones[name]!;
    s.g.position.copy(from);
    s.g.quaternion.setFromUnitVectors(s.dir, till.clone().sub(from).normalize());
  }

  pose(p: Pose) {
    const y = p.y ?? 0;
    this.torso.position.y = WAIST + y;
    this.torso.rotation.set(p.lean ?? 0, p.face ?? 0, 0, 'YXZ');
    this.headGroup.rotation.set(p.head?.[1] ?? 0, p.head?.[0] ?? 0, 0, 'YXZ');
    this.torso.updateMatrix();
    const inv = this.torso.matrix.clone().invert();
    const goal = { L: p.left ?? [0.15, 0.23, 0.03], R: p.right ?? [-0.15, 0.23, 0.03] } as Record<
      'L' | 'R',
      V
    >;
    const feet = { L: p.leftFoot ?? [0.07, 0, 0], R: p.rightFoot ?? [-0.07, 0, 0] } as Record<'L' | 'R', V>;
    for (const l of ['L', 'R'] as const) {
      const k = l === 'L' ? 1 : -1;
      const o = v([k * SHOULDER[0], SHOULDER[1], SHOULDER[2]]);
      const m = v(goal[l]).applyMatrix4(inv);
      m.y += WAIST;
      const lb = v(PALM[l]).distanceTo(v([k * ELBOW[0], ELBOW[1], ELBOW[2]]));
      const b = this.bend(o, m, 0.1, lb, v([k * 0.7, -0.5, -0.8]));
      this.link(`braco:${l}`, o, b.mid);
      this.link(`mao:${l}`, b.mid, b.end);
      const q = v([k * HIP[0], HIP[1] + y, 0]);
      const t = v(feet[l]).add(v([0, ANKLE[1], 0]));
      const c = this.bend(q, t, 0.124, 0.13, v([k * 0.15, 0, 1]));
      this.link(`coxa:${l}`, q, c.mid);
      this.link(`canela:${l}`, c.mid, c.end);
      this.feet[l]!.position.copy(c.end);
    }
    this.hand.position.set(...goal.R);
    return this;
  }
  /** Passo de marcha: `f` em voltas. Os braços acompanham, salvo se a pose os fixar. */
  walk(f: number, p: Pose = {}, step = 0.1) {
    const a = f * Math.PI * 2;
    const foot = (s: number, x: number): V => [
      x,
      Math.max(0, Math.cos(a) * s) * 0.055,
      Math.sin(a) * s * step,
    ];
    const swing = (s: number, x: number): V => [x, 0.25, Math.sin(a) * s * 0.1 + 0.03];
    return this.pose({
      leftFoot: foot(1, 0.065),
      rightFoot: foot(-1, -0.065),
      left: swing(-1, 0.155),
      right: swing(1, -0.155),
      y: -0.012 + Math.abs(Math.cos(a)) * 0.012,
      ...p,
    });
  }
}
