import {
  CALL_SERVICE_IDS,
  footprint,
  WORLD_SIZE,
  worldKind,
  type CallService,
  type WorldPlacement,
} from '@nd/shared';
import * as THREE from 'three';
import { hash2, lightPool, type FxUniforms, type Quality } from './fx';
import { C, craneArm, craneTower, Mb, responder, TEAM_CARS } from './models';

/** N, L, S, O: mesma ordem dos bits da rua (`roadGeometry`). */
const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const key = (x: number, y: number) => `${x},${y}`;

/** Quem anda pelas ruas, de quadra em quadra. */
interface Walker {
  x: number;
  y: number;
  dir: number;
  next: number;
  /** Quanto já andou no trecho, de 0 a 1. */
  t: number;
  speed: number;
  /** Distância do meio da rua, à direita de quem anda. */
  side: number;
  phase: number;
}

const CAR_COLORS = ['#e2654c', '#4f7fc4', '#f1bf3b', '#fbfaf6', '#3aa39a', '#9aa5b5', '#5b6fd0', '#e58bb0'];
const SHIRTS = ['#e0524a', '#4f7fc4', '#f1bf3b', '#5dbb57', '#9a7ad6', '#f08a3c', '#fbfaf6', '#3aa39a'];
const SKINS = ['#f2c9a5', '#d9a47a', '#b0764c', '#8a5636', '#6b4128'];
const MAX_CARS = 34;
const MAX_PEOPLE = 84;
const PUFFS = 7;
const DROPS = 9;
const CONFETTI = 90;

/** Chaminés e jatos de água, em medidas do modelo. */
const CHIMNEY: Record<string, [number, number, number]> = {
  fabrica: [1.72, 1.36, 0.35],
  siderurgica: [0.4, 1.0, 0.4],
  fabrica_maquinas: [0.82, 0.8, 0.17],
  padaria: [0.72, 0.76, 0.32],
};
const FOUNTAIN: Record<string, [number, number, number]> = {
  praca: [1.5, 0.5, 1.5],
  fonte: [0.5, 0.4, 0.5],
};

/** Ponto do modelo levado ao mapa, com a rotação do elemento. */
function toWorld(o: WorldPlacement, [px, py, pz]: [number, number, number]) {
  const k = worldKind(o.kind);
  const v = new THREE.Vector3(px, py, pz);
  if (k && o.rot) {
    const { w, h } = footprint(o);
    v.add(new THREE.Vector3(-k.w / 2, 0, -k.h / 2))
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), -o.rot * (Math.PI / 2))
      .add(new THREE.Vector3(w / 2, 0, h / 2));
  }
  return v.add(new THREE.Vector3(o.x, 0, o.y));
}

export type LifeTeams = Record<CallService, boolean>;
const NO_TEAMS = Object.fromEntries(CALL_SERVICE_IDS.map((id) => [id, false])) as LifeTeams;
/** Chamado aberto: a equipe vai até a rua mais perto dele. */
export interface LifeCall {
  service: CallService;
  kind: string;
  x: number;
  y: number;
}
/** Uma viatura, um caminhão ou alguém a pé da equipe. */
interface Unit {
  service: CallService;
  car: boolean;
  w: Walker;
  body: THREE.Mesh;
  /** Luz que pisca enquanto a equipe vai a um chamado. */
  light: THREE.Mesh | null;
  /** Passos de cada trecho de rua até o destino; sem chamado, a equipe faz a ronda. */
  way: Map<string, number> | null;
  goal: LifeCall | null;
}
/** Prédio de onde cada equipe sai. */
const HOME: Record<CallService, string[]> = {
  policia: ['delegacia', 'posto_xerife'],
  bombeiro: ['bombeiros'],
  coleta: ['central_reciclagem'],
  saude: ['pronto_socorro', 'hospital', 'posto_saude'],
  onibus: ['terminal_onibus'],
  taxi: ['ponto_taxi'],
};

export interface LifePlot {
  x: number;
  y: number;
  building: boolean;
  /** Atividade da empresa que está produzindo agora (sai fumaça). */
  smoking?: string;
}

/**
 * O que se move no Mundo: carros, pedestres, fumaça, chafariz, guindastes, luzes da noite e confete.
 * É só cenário: nada aqui vem do servidor nem muda o jogo. Tudo em instâncias, um desenho por tipo.
 */
