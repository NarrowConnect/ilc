import {
  baseKind,
  cellsOf,
  footprint,
  SOFT_KINDS,
  WORLD_SIZE,
  worldKind,
  type WorldPlacement,
} from '@nd/shared';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { daylight, fxUniforms, hash2, localHour, QualityMeter, withFx } from './fx';
import { WorldLife, type LifeCall, type LifeTeams } from './life';
import { Airfield } from './airfield';
import { WorldHarbor, type MapPort } from './harbor';
import { C, modelGeometry, plotHouseHeight, plotHouseKind, siteKind } from './models';
import { Banner, type PlaneMessage } from './plane';
import { WorldTechs, type TechMark } from './techs';

export interface WorldObj extends WorldPlacement {
  id: string;
  label: string | null;
}

export interface Cell {
  x: number;
  y: number;
}

/** Elevação da câmera isométrica clássica (≈35,26°). */
const ISO_ELEVATION = Math.atan(1 / Math.SQRT2);
const CHUNK = 8;
const VIEW_SIZE = 20;
/** Afastado ao máximo, o mapa inteiro cabe na tela. */
const MIN_ZOOM = 0.36;

/**
 * Cena do Mundo: 3D de verdade, filmado por câmera ortográfica no ângulo isométrico (visual 2.5D).
 * O mapa é desenhado em blocos de 8×8 lotes, cada um numa única malha, para rodar bem em celulares.
 * Com o mapa à vista, a cidade se move (`life.ts`) a 30 quadros por segundo; coberto por outra tela, ou
 * num aparelho que não aguenta, só redesenha quando algo muda (economiza bateria).
 */
/** Marca de terreno no mapa. */
export interface LotMark {
  x: number;
  y: number;
  tone: 'free' | 'mine' | 'owned';
  /** Nível da construção no terreno (0 = vazio). */
  level?: number;
  /** Obra em andamento: mostra o canteiro. */
  building?: boolean;
  /** Lote de empresa: modelo das etapas dela (`firmKind`) no lugar da casa. */
  company?: string;
  /** A empresa está produzindo agora: sai fumaça da chaminé. */
  producing?: boolean;
  /** Enfeite de fora, no canto do lote (doc 53, etapa 6). */
  ornament?: string;
}

