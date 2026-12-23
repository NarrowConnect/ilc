import { nationById, provinceById, WAR_GRID, WAR_HEXES, type Terrain } from '@nd/shared';
import * as THREE from 'three';
import { hash2, type Quality } from '../world/fx';
import { Mb } from '../world/models';

/** Medidas do mapa, as mesmas de `war-scene.ts`. */
export const HEX_R = 1 / Math.sqrt(3);
export const TOP = 0.3;
export const hexXZ = (col: number, row: number) => ({ x: col + (row % 2 ? 0.5 : 0), z: row * 0.866 });
const MAP_W = WAR_GRID[0].length + 0.5;
const MAP_H = (WAR_GRID.length - 1) * 0.866;
const SEA_PAD = 30;

export type Climate = 'primavera' | 'estiagem' | 'tempestades' | 'inverno';

export interface Fight {
  id: string;
  x: number;
  z: number;
  attacker: string;
  defender: string;
  /** Fatia da força que é do ataque, em %. */
  ratio: number;
}
interface Conquest {
  start: number;
  covers: { mesh: THREE.Mesh; delay: number }[];
  flag: THREE.Mesh;
  pole: THREE.Mesh;
  group: THREE.Group;
}

const SHOTS = 10;
const BLASTS = 5;
const FUMES = 8;
const MAX_FIGHTS = 12;
const FLAKES = 260;
const CLOUDS = 6;
const CONQUEST_S = 3.4;