export class WorldLife {
  readonly group = new THREE.Group();
  private roads = new Map<string, number>();
  private cars: Walker[] = [];
  private people: Walker[] = [];
  private carBody: THREE.InstancedMesh;
  private carRest: THREE.InstancedMesh;
  private shirts: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private shades: THREE.InstancedMesh;
  private beams: THREE.InstancedMesh;
  private lamps: THREE.InstancedMesh | null = null;
  private smoke: THREE.InstancedMesh | null = null;
  private drops: THREE.InstancedMesh | null = null;
  private stacks: THREE.Vector3[] = [];
  private companyStacks: THREE.Vector3[] = [];
  private jets: THREE.Vector3[] = [];
  private lampSpots: THREE.Vector3[] = [];
  /** Postes da calçada; em `y`, para que lado da rua ele se inclina. */
  private streetLamps: THREE.Vector3[] = [];
  /** Hidrantes: um no meio de cada lado de quadra. */
  private hydrants: THREE.Vector3[] = [];
  /** Tampas da rede de esgoto, nas retas (doc 53). */
  private lids: THREE.Vector3[] = [];
  private sewer = false;
  private cranes = new THREE.Group();
  /** Guindastes das obras do bairro, maiores que os dos terrenos. */
  private bigCranes = new THREE.Group();
  private decor: THREE.Mesh | null = null;
  private confetti: { mesh: THREE.InstancedMesh; at: THREE.Vector3; start: number } | null = null;
  private teams: LifeTeams = NO_TEAMS;
  private calls: LifeCall[] = [];
  private units: Unit[] = [];
  private homes = new Map<CallService, { x: number; y: number }>();
  private shapes: Record<string, THREE.BufferGeometry> = {};
  private red = new THREE.MeshBasicMaterial({ color: '#ff4a3d' });
  private amber = new THREE.MeshBasicMaterial({ color: '#ffb52e' });
  private dim = new THREE.MeshBasicMaterial({ color: '#c97a14' });
  private blue = new THREE.MeshBasicMaterial({ color: '#4f8dff' });
  /** Fumaça escura do chamado dos bombeiros. */
  private alarm: THREE.InstancedMesh | null = null;
  private quality: Quality = 2;
  private tower = craneTower();
  private arm = craneArm();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private pos = new THREE.Vector3();
  private size = new THREE.Vector3(1, 1, 1);
  private up = new THREE.Vector3(0, 1, 0);

