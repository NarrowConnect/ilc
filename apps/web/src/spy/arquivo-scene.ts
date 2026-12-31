import {
  SEAT_COLORS,
  SPY_DOORS,
  SPY_LOOK,
  SPY_HALLS,
  SPY_MAP_H,
  SPY_MAP_W,
  SPY_PROPS,
  SPY_OBSERVER,
  SPY_PRISONER,
  SPY_ROOMS,
  SPY_SIGHT,
  SPY_SIGHT_DARK,
  spyClosedCells,
  spyOpaque,
  spyRay,
  type SpyClosed,
  type SpyFrame,
  type SpyLook,
  type SpyPoint,
  type SpyPropKind,
} from '@nd/shared';
import * as THREE from 'three';
import { loadSoldiers, SOLDIER_RANKS } from '../conflict/soldier';
import { Mb } from '../world/models';
import { setFps, spyLog } from './debug';
import { armor, lookPieces, type LookPiece } from './look3d';
import { Me, Others } from './motion';

const WALL = 0.95;
/** Quantas casas cabem na altura da tela. */
const VIEW_H = 8.2;
const ELEVATION = (58 * Math.PI) / 180;
const FIGURE = 2.15;
const POSES = ['parado', 'marcha'] as const;
/** A luz entra um pouco na parede, para a face dela aparecer. */
const BLEED = 0.7;
const FAR = 60;
/** Com uma janela por cima, o mapa quase não se vê: espera ela abrir e depois se redesenha devagar. */
const COVERED_WAIT_MS = 350;
const COVERED_MS = 100;
const PALE = new THREE.Color('#b9c8e8');
const seatOf = (id: number) => id % 100;

/** Quinas que tapam a visão: a sombra precisa mirar nelas para não tremer enquanto a pessoa anda. */
const CORNERS: SpyPoint[] = [];
for (let y = 1; y < SPY_MAP_H; y++)
  for (let x = 1; x < SPY_MAP_W; x++) {
    const n = +spyOpaque(x, y) + +spyOpaque(x - 1, y) + +spyOpaque(x, y - 1) + +spyOpaque(x - 1, y - 1);
    if (n === 1 || n === 3 || (n === 2 && spyOpaque(x, y) === spyOpaque(x - 1, y - 1)))
      CORNERS.push({ x, y });
  }

