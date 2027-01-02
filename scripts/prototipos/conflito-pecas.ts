// Peças em 3D do plano do Conflito (doc 59): campo de batalha, quartel, tropas e efeitos. Só para as imagens do plano.
import * as THREE from 'three';
import { ball, box, cyl, mat, mesh, put, rod, town, type Placed } from '../../apps/web/src/arcade/kit';
import { loadPieces, type PieceKey } from '../../apps/web/src/conflict/pieces';
import type { PieceGeometry } from '../../apps/web/src/conflict/soldier';
import { loadTrooper, Trooper, type Rank } from '../../apps/web/src/conflict/services/trooper';

export type P = [number, number];
export const OURO = '#e0b030';
export const RUBRO = '#c0504d';
export const AZUL = '#4d93e6';
const TAU = Math.PI * 2;
export const sorte = (i: number, k = 0) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
let pecas: Record<PieceKey, PieceGeometry>;
export async function carrega() {
  [pecas] = await Promise.all([loadPieces(), loadTrooper()]);
}

export type Terreno = 'planicie' | 'montanha' | 'floresta' | 'deserto' | 'cidade' | 'costa';
const CHAO: Record<Terreno, [string, string, string]> = {
  planicie: ['#a3cf72', '#8fc062', '#c9ab72'],
  montanha: ['#a9ad8d', '#959a80', '#bba98a'],
  floresta: ['#7fb566', '#6aa556', '#b3946a'],
  deserto: ['#e9cf94', '#dfc081', '#cfa96c'],
  cidade: ['#b9bdb2', '#a9ada3', '#7b8492'],
  costa: ['#d9d6a0', '#b9cf85', '#cdb27c'],
};

/** O que se mexe nos vídeos (video.tsx): cada peça diz como fica no segundo `t`. A foto do PDF não usa. */
export const MEXE: ((t: number) => void)[] = [];
/** Anda reto, na direção `r`, e passa pelo lugar da foto no segundo `meio`. */
export function anda(os: THREE.Object3D[], r: number, v: number, meio = 1.4) {
  const ini = os.map((o) => o.position.clone());
  MEXE.push((t) =>
    os.forEach((o, i) =>
      o.position.set(
        ini[i]!.x + Math.sin(r) * v * (t - meio),
        ini[i]!.y,
        ini[i]!.z + Math.cos(r) * v * (t - meio),
      ),
    ),
  );
}