  constructor(
    private material: THREE.MeshLambertMaterial,
    private fx: FxUniforms,
  ) {
    const inst = (g: THREE.BufferGeometry, n: number, mat: THREE.Material = material) => {
      const m = new THREE.InstancedMesh(g, mat, n);
      m.count = 0;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.carBody = inst(
      new Mb()
        .box(0.15, 0.06, 0.3, '#ffffff', 0, 0.05, 0)
        .box(0.13, 0.055, 0.15, '#ffffff', 0, 0.11, -0.02)
        .build(),
      MAX_CARS,
    );
    this.carRest = inst(
      new Mb()
        .box(0.135, 0.035, 0.012, C.window, 0, 0.115, 0.057)
        .box(0.135, 0.035, 0.012, C.window, 0, 0.115, -0.097)
        .box(0.012, 0.03, 0.1, C.dark, 0.066, 0.118, -0.02)
        .box(0.012, 0.03, 0.1, C.dark, -0.066, 0.118, -0.02)
        .box(0.03, 0.06, 0.06, C.dark, 0.07, 0.03, 0.09)
        .box(0.03, 0.06, 0.06, C.dark, -0.07, 0.03, 0.09)
        .box(0.03, 0.06, 0.06, C.dark, 0.07, 0.03, -0.09)
        .box(0.03, 0.06, 0.06, C.dark, -0.07, 0.03, -0.09)
        .add(new THREE.BoxGeometry(0.03, 0.02, 0.01), C.cream, 0.05, 0.085, 0.151, 0, { glow: 1.5 })
        .add(new THREE.BoxGeometry(0.03, 0.02, 0.01), C.cream, -0.05, 0.085, 0.151, 0, { glow: 1.5 })
        .box(0.03, 0.02, 0.01, C.red, 0.05, 0.075, -0.151)
        .box(0.03, 0.02, 0.01, C.red, -0.05, 0.075, -0.151)
        .build(),
      MAX_CARS,
    );
    // A camisa recebe a cor; a calça é um cinza que escurece junto.
    this.shirts = inst(
      new Mb()
        .box(0.05, 0.07, 0.035, '#5a5f6e', 0, 0, 0)
        .cyl(0.03, 0.038, 0.075, '#ffffff', 0, 0.065, 0, 6)
        .build(),
      MAX_PEOPLE,
    );
    this.heads = inst(new Mb().ball(0.032, '#ffffff', 0, 0.17, 0, 1).build(), MAX_PEOPLE);
    const flat = (color: string, opacity: number, blending: THREE.Blending = THREE.NormalBlending) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending, depthWrite: false });
    const disc = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
    this.shades = inst(disc, MAX_CARS + MAX_PEOPLE + 24, flat('#12202e', 0.28));
    // Facho dos faróis: um triângulo no asfalto, só à noite.
    const cone = new THREE.BufferGeometry();
    cone.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0, 0.14, -0.17, 0, 0.62, 0.17, 0, 0.62]), 3),
    );
    cone.setAttribute(
      'color',
      new THREE.BufferAttribute(new Float32Array([1, 0.85, 0.55, 0, 0, 0, 0, 0, 0]), 3),
    );
    const beam = flat('#ffffff', 0.8, THREE.AdditiveBlending);
    beam.vertexColors = true;
    beam.side = THREE.DoubleSide;
    this.beams = inst(cone, MAX_CARS, beam);
    this.group.add(this.cranes, this.bigCranes);
  }

  // ───────────── Dados do mapa ─────────────

  setMap(list: WorldPlacement[], occupied: (x: number, y: number) => boolean) {
    this.roads.clear();
    const set = new Set(list.filter((o) => o.kind === 'rua').map((o) => key(o.x, o.y)));
    for (const o of list) {
      if (o.kind !== 'rua') continue;
      let mask = 0;
      DIRS.forEach(([dx, dy], i) => set.has(key(o.x + dx, o.y + dy)) && (mask |= 1 << i));
      if (mask) this.roads.set(key(o.x, o.y), mask);
    }
    this.stacks = list.flatMap((o) => (CHIMNEY[o.kind] ? [toWorld(o, CHIMNEY[o.kind]!)] : []));
    this.jets = list.flatMap((o) => (FOUNTAIN[o.kind] ? [toWorld(o, FOUNTAIN[o.kind]!)] : []));
    this.lampSpots = list.flatMap((o) => (o.kind === 'poste' ? [toWorld(o, [0.66, 0.045, 0.5])] : []));
    // Postes pequenos na calçada das retas, um lado de cada vez.
    this.streetLamps = [];
    this.hydrants = [];
    this.lids = [];
    for (const [k, mask] of this.roads) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      const along = mask === 5 ? y : mask === 10 ? x : -1;
      if (along % 10 === 5)
        for (const s of [0.4, -0.4])
          this.hydrants.push(
            mask === 5
              ? new THREE.Vector3(x + 0.5 + s, 0, y + 0.3)
              : new THREE.Vector3(x + 0.3, 0, y + 0.5 + s),
          );
      // Oito por quadra: duas em cada lado, uma em cada mão da rua.
      if (along % 10 === 3 || along % 10 === 7) {
        const s = along % 10 === 3 ? 0.2 : -0.2;
        this.lids.push(
          mask === 5
            ? new THREE.Vector3(x + 0.5 + s, 0, y + 0.5)
            : new THREE.Vector3(x + 0.5, 0, y + 0.5 + s),
        );
      }
      if ((mask !== 5 && mask !== 10) || (x + y) % 4) continue;
      const side = (x + y) % 8 ? 0.42 : -0.42;
      this.streetLamps.push(
        mask === 5
          ? new THREE.Vector3(x + 0.5 + side, side, y + 0.5)
          : new THREE.Vector3(x + 0.5, side, y + 0.5 + side),
      );
      this.lampSpots.push(
        new THREE.Vector3(
          x + 0.5 + (mask === 5 ? side * 0.6 : 0),
          0.045,
          y + 0.5 + (mask === 10 ? side * 0.6 : 0),
        ),
      );
    }
    this.homes.clear();
    for (const t of CALL_SERVICE_IDS) {
      const o = HOME[t].map((k) => list.find((q) => q.kind === k)).find(Boolean);
      if (o) this.homes.set(t, { x: o.x + 1, y: o.y + 1 });
    }
    this.populate();
    this.buildFixed();
    this.buildDecor(occupied);
  }

  // ───────────── Equipes dos serviços ─────────────

  setCalls(teams: LifeTeams, calls: LifeCall[]) {
    const key = JSON.stringify([teams, calls.map((c) => [c.service, c.x, c.y])]);
    if (key === JSON.stringify([this.teams, this.calls.map((c) => [c.service, c.x, c.y])])) return;
    this.teams = teams;
    this.calls = calls;
    this.buildUnits();
    this.place(0);
  }

  /** Rua mais perto de um ponto do mapa. */
  private nearestRoad(x: number, y: number): [number, number] | null {
    let best: [number, number] | null = null;
    let d = Infinity;
    for (const k of this.roads.keys()) {
      const [a, b] = k.split(',').map(Number) as [number, number];
      const n = (a - x) ** 2 + (b - y) ** 2;
      if (n < d) [d, best] = [n, [a, b]];
    }
    return best;
  }
  /** Quantos trechos faltam, de cada rua, até o ponto. */
  private wayTo(x: number, y: number) {
    const from = this.nearestRoad(x, y);
    const way = new Map<string, number>();
    if (!from) return way;
    way.set(key(...from), 0);
    const next = [from];
    for (let i = 0; i < next.length; i++) {
      const [a, b] = next[i]!;
      const n = way.get(key(a, b))! + 1;
      for (const d of this.exits(a, b)) {
        const c: [number, number] = [a + DIRS[d]![0], b + DIRS[d]![1]];
        if (way.has(key(...c))) continue;
        way.set(key(...c), n);
        next.push(c);
      }
    }
    return way;
  }

  private buildUnits() {
    const old = this.units;
    for (const u of old) {
      this.group.remove(u.body);
      u.light?.geometry.dispose();
    }
    this.units = [];
    if (this.alarm) {
      this.group.remove(this.alarm);
      this.alarm.geometry.dispose();
      (this.alarm.material as THREE.Material).dispose();
      this.alarm.dispose();
      this.alarm = null;
    }
    const smoky = this.calls.find((c) => c.kind === 'fumaca');
    if (smoky) {
      this.alarm = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(0.15, 0),
        new THREE.MeshLambertMaterial({
          color: '#4a4f5c',
          transparent: true,
          opacity: 0.66,
          flatShading: true,
        }),
        PUFFS + 3,
      );
      this.alarm.frustumCulled = false;
      this.alarm.userData.at = new THREE.Vector3(smoky.x + 0.5, 0.75, smoky.y + 0.4);
      this.group.add(this.alarm);
    }
    if (!this.roads.size) return;
    const shape = (id: string, make: () => THREE.BufferGeometry) => (this.shapes[id] ??= make());
    for (const service of CALL_SERVICE_IDS) {
      if (!this.teams[service]) continue;
      // Uma equipe por serviço atende o chamado que termina primeiro.
      const goal = this.calls.find((c) => c.service === service) ?? null;
      const home = this.homes.get(service);
      const start = this.nearestRoad(home?.x ?? WORLD_SIZE / 2, home?.y ?? WORLD_SIZE / 2)!;
      const way = goal ? this.wayTo(goal.x, goal.y) : null;
      const walkers = service === 'policia' && this.quality === 2 ? 3 : 1;
      const look = TEAM_CARS[service];
      const cars = look.fleet ?? 1;
      for (let i = 0; i < cars + walkers; i++) {
        const car = i < cars;
        const was = old.find((u) => u.service === service && u.car === car && !u.goal && !goal);
        const w: Walker = was?.w ?? {
          x: start[0],
          y: start[1],
          dir: 0,
          next: 0,
          t: 0.4,
          speed: car ? 1.05 : 0.2,
          side: car ? 0.17 : i % 2 ? 0.43 : -0.43,
          phase: i * 2,
        };
        if (was) old.splice(old.indexOf(was), 1);
        else {
          w.dir = this.exits(w.x, w.y)[0]!;
          w.next = this.choose(w);
        }
        const body = new THREE.Mesh(
          car ? shape(service, look.build) : shape(`${service}-pe`, () => responder(service)),
          this.material,
        );
        let light: THREE.Mesh | null = null;
        if (car && look.light) {
          light = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 0.07), look.amber ? this.dim : this.blue);
          light.position.set(0, ...look.light);
          body.add(light);
        }
        body.scale.setScalar(car ? look.scale : 1.42);
        this.group.add(body);
        // Quem está a pé perto do chamado já está lá; os outros seguem na ronda.
        const go = i === 0 || i === cars ? way : null;
        const unit: Unit = { service, car, w, body, light, way: go, goal: go ? goal : null };
        if (go && (!car || !this.quality)) this.arrive(unit);
        else if (go) w.next = this.toward(w, go);
        this.units.push(unit);
      }
    }
  }
  /** Já no lugar do chamado, na beira da rua. */
  private arrive(u: Unit) {
    const at = this.nearestRoad(u.goal!.x, u.goal!.y)!;
    const [dx, dz] = [u.goal!.x - at[0], u.goal!.y - at[1]];
    u.w.x = at[0];
    u.w.y = at[1];
    u.w.t = u.car ? 0.5 : 0.8;
    const out = this.exits(u.w.x, u.w.y);
    u.w.dir = u.w.next = out[0]!;
    // Do lado da rua em que fica o chamado.
    const [ex, ez] = DIRS[u.w.dir]!;
    u.w.side = (-ez * dx + ex * dz >= 0 ? 1 : -1) * (u.car ? 0.3 : 0.43);
  }
  /** Direção que mais aproxima do destino. */
  private toward(w: Walker, way: Map<string, number>) {
    const far = (d: number) => way.get(key(w.x + DIRS[d]![0], w.y + DIRS[d]![1])) ?? Infinity;
    return this.exits(w.x, w.y).reduce((a, b) => (far(b) < far(a) ? b : a));
  }
  private there = (u: Unit) => !!u.way && u.way.get(key(u.w.x, u.w.y)) === 0;

  private driveUnits(dt: number) {
    for (const u of this.units) {
      if (this.there(u)) {
        if (u.car) {
          u.w.t = Math.min(0.5, u.w.t + dt * u.w.speed);
          u.w.side += (0.32 - Math.abs(u.w.side)) * Math.sign(u.w.side) * Math.min(1, dt * 3);
        }
        continue;
      }
      const w = u.w;
      w.t += dt * w.speed;
      if (w.t < 1) continue;
      const [dx, dy] = DIRS[w.next]!;
      w.x += dx;
      w.y += dy;
      w.dir = w.next;
      w.t = Math.min(w.t - 1, 0.5);
      w.next = this.there(u) ? w.dir : u.way ? this.toward(w, u.way) : this.choose(w);
    }
  }

  setPlots(plots: LifePlot[]) {
    this.cranes.clear();
    this.companyStacks = [];
    for (const p of plots) {
      if (p.building) {
        const tower = new THREE.Mesh(this.tower, this.material);
        const arm = new THREE.Mesh(this.arm, this.material);
        tower.position.set(p.x + 0.9, 0.03, p.y + 0.1);
        arm.position.set(p.x + 0.9, 1.22, p.y + 0.1);
        arm.userData.phase = hash2(p.x, p.y) * 6;
        tower.castShadow = true;
        this.cranes.add(tower, arm);
      }
      const c = p.smoking && CHIMNEY[p.smoking];
      if (c) this.companyStacks.push(new THREE.Vector3(p.x + c[0], c[1], p.y + c[2]));
    }
    this.buildFixed();
  }

  setQuality(q: Quality) {
    if (q === this.quality) return;
    this.quality = q;
    this.populate();
    this.buildFixed();
  }

  private populate() {
    const cells = [...this.roads.keys()];
    const share = this.quality === 2 ? 1 : this.quality === 1 ? 0.5 : 0.4;
    // As equipes entram na conta: o mapa nunca passa do limite de carros e de gente.
    const nCars = Math.min(MAX_CARS - 8, Math.floor((cells.length / 5) * share));
    const nPeople = Math.min(MAX_PEOPLE - 8, Math.floor((cells.length / 2) * share));
    const make = (i: number, k: number, people: boolean): Walker => {
      const [x, y] = cells[Math.floor(hash2(i, k) * cells.length)]!.split(',').map(Number) as [
        number,
        number,
      ];
      const w: Walker = {
        x,
        y,
        dir: 0,
        next: 0,
        t: hash2(i, k, 2),
        speed: people ? 0.16 + hash2(i, k, 3) * 0.12 : 0.75 + hash2(i, k, 3) * 0.35,
        side: people ? (hash2(i, k, 4) > 0.5 ? 0.43 : -0.43) : 0.17,
        phase: hash2(i, k, 5) * 6.28,
      };
      w.dir = this.exits(x, y)[0]!;
      w.next = this.choose(w);
      return w;
    };
    this.cars = Array.from({ length: cells.length ? nCars : 0 }, (_, i) => make(i, 1, false));
    this.people = Array.from({ length: cells.length ? nPeople : 0 }, (_, i) => make(i, 2, true));
    const color = new THREE.Color();
    this.cars.forEach((_, i) => this.carBody.setColorAt(i, color.set(CAR_COLORS[i % CAR_COLORS.length]!)));
    this.people.forEach((_, i) => {
      this.shirts.setColorAt(i, color.set(SHIRTS[Math.floor(hash2(i, 7) * SHIRTS.length)]!));
      this.heads.setColorAt(i, color.set(SKINS[Math.floor(hash2(i, 9) * SKINS.length)]!));
    });
    for (const m of [this.carBody, this.shirts, this.heads])
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    this.buildUnits();
    this.place(0);
  }

  private exits(x: number, y: number) {
    const mask = this.roads.get(key(x, y)) ?? 0;
    return [0, 1, 2, 3].filter((d) => mask & (1 << d));
  }
  /** Próxima direção: segue reto na maioria das vezes e só volta em rua sem saída. */
  private choose(w: Walker): number {
    const back = (w.dir + 2) % 4;
    const list = this.exits(w.x, w.y).filter((d) => d !== back);
    if (!list.length) return back;
    if (list.includes(w.dir) && Math.random() < 0.62) return w.dir;
    return list[Math.floor(Math.random() * list.length)]!;
  }

  // ───────────── Peças fixas ─────────────

  private replace(old: THREE.InstancedMesh | null) {
    if (!old) return;
    this.group.remove(old);
    old.geometry.dispose();
    (old.material as THREE.Material).dispose();
    old.dispose();
  }

  private buildFixed() {
    this.replace(this.smoke);
    this.replace(this.drops);
    this.replace(this.lamps);
    this.smoke = this.drops = this.lamps = null;
    const add = (g: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
      const m = new THREE.InstancedMesh(g, mat, n);
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    const stacks = [...this.stacks, ...this.companyStacks].slice(0, 40);
    if (stacks.length && this.quality)
      this.smoke = add(
        new THREE.IcosahedronGeometry(0.1, 0),
        new THREE.MeshLambertMaterial({
          color: '#f4f2ec',
          transparent: true,
          opacity: 0.62,
          flatShading: true,
        }),
        stacks.length * PUFFS,
      );
    if (this.jets.length && this.quality)
      this.drops = add(
        new THREE.IcosahedronGeometry(0.03, 0),
        new THREE.MeshLambertMaterial({ color: '#c9eefb', flatShading: true }),
        this.jets.length * DROPS,
      );
    if (this.lampSpots.length) {
      this.lamps = add(
        lightPool(1.05, '#ffc766'),
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
        this.lampSpots.length,
      );
      this.lampSpots.forEach((p, i) => this.lamps!.setMatrixAt(i, this.m4.makeTranslation(p.x, p.y, p.z)));
    }
    this.setNight(this.fx.uNight.value);
  }

  setNight(n: number) {
    if (this.lamps) (this.lamps.material as THREE.MeshBasicMaterial).opacity = n * 0.75;
    this.beams.visible = n > 0.3;
  }

  /** Guindaste em cada obra do bairro; com a rede de esgoto pronta, as ruas ganham as tampas. */
  setTown(sites: WorldPlacement[], sewer: boolean, occupied: (x: number, y: number) => boolean) {
    this.bigCranes.clear();
    for (const o of sites) {
      const { w } = footprint(o);
      const tower = new THREE.Mesh(this.tower, this.material);
      const arm = new THREE.Mesh(this.arm, this.material);
      tower.position.set(o.x + w - 0.16, 0.03, o.y + 0.16);
      arm.position.set(o.x + w - 0.16, 2.35, o.y + 0.16);
      tower.scale.set(1.5, 1.95, 1.5);
      arm.scale.setScalar(1.7);
      arm.userData.phase = hash2(o.x, o.y) * 6;
      tower.castShadow = true;
      this.bigCranes.add(tower, arm);
    }
    if (this.sewer === sewer) return;
    this.sewer = sewer;
    this.buildDecor(occupied);
  }

  /** Matinho, flores, pedras e moitas nos lotes vazios; calçada na beira da rua. Um desenho só. */
  private buildDecor(occupied: (x: number, y: number) => boolean) {
    if (this.decor) {
      this.group.remove(this.decor);
      this.decor.geometry.dispose();
      this.decor = null;
    }
    const m = new Mb();
    let any = this.streetLamps.length > 0;
    for (const h of this.hydrants)
      m.cyl(0.03, 0.036, 0.11, C.red, h.x, 0.05, h.z, 7)
        .ball(0.034, C.gold, h.x, 0.165, h.z)
        .box(0.1, 0.03, 0.03, C.gold, h.x, 0.11, h.z);
    if (this.sewer)
      for (const l of this.lids)
        m.cyl(0.1, 0.1, 0.008, C.dark, l.x, 0.03, l.z, 14).cyl(
          0.075,
          0.075,
          0.012,
          C.metal,
          l.x,
          0.03,
          l.z,
          14,
        );
    for (const l of this.streetLamps) {
      const alongZ = this.roads.get(key(Math.floor(l.x), Math.floor(l.z))) === 5;
      const inward = -Math.sign(l.y) * 0.07;
      const [ox, oz] = alongZ ? [inward, 0] : [0, inward];
      m.cyl(0.012, 0.018, 0.5, C.dark, l.x, 0.05, l.z, 5)
        .box(alongZ ? 0.16 : 0.018, 0.018, alongZ ? 0.018 : 0.16, C.dark, l.x + ox, 0.54, l.z + oz)
        .add(new THREE.BoxGeometry(0.05, 0.022, 0.05), C.cream, l.x + ox * 2, 0.53, l.z + oz * 2, 0, {
          glow: 1.6,
        });
    }
    for (let x = 0; x < WORLD_SIZE; x++)
      for (let y = 0; y < WORLD_SIZE; y++) {
        if (occupied(x, y)) continue;
        // Calçada larga onde o lote vazio encosta na rua.
        DIRS.forEach(([dx, dy]) => {
          if (!this.roads.has(key(x + dx, y + dy))) return;
          any = true;
          const cx = x + 0.5 + dx * 0.42;
          const cz = y + 0.5 + dy * 0.42;
          m.box(dx ? 0.16 : 1, 0.035, dy ? 0.16 : 1, C.stoneDark, cx, 0, cz);
          for (let i = 0; i < 4; i++) {
            const o = -0.375 + i * 0.25;
            m.box(
              dx ? 0.13 : 0.21,
              0.006,
              dy ? 0.13 : 0.21,
              C.sidewalk,
              cx + (dx ? 0 : o),
              0.035,
              cz + (dy ? 0 : o),
            );
          }
        });
        const n = hash2(x, y, 11);
        const px = x + 0.28 + hash2(x, y, 12) * 0.44;
        const pz = y + 0.28 + hash2(x, y, 13) * 0.44;
        if (n < 0.3) {
          any = true;
          for (let i = 0; i < 3; i++)
            m.cone(
              0.022,
              0.09 + i * 0.015,
              i % 2 ? C.leaf : C.leafDark,
              px + (i - 1) * 0.045,
              0,
              pz + (i % 2) * 0.04,
              4,
            );
        } else if (n < 0.44) {
          any = true;
          const c = [C.pink, C.gold, C.white, C.purple][Math.floor(hash2(x, y, 14) * 4)]!;
          for (let i = 0; i < 4; i++) {
            const fx = px + (hash2(x, y, 20 + i) - 0.5) * 0.36;
            const fz = pz + (hash2(x, y, 30 + i) - 0.5) * 0.36;
            m.cyl(0.006, 0.006, 0.05, C.leafDark, fx, 0, fz, 3).ball(0.024, c, fx, 0.06, fz);
          }
        } else if (n < 0.52) {
          any = true;
          m.ball(0.06, C.stoneDark, px, 0.02, pz).ball(0.035, C.stone, px + 0.08, 0.01, pz + 0.03);
        } else if (n < 0.62) {
          any = true;
          m.ball(0.11, C.leaf, px, 0.06, pz).ball(0.08, C.leafLight, px + 0.09, 0.05, pz + 0.03);
        }
      }
    if (!any) return;
    this.decor = new THREE.Mesh(m.build(), this.material);
    this.decor.receiveShadow = true;
    this.group.add(this.decor);
  }

  // ───────────── Movimento ─────────────

  /** Chuva de papel picado sobre um ponto (obra pronta, baú, prêmio). */
  celebrate(x: number, z: number, now: number, y = 0.6) {
    if (this.confetti) this.endConfetti();
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.075, 0.045),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      CONFETTI,
    );
    mesh.frustumCulled = false;
    const color = new THREE.Color();
    const tones = ['#f1bf3b', '#e2654c', '#4f7fc4', '#5dbb57', '#fbfaf6', '#9a7ad6'];
    for (let i = 0; i < CONFETTI; i++) mesh.setColorAt(i, color.set(tones[i % tones.length]!));
    this.group.add(mesh);
    this.confetti = { mesh, at: new THREE.Vector3(x, y, z), start: now };
  }
  get celebrating() {
    return !!this.confetti;
  }
  private endConfetti() {
    if (!this.confetti) return;
    this.group.remove(this.confetti.mesh);
    this.confetti.mesh.geometry.dispose();
    (this.confetti.mesh.material as THREE.Material).dispose();
    this.confetti.mesh.dispose();
    this.confetti = null;
  }

  /** Avança a cena. `now` e `dt` em segundos. */
  update(now: number, dt: number) {
    if (this.quality) {
      this.drive(this.cars, dt, true);
      this.drive(this.people, dt, false);
      this.driveUnits(dt);
      this.place(now);
      for (const c of [...this.cranes.children, ...this.bigCranes.children])
        if (c.userData.phase !== undefined)
          c.rotation.y = 2.4 + Math.sin(now * 0.35 + (c.userData.phase as number)) * 1.1;
      this.moveSmoke(now);
      this.moveDrops(now);
    }
    this.moveConfetti(now);
  }

  private drive(list: Walker[], dt: number, cars: boolean) {
    // Um carro por faixa e por quadra: quem vem atrás espera.
    const lanes = new Set(cars ? list.map((w) => `${w.x},${w.y},${w.dir}`) : []);
    for (const w of list) {
      const t = w.t + dt * w.speed;
      if (t < 1) {
        w.t = t;
        continue;
      }
      const [dx, dy] = DIRS[w.next]!;
      const lane = `${w.x + dx},${w.y + dy},${w.next}`;
      if (cars && lanes.has(lane)) {
        w.t = 0.999;
        continue;
      }
      lanes.add(lane);
      w.x += dx;
      w.y += dy;
      w.dir = w.next;
      w.t = Math.min(t - 1, 0.5);
      w.next = this.choose(w);
    }
  }

  /** Lugar e rumo no trecho: reta, curva pela esquina ou meia-volta. */
  private at(w: Walker, out: THREE.Vector3): number {
    const [dx, dz] = DIRS[w.dir]!;
    const [ex, ez] = DIRS[w.next]!;
    const s = w.side;
    const ax = -dx * 0.5 - dz * s;
    const az = -dz * 0.5 + dx * s;
    const bx = ex * 0.5 - ez * s;
    const bz = ez * 0.5 + ex * s;
    const turn = w.dir !== w.next;
    const cx = turn ? -dz * s - ez * s : (ax + bx) / 2;
    const cz = turn ? dx * s + ex * s : (az + bz) / 2;
    const t = w.t;
    const u = 1 - t;
    out.set(
      w.x + 0.5 + u * u * ax + 2 * u * t * cx + t * t * bx,
      0,
      w.y + 0.5 + u * u * az + 2 * u * t * cz + t * t * bz,
    );
    const vx = u * (cx - ax) + t * (bx - cx);
    const vz = u * (cz - az) + t * (bz - cz);
    return Math.hypot(vx, vz) < 0.001 ? Math.atan2(ex, ez) : Math.atan2(vx, vz);
  }

  private place(now: number) {
    const put = (m: THREE.InstancedMesh, i: number, y: number, yaw: number, sx = 1, sz = 1, sy = 1) => {
      this.q.setFromAxisAngle(this.up, yaw);
      this.pos.y = y;
      m.setMatrixAt(i, this.m4.compose(this.pos, this.q, this.size.set(sx, sy, sz)));
    };
    let shade = 0;
    this.cars.forEach((w, i) => {
      const yaw = this.at(w, this.pos);
      put(this.carBody, i, 0.03, yaw, 1.18, 1.18, 1.18);
      put(this.carRest, i, 0.03, yaw, 1.18, 1.18, 1.18);
      put(this.beams, i, 0.042, yaw);
      put(this.shades, shade++, 0.036, yaw, 0.11, 0.18);
    });
    this.people.forEach((w, i) => {
      const yaw = this.at(w, this.pos);
      const hop = Math.abs(Math.sin(now * 7 + w.phase)) * 0.014;
      put(this.shades, shade++, 0.064, yaw, 0.045, 0.045);
      put(this.shirts, i, 0.062 + hop, yaw, 1.3, 1.3, 1.3);
      put(this.heads, i, 0.062 + hop, yaw, 1.3, 1.3, 1.3);
    });
    this.units.forEach((u) => {
      const yaw = this.at(u.w, this.pos);
      const still = this.there(u);
      const hop = u.car || still ? 0 : Math.abs(Math.sin(now * 7 + u.w.phase)) * 0.014;
      u.body.position.set(this.pos.x, (u.car ? 0.03 : 0.062) + hop, this.pos.z);
      u.body.rotation.y =
        still && !u.car && u.goal
          ? Math.atan2(u.goal.x + 0.5 - this.pos.x, u.goal.y + 0.5 - this.pos.z)
          : yaw;
      // Pisca devagar, só indo a um chamado: chama a atenção sem ofuscar.
      const [on, off] = TEAM_CARS[u.service].amber ? [this.amber, this.dim] : [this.red, this.blue];
      if (u.light) u.light.material = u.goal && Math.floor(now * 2.5) % 2 ? on : off;
      const [sx, sz] = u.car ? TEAM_CARS[u.service].shade : [0.05, 0.05];
      put(this.shades, shade++, u.car ? 0.036 : 0.064, yaw, sx, sz);
    });
    if (this.alarm) {
      const from = this.alarm.userData.at as THREE.Vector3;
      const n = PUFFS + 3;
      for (let k = 0; k < n; k++) {
        const u = (now * 0.16 + k / n) % 1;
        this.pos.set(from.x + u * 0.3 + Math.sin(u * 6 + k) * 0.05, from.y + u * 1.9, from.z + u * 0.08);
        const s = (0.5 + u * 1.9) * (u > 0.85 ? (1 - u) / 0.15 : 1);
        this.alarm.setMatrixAt(k, this.m4.compose(this.pos, this.q.identity(), this.size.setScalar(s)));
      }
      this.alarm.instanceMatrix.needsUpdate = true;
    }
    const done = (m: THREE.InstancedMesh, n: number) => {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    };
    done(this.carBody, this.cars.length);
    done(this.carRest, this.cars.length);
    done(this.beams, this.cars.length);
    done(this.shirts, this.people.length);
    done(this.heads, this.people.length);
    done(this.shades, shade);
  }

  private moveSmoke(now: number) {
    if (!this.smoke) return;
    const stacks = [...this.stacks, ...this.companyStacks].slice(0, 40);
    stacks.forEach((s, i) => {
      for (let k = 0; k < PUFFS; k++) {
        const t = (now * 0.22 + k / PUFFS + hash2(i, 3)) % 1;
        const r = t < 0.12 ? t / 0.12 : 1;
        // Nasce fina, incha com a subida e some encolhendo no fim.
        const size = r * (0.55 + t * 1.6) * (t > 0.8 ? (1 - t) * 5 : 1);
        this.pos.set(s.x + t * t * 0.5 + Math.sin(k * 9) * 0.03, s.y + t * 1.05, s.z - t * 0.14);
        this.q.setFromAxisAngle(this.up, k + now * 0.4);
        this.smoke!.setMatrixAt(
          i * PUFFS + k,
          this.m4.compose(this.pos, this.q, this.size.setScalar(Math.max(0.001, size))),
        );
      }
    });
    this.smoke.instanceMatrix.needsUpdate = true;
  }

  private moveDrops(now: number) {
    if (!this.drops) return;
    this.jets.forEach((j, i) => {
      for (let k = 0; k < DROPS; k++) {
        const t = (now * 0.9 + k / DROPS) % 1;
        const a = k * 2.4;
        const r = t * 0.24;
        this.pos.set(j.x + Math.cos(a) * r, j.y + 0.05 + t * 0.62 - t * t * 0.95, j.z + Math.sin(a) * r);
        this.drops!.setMatrixAt(
          i * DROPS + k,
          this.m4.compose(this.pos, this.q.identity(), this.size.setScalar(1 - t * 0.4)),
        );
      }
    });
    this.drops.instanceMatrix.needsUpdate = true;
  }

  private moveConfetti(now: number) {
    const c = this.confetti;
    if (!c) return;
    const t = now - c.start;
    if (t > 3.6) return this.endConfetti();
    const spin = new THREE.Euler();
    for (let i = 0; i < CONFETTI; i++) {
      const a = hash2(i, 1) * 6.28;
      const v = 0.35 + hash2(i, 2) * 0.75;
      const drag = 1 - Math.exp(-t * 1.8);
      this.pos.set(
        c.at.x + Math.cos(a) * v * drag,
        Math.max(0.05, c.at.y + (1.2 + hash2(i, 3) * 1.1) * drag - 0.42 * t * t * (0.5 + hash2(i, 4) * 0.5)),
        c.at.z + Math.sin(a) * v * drag,
      );
      this.q.setFromEuler(spin.set(t * 6 + i, t * 4 + i * 2, i));
      c.mesh.setMatrixAt(
        i,
        this.m4.compose(this.pos, this.q, this.size.setScalar(t > 3 ? (3.6 - t) / 0.6 : 1)),
      );
    }
    c.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.endConfetti();
    for (const m of [this.smoke, this.drops, this.lamps]) this.replace(m);
    for (const m of [this.carBody, this.carRest, this.shirts, this.heads, this.shades, this.beams]) {
      m.geometry.dispose();
      m.dispose();
    }
    this.calls = [];
    this.teams = NO_TEAMS;
    this.buildUnits();
    for (const g of Object.values(this.shapes)) g.dispose();
    this.red.dispose();
    this.amber.dispose();
    this.dim.dispose();
    this.blue.dispose();
    this.decor?.geometry.dispose();
    this.tower.dispose();
    this.arm.dispose();
  }
}