function building() {
  const m = new Mb();
  const floor = (r: { x: number; y: number; w: number; h: number }, color: string) =>
    m.box(r.w, 0.1, r.h, color, r.x + r.w / 2, -0.1, r.y + r.h / 2);
  const c = new THREE.Color();
  const areas = [...SPY_ROOMS, ...[...SPY_HALLS, ...SPY_DOORS].map((r) => ({ ...r, floor: '#6f7686' }))];
  for (const r of areas) {
    floor(r, r.floor);
    // Ladrilhos alternados: dão a noção de que se está andando.
    const tile = `#${c.set(r.floor).offsetHSL(0, 0, 0.035).getHexString()}`;
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) if ((x + y) % 2) m.box(1, 0.01, 1, tile, x + 0.5, 0, y + 0.5);
  }
  // Tapete e emblema do Salão.
  m.cyl(3.1, 3.1, 0.03, '#2f4f86', 20, 0, 12.5, 28);
  m.cyl(2.7, 2.7, 0.045, '#d9b34c', 20, 0, 12.5, 28);
  m.cyl(2.5, 2.5, 0.06, '#33558f', 20, 0, 12.5, 28);

  const props: Record<SpyPropKind, (x: number, z: number, w: number, d: number) => void> = {
    estante(x, z, w, d) {
      m.box(w, 1.25, d, '#5a3d28', x, 0, z);
      const long = w >= d;
      const n = Math.floor((long ? w : d) * 3);
      const colors = ['#b5523f', '#3f7f6b', '#c79a3d', '#4a64a0', '#8a5a86'];
      for (const y of [0.18, 0.7])
        for (let i = 0; i < n; i++) {
          const at = ((i + 0.5) / n - 0.5) * (long ? w : d) * 0.94;
          const c = colors[(i * 3 + Math.round(y * 10)) % colors.length]!;
          if (long) m.box(0.22, 0.36, d + 0.06, c, x + at, y, z);
          else m.box(w + 0.06, 0.36, 0.22, c, x, y, z + at);
        }
    },
    mesa(x, z, w, d) {
      m.box(w * 0.94, 0.08, d * 0.86, '#9a6b42', x, 0.44, z);
      for (const s of [-1, 1]) m.box(0.12, 0.44, d * 0.7, '#6f4b2e', x + (s * w * 0.8) / 2, 0, z);
      m.box(0.34, 0.03, 0.44, '#f2ead6', x - w * 0.2, 0.52, z, 0.2);
      m.box(0.34, 0.03, 0.44, '#e2d9c2', x + w * 0.12, 0.52, z, -0.15);
      m.cyl(0.03, 0.03, 0.24, '#2f3542', x + w * 0.34, 0.52, z - 0.1, 6);
      m.cone(0.15, 0.14, '#4f9e78', x + w * 0.34, 0.7, z - 0.1, 8);
    },
    cofre(x, z, w, d) {
      m.box(w * 0.96, 1.4, d * 0.9, '#5d6675', x, 0, z);
      m.box(w * 0.76, 1.1, 0.1, '#8992a3', x, 0.15, z + d * 0.45);
      m.cyl(0.26, 0.26, 0.12, '#d9b34c', x, 1.4, z, 12);
      m.box(0.5, 0.1, 0.12, '#d9b34c', x, 0.66, z + d * 0.52);
      m.box(0.1, 0.5, 0.12, '#d9b34c', x, 0.46, z + d * 0.52);
    },
    radio(x, z, w, d) {
      m.box(w * 0.96, 0.5, d * 0.8, '#4b4f5c', x, 0, z);
      m.box(w * 0.5, 0.42, d * 0.5, '#7c4f35', x - w * 0.12, 0.5, z);
      for (const dx of [-0.35, 0]) m.box(0.2, 0.2, 0.06, '#f0c765', x + dx - w * 0.12, 0.6, z + d * 0.26);
      m.cyl(0.02, 0.02, 0.9, '#c9d1dc', x + w * 0.3, 0.5, z, 5);
      m.ball(0.07, '#e4574f', x + w * 0.3, 1.42, z);
    },
    telas(x, z, w, d) {
      m.box(w * 0.98, 0.45, d * 0.8, '#3b4354', x, 0, z);
      for (let i = 0; i < 4; i++) {
        const sx = x + ((i + 0.5) / 4 - 0.5) * w * 0.94;
        m.box(0.78, 0.52, 0.1, '#20283a', sx, 0.5, z - 0.1);
        m.box(0.66, 0.4, 0.05, i % 2 ? '#69c3b4' : '#79a7e8', sx, 0.56, z - 0.02);
      }
    },
    caixas(x, z, w, d) {
      m.box(0.9, 0.7, 0.8, '#b08650', x - w / 2 + 0.5, 0, z - d / 2 + 0.5);
      m.box(0.8, 0.6, 0.85, '#9c7443', x + w / 2 - 0.5, 0, z + d / 2 - 0.5, 0.1);
      m.box(0.85, 0.55, 0.8, '#c09760', x + w / 2 - 0.5, 0, z - d / 2 + 0.5);
      m.box(0.7, 0.5, 0.7, '#a87e4b', x - w / 2 + 0.5, 0, z + d / 2 - 0.5, -0.12);
    },
    sino(x, z, w, d) {
      m.box(w * 0.94, 0.45, d * 0.9, '#7b5231', x, 0, z);
      m.box(w, 0.08, d, '#a87646', x, 0.45, z);
      m.cyl(0.2, 0.32, 0.3, '#e5bc4b', x, 0.53, z, 12);
      m.dome(0.2, '#f3d27a', x, 0.83, z, 10);
      m.ball(0.06, '#fff0c0', x, 1.06, z);
    },
    arquivo(x, z, w, d) {
      const n = Math.round(w);
      for (let i = 0; i < n; i++) {
        const ax = x - w / 2 + i + 0.5;
        m.box(0.94, 0.8, d * 0.9, i % 2 ? '#7f8a9b' : '#8c97a8', ax, 0, z);
        for (const y of [0.12, 0.45]) m.box(0.7, 0.24, 0.05, '#aab4c3', ax, y, z - d * 0.45);
      }
    },
  };
  for (const p of SPY_PROPS) props[p.kind](p.x + p.w / 2, p.y + p.h / 2, p.w, p.h);

  // Paredes em faixas: menos peças que uma caixa por casa.
  const wall = (x: number, y: number) =>
    spyOpaque(x, y) && !SPY_PROPS.some((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
  for (let y = 0; y < SPY_MAP_H; y++)
    for (let x = 0; x < SPY_MAP_W; x++) {
      if (!wall(x, y)) continue;
      let w = 1;
      while (x + w < SPY_MAP_W && wall(x + w, y)) w++;
      m.box(w, WALL, 1, '#46526d', x + w / 2, 0, y + 0.5);
      m.box(w, 0.06, 1, '#94a1bb', x + w / 2, WALL, y + 0.5);
      x += w;
    }
  return m.build();
}

/** Porta de grade que desce numa sabotagem. */
function gate(w: number, d: number) {
  const m = new Mb();
  m.box(w, WALL, d, '#8f3f3a', 0, 0, 0);
  m.box(w + 0.06, 0.08, d + 0.06, '#e4574f', 0, WALL, 0);
  const long = w > d;
  for (const k of [-0.5, 0.5])
    m.box(long ? 0.12 : w + 0.08, WALL, long ? d + 0.08 : 0.12, '#c9d1dc', long ? k : 0, 0, long ? 0 : k);
  return m.build();
}

/** Grade em volta de quem ficou sob custódia. */
function cage() {
  const m = new Mb();
  for (const y of [0.02, 1.55]) {
    m.box(1.1, 0.08, 0.08, '#d5dcea', 0, y, 0.5);
    m.box(1.1, 0.08, 0.08, '#d5dcea', 0, y, -0.5);
    m.box(0.08, 0.08, 1.1, '#d5dcea', 0.5, y, 0);
    m.box(0.08, 0.08, 1.1, '#d5dcea', -0.5, y, 0);
  }
  for (const k of [-0.5, -0.17, 0.17, 0.5]) {
    m.box(0.06, 1.55, 0.06, '#aab6cc', k, 0, 0.5);
    m.box(0.06, 1.55, 0.06, '#aab6cc', k, 0, -0.5);
  }
  return m.build();
}

/** Placa com o número e o apelido: o número existe para quem não distingue cores. */
function plate(seat: number, name: string, me: boolean) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.font = '700 42px "Archivo Variable", Arial, sans-serif';
  const text = name.length > 11 ? `${name.slice(0, 10)}…` : name;
  const w = 86 + g.measureText(text).width + 24;
  const x0 = (384 - w) / 2;
  g.fillStyle = 'rgba(11,16,24,.82)';
  g.beginPath();
  g.roundRect(x0, 8, w, 80, 40);
  g.fill();
  if (me) {
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.stroke();
  }
  g.fillStyle = SEAT_COLORS[seat - 1]!;
  g.beginPath();
  g.arc(x0 + 40, 48, 33, 0, Math.PI * 2);
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#0b1018';
  g.fillText(String(seat), x0 + 40, 51);
  g.textAlign = 'left';
  g.fillStyle = '#f2f4f7';
  g.fillText(text, x0 + 86, 51);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(2.5, 0.625, 1);
  s.renderOrder = 8;
  return s;
}