export class WorldView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private sun: THREE.DirectionalLight;
  private fx = fxUniforms();
  private material = withFx(
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    this.fx,
  );
  private hemi: THREE.HemisphereLight;
  private meter = new QualityMeter((q) => {
    this.life.setQuality(q);
    this.applyLight();
    this.invalidate();
  });
  private life = new WorldLife(this.material, this.fx);
  private techs = new WorldTechs(this.material);
  private harbor = new WorldHarbor(this.material);
  private airfield = new Airfield(this.material);
  private plane = new Banner(this.material);
  /** Popup, ferramenta ou escolha de lote: nenhum avião começa a passar. */
  private quiet = false;
  private paused = false;
  private lastFrame = 0;
  private lastLight = 0;
  private chunks = new Map<string, THREE.Mesh>();
  private objects = new Map<string, WorldObj>();
  /** Passo do canteiro (1 a 3) de cada obra do bairro em andamento. */
  private sites = new Map<string, number>();
  private occupancy = new Map<string, string>();
  private roads = new Set<string>();
  private ground: THREE.Mesh;
  private grid: THREE.GridHelper;
  private ghost: THREE.Group | null = null;
  private selection: THREE.Group | null = null;
  private marks: THREE.Group | null = null;
  private target = new THREE.Vector3(WORLD_SIZE / 2, 0, WORLD_SIZE / 2);
  private angle = Math.PI / 4;
  private angleTo = Math.PI / 4;
  private zoom = 1;
  private needsRender = true;
  private raf = 0;
  private raycaster = new THREE.Raycaster();
  private pointers = new Map<number, { x: number; y: number }>();
  private drag: { anchor: THREE.Vector3; moved: boolean; startX: number; startY: number } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  private disposed = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: {
      onTap: (cell: Cell | null) => void;
      onFrame?: () => void;
      /** Tocou na faixa de um avião. */
      onPlane?: (m: PlaneMessage) => void;
    },
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color('#0b1626');

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);

    // A sombra só é refeita quando o mapa ou a vista mudam: quem anda leva uma sombra simples no chão.
    this.renderer.shadowMap.autoUpdate = false;
    this.hemi = new THREE.HemisphereLight('#ffffff', '#6f8a52', 1.25);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff4dc', 1.7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = this.sun.shadow.camera;
    s.left = -WORLD_SIZE * 0.75;
    s.right = WORLD_SIZE * 0.75;
    s.top = WORLD_SIZE * 0.75;
    s.bottom = -WORLD_SIZE * 0.75;
    s.near = 1;
    s.far = 200;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    // Ilha: gramado em cima, terra nas laterais (visual de maquete).
    const island = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_SIZE + 0.6, 0.3, WORLD_SIZE + 0.6),
      new THREE.MeshLambertMaterial({ color: C.grass }),
    );
    top.position.set(WORLD_SIZE / 2, -0.15, WORLD_SIZE / 2);
    top.receiveShadow = true;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_SIZE + 0.4, 1.6, WORLD_SIZE + 0.4),
      new THREE.MeshLambertMaterial({ color: C.dirt }),
    );
    base.position.set(WORLD_SIZE / 2, -1.1, WORLD_SIZE / 2);
    const rock = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_SIZE, 1.2, WORLD_SIZE),
      new THREE.MeshLambertMaterial({ color: C.dirtDark }),
    );
    rock.position.set(WORLD_SIZE / 2, -2.4, WORLD_SIZE / 2);
    island.add(top, base, rock);
    this.ground = top;
    this.scene.add(
      island,
      this.lawn(),
      this.life.group,
      this.techs.group,
      this.harbor.group,
      this.airfield.group,
      this.plane.group,
    );
    this.life.setQuality(this.meter.level);
    this.applyLight();

    this.grid = new THREE.GridHelper(WORLD_SIZE, WORLD_SIZE, '#2d5a1f', '#2d5a1f');
    this.grid.position.set(WORLD_SIZE / 2, 0.01, WORLD_SIZE / 2);
    (this.grid.material as THREE.Material).transparent = true;
    (this.grid.material as THREE.Material).opacity = 0.35;
    this.grid.visible = false;
    this.scene.add(this.grid);

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.resize();
    this.loop();
  }

  /** Gramado em manchas suaves de verde, para o chão não ser uma cor só. */
  private lawn() {
    const n = WORLD_SIZE * 2;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, n, n).rotateX(-Math.PI / 2).toNonIndexed();
    const p = geo.getAttribute('position');
    const color = new Float32Array(p.count * 3);
    const soft = (x: number, y: number) => {
      const [ix, iy] = [Math.floor(x), Math.floor(y)];
      const [fx, fy] = [x - ix, y - iy];
      const s = (t: number) => t * t * (3 - 2 * t);
      const mix = (a: number, b: number, t: number) => a + (b - a) * s(t);
      return mix(
        mix(hash2(ix, iy), hash2(ix + 1, iy), fx),
        mix(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), fx),
        fy,
      );
    };
    const [light, base, dark] = ['#b3df7c', C.grass, '#86c45c'].map((h) => new THREE.Color(h)) as [
      THREE.Color,
      THREE.Color,
      THREE.Color,
    ];
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 + WORLD_SIZE;
      const y = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 + WORLD_SIZE;
      const v = soft(x / 4.5, y / 4.5) * 0.7 + soft(x / 1.4, y / 1.4) * 0.3;
      if (v > 0.5) c.copy(base).lerp(light, Math.min(1, (v - 0.5) * 2.6));
      else c.copy(base).lerp(dark, Math.min(1, (0.5 - v) * 2.6));
      for (let k = 0; k < 3; k++) color.set([c.r, c.g, c.b], (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const m = new THREE.Mesh(geo, this.material);
    m.position.set(WORLD_SIZE / 2, 0.004, WORLD_SIZE / 2);
    m.receiveShadow = true;
    return m;
  }

  /** Luz da hora do aparelho: manhã, dia, entardecer e noite. */
  private applyLight() {
    const d = daylight(localHour());
    this.scene.background = d.sky;
    this.hemi.color.copy(d.hemi);
    this.hemi.intensity = d.hemiPower;
    this.sun.color.copy(d.sun);
    this.sun.intensity = d.sunPower;
    this.fx.uNight.value = d.night;
    this.fx.uClouds.value = this.meter.level === 2 ? 0.17 * (1 - d.night * 0.6) : 0;
    this.life.setNight(d.night);
  }

  /** Outra tela por cima do mapa: para o movimento e poupa a bateria. */
  setPaused(on: boolean) {
    this.paused = on;
    this.invalidate();
  }

  /** Papel picado sobre um lote. Funciona mesmo no modo economia. */
  celebrate(cell: Cell, height = 0.6) {
    this.life.celebrate(cell.x + 0.5, cell.y + 0.5, performance.now() / 1000, height);
    this.invalidate();
  }

  // ───────────── Dados ─────────────

  /** Troca o conjunto de elementos, redesenhando só os blocos que mudaram. */
  setObjects(list: WorldObj[]) {
    const next = new Map(list.map((o) => [o.id, o]));
    const dirty = new Set<string>();
    const touch = (o: WorldPlacement) => {
      const { w, h } = footprint(o);
      for (let x = o.x - 1; x <= o.x + w; x++)
        for (let y = o.y - 1; y <= o.y + h; y++) dirty.add(this.chunkKey(x, y));
    };
    for (const [id, o] of this.objects) {
      const n = next.get(id);
      if (!n || n.kind !== o.kind || n.x !== o.x || n.y !== o.y || n.rot !== o.rot) touch(o);
    }
    for (const [id, o] of next) {
      const p = this.objects.get(id);
      if (!p || p.kind !== o.kind || p.x !== o.x || p.y !== o.y || p.rot !== o.rot) touch(o);
    }
    this.objects = next;
    this.occupancy.clear();
    this.roads.clear();
    for (const o of list) {
      const { w, h } = footprint(o);
      for (let dx = 0; dx < w; dx++)
        for (let dy = 0; dy < h; dy++) this.occupancy.set(`${o.x + dx},${o.y + dy}`, o.id);
      if (o.kind === 'rua') this.roads.add(`${o.x},${o.y}`);
    }
    for (const k of dirty) this.rebuildChunk(k);
    if (dirty.size) this.life.setMap(list, this.busy);
    this.invalidate();
  }

  /** Casa com elemento do mapa ou com a peça de uma pesquisa: sem matinho por baixo. */
  private busy = (x: number, y: number) => this.occupancy.has(`${x},${y}`) || !!this.techs.at(x, y);

  /** Peças das pesquisas (doc 53, etapa 4). O verde solto por baixo delas some do desenho. */
  setTechs(marks: TechMark[]) {
    const key = JSON.stringify(marks);
    if (key === this.techKey) return;
    this.techKey = key;
    const mask = new Map<string, number>();
    const step = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ] as const;
    for (const k of this.roads) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      mask.set(
        k,
        step.reduce((a, [dx, dy], i) => a | (this.roads.has(`${x + dx},${y + dy}`) ? 1 << i : 0), 0),
      );
    }
    this.techs.set(marks, mask);
    for (const k of new Set([...this.objects.values()].map((o) => this.chunkKey(o.x, o.y))))
      this.rebuildChunk(k);
    this.life.setMap([...this.objects.values()], this.busy);
    this.invalidate();
  }
  private techKey = '[]';
  /** Prédio pronto que está subindo de nível: ganha uma grua ao lado. */
  private upgrading = new Set<string>();
  techAt(cell: Cell): string | null {
    return this.techs.at(cell.x, cell.y);
  }

  /** Faixas que os aviões mostram e o intervalo entre eles. */
  setPlanes(minutes: number, messages: PlaneMessage[]) {
    this.plane.set(minutes, messages);
  }
  launchPlane() {
    this.plane.launch();
  }
  setQuiet(on: boolean) {
    this.quiet = on;
  }

  /** Obras do bairro em andamento (por elemento) e se as ruas já têm tampas de esgoto (doc 53). */
  setTown(sites: { objectId: string; stage: number }[], sewer: boolean, upgrading: readonly string[] = []) {
    const next = new Map(sites.map((s) => [s.objectId, s.stage]));
    const ids = [...new Set([...this.sites.keys(), ...next.keys()])];
    const changed = [
      ...ids.filter((id) => this.sites.get(id) !== next.get(id)),
      ...[...this.upgrading, ...upgrading].filter((id) => this.upgrading.has(id) !== upgrading.includes(id)),
    ];
    this.sites = next;
    this.upgrading = new Set(upgrading);
    for (const id of changed) {
      const o = this.objects.get(id);
      if (o) this.rebuildChunk(this.chunkKey(o.x, o.y));
    }
    this.life.setTown(
      ids.flatMap((id) => (next.has(id) && this.objects.get(id) ? [this.objects.get(id)!] : [])),
      sewer,
      this.busy,
    );
    this.invalidate();
  }

  /** Mar, navios, trem e aviões do aeroporto. O mar aparece desde a obra do porto. */
  setPort(port: MapPort) {
    const of = (kind: string) => [...this.objects.values()].find((o) => baseKind(o.kind) === kind) ?? null;
    if (this.airfield.set(port.airLevel ? of('aeroporto') : null, port.airLevel, port.flights))
      this.invalidate();
    this.plane.setLevel(port.airLevel);
    if (!this.harbor.set(of('porto'), port)) return;
    this.techs.hideMovers(this.harbor.running ? 'ferrovias_modernas' : null);
    this.invalidate();
  }

  /** Polícia e bombeiros na rua e os chamados a que eles vão (doc 53, etapa 3). */
  setCalls(teams: LifeTeams, calls: LifeCall[]) {
    this.life.setCalls(teams, calls);
    this.invalidate();
  }

  objectAt(cell: Cell): WorldObj | null {
    const id = this.occupancy.get(`${cell.x},${cell.y}`);
    return id ? (this.objects.get(id) ?? null) : null;
  }

  private chunkKey(x: number, y: number) {
    return `${Math.floor(x / CHUNK)}:${Math.floor(y / CHUNK)}`;
  }

  private placedGeometry(o: WorldPlacement & { id?: string }): THREE.BufferGeometry {
    const k = worldKind(o.kind);
    const mask =
      o.kind === 'rua'
        ? (this.roads.has(`${o.x},${o.y - 1}`) ? 1 : 0) |
          (this.roads.has(`${o.x + 1},${o.y}`) ? 2 : 0) |
          (this.roads.has(`${o.x},${o.y + 1}`) ? 4 : 0) |
          (this.roads.has(`${o.x - 1},${o.y}`) ? 8 : 0)
        : 0;
    const stage = o.id ? this.sites.get(o.id) : undefined;
    let g = modelGeometry(stage ? siteKind(o.kind, stage) : o.kind, mask).clone();
    if (o.id && this.upgrading.has(o.id)) {
      const [x, z] = baseKind(o.kind) === 'porto' ? [0.62, 3.3] : [21, 3.2];
      g = mergeGeometries([g, modelGeometry('grua').clone().translate(x, 0.04, z)])!;
    }
    if (o.kind !== 'rua' && k && o.rot) {
      // Gira em torno do centro do modelo e reposiciona no canto do espaço ocupado.
      g.translate(-k.w / 2, 0, -k.h / 2);
      g.rotateY(-o.rot * (Math.PI / 2));
      const { w, h } = footprint(o);
      g.translate(w / 2, 0, h / 2);
    }
    g.translate(o.x, 0, o.y);
    return g;
  }

  private rebuildChunk(key: string) {
    const old = this.chunks.get(key);
    if (old) {
      this.scene.remove(old);
      old.geometry.dispose();
      this.chunks.delete(key);
    }
    const parts: THREE.BufferGeometry[] = [];
    for (const o of this.objects.values())
      if (
        this.chunkKey(o.x, o.y) === key &&
        !(SOFT_KINDS.includes(o.kind) && cellsOf(o).some(([x, y]) => this.techs.at(x, y)))
      )
        parts.push(this.placedGeometry(o));
    if (parts.length === 0) return;
    const geo = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    if (!geo) return;
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.chunks.set(key, mesh);
    this.scene.add(mesh);
  }

  // ───────────── Editor ─────────────

  setGrid(visible: boolean) {
    this.grid.visible = visible;
    this.invalidate();
  }

  /** Prévia do elemento a colocar: verde se cabe, vermelho se não. */
  setGhost(p: WorldPlacement | null, valid = true) {
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost.traverse((c) => c instanceof THREE.Mesh && c.geometry.dispose());
      this.ghost = null;
    }
    if (p && worldKind(p.kind)) {
      const g = new THREE.Group();
      const color = valid ? '#43d17a' : '#ef4b4b';
      g.add(
        new THREE.Mesh(
          this.placedGeometry(p),
          new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false }),
        ),
      );
      g.add(this.footprintMesh(p, color, 0.35));
      this.ghost = g;
      this.scene.add(g);
    }
    this.invalidate();
  }

  setSelection(o: WorldPlacement | null) {
    if (this.selection) {
      this.scene.remove(this.selection);
      this.selection = null;
    }
    if (o) {
      this.selection = new THREE.Group().add(this.footprintMesh(o, '#ffd54a', 0.45));
      this.scene.add(this.selection);
    }
    this.invalidate();
  }

  /**
   * Marcas dos terrenos: lotes livres (na hora de escolher), o terreno do cidadão (pino dourado)
   * e terrenos de outros cidadãos (bandeirinha azul).
   */
  setMarks(marks: LotMark[]) {
    this.life.setPlots(
      marks.map((m) => ({
        x: m.x,
        y: m.y,
        building: !!m.building,
        smoking: m.producing ? m.company : undefined,
      })),
    );
    if (this.marks) {
      this.scene.remove(this.marks);
      // A geometria das casas vem do cache de modelos: não descartar.
      this.marks.traverse((c) => c instanceof THREE.Mesh && !c.userData.shared && c.geometry.dispose());
      this.marks = null;
    }
    if (marks.length) {
      const g = new THREE.Group();
      for (const m of marks) {
        const cell = { kind: 'lote', x: m.x, y: m.y, rot: 0 };
        const cx = m.x + 0.5;
        const cz = m.y + 0.5;
        // Casa do terreno pelo nível, ou o canteiro enquanto há obra.
        const house = m.company ?? (m.building ? 'obra' : plotHouseKind(m.level ?? 0));
        if (house) {
          const mesh = new THREE.Mesh(modelGeometry(house), this.material);
          mesh.position.set(m.x, 0.031, m.y);
          mesh.userData.shared = true;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          g.add(mesh);
        }
        if (m.ornament) {
          const mesh = new THREE.Mesh(modelGeometry(`enfeite:${m.ornament}`), this.material);
          mesh.position.set(m.x + 0.82, 0.05, m.y + 0.82);
          mesh.userData.shared = true;
          mesh.castShadow = true;
          g.add(mesh);
        }
        const lift = m.company ? 0.8 : plotHouseHeight(m.level ?? 0, !!m.building);
        if (m.tone === 'free') {
          g.add(this.footprintMesh(cell, '#43d17a', 0.6));
          const tip = new THREE.Mesh(
            new THREE.ConeGeometry(0.14, 0.34, 6),
            new THREE.MeshLambertMaterial({ color: '#43d17a', flatShading: true }),
          );
          tip.rotation.x = Math.PI;
          tip.position.set(cx, 0.75, cz);
          g.add(tip);
        }
        if (m.tone === 'mine') {
          g.add(this.footprintMesh(cell, '#ffd54a', 0.5));
          const gold = new THREE.MeshLambertMaterial({ color: '#f2c335', flatShading: true });
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), gold);
          tip.rotation.x = Math.PI;
          tip.position.set(cx, 0.78 + lift, cz);
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), gold);
          ball.position.set(cx, 1.07 + lift, cz);
          g.add(tip, ball);
        }
        if (m.tone === 'owned') {
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.035, 0.035, 0.95, 5),
            new THREE.MeshLambertMaterial({ color: '#e8e2d0' }),
          );
          pole.position.set(cx - 0.28, 0.5 + lift, cz - 0.28);
          const flag = new THREE.Mesh(
            new THREE.BoxGeometry(0.4, 0.24, 0.03),
            new THREE.MeshLambertMaterial({ color: '#3f7fd8', flatShading: true }),
          );
          flag.position.set(cx - 0.06, 0.84 + lift, cz - 0.28);
          g.add(pole, flag);
        }
      }
      this.marks = g;
      this.scene.add(g);
    }
    this.invalidate();
  }

  private footprintMesh(p: WorldPlacement, color: string, opacity: number) {
    const { w, h } = footprint(p);
    const geo = new THREE.BoxGeometry(w, 0.04, h);
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
    );
    m.position.set(p.x + w / 2, 0.05, p.y + h / 2);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color }),
    );
    edges.position.copy(m.position);
    return new THREE.Group().add(m, edges);
  }

  // ───────────── Câmera ─────────────

  /** Gira a vista em 90° (a animação é suave). */
  rotate(dir: 1 | -1) {
    this.angleTo += (dir * Math.PI) / 2;
    this.invalidate();
  }

  zoomBy(f: number) {
    this.zoom = THREE.MathUtils.clamp(this.zoom * f, MIN_ZOOM, 4);
    this.invalidate();
  }

  focus(cell: Cell, zoom?: number) {
    this.target.set(cell.x + 0.5, 0, cell.y + 0.5);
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
  private aspect = 1;

  private updateCamera() {
    const half = VIEW_SIZE / 2 / this.zoom;
    this.camera.left = -half * this.aspect;
    this.camera.right = half * this.aspect;
    this.camera.top = half;
    this.camera.bottom = -half;
    const dir = new THREE.Vector3(
      Math.sin(this.angle) * Math.cos(ISO_ELEVATION),
      Math.sin(ISO_ELEVATION),
      Math.cos(this.angle) * Math.cos(ISO_ELEVATION),
    );
    this.camera.position.copy(this.target).addScaledVector(dir, 120);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
    // O sol gira junto com a vista: a luz fica sempre vindo da esquerda e de frente.
    const sunDir = new THREE.Vector3(Math.sin(this.angle - 0.9), 1.6, Math.cos(this.angle - 0.9)).normalize();
    this.sun.position.copy(this.target).addScaledVector(sunDir, 60);
    this.sun.target.position.copy(this.target);
  }

  invalidate() {
    this.needsRender = true;
  }

  private loop = (time = 0) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (Math.abs(this.angleTo - this.angle) > 0.001) {
      this.angle += (this.angleTo - this.angle) * 0.2;
      this.needsRender = true;
    } else this.angle = this.angleTo;
    // A hora anda sozinha com o mapa aberto.
    if (time - this.lastLight > 60_000) {
      this.lastLight = time;
      this.applyLight();
      this.needsRender = true;
    }
    const alive = (this.meter.level > 0 && !this.paused) || this.life.celebrating;
    if (alive) this.meter.tick(time);
    if (this.meter.level === 0 && this.airfield.settle()) this.needsRender = true;
    const step = this.meter.level === 1 ? 66 : 32;
    const animate = alive && time - this.lastFrame >= step;
    if (!this.needsRender && !animate) return;
    if (animate) {
      const dt = Math.min(0.2, (time - this.lastFrame) / 1000);
      this.lastFrame = time;
      this.fx.uTime.value = time / 1000;
      const now = performance.now() / 1000;
      this.life.update(now, dt);
      // No modo economia só cai o confete: peças paradas e nenhum avião.
      if (this.meter.level > 0) {
        this.techs.update(now, this.fx.uNight.value, this.target);
        this.harbor.update(now);
        this.airfield.update(now);
        this.plane.update(now, dt, this.camera, this.target, !this.quiet);
      }
    }
    const moved = this.needsRender;
    this.needsRender = false;
    if (moved) {
      this.updateCamera();
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
    // Avisa a interface (popups ancorados no mapa acompanham arraste, zoom e giro).
    if (moved) this.opts.onFrame?.();
  };

  /** Posição na tela (px do canvas) do topo do centro de um elemento: âncora dos popups. */
  screenPoint(p: WorldPlacement): { x: number; y: number } {
    this.updateCamera();
    const known = worldKind(p.kind);
    const { w, h } = known ? footprint(p) : { w: 1, h: 1 };
    const g = known ? modelGeometry(p.kind) : null;
    if (g && !g.boundingBox) g.computeBoundingBox();
    const top = g?.boundingBox ? Math.min(g.boundingBox.max.y, 2.4) : 0.1;
    const v = new THREE.Vector3(p.x + w / 2, top, p.y + h / 2).project(this.camera);
    return {
      x: ((v.x + 1) / 2) * this.canvas.clientWidth,
      y: ((1 - v.y) / 2) * this.canvas.clientHeight,
    };
  }

  // ───────────── Toque, arraste e zoom ─────────────

  private ndc(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  }

  private groundPoint(x: number, y: number): THREE.Vector3 | null {
    this.updateCamera();
    this.raycaster.setFromCamera(this.ndc(x, y), this.camera);
    const p = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null;
  }

  /** Lote tocado: acerta o prédio (até no telhado) e cai no chão quando não há nada. */
  pick(x: number, y: number): Cell | null {
    this.updateCamera();
    this.raycaster.setFromCamera(this.ndc(x, y), this.camera);
    const hits = this.raycaster.intersectObjects(
      [
        ...this.harbor.ships,
        ...this.airfield.meshes,
        ...this.chunks.values(),
        ...(this.techs.still ? [this.techs.still] : []),
        this.ground,
      ],
      false,
    );
    const hit = hits[0];
    if (!hit) return null;
    if (this.harbor.ships.includes(hit.object as THREE.Mesh)) return this.harbor.door;
    if (this.airfield.meshes.includes(hit.object as THREE.Mesh)) return this.airfield.door;
    const p = hit.point.clone();
    if (hit.face && hit.object !== this.ground) p.addScaledVector(hit.face.normal, -0.02);
    const cell = { x: Math.floor(p.x), y: Math.floor(p.z) };
    if (cell.x < 0 || cell.y < 0 || cell.x >= WORLD_SIZE || cell.y >= WORLD_SIZE) return null;
    return cell;
  }

  private onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
      this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoom };
      this.drag = null;
      return;
    }
    const anchor = this.groundPoint(e.clientX, e.clientY);
    if (anchor) this.drag = { anchor, moved: false, startX: e.clientX, startY: e.clientY };
  };

  private onMove = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
      this.zoom = THREE.MathUtils.clamp(
        (this.pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / this.pinch.dist,
        MIN_ZOOM,
        4,
      );
      this.invalidate();
      return;
    }
    if (!this.drag) return;
    if (!this.drag.moved && Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) < 6)
      return;
    this.drag.moved = true;
    const p = this.groundPoint(e.clientX, e.clientY);
    if (!p) return;
    this.target.add(this.drag.anchor.clone().sub(p));
    this.target.x = THREE.MathUtils.clamp(this.target.x, 0, WORLD_SIZE);
    this.target.z = THREE.MathUtils.clamp(this.target.z, 0, WORLD_SIZE);
    this.invalidate();
  };

  private onUp = (e: PointerEvent) => {
    const wasTap = this.drag && !this.drag.moved && this.pointers.size === 1;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (wasTap) {
      this.updateCamera();
      this.raycaster.setFromCamera(this.ndc(e.clientX, e.clientY), this.camera);
      const said = this.quiet ? null : this.plane.hit(this.raycaster);
      if (said) this.opts.onPlane?.(said);
      else this.opts.onTap(this.pick(e.clientX, e.clientY));
    }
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
    for (const m of this.chunks.values()) m.geometry.dispose();
    this.life.dispose();
    this.techs.dispose();
    this.harbor.dispose();
    this.airfield.dispose();
    this.plane.dispose();
    this.renderer.dispose();
  }
}
