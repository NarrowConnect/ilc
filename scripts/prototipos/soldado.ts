// O boneco do dono com juntas (doc 49): cada parte da armadura já é uma casca separada em `tropas.glb`,
// na ordem de `PARTS` em scripts/modelos/tropas.py. Aqui elas viram braços e pernas que se mexem.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import url from '../../apps/web/src/conflict/assets/tropas.glb?url';

export type Posto = 'recruta' | 'veterano' | 'comandante';
type V = [number, number, number];
const v = (a: V) => new THREE.Vector3(...a);
const lados = (n: string) => [`${n}:L`, `${n}:R`];
const corpo = (p: Posto) => [
  ...['cabeca', 'cabeca', 'cabeca', 'cabeca', 'cabeca', 'tronco', 'tronco'],
  ...(p === 'recruta' ? [] : ['tronco']),
  ...Array<string>(8).fill('tronco'),
  ...['braco', 'braco', 'mao', ...(p === 'recruta' ? [] : ['mao']), 'mao', 'coxa', 'coxa'].flatMap(lados),
  ...['canela', 'canela', 'canela', 'pe', 'pe'].flatMap(lados),
  ...(p === 'comandante' ? ['cabeca'] : []),
  ...Array<string>(4).fill('arma'),
];
const cor = (p: Posto) => [
  ...['cabeca', 'tronco', 'tronco', 'tronco', ...lados('braco'), ...lados('canela')],
  ...(p === 'comandante' ? ['tronco', 'tronco', 'tronco'] : []),
];
const { scene: glb } = await new GLTFLoader().loadAsync(url);

/** Separa as cascas de uma malha, na ordem dos vértices. */
function cascas(nome: string, tinta?: THREE.Color) {
  const g = (glb.getObjectByName(nome) as THREE.Mesh).geometry;
  const [pos, col, ix] = [g.getAttribute('position'), g.getAttribute('color'), g.index!];
  const pai = Array.from({ length: pos.count }, (_, i) => i);
  const raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i]!)));
  const junta = (a: number, b: number) => {
    const [x, y] = [raiz(a), raiz(b)];
    pai[Math.max(x, y)] = Math.min(x, y);
  };
  for (let t = 0; t < ix.count; t += 3) {
    junta(ix.getX(t), ix.getX(t + 1));
    junta(ix.getX(t), ix.getX(t + 2));
  }
  const out = new Map<number, { p: number[]; c: number[] }>();
  for (let t = 0; t < ix.count; t++) {
    const i = ix.getX(t);
    const o = out.get(raiz(i)) ?? { p: [], c: [] };
    out.set(raiz(i), o);
    o.p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    const k = tinta ?? { r: 1, g: 1, b: 1 };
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

const pele = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 });
const OMBRO: V = [0.115, 0.475, 0];
const COTOVELO: V = [0.115, 0.385, 0.01];
const PALMA = { L: [0.02, 0.4, 0.18] as V, R: [-0.06, 0.315, 0.145] as V };
const QUADRIL: V = [0.05, 0.285, 0];
const JOELHO: V = [0.06, 0.165, 0.02];
const TORNOZELO: V = [0.07, 0.04, 0];
const CINTURA = 0.31;

export interface Pose {
  /** Mãos e pés, no espaço do boneco (frente em +Z, esquerda em +X). */
  me?: V;
  md?: V;
  pe?: V;
  pd?: V;
  y?: number;
  inclina?: number;
  gira?: number;
  cabeca?: [number, number];
}

export class Soldado extends THREE.Group {
  /** O que a mão direita segura: fica na palma, com a rotação que a cena quiser. */
  punho = new THREE.Group();
  private tronco = new THREE.Group();
  private cab = new THREE.Group();
  private pes: { L?: THREE.Group; R?: THREE.Group } = {};
  private seg: Record<string, { g: THREE.Group; dir: THREE.Vector3 }> = {};

