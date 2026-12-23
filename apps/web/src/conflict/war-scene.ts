import {
  hexNeighbors,
  isCapital,
  nationById,
  PROVINCES,
  provinceAt,
  provinceById,
  veterancy,
  WAR_GRID,
  WAR_HEXES,
  type DivisionKind,
  type Terrain,
} from '@nd/shared';
import * as THREE from 'three';
import { fxUniforms, QualityMeter, withFx } from '../world/fx';
import { Mb } from '../world/models';
import { loadPieces, type PieceKey } from './pieces';
import type { PieceGeometry, SoldierRank } from './soldier';
import type { War, WarDivision } from './types';
import { HEX_R, hexXZ, TOP, WarLife, type Climate, type Fight } from './war-life';

const ISO_ELEVATION = Math.atan(1 / Math.SQRT2) * 1.15;
const VIEW_SIZE = 19;
const MAP_W = WAR_GRID[0].length + 0.5;
const MAP_H = (WAR_GRID.length - 1) * 0.866;
/** Quadros por segundo com tropas em marcha ou combate: só interpola posição, então 12 bastam. */
const ANIM_MS = 80;
const PIECE_SCALE = 1.35;
const MAX_PIECES = 128;

const TERRAIN_COLOR: Record<Terrain, string> = {
  planicie: '#8fc06a',
  montanha: '#a39c8f',
  floresta: '#4f9150',
  deserto: '#e0c583',
  cidade: '#b9b6ad',
  costa: '#9fd0a8',
};

/** Sorte fixa por casa: a mesma decoração em todo desenho. */
const noise = (c: number, r: number, k = 0) => {
  const v = Math.sin(c * 127.1 + r * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Casa central de cada província: fica livre para as tropas. */
const CENTER = new Map(
  PROVINCES.map((p) => {
    const cells = WAR_HEXES.filter((h) => h.province === p.id).map((h) => ({ ...h, ...hexXZ(h.col, h.row) }));
    const mx = cells.reduce((a, h) => a + h.x, 0) / cells.length;
    const mz = cells.reduce((a, h) => a + h.z, 0) / cells.length;
    cells.sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz));
    return [p.id, cells[0]!] as const;
  }),
);

/** Lugar de cada pilha na província, em volta da casa central. */
const SLOTS = [
  [0, 0],
  [0.95, 0.1],
  [-0.95, 0.1],
  [0.5, 0.95],
  [-0.5, 0.95],
  [0, -0.95],
] as const;

interface Piece {
  kind: DivisionKind;
  nation: string;
  list: WarDivision[];
  /** Só na infantaria: capa para quem comanda, dourado para a tropa com estrela. */
  rank: SoldierRank;
  /** Província parada ou rota da marcha. */
  at: string;
  to: string | null;
  slot: number;
  label: THREE.Sprite;
}

/**
 * Mapa da guerra em 3D. As tropas são instâncias (um desenho por tipo de peça, qualquer que seja a
 * quantidade) e a posição na marcha vem dos horários do servidor: o cliente só interpola.
 */