interface Doll {
  plate: THREE.Sprite;
  name: string;
  x: number;
  y: number;
  angle: number;
  /** Distância andada, que dá o ritmo do passo. */
  walked: number;
  movedAt: number;
}

/** A ronda em 3D: câmera do alto que segue o meu boneco, com o que ele não vê no escuro. */
export class ArquivoView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  private material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private figureMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
  });
  /** Por uniforme e pose. */
  private meshes = new Map<string, { body: THREE.InstancedMesh; team: THREE.InstancedMesh; n: number }>();
  private extras = new Map<string, { mesh: THREE.InstancedMesh; n: number }>();
  private gates: THREE.Mesh[] = [];
  private urgent: THREE.InstancedMesh;
  private panels: SpyPoint[] = [];
  private closed: SpyClosed = new Set();
  /** Até onde se enxerga agora: encolhe aos poucos quando apagam as luzes. */
  private sight = SPY_SIGHT;
  private sightTo = SPY_SIGHT;
  private dolls = new Map<number, Doll>();
  /** Placas prontas, por pessoa: quem sai e volta à vista usa a mesma. */
  private plates = new Map<string, THREE.Sprite>();
  private ring: THREE.Mesh;
  private cages: THREE.InstancedMesh;
  private marks: THREE.InstancedMesh;
  private arrow: THREE.Mesh;
  private spots: SpyPoint[] = [];
  private observing = false;
  private dark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private darkPos: THREE.BufferAttribute;
  private others = new Others();
  private me: Me | null = null;
  private seat = 0;
  private names = new Map<number, { name: string; look: SpyLook }>();
  private dir = { x: 0, y: 0 };
  private ping = 100;
  private covered = false;
  /** Antes desta hora, com janela por cima, o mapa não é redesenhado. */
  private drawAt = 0;
  private raf = 0;
  private last = performance.now();
  private disposed = false;
  private stats = { frames: 0, since: performance.now(), sum: 0, n: 0, worst: Infinity, slow: 0, start: 0 };

  constructor(
    private canvas: HTMLCanvasElement,
    private onMove: (p: SpyPoint) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.background = new THREE.Color('#070b12');
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#4a5a78', 1.7));
    const sun = new THREE.DirectionalLight('#fff0d0', 1.5);
    sun.position.set(-6, 14, 9);
    this.scene.add(sun, new THREE.Mesh(building(), this.material));

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }),
    );
    this.ring.position.y = 0.09;
    this.ring.renderOrder = 6;
    this.ring.visible = false;
    this.scene.add(this.ring);

    this.cages = new THREE.InstancedMesh(cage(), this.figureMat, 10);
    this.cages.frustumCulled = false;
    this.cages.renderOrder = 7;
    this.cages.count = 0;
    // Marcas das minhas tarefas e a seta para a mais perto: aparecem até no escuro.
    const gold = new THREE.MeshBasicMaterial({ color: '#f0c44c', depthTest: false, transparent: true });
    this.marks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.26).scale(1, 1.4, 1), gold, 10);
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 9;
    this.marks.count = 0;
    this.urgent = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.34).scale(1, 1.4, 1),
      new THREE.MeshBasicMaterial({ color: '#ff5a5f', depthTest: false, transparent: true }),
      2,
    );
    this.urgent.frustumCulled = false;
    this.urgent.renderOrder = 9;
    this.urgent.count = 0;
    this.gates = SPY_DOORS.map((d) => {
      const g = new THREE.Mesh(gate(d.w, d.h), this.material);
      g.position.set(d.x + d.w / 2, 0, d.y + d.h / 2);
      g.visible = false;
      return g;
    });
    this.scene.add(this.urgent, ...this.gates);
    this.arrow = new THREE.Mesh(new THREE.CircleGeometry(0.24, 3).rotateX(-Math.PI / 2), gold);
    this.arrow.renderOrder = 6;
    this.arrow.visible = false;
    this.scene.add(this.cages, this.marks, this.arrow);

    // Escuro: uma coroa que vai da borda do que se vê até bem longe.
    const max = 160 + CORNERS.length * 3;
    this.darkPos = new THREE.BufferAttribute(new Float32Array((max + 1) * 6), 3);
    this.darkPos.setUsage(THREE.DynamicDrawUsage);
    const index: number[] = [];
    for (let i = 0; i < max; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.darkPos);
    g.setIndex(index);
    this.dark = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: '#070b12',
        transparent: true,
        opacity: 0.66,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.dark.frustumCulled = false;
    this.dark.renderOrder = 5;
    this.scene.add(this.dark);

    loadSoldiers()
      .then(({ soldiers }) => {
        if (this.disposed) return;
        for (const pose of POSES) {
          const make = (geo: THREE.BufferGeometry) => {
            const m = new THREE.InstancedMesh(geo, this.figureMat, 24);
            m.count = 0;
            m.frustumCulled = false;
            m.renderOrder = 7;
            // A cor já nasce aqui: criada no primeiro uso, ela refaz o desenho no meio da ronda.
            m.setColorAt(0, PALE);
            this.scene.add(m);
            return m;
          };
          for (const rank of SOLDIER_RANKS) {
            const s = soldiers[`${rank}-${pose}`];
            this.meshes.set(`${rank}-${pose}`, { body: make(s.body), team: make(s.team), n: 0 });
          }
        }
        this.warm();
      })
      .catch(() => spyLog('Os bonecos não carregaram'));
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  setPeople(seat: number, names: Map<number, { name: string; look: SpyLook }>) {
    this.seat = seat;
    this.names = names;
    this.warm();
  }
  /** Deixa pronto antes da ronda tudo o que surgiria no meio dela: placas, acessórios e materiais. */
  private warm() {
    for (const [who, { name, look }] of this.names) {
      this.renderer.initTexture(this.plate(who, name, who === this.seat).material.map!);
      for (const piece of lookPieces(look)) this.extra(piece);
    }
    this.renderer.compile(this.scene, this.camera);
  }
  private plate(who: number, name: string, me: boolean) {
    const key = `${who}|${me}|${name}`;
    let s = this.plates.get(key);
    if (!s) {
      s = plate(who, name, me);
      s.visible = false;
      this.scene.add(s);
      this.plates.set(key, s);
    }
    return s;
  }
  /** Tarefas que faltam, e se a pessoa já está fora de ação. */
  setSpots(spots: SpyPoint[], observing: boolean) {
    this.spots = spots;
    this.observing = observing;
  }
  /** Sabotagem em curso: portas fechadas, painéis a consertar e se as luzes estão apagadas para mim. */
  setSabotage(doors: number[], panels: SpyPoint[], dark: boolean) {
    this.closed = spyClosedCells(doors);
    this.gates.forEach((g, i) => (g.visible = doors.includes(i)));
    if (this.me) this.me.closed = this.closed;
    this.panels = panels;
    this.sightTo = dark ? SPY_SIGHT_DARK : SPY_SIGHT;
  }
  setDir(x: number, y: number) {
    this.dir = { x, y };
  }
  /** Uma janela cobre o mapa: a placa de vídeo fica livre para ela. */
  setCovered(on: boolean) {
    if (on && !this.covered) this.drawAt = performance.now() + COVERED_WAIT_MS;
    this.covered = on;
  }
  /** Ida e volta da rede: diz a idade da posição que chega. */
  setPing(ms: number | null) {
    this.ping = ms ?? 100;
  }
  frame(f: SpyFrame) {
    const now = performance.now();
    this.others.push(f, now);
    if (this.me) this.me.correct(f.me, now, this.ping);
    else {
      this.me = new Me({ x: f.me[0], y: f.me[1] });
      this.me.closed = this.closed;
      this.stats.start = now;
    }
  }

  resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    const half = VIEW_H / 2;
    Object.assign(this.camera, { left: (-half * w) / h, right: (half * w) / h, top: half, bottom: -half });
    this.camera.updateProjectionMatrix();
    // Mudar o tamanho apaga o desenho.
    this.drawAt = 0;
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.measure(now);
    if (!this.me) return;
    this.me.step(this.dir.x, this.dir.y, dt, now);
    const p = this.me.pos;
    if (this.covered) {
      if (now < this.drawAt) return;
      this.drawAt = now + COVERED_MS;
    }
    const seen = this.others.at(now);
    seen.set(this.seat + (this.observing ? SPY_OBSERVER : 0), p);
    this.place(seen, dt, now);
    this.sight += (this.sightTo - this.sight) * Math.min(1, dt * 5);
    this.shade(p);
    this.ring.visible = true;
    this.ring.position.x = p.x;
    this.ring.position.z = p.y;
    this.guide(p, now);
    this.camera.position.set(p.x, Math.sin(ELEVATION) * 40, p.y + Math.cos(ELEVATION) * 40);
    this.camera.lookAt(p.x, 0, p.y);
    this.renderer.render(this.scene, this.camera);
    this.onMove(p);
  };

  private guide(p: SpyPoint, now: number) {
    const m = new THREE.Matrix4();
    let best: SpyPoint | null = null;
    let far = Infinity;
    this.spots.forEach((s, i) => {
      m.makeRotationY(now / 700);
      m.setPosition(s.x, 1.5 + Math.sin(now / 350) * 0.1, s.y);
      this.marks.setMatrixAt(i, m);
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < far) [best, far] = [s, d];
    });
    this.panels.forEach((s, i) => {
      m.makeRotationY(now / 250);
      m.setPosition(s.x, 1.6 + Math.sin(now / 160) * 0.14, s.y);
      this.urgent.setMatrixAt(i, m);
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      // Conserto passa na frente das tarefas na seta.
      if (!i || d < far) [best, far] = [s, d];
    });
    this.urgent.count = this.panels.length;
    this.urgent.instanceMatrix.needsUpdate = true;
    this.marks.count = this.spots.length;
    this.marks.instanceMatrix.needsUpdate = true;
    this.arrow.visible = !!best && far > 2;
    if (best) {
      const a = Math.atan2((best as SpyPoint).y - p.y, (best as SpyPoint).x - p.x);
      this.arrow.position.set(p.x + Math.cos(a) * 0.95, 0.1, p.y + Math.sin(a) * 0.95);
      this.arrow.rotation.y = -a;
    }
  }

  /** Mede a fluidez e, num celular que não acompanha, baixa a nitidez em vez de travar. */
  private measure(now: number) {
    const s = this.stats;
    s.frames++;
    const span = now - s.since;
    if (span < 1000) return;
    const fps = Math.round((s.frames * 1000) / span);
    s.frames = 0;
    s.since = now;
    // Aba escondida e os primeiros segundos, de carga, não contam.
    if (!s.start || now - s.start < 2000 || span > 2000) return;
    s.sum += fps;
    s.n++;
    s.worst = Math.min(s.worst, fps);
    setFps(`${fps}, média ${Math.round(s.sum / s.n)}, pior ${s.worst}`);
    s.slow = fps < 40 ? s.slow + 1 : 0;
    const ratio = this.renderer.getPixelRatio();
    if (s.slow >= 3 && ratio > 1) {
      s.slow = 0;
      this.renderer.setPixelRatio(Math.max(1, ratio * 0.75));
      this.resize();
      spyLog(`${fps} quadros por segundo: nitidez reduzida para ${this.renderer.getPixelRatio().toFixed(2)}`);
    }
  }

  private place(seen: Map<number, SpyPoint>, dt: number, now: number) {
    for (const [seat, d] of this.dolls)
      if (!seen.has(seat)) {
        d.plate.visible = false;
        this.dolls.delete(seat);
      }
    for (const x of this.meshes.values()) x.n = 0;
    for (const x of this.extras.values()) x.n = 0;
    let jailed = 0;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const color = new THREE.Color();
    const own = new THREE.Color();
    for (const [seat, p] of seen) {
      const who = seatOf(seat);
      const held = seat >= SPY_PRISONER && seat < SPY_OBSERVER;
      const { name, look } = this.names.get(who) ?? { name: '', look: SPY_LOOK };
      let d = this.dolls.get(seat);
      if (d && d.name !== name) {
        d.plate.visible = false;
        this.dolls.delete(seat);
        d = undefined;
      }
      if (!d) {
        d = {
          plate: this.plate(who, name, who === this.seat && !held),
          name,
          ...p,
          angle: 0,
          walked: 0,
          movedAt: 0,
        };
        d.plate.visible = true;
        this.dolls.set(seat, d);
      }
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist > dt * 0.8) {
        const to = Math.atan2(dx, dy);
        const turn = Math.atan2(Math.sin(to - d.angle), Math.cos(to - d.angle));
        d.angle += turn * Math.min(1, dt * 14);
        d.walked += dist;
        d.movedAt = now;
      }
      d.x = p.x;
      d.y = p.y;
      const walking = now - d.movedAt < 120;
      const pose = walking && Math.floor(d.walked / 0.55) % 2 ? 1 : 0;
      const bob = walking ? Math.abs(Math.sin((d.walked / 0.55) * Math.PI)) * 0.08 : 0;
      d.plate.position.set(p.x, 2.3, p.y);
      const mesh = this.meshes.get(`${look.uniform}-${POSES[pose]}`);
      if (!mesh) continue;
      e.set(0, d.angle, walking ? Math.sin((d.walked / 1.1) * Math.PI * 2) * 0.06 : 0);
      m.compose(
        new THREE.Vector3(p.x, bob, p.y),
        q.setFromEuler(e),
        new THREE.Vector3(FIGURE, FIGURE, FIGURE),
      );
      const i = mesh.n++;
      if (held) this.cages.setMatrixAt(jailed++, new THREE.Matrix4().makeTranslation(p.x, 0, p.y));
      mesh.body.setMatrixAt(i, m);
      mesh.team.setMatrixAt(i, m);
      mesh.team.setColorAt(i, color.set(SEAT_COLORS[who - 1]!));
      if (seat >= SPY_OBSERVER) mesh.team.setColorAt(i, color.lerp(PALE, 0.7));
      // A armadura também puxa para a cor da pessoa, para se distinguir de longe.
      armor(look, own.set(SEAT_COLORS[who - 1]!), color);
      mesh.body.setColorAt(i, seat >= SPY_OBSERVER ? color.lerp(PALE, 0.7) : color);
      for (const piece of lookPieces(look)) {
        const x = this.extra(piece);
        x.mesh.setMatrixAt(x.n, m);
        color.set(piece.tinted ? SEAT_COLORS[who - 1]! : '#ffffff');
        x.mesh.setColorAt(x.n++, seat >= SPY_OBSERVER ? color.lerp(PALE, 0.7) : color);
      }
    }
    this.cages.count = jailed;
    this.cages.instanceMatrix.needsUpdate = true;
    const show = (im: THREE.InstancedMesh, n: number) => {
      im.count = n;
      im.visible = n > 0;
      if (!n) return;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    };
    for (const x of this.meshes.values()) {
      show(x.body, x.n);
      show(x.team, x.n);
    }
    for (const x of this.extras.values()) show(x.mesh, x.n);
  }

  /** O acessório só vira peça quando alguém à vista o usa. */
  private extra(piece: LookPiece) {
    let x = this.extras.get(piece.key);
    if (!x) {
      const mesh = new THREE.InstancedMesh(piece.geometry(), this.figureMat, 24);
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      mesh.count = 0;
      mesh.setColorAt(0, PALE);
      this.scene.add(mesh);
      this.extras.set(piece.key, (x = { mesh, n: 0 }));
    }
    return x;
  }

  /** Recorta no escuro tudo o que se vê deste ponto. */
  private shade(p: SpyPoint) {
    const angles: number[] = [];
    for (let i = 0; i < 160; i++) angles.push((i / 160) * Math.PI * 2 - Math.PI);
    for (const c of CORNERS)
      if (Math.hypot(c.x - p.x, c.y - p.y) < this.sight + 1) {
        const a = Math.atan2(c.y - p.y, c.x - p.x);
        angles.push(a, Math.max(-Math.PI, a - 1e-3), Math.min(Math.PI, a + 1e-3));
      }
    angles.sort((a, b) => a - b);
    const out = this.darkPos.array as Float32Array;
    const n = angles.length;
    for (let i = 0; i <= n; i++) {
      const a = angles[i % n]!;
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      const hit = spyRay(p.x, p.y, cx, cy, this.sight, this.closed);
      const r = hit < this.sight ? Math.min(this.sight, hit + BLEED) : hit;
      out.set([p.x + cx * r, 0, p.y + cy * r, p.x + cx * FAR, 0, p.y + cy * FAR], i * 6);
    }
    this.dark.material.opacity =
      0.66 + 0.24 * (1 - (this.sight - SPY_SIGHT_DARK) / (SPY_SIGHT - SPY_SIGHT_DARK));
    this.darkPos.needsUpdate = true;
    this.dark.geometry.setDrawRange(0, n * 6);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    setFps(null);
    this.plates.forEach((s) => {
      s.material.map?.dispose();
      s.material.dispose();
    });
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.material.dispose();
    this.figureMat.dispose();
    this.renderer.dispose();
  }
}