  constructor(posto: Posto = 'recruta', tinta = '#e0b030', arma = false) {
    super();
    const partes = new Map<string, THREE.BufferGeometry[]>();
    const soma = (nomes: string[], gs: THREE.BufferGeometry[]) =>
      gs.forEach((g, i) => partes.set(nomes[i]!, [...(partes.get(nomes[i]!) ?? []), g]));
    soma(corpo(posto), cascas(`${posto}-parado-body`));
    soma(cor(posto), cascas(`${posto}-parado-team`, new THREE.Color(tinta)));
    const faz = (nome: string, piv: V, pai: THREE.Object3D, para?: V) => {
      const m = new THREE.Mesh(mergeGeometries(partes.get(nome)!), pele);
      m.castShadow = m.receiveShadow = true;
      m.position.set(-piv[0], -piv[1], -piv[2]);
      const g = new THREE.Group();
      g.add(m);
      g.position.set(...piv);
      pai.add(g);
      if (para) this.seg[nome] = { g, dir: v(para).sub(v(piv)).normalize() };
      return g;
    };
    const cint: V = [0, CINTURA, 0];
    this.tronco = faz('tronco', cint, this);
    const dentro = new THREE.Group();
    dentro.position.y = -CINTURA;
    this.tronco.add(dentro);
    this.cab = faz('cabeca', [0, 0.53, 0], dentro);
    if (arma) faz('arma', cint, this.tronco).position.set(0, 0, 0);
    for (const l of ['L', 'R'] as const) {
      const s = (p: V): V => (l === 'L' ? p : [-p[0], p[1], p[2]]);
      faz(`braco:${l}`, s(OMBRO), dentro, s(COTOVELO));
      faz(`mao:${l}`, s(COTOVELO), dentro, PALMA[l]);
      faz(`coxa:${l}`, s(QUADRIL), this, s(JOELHO));
      faz(`canela:${l}`, s(JOELHO), this, s(TORNOZELO));
      this.pes[l] = faz(`pe:${l}`, s(TORNOZELO), this);
    }
    this.add(this.punho);
    this.pose({});
  }

  /** Dois ossos até o alvo: devolve a junta do meio, dobrada para o lado de `polo`. */
  private dobra(a: THREE.Vector3, alvo: THREE.Vector3, la: number, lb: number, polo: THREE.Vector3) {
    const d = alvo.clone().sub(a);
    const n = Math.min(Math.max(d.length(), Math.abs(la - lb) + 0.004), la + lb - 0.002);
    d.normalize();
    const x = (la * la - lb * lb + n * n) / (2 * n);
    const h = Math.sqrt(Math.max(0, la * la - x * x));
    const p = polo
      .clone()
      .sub(d.clone().multiplyScalar(polo.dot(d)))
      .normalize();
    return {
      meio: a.clone().addScaledVector(d, x).addScaledVector(p, h),
      fim: a.clone().addScaledVector(d, n),
    };
  }
  private liga(nome: string, de: THREE.Vector3, ate: THREE.Vector3) {
    const s = this.seg[nome]!;
    s.g.position.copy(de);
    s.g.quaternion.setFromUnitVectors(s.dir, ate.clone().sub(de).normalize());
  }

  pose(p: Pose) {
    const y = p.y ?? 0;
    this.tronco.position.y = CINTURA + y;
    this.tronco.rotation.set(p.inclina ?? 0, p.gira ?? 0, 0, 'YXZ');
    this.cab.rotation.set(p.cabeca?.[1] ?? 0, p.cabeca?.[0] ?? 0, 0, 'YXZ');
    this.tronco.updateMatrix();
    const inv = this.tronco.matrix.clone().invert();
    const alvo = { L: p.me ?? [0.15, 0.23, 0.03], R: p.md ?? [-0.15, 0.23, 0.03] } as Record<'L' | 'R', V>;
    const pes = { L: p.pe ?? [0.07, 0, 0], R: p.pd ?? [-0.07, 0, 0] } as Record<'L' | 'R', V>;
    for (const l of ['L', 'R'] as const) {
      const k = l === 'L' ? 1 : -1;
      const o = v([k * OMBRO[0], OMBRO[1], OMBRO[2]]);
      const m = v(alvo[l]).applyMatrix4(inv);
      m.y += CINTURA;
      const lb = v(PALMA[l]).distanceTo(v([k * COTOVELO[0], COTOVELO[1], COTOVELO[2]]));
      const b = this.dobra(o, m, 0.1, lb, v([k * 0.7, -0.5, -0.8]));
      this.liga(`braco:${l}`, o, b.meio);
      this.liga(`mao:${l}`, b.meio, b.fim);
      const q = v([k * QUADRIL[0], QUADRIL[1] + y, 0]);
      const t = v(pes[l]).add(v([0, TORNOZELO[1], 0]));
      const c = this.dobra(q, t, 0.124, 0.13, v([k * 0.15, 0, 1]));
      this.liga(`coxa:${l}`, q, c.meio);
      this.liga(`canela:${l}`, c.meio, c.fim);
      this.pes[l]!.position.copy(c.fim);
    }
    this.punho.position.set(...alvo.R);
    return this;
  }
  /** Passo de marcha: `f` em voltas. Os braços acompanham, salvo se a pose os fixar. */
  anda(f: number, p: Pose = {}, passo = 0.1) {
    const a = f * Math.PI * 2;
    const pe = (s: number, x: number): V => [
      x,
      Math.max(0, Math.cos(a) * s) * 0.055,
      Math.sin(a) * s * passo,
    ];
    const mao = (s: number, x: number): V => [x, 0.25, Math.sin(a) * s * 0.1 + 0.03];
    return this.pose({
      pe: pe(1, 0.065),
      pd: pe(-1, -0.065),
      me: mao(-1, 0.155),
      md: mao(1, -0.155),
      y: -0.012 + Math.abs(Math.cos(a)) * 0.012,
      ...p,
    });
  }
}