/** Mar com ondas e espuma que vai e volta na costa. A distância da costa vem de uma máscara borrada. */
function sea() {
  const px = 10;
  const [w, h] = [Math.ceil((MAP_W + 4) * px), Math.ceil((MAP_H + 4) * px)];
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff';
  // Borrar somando discos cada vez maiores e mais fracos evita o `filter`, que nem todo WebView tem.
  for (let k = 10; k >= 0; k--) {
    c.globalAlpha = k === 0 ? 1 : 0.16;
    c.beginPath();
    for (const q of WAR_HEXES) {
      const p = hexXZ(q.col, q.row);
      const r = (HEX_R + k * 0.075) * px;
      c.moveTo((p.x + 2) * px + r, (p.z + 2) * px);
      c.arc((p.x + 2) * px, (p.z + 2) * px, r, 0, Math.PI * 2);
    }
    c.fill();
  }
  const mask = new THREE.CanvasTexture(cv);
  mask.flipY = false;
  const u = { uTime: { value: 0 }, uLand: { value: mask }, uStorm: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ color: '#2a6d96' });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'varying vec3 vSea;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSea = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        'void main() {',
        'varying vec3 vSea;\nuniform float uTime;\nuniform float uStorm;\nuniform sampler2D uLand;\nvoid main() {',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 p = vSea.xz;
float swell = sin(p.x * 0.9 + uTime * 0.5) * sin(p.y * 1.2 - uTime * 0.4);
diffuseColor.rgb *= 1.0 + swell * 0.05 - uStorm * 0.18;
float crest = sin(p.y * 5.0 + sin(p.x * 1.6 + uTime * 0.6) * 1.3 - uTime * 0.9);
float broken = sin(p.x * 3.1 + sin(p.y * 0.8) * 3.0 + uTime * 0.3);
diffuseColor.rgb += smoothstep(0.93, 1.0, crest) * smoothstep(0.35, 0.8, broken) * (0.13 + uStorm * 0.14);
vec2 uv = (p + 2.0) / vec2(${(w / px).toFixed(3)}, ${(h / px).toFixed(3)});
if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
  float land = texture2D(uLand, uv).r;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.52, 0.62), smoothstep(0.1, 0.85, land) * 0.6);
  float line = fract(land * 2.3 + uTime * 0.13 + sin(p.x * 2.0 + p.y * 1.7) * 0.05);
  diffuseColor.rgb += smoothstep(0.84, 0.95, line) * smoothstep(0.18, 0.75, land) * 0.42;
}`,
      );
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W + SEA_PAD * 2, MAP_H + SEA_PAD * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(MAP_W / 2, 0, MAP_H / 2);
  return { mesh, u, mask };
}

/**
 * O que se move no mapa da guerra: mar, nuvens, névoa do que a patente não enxerga, neve, chuva ou poeira
 * conforme a temporada, e o calor da batalha. Só cenário: quem decide a guerra é o servidor.
 */
export class WarLife {
  readonly group = new THREE.Group();
  private sea = sea();
  private fog: THREE.InstancedMesh | null = null;
  private fogSpots: { x: number; z: number; r: number }[] = [];
  private clouds: THREE.InstancedMesh;
  private flakes: THREE.Points;
  private flakeHome: { x: number; z: number; v: number; h: number }[] = [];
  private climate: Climate = 'primavera';
  private shots: THREE.InstancedMesh;
  private blasts: THREE.InstancedMesh;
  private fumes: THREE.InstancedMesh;
  private fronts = new THREE.Group();
  private fights: Fight[] = [];
  private conquests: Conquest[] = [];
  private quality: Quality = 2;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor(private material: THREE.MeshLambertMaterial) {
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, order = 0) => {
      const m = new THREE.InstancedMesh(g, mat, n);
      m.count = 0;
      m.frustumCulled = false;
      m.renderOrder = order;
      this.group.add(m);
      return m;
    };
    this.group.add(this.sea.mesh, this.fronts);
    this.shots = inst(
      new THREE.BoxGeometry(0.025, 0.025, 0.16),
      new THREE.MeshBasicMaterial({ color: '#ffe08a' }),
      MAX_FIGHTS * SHOTS,
      2,
    );
    this.blasts = inst(
      new THREE.IcosahedronGeometry(0.13, 1),
      new THREE.MeshBasicMaterial({
        color: '#ff9430',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      MAX_FIGHTS * BLASTS,
      3,
    );
    this.fumes = inst(
      new THREE.IcosahedronGeometry(0.14, 0),
      new THREE.MeshLambertMaterial({
        color: '#6b6660',
        transparent: true,
        opacity: 0.5,
        flatShading: true,
        depthWrite: false,
      }),
      MAX_FIGHTS * FUMES,
      3,
    );
    const puff = new Mb()
      .ball(0.62, '#ffffff', 0, 0, 0, 1)
      .ball(0.46, '#ffffff', 0.62, -0.08, 0.05, 1)
      .ball(0.42, '#f1f5f8', -0.58, -0.1, 0.08, 1)
      .ball(0.34, '#ffffff', 0.18, 0.1, 0.42, 1)
      .build();
    this.clouds = inst(
      puff,
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
      CLOUDS,
      4,
    );
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
    this.flakes = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        color: '#ffffff',
        size: 3,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.flakes.frustumCulled = false;
    this.flakes.renderOrder = 4;
    this.group.add(this.flakes);
    this.setClimate('primavera');
    this.update(0);
  }

  setQuality(q: Quality) {
    this.quality = q;
    this.clouds.visible = q === 2;
    this.flakes.visible = q > 0;
  }

  /** Neve sempre nas montanhas; no resto do mapa, o que a temporada trouxer. */
  setClimate(c: Climate) {
    this.climate = c;
    this.sea.u.uStorm.value = c === 'tempestades' ? 1 : 0;
    const where: Terrain[] =
      c === 'inverno'
        ? ['montanha', 'floresta', 'planicie', 'cidade', 'costa']
        : c === 'tempestades'
          ? ['planicie', 'costa', 'floresta', 'cidade']
          : c === 'estiagem'
            ? ['deserto', 'planicie']
            : ['montanha'];
    const cells = WAR_HEXES.filter((h) => where.includes(provinceById(h.province).terrain));
    this.flakeHome = Array.from({ length: FLAKES }, (_, i) => {
      const h = cells[Math.floor(hash2(i, 1) * cells.length)]!;
      const p = hexXZ(h.col, h.row);
      return {
        x: p.x + hash2(i, 2) - 0.5,
        z: p.z + hash2(i, 3) - 0.5,
        v: 0.7 + hash2(i, 4) * 0.6,
        h: hash2(i, 5),
      };
    });
    const mat = this.flakes.material as THREE.PointsMaterial;
    mat.color.set(c === 'tempestades' ? '#a9d3ee' : c === 'estiagem' ? '#e6c98a' : '#ffffff');
    mat.size = (c === 'estiagem' ? 2.4 : 3) * Math.min(window.devicePixelRatio, 2);
  }

  /** Névoa baixa nas províncias que a patente não alcança. A cor da dona continua à vista. */
  setFog(hidden: Set<string>) {
    if (this.fog) {
      this.group.remove(this.fog);
      this.fog.geometry.dispose();
      (this.fog.material as THREE.Material).dispose();
      this.fog.dispose();
      this.fog = null;
    }
    this.fogSpots = WAR_HEXES.filter((h) => hidden.has(h.province) && hash2(h.col, h.row, 3) < 0.62).map(
      (h) => {
        const p = hexXZ(h.col, h.row);
        return { ...p, r: 0.7 + hash2(h.col, h.row, 6) * 0.5 };
      },
    );
    if (!this.fogSpots.length) return;
    this.fog = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.72, 1),
      new THREE.MeshLambertMaterial({ color: '#dfe8ee', transparent: true, opacity: 0.2, depthWrite: false }),
      this.fogSpots.length,
    );
    this.fog.frustumCulled = false;
    this.fog.renderOrder = 2;
    this.group.add(this.fog);
    this.moveFog(0);
  }

  // ───────────── Batalha ─────────────

  /** Batalhas à vista: chão dividido pela linha de frente, que anda conforme a força de cada lado. */
  setFights(list: Fight[]) {
    this.fights = list.slice(0, MAX_FIGHTS);
    this.fronts.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.fronts.clear();
    const R = 1.28;
    for (const f of this.fights) {
      const cut = frontZ(f.ratio);
      const half = (below: boolean, color: string) => {
        const a = Math.asin(cut / R);
        const s = new THREE.Shape();
        // No plano da forma, y cresce para o fundo do mapa (−z).
        const edge = -a;
        if (below) s.absarc(0, 0, R, Math.PI - edge, Math.PI * 2 + edge, false);
        else s.absarc(0, 0, R, edge, Math.PI - edge, false);
        s.closePath();
        const m = new THREE.Mesh(
          new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false }),
        );
        m.position.set(f.x, TOP + 0.055, f.z);
        m.renderOrder = 1;
        return m;
      };
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(Math.sqrt(R * R - cut * cut) * 2, 0.03, 0.07),
        new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true }),
      );
      line.position.set(f.x, TOP + 0.075, f.z + cut);
      line.renderOrder = 1;
      line.userData.front = f.z + cut;
      this.fronts.add(
        half(true, nationById(f.attacker).color),
        half(false, nationById(f.defender).color),
        line,
      );
    }
    if (!this.fights.length) this.hideFight();
  }
  private hideFight() {
    for (const m of [this.shots, this.blasts, this.fumes]) m.count = 0;
  }
  get fighting() {
    return this.fights.length > 0;
  }

  private moveFights(now: number) {
    if (!this.fights.length) return;
    this.fights.forEach((f, i) => {
      const cut = f.z + frontZ(f.ratio);
      for (let k = 0; k < SHOTS; k++) {
        const beat = now * 1.5 + k * 0.37 + i * 0.21;
        const t = beat % 1;
        const n = Math.floor(beat);
        const up = k % 2 === 0;
        const x = f.x + (hash2(n, k) - 0.5) * 1.6;
        const from = up ? f.z + 0.75 : f.z - 0.62;
        const to = up ? f.z - 0.75 : f.z + 0.75;
        this.p.set(
          x + t * (hash2(k, n) - 0.5) * 0.5,
          TOP + 0.3 + Math.sin(t * Math.PI) * 0.16,
          from + (to - from) * t,
        );
        // Uma pausa entre os tiros, para não virar chuva.
        this.shots.setMatrixAt(
          i * SHOTS + k,
          this.m4.compose(this.p, this.q.identity(), this.s.setScalar(hash2(n, k, 5) < 0.6 ? 1 : 0.0001)),
        );
      }
      for (let k = 0; k < BLASTS; k++) {
        const beat = now * 0.9 + k * 0.41 + i * 0.3;
        const t = beat % 1;
        const n = Math.floor(beat);
        this.p.set(f.x + (hash2(n, k, 7) - 0.5) * 1.8, TOP + 0.14, cut + (hash2(n, k, 8) - 0.5) * 1.1);
        const size = t < 0.28 ? Math.sin((t / 0.28) * Math.PI) * 1.25 : 0.0001;
        this.q.setFromAxisAngle(this.s.set(0, 1, 0), n);
        this.blasts.setMatrixAt(i * BLASTS + k, this.m4.compose(this.p, this.q, this.s.setScalar(size)));
      }
      for (let k = 0; k < FUMES; k++) {
        const beat = now * 0.32 + k / FUMES + i * 0.13;
        const t = beat % 1;
        const n = Math.floor(beat);
        this.p.set(
          f.x + (hash2(n, k, 9) - 0.5) * 1.7 + t * 0.35,
          TOP + 0.1 + t * 0.95,
          cut + (hash2(n, k, 10) - 0.5) * 0.9,
        );
        const size = Math.sin(Math.min(1, t * 1.15) * Math.PI) * (0.6 + t);
        this.q.setFromAxisAngle(this.s.set(0, 1, 0), k + now * 0.3);
        this.fumes.setMatrixAt(
          i * FUMES + k,
          this.m4.compose(this.p, this.q, this.s.setScalar(Math.max(0.0001, size))),
        );
      }
    });
    const n = this.fights.length;
    for (const [m, each] of [
      [this.shots, SHOTS],
      [this.blasts, BLASTS],
      [this.fumes, FUMES],
    ] as const) {
      m.count = n * each;
      m.instanceMatrix.needsUpdate = true;
    }
    for (const o of this.fronts.children)
      if (o.userData.front !== undefined) {
        o.position.z = (o.userData.front as number) + Math.sin(now * 2.2 + o.position.x) * 0.045;
        ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.75 + Math.sin(now * 6) * 0.25;
      }
  }

  // ───────────── Conquista ─────────────

  /** A cor antiga sai do centro para fora, casa por casa, e a bandeira nova sobe no mastro. */
  conquer(province: string, from: string, to: string, center: { x: number; z: number }, now: number) {
    const group = new THREE.Group();
    const old = new THREE.Color(provinceById(province).terrain === 'deserto' ? '#e0c583' : '#8fc06a').lerp(
      new THREE.Color(nationById(from).color),
      0.7,
    );
    const covers = WAR_HEXES.filter((h) => h.province === province).map((h) => {
      const p = hexXZ(h.col, h.row);
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(HEX_R * 1.01, HEX_R * 1.01, 0.05, 6).translate(0, 0.025, 0),
        new THREE.MeshLambertMaterial({ color: old, flatShading: true }),
      );
      mesh.position.set(p.x, TOP, p.z);
      group.add(mesh);
      return { mesh, delay: 0.5 + Math.hypot(p.x - center.x, p.z - center.z) * 0.42 };
    });
    const pole = new THREE.Mesh(new Mb().cyl(0.03, 0.04, 1.7, '#e8e2d4', 0, 0, 0, 6).build(), this.material);
    const flag = new THREE.Mesh(
      new Mb().flag(0, 0, -0.62, 0.62, nationById(to).color, '#ffffff').build(),
      this.material,
    );
    flag.scale.set(2.3, 2.3, 2.3);
    pole.position.set(center.x + 0.5, TOP, center.z - 0.45);
    flag.position.copy(pole.position);
    group.add(pole, flag);
    this.group.add(group);
    this.conquests.push({ start: now, covers, flag, pole, group });
  }
  get conquering() {
    return this.conquests.length > 0;
  }

  private moveConquests(now: number) {
    for (const c of this.conquests) {
      const t = now - c.start;
      for (const { mesh, delay } of c.covers) {
        const k = THREE.MathUtils.clamp((t - delay) / 0.35, 0, 1);
        // Cada casa dá um salto antes de sumir.
        mesh.position.y = TOP + Math.sin(k * Math.PI) * 0.35;
        mesh.scale.setScalar(Math.max(0.0001, 1 - k * k));
        mesh.visible = k < 1;
      }
      const up = THREE.MathUtils.smoothstep(t, 0.6, 2);
      c.flag.position.y = TOP + 0.35 + up * 1.3;
      const out = t > CONQUEST_S - 0.4 ? Math.max(0.0001, (CONQUEST_S - t) / 0.4) : Math.min(1, t * 4 + 0.01);
      c.pole.scale.set(out, out, out);
      c.flag.scale.setScalar(2.3 * out);
    }
    this.conquests = this.conquests.filter((c) => {
      if (now - c.start < CONQUEST_S) return true;
      this.group.remove(c.group);
      c.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        if (o.material !== this.material) (o.material as THREE.Material).dispose();
      });
      return false;
    });
  }

  // ───────────── Ar e mar ─────────────

  private moveFog(now: number) {
    if (!this.fog) return;
    this.fogSpots.forEach((f, i) => {
      this.p.set(f.x + Math.sin(now * 0.22 + i) * 0.16, TOP + 0.24, f.z + Math.cos(now * 0.18 + i * 2) * 0.1);
      this.fog!.setMatrixAt(i, this.m4.compose(this.p, this.q.identity(), this.s.set(f.r, 0.34, f.r * 0.8)));
    });
    this.fog.instanceMatrix.needsUpdate = true;
  }
  private moveSky(now: number) {
    const span = MAP_W + 14;
    for (let i = 0; i < CLOUDS; i++) {
      const x = ((hash2(i, 1) * span + now * (0.16 + hash2(i, 2) * 0.1)) % span) - 7;
      this.p.set(x, 5.2, hash2(i, 3) * (MAP_H + 4) - 2);
      this.clouds.setMatrixAt(
        i,
        this.m4.compose(this.p, this.q.identity(), this.s.setScalar(0.75 + hash2(i, 4) * 0.6)),
      );
    }
    this.clouds.count = CLOUDS;
    this.clouds.instanceMatrix.needsUpdate = true;

    const pos = this.flakes.geometry.getAttribute('position') as THREE.BufferAttribute;
    const fall = this.climate === 'tempestades' ? 2.2 : this.climate === 'estiagem' ? 0.12 : 0.24;
    this.flakeHome.forEach((f, i) => {
      const t = (f.h + now * fall * f.v) % 1;
      if (this.climate === 'estiagem')
        // Poeira: corre rente ao chão.
        pos.setXYZ(i, f.x + t * 1.6 - 0.8, TOP + 0.08 + Math.sin(t * 6 + i) * 0.06, f.z);
      else {
        const drift = this.climate === 'tempestades' ? t * 0.3 : Math.sin(now * 0.8 + i) * 0.12;
        pos.setXYZ(i, f.x + drift, TOP + (1 - t) * 1.9, f.z);
      }
    });
    pos.needsUpdate = true;
  }

  /** `now` em segundos. */
  update(now: number) {
    this.sea.u.uTime.value = now;
    if (this.quality) {
      this.moveFog(now);
      this.moveSky(now);
      this.moveFights(now);
    }
    this.moveConquests(now);
  }

  dispose() {
    this.setFights([]);
    this.setFog(new Set());
    this.sea.mask.dispose();
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose();
    });
  }
}

/** Onde passa a frente, do lado do ataque (+z) ao da defesa (−z). Nunca encosta na borda. */
export const frontZ = (ratio: number) =>
  THREE.MathUtils.lerp(0.72, -0.72, THREE.MathUtils.clamp(ratio, 0, 100) / 100);