/** Monta um campo: chão com relevo, rio, estrada e enfeites. */
export class Campo {
  g = new THREE.Group();
  rio: ((x: number) => number) | null = null;
  /** No vídeo, os carros também avançam. */
  andam = false;
  /** Morros de topo plano dentro do campo: [x, z, raio, altura]. Vale chamar antes de `chao`. */
  relevo: [number, number, number, number][] = [];
  /** Chão pintado: [x, z, largura, fundo, cor]. */
  manchas: [number, number, number, number, string][] = [];
  constructor(
    scene: THREE.Scene,
    public t: Terreno = 'planicie',
    public w = 76,
    public d = 44,
  ) {
    scene.add(this.g);
  }
  alt = (x: number, z: number) => {
    let h = Math.sin(x * 0.5 + 1) * Math.cos(z * 0.6) * 0.1;
    const borda = Math.min(9, Math.max(0, -z - 7.2));
    h += borda * (0.25 + 0.25 * Math.sin(x * 0.7)) * (this.t === 'montanha' ? 2.2 : 0.8);
    for (const [a, b, raio, alto] of this.relevo)
      h += alto * (1 - THREE.MathUtils.smoothstep(Math.hypot(x - a, z - b), raio * 0.62, raio));
    if (this.rio) {
      const k = Math.abs(z - this.rio(x));
      if (k < 1.5) h = THREE.MathUtils.lerp(-0.55, h, THREE.MathUtils.smoothstep(k, 0.75, 1.5));
    }
    return h;
  };
  chao(estradas: P[][] = [], praia = false) {
    const nx = this.w * 4;
    const nz = this.d * 4;
    const geo = new THREE.PlaneGeometry(this.w, this.d, nx, nz).rotateX(-Math.PI / 2);
    const p = geo.getAttribute('position');
    const cor = new Float32Array(p.count * 3);
    const [a, b, e] = CHAO[this.t].map((c) => new THREE.Color(c));
    const areia = new THREE.Color('#e6cf98');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      let y = this.alt(x, z);
      const costa = praia ? z - 5.8 - Math.sin(x * 0.5) * 0.6 : -9;
      if (costa > 0) y -= Math.min(1.2, costa * 0.35);
      p.setY(i, y);
      c.copy(a!).lerp(b!, THREE.MathUtils.clamp(0.5 + Math.sin(x * 0.9) * Math.cos(z * 1.1) * 0.7, 0, 1));
      for (const [mx, mz, mw, md, mc] of this.manchas)
        if (Math.abs(x - mx) < mw / 2 && Math.abs(z - mz) < md / 2) c.set(mc);
      const longe = Math.min(9, ...estradas.map((l) => distancia(x, z, l)));
      if (longe < 0.62) c.lerp(e!, THREE.MathUtils.smoothstep(0.62 - longe, 0, 0.22));
      if (this.rio && Math.abs(z - this.rio(x)) < 1.35) c.lerp(areia, 0.8);
      if (costa > -1.4) c.lerp(areia, Math.min(1, (costa + 1.4) / 1.2));
      cor.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.receiveShadow = true;
    this.g.add(m);
    if (this.rio || praia) {
      const agua = new THREE.Mesh(
        new THREE.PlaneGeometry(praia ? 90 : this.w, praia ? 60 : this.d).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: '#4fb7e0', transparent: true, opacity: 0.92 }),
      );
      agua.position.y = praia ? -0.32 : -0.26;
      if (praia) agua.position.z = 35;
      this.g.add(agua);
    }
    return this;
  }
  por<T extends THREE.Object3D>(o: T, x: number, z: number, r = 0, s = 1, y = 0) {
    put(o, x, this.alt(x, z) + y, z, this.g);
    o.rotation.y = r;
    o.scale.setScalar(s);
    return o;
  }
  mata(l: [number, number, number?, string?][]) {
    this.g.add(
      town(
        l.map(([x, z, s, k]): Placed => ({
          kind: k ?? 'pinheiro',
          x,
          z,
          y: this.alt(x, z),
          s: (s ?? 1) * 1.5,
          r: sorte(x, z) * 6,
        })),
      ),
    );
  }
  /** Espalha árvores fora das áreas livres. */
  bosque(n: number, livre: (x: number, z: number) => boolean, kind = 'pinheiro', s = 1, k = 0) {
    const l: [number, number, number, string][] = [];
    for (let i = 0; l.length < n && i < n * 30; i++) {
      const x = (sorte(i, 1 + k) - 0.5) * 46;
      const z = (sorte(i, 2 + k) - 0.5) * 25;
      if (!livre(x, z) || (this.rio && Math.abs(z - this.rio(x)) < 1.7)) continue;
      l.push([x, z, s * (0.75 + sorte(i, 3) * 0.6), kind]);
    }
    if (l.length) this.mata(l);
  }
  pedra(x: number, z: number, s = 0.4, cor = '#9a978f') {
    const m = mesh(new THREE.IcosahedronGeometry(s, 0), mat(cor, { flatShading: true }));
    this.por(m, x, z, sorte(x, z) * 6);
    m.scale.y = 0.75;
    return m;
  }
  monte(x: number, z: number, r: number, h: number, neve = true) {
    const base = mesh(
      new THREE.ConeGeometry(r, h, 7, 1),
      mat(this.t === 'deserto' ? '#c08e58' : '#8f8b83', { flatShading: true }),
    );
    this.por(base, x, z, sorte(x) * 3, 1, h / 2 - 0.3);
    if (neve)
      this.por(
        mesh(new THREE.ConeGeometry(r * 0.36, h * 0.36, 7), mat('#f5f7fa', { flatShading: true })),
        x,
        z,
        sorte(x) * 3,
        1,
        h * 0.82 - 0.28,
      );
  }
  /** Tropa parada, em marcha ou em combate, desenhada por instância. */
  tropa(l: { k: PieceKey; x: number; z: number; r: number; cor: string; s?: number; y?: number }[]) {
    const por = new Map<string, typeof l>();
    for (const i of l) por.set(i.k + i.cor, [...(por.get(i.k + i.cor) ?? []), i]);
    for (const itens of por.values())
      for (const parte of ['body', 'team'] as const) {
        const m = new THREE.InstancedMesh(
          pecas[itens[0]!.k][parte],
          new THREE.MeshLambertMaterial({
            vertexColors: true,
            flatShading: true,
            color: parte === 'team' ? itens[0]!.cor : '#fff',
          }),
          itens.length,
        );
        itens.forEach((i, n) =>
          m.setMatrixAt(
            n,
            new THREE.Matrix4().compose(
              new THREE.Vector3(i.x, this.alt(i.x, i.z) + (i.y ?? 0), i.z),
              new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i.r),
              new THREE.Vector3().setScalar(i.s ?? 1),
            ),
          ),
        );
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        this.g.add(m);
        const k = itens[0]!.k;
        const [marcha, luta, carro] = [/marcha/.test(k), /combate/.test(k), !k.includes('-')];
        MEXE.push((t) => {
          itens.forEach((i, n) => {
            const f = sorte(i.x, i.z);
            const tiro = luta ? Math.max(0, 1 - ((t * 1.7 + f * 3) % 1) * 6) * 0.09 : 0;
            const v = marcha || (carro && this.andam) ? 0.55 * (t - 1.4) : -tiro;
            const pulo = marcha
              ? Math.abs(Math.sin(t * 8 + n)) * 0.07
              : carro
                ? Math.sin(t * 34 + f * 9) * 0.008
                : Math.abs(Math.sin(t * 2.2 + f * 6)) * 0.02;
            const [x, z] = [i.x + Math.sin(i.r) * v, i.z + Math.cos(i.r) * v];
            m.setMatrixAt(
              n,
              new THREE.Matrix4().compose(
                new THREE.Vector3(x, this.alt(x, z) + (i.y ?? 0) + pulo * (i.s ?? 1), z),
                new THREE.Quaternion().setFromEuler(
                  new THREE.Euler(
                    0,
                    i.r + (marcha || carro ? 0 : Math.sin(t * 1.3 + f * 6) * 0.1),
                    marcha ? Math.sin(t * 8 + n) * 0.06 : 0,
                  ),
                ),
                new THREE.Vector3().setScalar(i.s ?? 1),
              ),
            );
          });
          m.instanceMatrix.needsUpdate = true;
        });
      }
  }
  /** Um pelotão a pé em volta de um ponto, virado para `r`. */
  pelotao(
    x: number,
    z: number,
    r: number,
    cor: string,
    n = 8,
    pose: 'parado' | 'marcha' | 'combate' = 'combate',
    anel = true,
  ) {
    const col = n > 4 ? 4 : n > 3 ? 2 : n;
    this.tropa(
      Array.from({ length: n }, (_, i) => {
        const [a, b] = [
          ((i % col) - (col - 1) / 2) * 0.6 + (sorte(i, x) - 0.5) * 0.14,
          (Math.floor(i / col) - 0.5) * 0.72,
        ];
        return {
          k: `${i === 1 ? 'veterano' : 'recruta'}-${pose}` as PieceKey,
          x: x + a * Math.cos(r) + b * Math.sin(r) * -1,
          z: z - a * Math.sin(r) - b * Math.cos(r),
          r: r + (sorte(i, z) - 0.5) * 0.25,
          cor,
          s: 1.3,
        };
      }),
    );
    if (anel) {
      const a = this.anel(x, z, 1.35, cor);
      if (pose === 'marcha') anda(a, r, 0.55);
    }
  }
  carro(
    k: 'motorizada' | 'mecanizada' | 'blindada',
    x: number,
    z: number,
    r: number,
    cor: string,
    anel = false,
    s = 2.3,
  ) {
    this.tropa([{ k, x, z, r, cor, s }]);
    if (anel) this.anel(x, z, 1.35, cor);
  }
  anel(x: number, z: number, r: number, cor: string, cheio = 0.16) {
    const y = this.alt(x, z) + 0.05;
    const a = new THREE.Mesh(
      new THREE.RingGeometry(r * 0.93, r, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: cor, depthTest: true, transparent: true, opacity: 0.95 }),
    );
    a.position.set(x, y + 0.03, z);
    const b = new THREE.Mesh(
      new THREE.CircleGeometry(r * 0.93, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: cheio, depthWrite: false }),
    );
    b.position.set(x, y + 0.02, z);
    this.g.add(a, b);
    return [a, b];
  }
  /** Seta de ordem no chão. */
  seta(pts: P[], cor: string, larg = 0.2, tracos = true) {
    const curva = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const m = new THREE.MeshBasicMaterial({
      color: cor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const n = Math.round(curva.getLength() * 6);
    const pos: number[] = [];
    const ponta = curva.getPointAt(1);
    const dir = curva.getTangentAt(1);
    for (let i = 0; i < n - 3; i++) {
      if (tracos && i % 4 > 2) continue;
      const q = [i / n, (i + 1) / n].flatMap((u) => {
        const c = curva.getPointAt(u);
        const t = curva.getTangentAt(u);
        return [-1, 1].map((k) => {
          const [x, z] = [c.x - t.z * k * larg * 0.5, c.z + t.x * k * larg * 0.5];
          return [x, this.alt(x, z) + 0.12, z];
        });
      });
      pos.push(...q[0]!, ...q[1]!, ...q[2]!, ...q[1]!, ...q[3]!, ...q[2]!);
    }
    const [lx, lz] = [-dir.z, dir.x];
    const y = this.alt(ponta.x, ponta.z) + 0.13;
    const k = larg * 1.7;
    const base = [ponta.x - dir.x * k * 1.6, ponta.z - dir.z * k * 1.6];
    pos.push(
      ponta.x,
      y,
      ponta.z,
      base[0]! + lx * k,
      y,
      base[1]! + lz * k,
      base[0]! - lx * k,
      y,
      base[1]! - lz * k,
    );
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.g.add(new THREE.Mesh(geo, m));
  }
  tiros(a: P, b: P, n = 4, k = 0) {
    for (let i = 0; i < n; i++) {
      const u = 0.12 + (i / n) * 0.75 + sorte(i, k) * 0.08;
      const at = (v: number): [number, number, number] => {
        const [x, z] = [
          a[0] + (b[0] - a[0]) * v + (sorte(i, k + 5) - 0.5) * 0.7,
          a[1] + (b[1] - a[1]) * v + (sorte(i, k + 7) - 0.5) * 0.7,
        ];
        return [x, this.alt(x, z) + 0.45, z];
      };
      const [p, q] = [at(u), at(u + 0.07)];
      q[0] = p[0] + (b[0] - a[0]) * 0.07;
      q[2] = p[2] + (b[1] - a[1]) * 0.07;
      const bala = rod(p, q, 0.022, new THREE.MeshBasicMaterial({ color: '#ffe58a' }));
      this.g.add(bala);
      const m = bala.position.clone();
      MEXE.push((t) => {
        const k = ((u + t * 1.5) % 0.9) - u;
        bala.position.set(m.x + (b[0] - a[0]) * k, m.y, m.z + (b[1] - a[1]) * k);
      });
    }
  }
  fumo(x: number, y: number, z: number, n = 8, cor = '#5b5d63', r = 0.4, sobe = 2.4) {
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const b = mesh(
        new THREE.IcosahedronGeometry(r * (0.6 + u), 1),
        new THREE.MeshLambertMaterial({
          color: cor,
          transparent: true,
          opacity: 0.8 - u * 0.55,
          flatShading: true,
        }),
      );
      b.position.set(
        x + (sorte(i, x) - 0.3) * u * 1.1,
        this.alt(x, z) + y + u * sobe,
        z + (sorte(i, z) - 0.5) * u * 0.6,
      );
      this.g.add(b);
      const base = this.alt(x, z) + y;
      MEXE.push((t) => {
        const k = (u + t * 0.22) % 1;
        b.position.set(x + (sorte(i, x) - 0.3) * k * 1.1, base + k * sobe, z + (sorte(i, z) - 0.5) * k * 0.6);
        b.scale.setScalar((0.6 + k) / (0.6 + u));
        (b.material as THREE.MeshLambertMaterial).opacity = (0.8 - k * 0.55) * Math.min(1, (1 - k) * 5);
      });
    }
  }
  explosao(x: number, y: number, z: number, s = 1) {
    const h = this.alt(x, z) + y;
    const de = this.g.children.length;
    for (let i = 0; i < 26; i++) {
      const a = sorte(i, 1) * TAU;
      const e = Math.acos(sorte(i, 2)) * 0.95;
      const d = (0.25 + sorte(i, 3) * 0.75) * s;
      const cor = d > 0.75 * s ? '#e0662c' : d > 0.5 * s ? '#ff9a33' : '#ffe27a';
      const b = new THREE.Mesh(
        new THREE.IcosahedronGeometry((0.42 - (d * 0.18) / s) * s, 0),
        new THREE.MeshBasicMaterial({ color: cor }),
      );
      b.position.set(
        x + Math.cos(a) * Math.sin(e) * d,
        h + Math.cos(e) * d * 1.1,
        z + Math.sin(a) * Math.sin(e) * d,
      );
      b.rotation.set(i, i * 2, 0);
      this.g.add(b);
    }
    for (let i = 0; i < 14; i++) {
      const a = sorte(i, 5) * TAU;
      const d = (0.9 + sorte(i, 6) * 0.9) * s;
      const b = box(0.16 * s, 0.09 * s, 0.13 * s, i % 2 ? '#6b4a30' : '#4a4d55', 0.01);
      b.position.set(x + Math.cos(a) * d, h + (0.3 + sorte(i, 7) * 1.3) * s, z + Math.sin(a) * d);
      b.rotation.set(i, i * 1.7, i);
      b.castShadow = true;
      this.g.add(b);
    }
    const partes = this.g.children.slice(de).map((o) => ({ o, p: o.position.clone() }));
    const centro = new THREE.Vector3(x, h, z);
    // Estoura logo no começo da cena e depois só respira.
    MEXE.push((t) => {
      const k =
        t < 0.3
          ? 0.001
          : Math.min(1, (t - 0.3) * 6) * (1 + 0.1 * Math.min(1, (t - 0.3) / 2) + Math.sin(t * 9) * 0.02);
      for (const { o, p } of partes) {
        o.position.copy(p).sub(centro).multiplyScalar(k).add(centro);
        o.scale.setScalar(Math.max(0.001, k));
      }
    });
    this.fumo(x, y + s * 0.9, z, 7, '#4c4e55', 0.42 * s, 2.2 * s);
  }
  heroi(rank: Rank, x: number, z: number, r: number, cor: string, s = 1, armado = false) {
    const t = new Trooper(rank, cor, armado);
    const f = sorte(x, z) * 6;
    const anterior = t.walk.bind(t);
    t.walk = (passo, pose, largo) => {
      const [fx, fz] = [Math.sin(r) * 0.45, Math.cos(r) * 0.45];
      MEXE.push((u) => {
        anterior(passo + u * 1.25, pose, largo);
        t.position.set(x + fx * (u - 1.4), t.position.y, z + fz * (u - 1.4));
      });
      return anterior(passo, pose, largo);
    };
    MEXE.push((u) => {
      t.scale.set(s, s * (1 + Math.sin(u * 2.6 + f) * 0.012), s);
      t.rotation.y = r + Math.sin(u * 1.2 + f) * 0.06;
    });
    return this.por(t, x, z, r, s);
  }

  // ── Construções
  muro(a: P, b: P, cor = '#a8a194') {
    const c = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(c / 0.9));
    const r = Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const [x, z] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      this.por(box(0.24, 1.1, c / n + 0.02, cor, 0.02), x, z, r, 1, 0.45);
      this.por(box(0.34, 0.12, c / n - 0.14, '#8d867a', 0.02), x, z, r, 1, 1.04);
    }
  }
  torre(x: number, z: number, cor = RUBRO) {
    const t = new THREE.Group();
    for (const a of [-0.32, 0.32])
      for (const b of [-0.32, 0.32]) put(box(0.09, 1.6, 0.09, '#7a5235', 0.01), a, 0.8, b, t);
    put(box(0.95, 0.08, 0.95, '#a8764a', 0.01), 0, 1.6, 0, t);
    put(box(0.88, 0.28, 0.88, '#b98a5e', 0.02), 0, 1.78, 0, t);
    for (const a of [-0.36, 0.36])
      for (const b of [-0.36, 0.36]) put(box(0.05, 0.6, 0.05, '#7a5235', 0.01), a, 2.1, b, t);
    const te = cyl(0.03, 0.78, 0.42, cor, 4);
    put(te, 0, 2.58, 0, t).rotation.y = Math.PI / 4;
    return this.por(t, x, z);
  }
  barraca(x: number, z: number, r = 0, s = 1, cor = '#7d8a57') {
    const t = new THREE.Group();
    const f = (w: number, h: number) =>
      new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(0, h), new THREE.Vector2(w / 2, 0)]);
    put(
      mesh(
        new THREE.ExtrudeGeometry(f(1.4, 1), { depth: 1.5, bevelEnabled: false }),
        mat(cor, { flatShading: true }),
      ),
      0,
      0,
      -0.75,
      t,
    );
    put(mesh(new THREE.ShapeGeometry(f(0.5, 0.72)), '#3c4330'), 0, 0.01, 0.76, t);
    return this.por(t, x, z, r, s);
  }
  caixa(x: number, z: number, y = 0, s = 0.42, r = 0) {
    const c = new THREE.Group();
    put(box(s, s * 0.8, s, '#b98a50', 0.01), 0, s * 0.4, 0, c);
    for (const h of [0.08, 0.72]) put(box(s * 1.05, s * 0.1, s * 1.05, '#8a5f3d', 0.005), 0, s * h, 0, c);
    return this.por(c, x, z, r, 1, y);
  }
  tambor(x: number, z: number, cor = '#c8483c') {
    const c = new THREE.Group();
    put(cyl(0.17, 0.17, 0.46, cor), 0, 0.23, 0, c);
    for (const h of [0.12, 0.34]) put(cyl(0.18, 0.18, 0.03, '#7c2c26'), 0, h, 0, c);
    return this.por(c, x, z);
  }
  deposito(x: number, z: number, r = 0) {
    const g = new THREE.Group();
    put(box(2.4, 1, 1.5, '#a4694a', 0.03), 0, 0.5, 0, g);
    const f = new THREE.Shape([
      new THREE.Vector2(-0.95, 0),
      new THREE.Vector2(0, 0.55),
      new THREE.Vector2(0.95, 0),
    ]);
    const te = put(
      mesh(
        new THREE.ExtrudeGeometry(f, { depth: 2.6, bevelEnabled: false }),
        mat('#7d3a33', { flatShading: true }),
      ),
      -1.3,
      1,
      0,
      g,
    );
    te.rotation.y = Math.PI / 2;
    put(box(0.8, 0.72, 0.05, '#5d4232', 0.01), 0, 0.36, 0.77, g);
    this.por(g, x, z, r);
    const o: [number, number, number][] = [
      [1.6, 0.3, 0],
      [1.6, -0.2, 0],
      [1.6, 0.05, 0.34],
      [-1.55, 0.4, 0],
    ];
    for (const [a, b, y] of o)
      this.caixa(x + a * Math.cos(r) + b * Math.sin(r), z - a * Math.sin(r) + b * Math.cos(r), y);
    for (const [a, b] of [
      [-1.5, -0.1],
      [-1.75, 0.15],
    ] as P[])
      this.tambor(x + a * Math.cos(r) + b * Math.sin(r), z - a * Math.sin(r) + b * Math.cos(r));
  }
  antena(x: number, z: number, h = 4) {
    const g = new THREE.Group();
    const l = (y: number) => 0.42 * (1 - y / h) + 0.05;
    for (let i = 0; i < 6; i++) {
      const [a, b] = [(i / 6) * h, ((i + 1) / 6) * h];
      for (const [sx, sz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as P[]) {
        g.add(
          rod([sx * l(a), a, sz * l(a)], [sx * l(b), b, sz * l(b)], 0.035, i % 2 ? '#e8e8e8' : '#c8483c'),
        );
        g.add(rod([sx * l(a), a, sz * l(a)], [-sx * l(b), b, sz * l(b)], 0.02, '#8d98a8'));
      }
    }
    put(ball(0.09, new THREE.MeshBasicMaterial({ color: '#ff5a4d' })), 0, h + 0.05, 0, g);
    const d = put(
      mesh(
        new THREE.SphereGeometry(0.42, 16, 8, 0, TAU, 0, 1.1),
        new THREE.MeshLambertMaterial({ color: '#e6e9ee', side: 2 }),
      ),
      0.2,
      h * 0.6,
      0.25,
      g,
    );
    d.rotation.set(-1.2, 0, 0);
    put(box(1.1, 0.7, 0.8, '#8a857a', 0.03), 0.9, 0.35, 0, g);
    return this.por(g, x, z);
  }
  ponte(x: number, z: number, c = 3.6, r = 0, quebrada = false) {
    const g = new THREE.Group();
    const n = 9;
    for (let i = 0; i < n; i++) {
      if (quebrada && i > 2 && i < 6) continue;
      const p = put(
        box(1.5, 0.12, c / n - 0.04, i % 2 ? '#a8764a' : '#96683f', 0.01),
        0,
        0.28,
        ((i + 0.5) / n - 0.5) * c,
        g,
      );
      if (quebrada && (i === 2 || i === 6)) p.rotation.x = i === 2 ? 0.5 : -0.5;
      if (i % 2 === 0)
        for (const k of [-0.72, 0.72])
          put(box(0.08, 0.5, 0.08, '#7a5235', 0.01), k, 0.55, ((i + 0.5) / n - 0.5) * c, g);
    }
    if (!quebrada) for (const k of [-0.72, 0.72]) put(box(0.06, 0.07, c, '#7a5235', 0.01), k, 0.78, 0, g);
    for (const k of [-0.6, 0.6])
      for (const q of [-0.3, 0.3]) put(cyl(0.09, 0.09, 1.3, '#7a5235'), k, -0.35, q * c, g);
    put(g, x, 0, z, this.g);
    g.rotation.y = r;
    return g;
  }
  sacos(x: number, z: number, n = 5, r = 0, h = 2) {
    const s = new THREE.Group();
    for (let y = 0; y < h; y++)
      for (let i = 0; i < n - y; i++)
        put(
          box(0.36, 0.17, 0.25, (i + y) % 2 ? '#cdb489' : '#bfa478', 0.07),
          (i - (n - 1 - y) / 2) * 0.34,
          0.09 + y * 0.16,
          0,
          s,
        );
    return this.por(s, x, z, r);
  }
  canhao(x: number, z: number, r: number, cor: string) {
    const g = new THREE.Group();
    for (const k of [-0.34, 0.34])
      put(cyl(0.27, 0.27, 0.1, '#2f3540'), k, 0.27, 0, g).rotation.z = Math.PI / 2;
    put(box(0.6, 0.1, 0.12, '#4b5261', 0.02), 0, 0.28, 0, g);
    const b = put(cyl(0.06, 0.09, 1.25, '#7c8694'), 0, 0.62, 0.42, g);
    b.rotation.x = 1.12;
    put(box(0.72, 0.42, 0.06, cor, 0.02), 0, 0.5, 0.14, g).rotation.x = -0.2;
    for (const k of [-0.22, 0.22]) g.add(rod([k * 0.5, 0.26, 0], [k * 1.6, 0.05, -0.95], 0.045, '#5d6676'));
    return this.por(g, x, z, r);
  }
  bandeira(x: number, z: number, cor: string, h = 2.2, s = 1) {
    const g = new THREE.Group();
    put(cyl(0.035, 0.035, h, '#d9dde4'), 0, h / 2, 0, g);
    const geo = new THREE.PlaneGeometry(1.1, 0.66, 10, 2).translate(0.55, 0, 0);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.07);
    geo.computeVertexNormals();
    put(mesh(geo, new THREE.MeshLambertMaterial({ color: cor, side: 2 })), 0, h - 0.36, 0, g);
    MEXE.push((t) => {
      for (let i = 0; i < p.count; i++)
        p.setZ(i, Math.sin(p.getX(i) * 6 - t * 7) * 0.09 * Math.min(1, p.getX(i) * 2));
      p.needsUpdate = true;
    });
    return this.por(g, x, z, 0.3, s);
  }
  casa(kind: string, x: number, z: number, r = 0, s = 1.7) {
    this.g.add(town([{ kind, x, z, y: this.alt(x, z), r, s }]));
  }
}
function distancia(x: number, z: number, l: P[]) {
  let m = 99;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1]!, l[i]!];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    m = Math.min(m, Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u));
  }
  return m;
}