export class WarView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  private sun: THREE.DirectionalLight;
  private fx = fxUniforms();
  private material = withFx(
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    this.fx,
  );
  private life = new WarLife(this.material);
  private meter = new QualityMeter((q) => {
    this.life.setQuality(q);
    this.fx.uClouds.value = q === 2 ? 0.14 : 0;
    this.invalidate();
  });
  private lastFrame = 0;
  private paused = false;
  /** Batalha encenada no replay: tropas e efeitos que não existem mais no estado. */
  private staged: (Fight & { province: string }) | null = null;
  private land: THREE.Mesh | null = null;
  private landKey = '';
  private overlay = new THREE.Group();
  private highlight = new THREE.Group();
  private meshes = new Map<PieceKey, { body: THREE.InstancedMesh; team: THREE.InstancedMesh }>();
  private loadingPieces = false;
  private pieces: Piece[] = [];
  private battleRings: THREE.Object3D[] = [];
  private textures = new Map<string, THREE.CanvasTexture>();
  private war: War | null = null;
  private clock = 0;
  private target = new THREE.Vector3(MAP_W / 2, 0, MAP_H / 2);
  private angle = 0;
  private angleTo = 0;
  private zoom = 1;
  private aspect = 1;
  private needsRender = true;
  /** Só as peças mudaram: redesenha sem avisar a tela. */
  private dirty = false;
  private lastAnim = 0;
  private raf = 0;
  private disposed = false;
  private raycaster = new THREE.Raycaster();
  private pointers = new Map<number, { x: number; y: number }>();
  private drag: { anchor: THREE.Vector3; moved: boolean; x: number; y: number } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: { onTap: (province: string | null) => void; onFrame?: () => void },
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color('#123049');
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#5d7f96', 1.35));
    this.sun = new THREE.DirectionalLight('#fff4dc', 1.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 120 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target, this.overlay, this.highlight);

    this.scene.add(this.life.group);
    this.life.setQuality(this.meter.level);
    this.fx.uClouds.value = this.meter.level === 2 ? 0.14 : 0;
    this.renderer.shadowMap.autoUpdate = false;

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.resize();
    this.focus('A', 1.25);
    this.loop();
    this.loadModels();
  }

  /** Sem rede, o mapa segue só com as plaquinhas e tenta de novo na próxima atualização. */
  private loadModels() {
    if (this.loadingPieces || this.meshes.size) return;
    this.loadingPieces = true;
    loadPieces()
      .then((p) => this.setPieces(p))
      .catch((e: unknown) => console.warn('Miniaturas não carregaram', e))
      .finally(() => (this.loadingPieces = false));
  }

  private setPieces(models: Record<PieceKey, PieceGeometry>) {
    if (this.disposed) return;
    for (const key of Object.keys(models) as PieceKey[]) {
      const make = (g: THREE.BufferGeometry) => {
        const m = new THREE.InstancedMesh(g, this.material, MAX_PIECES);
        m.count = 0;
        m.castShadow = true;
        m.frustumCulled = false;
        this.scene.add(m);
        return m;
      };
      this.meshes.set(key, { body: make(models[key].body), team: make(models[key].team) });
    }
    this.placePieces();
    this.invalidate();
  }

  // ───────────── Estado ─────────────

  setWar(w: War) {
    const before = this.war;
    this.war = w;
    this.life.setClimate((w.season?.theme as Climate | undefined) ?? 'primavera');
    this.loadModels();
    this.clock = Date.parse(w.now) - Date.now();
    const key = w.provinces.map((p) => `${p.owner}${p.details ? p.details.fort : '-'}`).join();
    if (key !== this.landKey) {
      this.landKey = key;
      this.buildLand(w);
      this.life.setFog(new Set(w.provinces.filter((p) => !p.details).map((p) => p.id)));
      // Mudou de dono com o mapa aberto: a conquista acontece na frente da pessoa.
      if (before && before.season?.number === w.season?.number)
        for (const p of w.provinces) {
          const old = before.provinces.find((q) => q.id === p.id)!.owner;
          if (old !== p.owner) this.conquer(p.id, old, p.owner);
        }
    }
    this.buildOverlay(w);
    this.invalidate();
  }

  private buildLand(w: War) {
    if (this.land) {
      this.scene.remove(this.land);
      this.land.geometry.dispose();
    }
    const st = new Map(w.provinces.map((p) => [p.id, p]));
    const m = new Mb();
    const c1 = new THREE.Color();
    const c2 = new THREE.Color();
    for (const h of WAR_HEXES) {
      const { x, z } = hexXZ(h.col, h.row);
      const def = provinceById(h.province);
      const p = st.get(h.province)!;
      const seen = !!p.details;
      c1.set(TERRAIN_COLOR[def.terrain]).lerp(c2.set(nationById(p.owner).color), 0.66);
      if (!seen) c1.lerp(c2.set('#1c2b38'), 0.38);
      c1.offsetHSL(0, 0, (noise(h.col, h.row) - 0.5) * 0.035);
      // Neve no alto das montanhas; no inverno, em quase todo lugar.
      if (def.terrain === 'montanha' && noise(h.col, h.row, 12) > 0.45) c1.lerp(c2.set('#f4f8fb'), 0.42);
      else if (w.season?.theme === 'inverno' && def.terrain !== 'deserto') c1.lerp(c2.set('#f4f8fb'), 0.24);
      m.cyl(HEX_R, HEX_R * 1.02, TOP, `#${c1.getHexString()}`, x, 0, z, 6);
      // Fronteiras: grossas e claras entre nações, finas entre províncias.
      hexNeighbors(h.col, h.row).forEach(([c, r], i) => {
        const o = provinceAt(c, r);
        if (!o || o === h.province || (h.col > c && h.row === r) || h.row > r) return;
        const n = hexXZ(c, r);
        const foreign = st.get(o)!.owner !== p.owner;
        m.box(
          HEX_R * 1.05,
          foreign ? 0.05 : 0.02,
          foreign ? 0.09 : 0.035,
          foreign ? '#fff3cf' : '#33443a',
          (x + n.x) / 2,
          TOP,
          (z + n.z) / 2,
          Math.PI / 2 - (i % 3) * (Math.PI / 3),
        );
      });
      const center = CENTER.get(h.province)!;
      if (center.col === h.col && center.row === h.row) {
        if (isCapital(h.province)) this.capital(m, x, z, nationById(def.nation).color);
        // Terra conquistada guarda a bandeira de quem a tomou.
        if (p.owner !== def.nation) {
          const f = new Mb().flag(0, 0, 0, 0.62, nationById(p.owner).color, '#ffffff').build();
          m.piece(f.scale(1.7, 1.7, 1.7).translate(x + 0.55, TOP, z - 0.5));
        }
        for (let i = 0; i < (p.details?.fort ?? 0) * 6; i++) {
          const a = (i / ((p.details?.fort ?? 1) * 6)) * Math.PI * 2;
          m.box(
            0.2,
            0.16,
            0.09,
            '#8d8f94',
            x + Math.cos(a) * 1.05,
            TOP,
            z + Math.sin(a) * 1.05,
            -a + Math.PI / 2,
          );
        }
      } else if (Math.hypot(x - center.x, z - center.z) > 1.1) this.decor(m, def.terrain, h.col, h.row, x, z);
    }
    const mesh = new THREE.Mesh(m.build(), this.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.land = mesh;
    this.scene.add(mesh);
  }

  private capital(m: Mb, x: number, z: number, color: string) {
    const bz = z - 0.62;
    m.box(0.8, 0.2, 0.3, '#ece5d3', x, TOP, bz);
    for (const dx of [-0.32, 0, 0.32]) m.cyl(0.11, 0.12, dx ? 0.4 : 0.6, '#f6f0e0', x + dx, TOP, bz, 8);
    for (const dx of [-0.32, 0, 0.32]) m.cone(0.15, 0.18, color, x + dx, TOP + (dx ? 0.4 : 0.6), bz, 8);
  }

  private decor(m: Mb, t: Terrain, c: number, r: number, x: number, z: number) {
    const n = noise(c, r, 1);
    const dx = (noise(c, r, 2) - 0.5) * 0.3;
    const dz = (noise(c, r, 3) - 0.5) * 0.3;
    if (t === 'montanha') {
      const h = 0.55 + n * 0.45;
      m.cone(0.42, h, '#8b8378', x + dx, TOP, z + dz, 6).cone(
        0.15,
        h * 0.36,
        '#f4f6f7',
        x + dx,
        TOP + h * 0.65,
        z + dz,
        6,
      );
    } else if (t === 'floresta' || (n > 0.72 && (t === 'planicie' || t === 'costa'))) {
      for (let i = 0; i < (t === 'floresta' ? 3 : 1); i++) {
        const tx = x + (noise(c, r, 4 + i) - 0.5) * 0.65;
        const tz = z + (noise(c, r, 8 + i) - 0.5) * 0.65;
        m.cyl(0.03, 0.035, 0.1, '#6b4a2c', tx, TOP, tz, 5).cone(0.14, 0.34, '#2f7a42', tx, TOP + 0.08, tz, 6);
      }
    } else if (t === 'cidade' && n > 0.25) {
      for (let i = 0; i < 3; i++) {
        const hh = 0.18 + noise(c, r, 5 + i) * 0.34;
        m.box(
          0.18,
          hh,
          0.18,
          ['#e8dcc2', '#d8a27a', '#c9d2d8'][i]!,
          x + (i - 1) * 0.25,
          TOP,
          z + (noise(c, r, 9 + i) - 0.5) * 0.4,
        );
      }
    } else if (t === 'deserto' && n > 0.55) {
      m.cyl(0.035, 0.04, 0.26, '#4f8a4a', x + dx, TOP, z + dz, 6).box(
        0.13,
        0.04,
        0.04,
        '#4f8a4a',
        x + dx + 0.05,
        TOP + 0.13,
        z + dz,
      );
    }
  }

  private spot(id: string, slot: number, side = 0) {
    const c = CENTER.get(id)!;
    // Primeiro a casa central; as outras pilhas dos lados, sem cobrir as plaquinhas.
    const [dx, dz] = SLOTS[slot % SLOTS.length]!;
    return new THREE.Vector3(c.x + dx, TOP, c.z + dz + side);
  }

  private clear(g: THREE.Group) {
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      } else if (o instanceof THREE.Sprite) o.material.dispose();
    });
    g.clear();
  }

  private buildOverlay(w: War) {
    this.clear(this.overlay);
    this.pieces = [];
    this.battleRings = [];
    const groups = new Map<string, Piece>();
    const used = new Map<string, number>();
    for (const d of w.divisions) {
      if (d.status === 'treinando') continue;
      const battle = d.battle ? w.battles.find((b) => b.id === d.battle) : undefined;
      const at = battle ? battle.province : d.at;
      const to = d.status === 'marchando' ? d.to : null;
      // Pilha por província, nação e tipo; cada marcha sai separada, porque chega em outra hora.
      const key = [d.nation, d.kind, at, to ? d.id : '', d.mine].join('|');
      let g = groups.get(key);
      if (!g) {
        const slotKey = `${at}|${battle?.attacker === d.nation}`;
        const slot = to ? 0 : (used.get(slotKey) ?? 0);
        if (!to) used.set(slotKey, slot + 1);
        g = {
          kind: d.kind,
          nation: d.nation,
          list: [],
          rank: 'recruta',
          at,
          to,
          slot,
          label: new THREE.Sprite(),
        };
        groups.set(key, g);
        this.pieces.push(g);
      }
      g.list.push(d);
    }
    for (const g of this.pieces) {
      if (g.list.some((d) => d.mine)) g.rank = 'comandante';
      else if (g.list.some((d) => veterancy(d.xp) > 0)) g.rank = 'veterano';
      g.label = this.label(g);
      this.overlay.add(g.label);
      if (g.to) this.overlay.add(this.arrow(g.at, g.to, nationById(g.nation).color));
    }
    for (const b of w.battles) {
      const s = this.battleSprite(
        b.rounds.at(-1)?.ratio ?? 50,
        nationById(b.attacker).color,
        nationById(b.defender).color,
      );
      const c = CENTER.get(b.province)!;
      s.position.set(c.x, TOP + 2.35, c.z - 0.3);
      this.battleRings.push(s);
      this.overlay.add(s);
    }
    this.showFights();
    this.placePieces();
  }

  private showFights() {
    const list: Fight[] = (this.war?.battles ?? []).map((b) => {
      const c = CENTER.get(b.province)!;
      return {
        id: b.id,
        x: c.x,
        z: c.z,
        attacker: b.attacker,
        defender: b.defender,
        ratio: b.rounds.at(-1)?.ratio ?? 50,
      };
    });
    this.life.setFights(this.staged ? [this.staged, ...list] : list);
  }

  /** Cor que se espalha e bandeira que sobe. */
  conquer(province: string, from: string, to: string) {
    this.life.conquer(province, from, to, CENTER.get(province)!, performance.now() / 1000);
    this.invalidate();
  }

  /** Encena uma batalha que já terminou, para o relatório de volta. `null` limpa. */
  stage(b: { province: string; attacker: string; defender: string; ratio: number } | null) {
    const c = b && CENTER.get(b.province)!;
    this.staged = b && c ? { ...b, id: 'encenada', x: c.x, z: c.z } : null;
    this.showFights();
    this.placePieces();
    this.invalidate();
  }

  /** Outra tela por cima do mapa: para o movimento e poupa a bateria. */
  setPaused(on: boolean) {
    this.paused = on;
    this.invalidate();
  }

  private texture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    let t = this.textures.get(key);
    if (!t) {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      draw(cv.getContext('2d')!);
      t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(key, t);
    }
    return t;
  }

  /** Plaquinha: quantidade, barra de integridade e estrelas de veterania. Dourada quando é sua. */
  private label(g: Piece) {
    const n = g.list.length;
    const integrity = Math.round(g.list.reduce((a, d) => a + d.integrity, 0) / n / 10);
    const stars = Math.max(...g.list.map((d) => veterancy(d.xp)));
    const mine = g.list.some((d) => d.mine);
    const map = this.texture(`p${n}|${integrity}|${stars}|${mine}|${g.nation}`, 128, 64, (c) => {
      c.fillStyle = mine ? '#e5bc4b' : 'rgba(8,16,28,.88)';
      c.strokeStyle = nationById(g.nation).color;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(4, 4, 120, 56, 14);
      c.fill();
      c.stroke();
      c.fillStyle = mine ? '#1a1405' : '#fff';
      c.font = '700 32px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${n}${'★'.repeat(stars)}`, 64, 27, 104);
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillRect(16, 45, 96, 8);
      c.fillStyle = integrity > 6 ? '#43d17a' : integrity > 3 ? '#f2c335' : '#ef4b4b';
      c.fillRect(16, 45, 9.6 * integrity, 8);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
    s.scale.set(0.84, 0.42, 1);
    s.renderOrder = 5;
    return s;
  }

  /** Marcador de batalha: o anel mostra a fatia da força de cada lado no último ciclo. */
  private battleSprite(ratio: number, attacker: string, defender: string) {
    const map = this.texture(`b${ratio}|${attacker}|${defender}`, 128, 128, (c) => {
      c.fillStyle = 'rgba(60,8,8,.92)';
      c.beginPath();
      c.arc(64, 64, 58, 0, Math.PI * 2);
      c.fill();
      const cut = -Math.PI / 2 + (Math.PI * 2 * ratio) / 100;
      c.lineWidth = 13;
      c.strokeStyle = defender;
      c.beginPath();
      c.arc(64, 64, 52, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = attacker;
      c.beginPath();
      c.arc(64, 64, 52, -Math.PI / 2, cut);
      c.stroke();
      c.strokeStyle = '#fff';
      c.lineCap = 'round';
      c.lineWidth = 8;
      for (const k of [1, -1]) {
        c.beginPath();
        c.moveTo(64 - 24 * k, 40);
        c.lineTo(64 + 20 * k, 84);
        c.moveTo(64 + 24 * k, 72);
        c.lineTo(64 + 10 * k, 87);
        c.stroke();
      }
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
    s.scale.set(0.95, 0.95, 1);
    s.renderOrder = 6;
    return s;
  }

  private arrow(from: string, to: string, color: string) {
    const a = this.spot(from, 0);
    const b = this.spot(to, 0);
    const len = a.distanceTo(b);
    const shape = new THREE.Shape();
    shape.moveTo(-0.07, 0.5);
    shape.lineTo(-0.07, len - 0.75);
    shape.lineTo(-0.22, len - 0.75);
    shape.lineTo(0, len - 0.35);
    shape.lineTo(0.22, len - 0.75);
    shape.lineTo(0.07, len - 0.75);
    shape.lineTo(0.07, 0.5);
    const m = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthTest: false,
      }),
    );
    // A forma nasce no plano XY; deita no chão com a ponta para o destino.
    m.rotation.set(Math.PI / 2, 0, -Math.atan2(b.x - a.x, b.z - a.z));
    m.position.set(a.x, TOP + 0.06, a.z);
    m.renderOrder = 3;
    return m;
  }

  private placePieces() {
    if (!this.war || !this.meshes.size) return;
    const now = Date.now() + this.clock;
    const count = new Map<PieceKey, number>();
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const scale = new THREE.Vector3(PIECE_SCALE, PIECE_SCALE, PIECE_SCALE);
    const color = new THREE.Color();
    for (const p of this.pieces) {
      const d = p.list[0]!;
      const battle = d.battle ? this.war.battles.find((b) => b.id === d.battle) : undefined;
      const key: PieceKey =
        p.kind === 'infantaria' ? `${p.rank}-${battle ? 'combate' : p.to ? 'marcha' : 'parado'}` : p.kind;
      const mesh = this.meshes.get(key)!;
      const i = count.get(key) ?? 0;
      if (i >= MAX_PIECES) continue;
      count.set(key, i + 1);
      const attacking = battle?.attacker === p.nation;
      const pos = this.spot(p.at, p.slot, battle ? (attacking ? 0.62 : -0.3) : 0);
      let yaw = battle && attacking ? Math.PI : 0;
      // Em combate, a linha avança e recua, cada pilha no seu tempo.
      if (battle && this.meter.level) {
        const push = Math.max(0, Math.sin(now / 420 + p.slot * 1.9 + (attacking ? 0 : 2.1)));
        pos.z += (attacking ? -1 : 1) * push * 0.2;
        pos.y += push * 0.05;
      }
      if (p.to && d.departAt && d.arriveAt) {
        const t = THREE.MathUtils.clamp((now - d.departAt) / (d.arriveAt - d.departAt), 0, 1);
        const end = this.spot(p.to, 0);
        yaw = Math.atan2(end.x - pos.x, end.z - pos.z);
        pos.lerp(end, t * 0.88);
        if (!this.calm) pos.y += Math.abs(Math.sin(now / 160)) * 0.05;
      }
      q.setFromAxisAngle(up, yaw);
      mat.compose(pos, q, scale);
      mesh.body.setMatrixAt(i, mat);
      mesh.team.setMatrixAt(i, mat);
      mesh.team.setColorAt(i, color.set(nationById(p.nation).color));
      p.label.position.set(pos.x, TOP + 1.42, pos.z);
    }
    if (this.staged) {
      const f = this.staged;
      for (let k = 0; k < 8; k++) {
        const attacking = k < 4;
        const key: PieceKey = k % 4 === 3 ? 'motorizada' : 'recruta-combate';
        const mesh = this.meshes.get(key)!;
        const i = count.get(key) ?? 0;
        if (i >= MAX_PIECES) continue;
        count.set(key, i + 1);
        const push = Math.max(0, Math.sin(now / 380 + k * 1.7));
        const pos = new THREE.Vector3(
          f.x + ((k % 4) - 1.5) * 0.46,
          TOP + push * 0.05,
          f.z + (attacking ? 0.82 - push * 0.2 : -0.78 + push * 0.2),
        );
        q.setFromAxisAngle(up, attacking ? Math.PI : 0);
        mat.compose(pos, q, scale);
        mesh.body.setMatrixAt(i, mat);
        mesh.team.setMatrixAt(i, mat);
        mesh.team.setColorAt(i, color.set(nationById(attacking ? f.attacker : f.defender).color));
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
    for (const [key, m] of this.meshes) {
      for (const x of [m.body, m.team]) {
        x.count = count.get(key) ?? 0;
        x.instanceMatrix.needsUpdate = true;
      }
      if (m.team.instanceColor) m.team.instanceColor.needsUpdate = true;
    }
  }

  /** Província tocada (dourado) e destinos possíveis (verde: próprio; vermelho: ataque). */
  setHighlight(selected: string | null, targets: { id: string; hostile: boolean }[] = []) {
    this.clear(this.highlight);
    const paint = (id: string, color: string, opacity: number) => {
      const m = new Mb();
      for (const h of WAR_HEXES)
        if (h.province === id) {
          const { x, z } = hexXZ(h.col, h.row);
          m.cyl(HEX_R, HEX_R, 0.02, '#ffffff', x, TOP + 0.01, z, 6);
        }
      const mesh = new THREE.Mesh(
        m.build(),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      );
      mesh.renderOrder = 1;
      this.highlight.add(mesh);
    };
    for (const t of targets) paint(t.id, t.hostile ? '#ff5a4d' : '#43d17a', 0.5);
    if (selected) paint(selected, '#ffd54a', 0.45);
    this.invalidate();
  }

  // ───────────── Câmera ─────────────

  rotate(dir: 1 | -1) {
    this.angleTo += (dir * Math.PI) / 4;
    this.invalidate();
  }
  zoomBy(f: number) {
    this.zoom = THREE.MathUtils.clamp(this.zoom * f, 0.5, 4);
    this.invalidate();
  }
  focus(province: string, zoom?: number) {
    const c = CENTER.get(province)!;
    this.target.set(c.x, 0, c.z);
    if (zoom) this.zoom = zoom;
    this.invalidate();
  }
  resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.aspect = w / h;
    this.invalidate();
  }
  invalidate() {
    this.needsRender = true;
  }

  private updateCamera() {
    const half = VIEW_SIZE / 2 / this.zoom;
    Object.assign(this.camera, {
      left: -half * this.aspect,
      right: half * this.aspect,
      top: half,
      bottom: -half,
    });
    const c = Math.cos(ISO_ELEVATION);
    const dir = new THREE.Vector3(
      Math.sin(this.angle) * c,
      Math.sin(ISO_ELEVATION),
      Math.cos(this.angle) * c,
    );
    this.camera.position.copy(this.target).addScaledVector(dir, 100);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.sun.position
      .copy(this.target)
      .addScaledVector(
        new THREE.Vector3(Math.sin(this.angle - 0.9), 1.7, Math.cos(this.angle - 0.9)).normalize(),
        50,
      );
    this.sun.target.position.copy(this.target);
  }

  private loop = (time = 0) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (Math.abs(this.angleTo - this.angle) > 0.001) {
      this.angle += (this.angleTo - this.angle) * 0.2;
      this.needsRender = true;
    } else this.angle = this.angleTo;
    const alive = (this.meter.level > 0 && !this.paused) || this.life.conquering;
    if (alive) this.meter.tick(time);
    const moving = this.battleRings.length > 0 || !!this.staged || this.pieces.some((p) => p.to);
    // Com movimento reduzido, a marcha ainda anda, mas em passos de um segundo.
    if (moving && !this.paused && time - this.lastAnim > (this.calm ? 1000 : ANIM_MS)) {
      this.lastAnim = time;
      this.placePieces();
      if (!this.calm) for (const s of this.battleRings) s.scale.setScalar(0.95 + Math.sin(time / 260) * 0.07);
      this.dirty = true;
    }
    const animate = alive && time - this.lastFrame >= (this.meter.level === 1 ? 66 : 32);
    if (!this.needsRender && !animate && !this.dirty) return;
    if (animate) {
      this.lastFrame = time;
      this.fx.uTime.value = time / 1000;
      this.life.update(performance.now() / 1000);
    }
    const moved = this.needsRender;
    this.needsRender = this.dirty = false;
    if (moved) {
      this.updateCamera();
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
    if (moved) this.opts.onFrame?.();
  };

  /** Âncora do popup na tela. */
  screenPoint(province: string) {
    this.updateCamera();
    const c = CENTER.get(province)!;
    const v = new THREE.Vector3(c.x, TOP + 0.9, c.z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight };
  }

  // ───────────── Toque, arraste e zoom ─────────────

  private ground(x: number, y: number, height = 0): THREE.Vector3 | null {
    this.updateCamera();
    const r = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(
      new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1),
      this.camera,
    );
    const p = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), p)
      ? p
      : null;
  }
  pick(x: number, y: number): string | null {
    const p = this.ground(x, y, TOP);
    if (!p) return null;
    let best: string | null = null;
    let min = HEX_R * 1.05;
    for (const h of WAR_HEXES) {
      const c = hexXZ(h.col, h.row);
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < min) {
        min = d;
        best = h.province;
      }
    }
    return best;
  }
  private spread() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a!.x - b!.x, a!.y - b!.y);
  }
  private onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      this.pinch = { dist: this.spread(), zoom: this.zoom };
      this.drag = null;
      return;
    }
    const anchor = this.ground(e.clientX, e.clientY);
    if (anchor) this.drag = { anchor, moved: false, x: e.clientX, y: e.clientY };
  };
  private onMove = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.pointers.size === 2) {
      this.zoom = THREE.MathUtils.clamp((this.pinch.zoom * this.spread()) / this.pinch.dist, 0.5, 4);
      this.invalidate();
      return;
    }
    if (!this.drag) return;
    if (!this.drag.moved && Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) < 6) return;
    this.drag.moved = true;
    const p = this.ground(e.clientX, e.clientY);
    if (!p) return;
    this.target.add(this.drag.anchor.clone().sub(p));
    this.target.x = THREE.MathUtils.clamp(this.target.x, 0, MAP_W);
    this.target.z = THREE.MathUtils.clamp(this.target.z, 0, MAP_H);
    this.invalidate();
  };
  private onUp = (e: PointerEvent) => {
    const tap = e.type === 'pointerup' && this.drag && !this.drag.moved && this.pointers.size === 1;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (tap) this.opts.onTap(this.pick(e.clientX, e.clientY));
    if (this.pointers.size === 0) this.drag = null;
  };
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.clear(this.overlay);
    this.clear(this.highlight);
    this.land?.geometry.dispose();
    for (const m of this.meshes.values())
      for (const x of [m.body, m.team]) {
        x.geometry.dispose();
        x.dispose();
      }
    for (const t of this.textures.values()) t.dispose();
    this.life.dispose();
    this.renderer.dispose();
  }
}
