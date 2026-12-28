import { arcade } from '@nd/shared';
import { Plus, Send } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import {
  ballArt,
  ballName,
  BALLOON_COLORS as COLORS,
  drawPowers,
  drawRing,
  drawRope,
  drawSymbol,
  goalArt,
  goalName,
  POWER_NAMES,
} from './balloon-art';
import { ball, bake, box, C, cyl, drawn, ease, flat, mat, mesh, put, Scene3D, THREE, town } from './kit';
import { phaseBook } from './phase-book';
import { GoalRow, HelpBar, MoreOffer, PointsBar } from './phase-ui';
import { Chip, Clock, Hud, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const {
  BALOES,
  ARCO,
  BOMBA,
  CAMALEAO,
  FOGUETE,
  LACO,
  PRESENTE,
  RAIO,
  VASO,
  baloesCanHelp,
  baloesColor,
  baloesDone,
  baloesHelp,
  baloesJoins,
  baloesPath,
  baloesPick,
  baloesPowers,
  baloesRocket,
  baloesShoot,
  baloesStart,
  baloesX,
  baloesY,
} = arcade;
const X = (x: number) => (x - 400) / 100;
const Y = (y: number) => 4.4 - y / 100;
const TOP = Y(0);
const GUN = Y(BALOES.shooterY);
/** Espaço das peças da tela, em pixels: pontos e objetivos no alto, ajudas embaixo. */
const [ROOF, FLOOR] = [150, 92];
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const face = (paint: (x: CanvasRenderingContext2D) => void) =>
  drawn(96, 96, (x) => {
    x.translate(48, 48);
    paint(x);
  });

interface Loose {
  o: THREE.Object3D;
  vx: number;
  vy: number;
  /** Abaixo de zero: ainda espera a vez, da batida para fora. */
  t: number;
  pop: boolean;
  color: string;
}
interface Flash {
  o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  t: number;
  ms: number;
  /** Quanto cresce, em cada eixo. */
  grow: [number, number];
}
interface Say {
  /** `flying`: o balão está no ar, e a fila já andou um lugar. */
  state: (s: arcade.BaloesState, flying?: boolean) => void;
  shout: (text: string) => void;
  gain: (n: number, x: number, y: number) => void;
}
const CHEER = ['', '', 'Boa!', 'Que mira!', 'Imparável!', 'A praça vibra!'];
const BITS = 140;

class Square implements Stage {
  private s: Scene3D;
  st: arcade.BaloesState;
  moves: unknown[] = [];
  private wall = new THREE.Group();
  private at = new Map<string, THREE.Object3D>();
  private body: THREE.BufferGeometry;
  private face = new THREE.PlaneGeometry(0.94, 0.94);
  private skin = COLORS.map((c) => mat(c, { emissive: c, emissiveIntensity: 0.12 }));
  private dark = mat('#2b3a5c', { emissive: '#2b3a5c', emissiveIntensity: 0.25 });
  private faces = new Map<string, THREE.MeshBasicMaterial>();
  private vase: THREE.Mesh;
  private gift: THREE.Mesh;
  private barrel = new THREE.Group();
  private dots: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private mark: THREE.Mesh;
  private loaded: THREE.Object3D | null = null;
  private loose: Loose[] = [];
  private flashes: Flash[] = [];
  private fly: { o: THREE.Object3D; path: [number, number][]; d: number; then: () => void } | null = null;
  private bits: THREE.InstancedMesh;
  private bit: { x: number; y: number; vx: number; vy: number; r: number; t: number }[] = [];
  private nextBit = 0;
  private aim = 0;
  private aiming = false;
  private drift = 0;
  private shake = 0;
  private kick = 0;
  private timers: number[] = [];
  constructor(
    private host: HTMLElement,
    private p: arcade.BaloesPublic,
    private shell: () => Shell,
    private say: Say,
  ) {
    this.st = baloesStart(p);
    const s = (this.s = new Scene3D(host, { sky: ['#4fa8e0', '#d9f0f4'], amb: 1.8 }));
    s.light([-5, 9, 11]);
    const parts = new THREE.Group();
    put(mesh(new THREE.SphereGeometry(0.47, 22, 16), '#fff'), 0, 0, 0, parts).scale.y = 1.05;
    put(mesh(new THREE.ConeGeometry(0.08, 0.12, 10), '#fff'), 0, -0.52, 0, parts);
    this.body = bake(parts).geometry;
    this.body.deleteAttribute('color');
    const pot = new THREE.Group();
    put(cyl(0.34, 0.24, 0.46, '#c9693f'), 0, -0.2, 0, pot);
    put(cyl(0.4, 0.4, 0.14, '#a9522e'), 0, 0.02, 0, pot);
    for (const [x, y, q] of [
      [-0.17, 0.2, 0.2],
      [0.18, 0.2, 0.2],
      [0, 0.32, 0.2],
    ] as const)
      put(ball(q, '#4f9a4b'), x, y, 0, pot);
    this.vase = bake(pot);
    const bow = new THREE.Group();
    put(box(0.72, 0.6, 0.6, '#fbfaf6', 0.05), 0, -0.1, 0, bow);
    put(box(0.16, 0.62, 0.64, C.red, 0.02), 0, -0.1, 0, bow);
    put(box(0.76, 0.15, 0.64, C.red, 0.02), 0, -0.08, 0, bow);
    for (const k of [-1, 1])
      put(mesh(new THREE.TorusGeometry(0.12, 0.05, 8, 18), C.red), k * 0.14, 0.29, 0, bow);
    this.gift = bake(bow);

    put(box(8.6, 0.3, 0.6, C.navy, 0.06), 0, TOP + 0.16, 0, s.scene);
    const land = new THREE.Group();
    const ground = new THREE.Group();
    put(box(60, 0.3, 24, C.grass), 0, -0.15, 0, ground);
    land.add(bake(ground));
    land.add(
      town([
        { kind: 'praca', x: 0, z: -2.6, s: 1.7 },
        { kind: 'casa', x: -4, z: -4.6, s: 1.9 },
        { kind: 'sobrado', x: 4.1, z: -4.6, s: 1.9 },
        { kind: 'arvore', x: -4, z: -1.6, s: 1.5 },
        { kind: 'arvore', x: 4, z: -1.6, s: 1.5 },
        { kind: 'pinheiro', x: -6.5, z: -3, s: 1.8 },
        { kind: 'pinheiro', x: 6.5, z: -3, s: 1.8 },
      ]),
    );
    land.rotation.x = 0.14;
    put(land, 0, GUN - 0.75, -0.6, s.scene);
    const base = new THREE.Group();
    put(cyl(0.72, 0.95, 0.44, C.navy), 0, -0.1, 0, base);
    s.scene.add(base);
    base.position.set(0, GUN - 0.5, 0.6);
    const tube = new THREE.Group();
    put(cyl(0.44, 0.5, 0.7, '#fbfaf6'), 0, -0.55, 0, tube);
    put(mesh(new THREE.TorusGeometry(0.45, 0.07, 10, 28), C.red), 0, -0.2, 0, tube).rotation.x = Math.PI / 2;
    this.barrel.add(bake(tube));
    put(this.barrel, 0, GUN, 0.3, s.scene);
    const dot = new THREE.SphereGeometry(0.1, 10, 8);
    for (let i = 0; i < 26; i++) {
      const d = new THREE.Mesh(dot, flat('#fff', 0.98 - i * 0.022));
      d.visible = false;
      this.dots.push(d);
      s.scene.add(d);
    }
    this.mark = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 36), flat('#fff'));
    this.mark.visible = false;
    this.bits = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.17, 0.11),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      BITS,
    );
    this.bits.frustumCulled = false;
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < BITS; i++) {
      this.bits.setMatrixAt(i, none);
      this.bits.setColorAt(i, new THREE.Color('#fff'));
    }
    s.scene.add(this.mark, this.wall, this.bits);
    s.cam.fov = 30;
    s.onSize = () => this.frameAll();
    s.resize();
    this.build();
    this.load();
    host.addEventListener('pointerdown', this.down);
    host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerup', this.up);
    host.addEventListener('pointercancel', this.cancel);
    s.run((dt) => this.frame(dt));
    // Só no desenvolvimento: a conferência no navegador joga sozinha.
    if (import.meta.env.DEV) Object.assign(window, { arcadeGame: this });
  }
  /** O mural inteiro e o lançador cabem entre os objetivos e as ajudas, em qualquer celular. */
  private frameAll() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    const css = getComputedStyle(this.host);
    const px = (k: string) => parseFloat(css.getPropertyValue(k)) || 0;
    const [top, bottom] = [ROOF + px('padding-top'), FLOOR + px('padding-bottom')];
    const [high, low] = [TOP + 0.35, GUN - 0.85];
    const scale = Math.min(w / 8.5, (h - top - bottom) / (high - low));
    const far = h / scale / 2 / Math.tan((this.s.cam.fov * Math.PI) / 360);
    // O centro da tela cai abaixo ou acima do meio do mural, conforme o que sobra em cada ponta.
    const mid = high - (h / 2 - top) / scale;
    this.s.look([0, mid, far], [0, mid, 0]);
  }
  private paint(key: string, draw: (x: CanvasRenderingContext2D) => void) {
    if (!this.faces.has(key)) this.faces.set(key, face(draw));
    return this.faces.get(key)!;
  }
  /** Casa do mural (`v`) ou balão da fila (`power`). */
  private piece(v: number, power = false): THREE.Object3D {
    if (!power && v === VASO) return new THREE.Mesh(this.vase.geometry, this.vase.material);
    if (!power && v === PRESENTE) return new THREE.Mesh(this.gift.geometry, this.gift.material);
    const g = new THREE.Group();
    const k = power ? -1 : baloesColor(v);
    g.add(new THREE.Mesh(this.body, power ? this.dark : this.skin[k]!));
    const f = new THREE.Mesh(
      this.face,
      this.paint(`${power}${v}`, (x) => {
        if (power) return drawPowers(x, v, 30);
        drawSymbol(x, k, 21);
        if (v >= CAMALEAO) drawRing(x, 35);
        else if (v >= LACO) drawRope(x, 43);
      }),
    );
    f.position.z = 0.5;
    g.add(f);
    return g;
  }
  private build() {
    this.wall.clear();
    this.at.clear();
    this.st.rows.forEach((l, r) =>
      l.forEach((v, c) => {
        if (v < 0) return;
        const b = this.piece(v);
        b.position.set(X(baloesX(this.st, r, c)), Y(baloesY(r)), 0);
        this.wall.add(b);
        this.at.set(`${r},${c}`, b);
      }),
    );
  }
  /** O balão do lançador; os outros da fila são botões da tela. */
  private load() {
    if (this.loaded) this.s.scene.remove(this.loaded);
    this.loaded = null;
    if (this.st.done || this.st.used >= this.st.shots) return;
    const q = this.st.queue[0]!;
    this.loaded = this.piece(q, q >= RAIO);
    this.loaded.position.set(0, GUN, 0.4);
    this.loaded.scale.setScalar(0.3);
    this.s.scene.add(this.loaded);
  }
  get busy() {
    return !!this.fly || !this.shell().live || this.st.done;
  }
  private apply(st: arcade.BaloesState, move: unknown) {
    this.moves.push(move);
    this.st = st;
    this.cancel();
    this.load();
    this.say.state(st);
  }
  /** Tocou num balão da fila: troca com o do lançador ou, com dois especiais, junta os dois. */
  pick(i: number) {
    if (this.busy) return;
    const joins = baloesJoins(this.st.queue[0]!, this.st.queue[i]!);
    this.apply(baloesPick(this.p, this.st, i), [0, i]);
    play(joins ? 'conquista' : 'tecla');
    if (!joins) return;
    this.say.shout(`${ballName(this.st.queue[0]!)}!`);
    this.flash(0, GUN, '#ffe08a', [2.4, 2.4], 420);
  }
  help(k: number) {
    if (this.busy || !baloesCanHelp(this.p, this.st, k)) return;
    this.apply(baloesHelp(this.p, this.st, k), [1, k]);
    play('habilidade');
    if (k === 2) this.say.shout(`Mais ${BALOES.extra} tiros`);
    else this.flash(0, GUN, '#ffffff', [1.8, 1.8], 350);
  }

  private point(e: PointerEvent) {
    const v = this.s.touch(e, [0, 0, 1], 0);
    // Dedo abaixo do lançador: cancela a mira.
    if (!v || v.y - GUN < 0.25) return false;
    this.aim = Math.round(Math.max(-BALOES.aim, Math.min(BALOES.aim, (v.x / (v.y - GUN)) * 100)));
    return true;
  }
  private down = (e: PointerEvent) => {
    if (this.busy || this.st.used >= this.st.shots) return;
    this.host.setPointerCapture(e.pointerId);
    this.aiming = this.point(e);
    this.trace();
  };
  private move = (e: PointerEvent) => {
    if (!e.buttons || this.busy || this.st.used >= this.st.shots) return;
    this.aiming = this.point(e);
    this.trace();
  };
  private up = () => {
    if (this.aiming && !this.busy) this.shoot();
    this.cancel();
  };
  private cancel = () => {
    this.aiming = false;
    this.trace();
  };
  private trace() {
    this.dots.forEach((d) => (d.visible = false));
    this.mark.visible = false;
    if (!this.aiming) return;
    const q = this.st.queue[0]!;
    const rocket = baloesPowers(q).includes(FOGUETE);
    const { path: short, row, col } = baloesPath(this.st, this.aim);
    const path = rocket ? baloesRocket(this.st, this.aim) : short;
    // A linha tem a cor do balão; a casa em que ele para fica marcada.
    for (let i = 0; i < this.dots.length; i++) {
      const p = path[6 + i * 5];
      if (!p) break;
      const d = this.dots[i]!;
      d.material.color.set(q < RAIO ? COLORS[q]! : '#ffffff').lerp(new THREE.Color('#fff'), 0.12);
      d.position.set(X(p[0]), Y(p[1]), 0.6);
      d.visible = true;
    }
    if (rocket) return;
    this.mark.position.set(X(baloesX(this.st, row, col)), Y(baloesY(row)), 0.2);
    this.mark.visible = true;
  }

  private flash(
    x: number,
    y: number,
    color: string,
    grow: [number, number],
    ms: number,
    form: 'aro' | 'fino' | 'faixa' = 'aro',
  ) {
    const o = new THREE.Mesh(
      form === 'faixa'
        ? new THREE.PlaneGeometry(1, 1)
        : new THREE.RingGeometry(form === 'fino' ? 0.88 : 0.72, 1, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
    );
    o.position.set(x, y, 0.9);
    this.s.scene.add(o);
    this.flashes.push({ o, t: 0, ms, grow });
  }
  private burst(x: number, y: number, color: string, n: number, force = 1) {
    if (calm()) return;
    for (let k = 0; k < n; k++) {
      const i = this.nextBit++ % BITS;
      const a = Math.random() * Math.PI * 2;
      const v = (1.5 + Math.random() * 3) * force;
      this.bit[i] = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, r: a, t: 0 };
      this.bits.setColorAt(i, new THREE.Color(color));
    }
    if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
  }
  /** Desenho de cada força, no lugar da batida. */
  private strike(powers: number[], x: number, y: number, rowY: number, path: [number, number][]) {
    if (!powers.length) return;
    const twin = powers[0] === powers[1];
    const has = (k: number) => powers.includes(k);
    if (has(RAIO)) {
      this.flash(0, rowY, '#ffe08a', [8.4, has(BOMBA) ? 2.7 : 0.7], 420, 'faixa');
      if (twin) this.flash(x, (TOP + GUN) / 2, '#ffe08a', [0.9, TOP - GUN], 420, 'faixa');
    }
    if (has(BOMBA)) this.flash(x, y, '#ff8f3d', twin ? [3.4, 3.4] : [2, 2], 420);
    if (has(ARCO))
      COLORS.forEach((c, i) =>
        this.flash(x, y, c, [2 + i * (twin ? 1.3 : 0.8), 2 + i * (twin ? 1.3 : 0.8)], 460 + i * 60, 'fino'),
      );
    if (has(FOGUETE)) path.forEach((p, i) => i % 5 === 0 && this.burst(X(p[0]), Y(p[1]), '#ffb43d', 1, 0.4));
    this.shake = calm() ? 0 : powers.length > 1 ? 1 : 0.5;
  }

  private shoot() {
    const old = this.st;
    const { aim } = this;
    const ballCode = old.queue[0]!;
    const powers = baloesPowers(ballCode);
    let fx!: arcade.BaloesFx;
    const st = baloesShoot(this.p, old, aim, (e) => (fx = e));
    this.moves.push(aim);
    const land = baloesPath(old, aim);
    const path = powers.includes(FOGUETE) ? baloesRocket(old, aim) : land.path;
    const o = this.loaded!;
    this.loaded = null;
    o.scale.setScalar(1);
    this.kick = 1;
    play(powers.length ? 'lanca' : 'tecla');
    this.fly = { o, path, d: 0, then: () => this.land(old, st, fx, o, land.hit, path) };
    // A conta de tiros muda no disparo; o resto espera a batida.
    this.say.state({ ...old, used: st.used, queue: old.queue.slice(1) }, true);
  }
  private land(
    old: arcade.BaloesState,
    st: arcade.BaloesState,
    fx: arcade.BaloesFx,
    o: THREE.Object3D,
    hit: [number, number] | null,
    path: [number, number][],
  ) {
    this.st = st;
    this.s.scene.remove(o);
    const [x, y] = [X(baloesX(old, fx.row, fx.col)), Y(baloesY(fx.row))];
    const ballCode = old.queue[0]!;
    if (!fx.powers.length) {
      const b = this.piece(ballCode);
      b.position.set(x, y, 0);
      this.at.set(`${fx.row},${fx.col}`, b);
    }
    this.strike(fx.powers, x, y, Y(baloesY(hit?.[0] ?? fx.row)), path);
    const out = (list: [number, number][], pop: boolean) => {
      for (const [r, c] of list) {
        const m = this.at.get(`${r},${c}`);
        if (!m) continue;
        this.wall.remove(m);
        this.s.scene.add(m);
        const far = Math.hypot(m.position.x - x, m.position.y - y);
        const v = old.rows[r]?.[c] ?? ballCode;
        const k = baloesColor(v);
        this.loose.push({
          o: m,
          vx: (Math.random() - 0.5) * 2.4,
          vy: pop ? 0 : 1.5,
          t: -(pop ? far * 45 : 90 + r * 12),
          pop,
          color: k < 0 ? '#fbfaf6' : COLORS[k]!,
        });
      }
    };
    out(fx.popped, true);
    out(fx.loose, false);
    for (const [r, c] of fx.untied) this.burst(X(baloesX(old, r, c)), Y(baloesY(r)), '#f4e0b5', 6, 0.7);
    this.build();
    if (fx.added) {
      this.drift = (BALOES.rowH / 100) * fx.added;
      play('pasta');
      buzz(40);
    }
    const n = fx.popped.length + fx.loose.length;
    if (n || fx.untied.length) {
      play(
        fx.powers.length
          ? 'racha'
          : (['feita', 'certo', 'estrela1', 'estrela2', 'estrela3'] as const)[Math.min(4, st.streak - 1)]!,
      );
      buzz(fx.powers.length > 1 ? [18, 30, 26] : Math.min(50, n * 6));
      this.say.gain(fx.points, ...this.screen(x, y));
    } else play('tecla');
    this.load();
    this.say.state(st);
    if (st.done) return this.end(st);
    const left = st.shots - st.used;
    if (fx.earned !== null) {
      this.say.shout(`Ganhou: ${POWER_NAMES[fx.earned]}!`);
      play('habilidade');
    } else if (left > 0 && left <= 3) this.say.shout(left === 1 ? 'Último tiro' : `Faltam ${left} tiros`);
    else if (fx.loose.length >= 6) this.say.shout('Chuva de balões!');
    else if (st.streak >= 2 && n) this.say.shout(CHEER[Math.min(5, st.streak)]!);
  }
  private screen(x: number, y: number): [number, number] {
    const p = this.s.spot([x, y, 0]);
    return [Math.max(50, Math.min(this.host.clientWidth - 50, p.x)), p.y];
  }
  private later(ms: number, act: () => void) {
    this.timers.push(window.setTimeout(act, ms));
  }
  /** Venceu: cada tiro que sobrou vira um rojão. Os pontos já estão na conta das regras. */
  private end(st: arcade.BaloesState) {
    const left = st.won ? st.shots - st.used : 0;
    const shown = Math.min(12, left);
    if (!st.won) play('perdeu');
    else {
      if (shown) this.say.shout('Hora dos rojões!');
      for (let i = 0; i < shown; i++)
        this.later(500 + i * 150, () => {
          const [x, y] = [(Math.random() - 0.5) * 7, TOP - 1 - Math.random() * 6];
          const c = COLORS[i % 5]!;
          this.burst(x, y, c, 16, 1.5);
          this.flash(x, y, c, [1.5, 1.5], 380);
          play('certo');
        });
      this.later(500 + shown * 150, () => play('venceu'));
    }
    this.later(1100 + shown * 150, () => this.shell().finish(this.moves));
  }

  private frame(dt: number) {
    if (this.fly && this.shell().live) {
      const f = this.fly;
      f.d += dt * 0.19;
      const i = Math.floor(f.d);
      if (i >= f.path.length - 1) {
        this.fly = null;
        f.then();
      } else {
        const [a, b, k] = [f.path[i]!, f.path[i + 1]!, f.d - i];
        f.o.position.set(X(a[0] + (b[0] - a[0]) * k), Y(a[1] + (b[1] - a[1]) * k), 0.2);
      }
    }
    this.drift = ease(this.drift, 0, dt, 90);
    this.wall.position.y = this.drift;
    this.barrel.rotation.z = ease(this.barrel.rotation.z, -Math.atan(this.aim / 100), dt, 40);
    this.kick = ease(this.kick, 0, dt, 70);
    this.barrel.position.y = GUN - this.kick * 0.22;
    this.shake = ease(this.shake, 0, dt, 110);
    this.s.scene.position.set(
      (Math.random() - 0.5) * this.shake * 0.25,
      (Math.random() - 0.5) * this.shake * 0.25,
      0,
    );
    if (this.loaded) this.loaded.scale.setScalar(ease(this.loaded.scale.x, 1, dt, 60));
    this.loose = this.loose.filter((l) => {
      const before = l.t;
      l.t += dt;
      if (l.t < 0) return true;
      if (l.pop) {
        if (before < 0 || before === 0)
          this.burst(l.o.position.x, l.o.position.y, l.color, this.loose.length > 24 ? 3 : 6);
        l.o.scale.setScalar(l.t > 90 ? Math.max(0.001, 1.35 - (l.t - 90) / 55) : 1 + l.t / 260);
      } else {
        l.vy -= dt * 0.02;
        l.o.position.x += (l.vx * dt) / 1000;
        l.o.position.y += (l.vy * dt) / 1000;
        l.o.position.z = 0.8;
        l.o.rotation.z += (l.vx * dt) / 500;
      }
      const end = l.pop ? l.t > 165 : l.o.position.y < GUN - 3;
      if (end) this.s.scene.remove(l.o);
      return !end;
    });
    this.flashes = this.flashes.filter((f) => {
      f.t += dt;
      const k = Math.min(1, f.t / f.ms);
      const grown = 1 - (1 - k) ** 3;
      f.o.scale.set(Math.max(0.01, f.grow[0] * grown), Math.max(0.01, f.grow[1] * (0.4 + 0.6 * grown)), 1);
      f.o.material.opacity = 0.85 * (1 - k);
      if (k < 1) return true;
      this.s.scene.remove(f.o);
      f.o.geometry.dispose();
      f.o.material.dispose();
      return false;
    });
    this.confetti(dt);
  }
  private confetti(dt: number) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let any = false;
    this.bit.forEach((b, i) => {
      if (b.t > 900) return;
      any = true;
      b.t += dt;
      b.vy -= dt * 0.009;
      b.x += (b.vx * dt) / 1000;
      b.y += (b.vy * dt) / 1000;
      b.r += dt * 0.012;
      q.setFromEuler(new THREE.Euler(b.r, b.r * 0.7, b.r));
      m.compose(
        new THREE.Vector3(b.x, b.y, 1),
        q,
        new THREE.Vector3().setScalar(b.t > 900 ? 0 : 1 - b.t / 1100),
      );
      this.bits.setMatrixAt(i, m);
    });
    if (any) this.bits.instanceMatrix.needsUpdate = true;
  }
  resize = () => this.s.resize();
  dispose() {
    this.timers.forEach(clearTimeout);
    for (const [n, f] of [
      ['pointerdown', this.down],
      ['pointermove', this.move],
      ['pointerup', this.up],
      ['pointercancel', this.cancel],
    ] as const)
      this.host.removeEventListener(n, f);
    this.faces.forEach((m) => (m.map?.dispose(), m.dispose()));
    [this.vase, this.gift].forEach((m) => m.geometry.dispose());
    this.s.dispose();
  }
}

let nextId = 1;
export function Baloes({ board }: GameProps<arcade.BaloesPublic>) {
  const shell = useShell();
  const [st, setSt] = useState(() => baloesStart(board));
  const [flying, setFlying] = useState(false);
  const [shout, setShout] = useState<{ id: number; text: string } | null>(null);
  const [gain, setGain] = useState<{ id: number; n: number; x: number; y: number } | null>(null);
  const say = useRef<Say>({
    state: (s, up = false) => {
      setSt(s);
      setFlying(up);
    },
    shout: (text) => setShout({ id: nextId++, text }),
    gain: (n, x, y) => setGain({ id: nextId++, n, x, y }),
  });
  const [host, game] = useStage((el, sh) => new Square(el, board, sh, say.current));
  const finish = useCallback(() => shell.finish(game.current?.moves ?? []), [shell, game]);
  const left = board.misses - (st.misses % board.misses);
  const shots = st.shots - st.used;
  const done = baloesDone(board, st);
  return (
    <>
      <div className="arc-canvas ba-canvas" ref={host} />
      <Hud>
        <Chip icon={<Send size={19} />} note={shots === 1 ? 'tiro' : 'tiros'}>
          {shots}
        </Chip>
        <PointsBar points={st.points} stars={board.stars} />
        <Clock seconds={890} onEnd={finish} />
      </Hud>
      <GoalRow
        goals={board.goals.map((g, i) => ({
          n: g.n,
          done: done[i]!,
          art: <img src={goalArt(g)} alt={goalName(g)} />,
        }))}
      />
      <div className={`ba-roof ${left <= 2 ? 'low' : ''}`}>
        {left === 1 ? 'Teto desce no próximo erro' : `Teto desce em ${left} erros`}
      </div>
      <div className="ba-queue" role="group" aria-label="Próximos balões: toque para escolher">
        {[1, 2].map((i) => {
          // Durante o voo, a fila já andou um lugar.
          const q = st.queue[flying ? i - 1 : i]!;
          const join = !flying && baloesJoins(st.queue[0]!, q);
          return (
            <button
              key={i}
              className={join ? 'join' : ''}
              disabled={flying || st.done || shots <= 0}
              aria-label={join ? `Juntar com ${ballName(q)}` : `Atirar ${ballName(q)} agora`}
              {...tap(() => game.current?.pick(i))}
            >
              <img key={q} src={ballArt(q)} alt="" draggable={false} />
              {join ? <Plus size={19} strokeWidth={3} /> : null}
            </button>
          );
        })}
      </div>
      {gain?.n ? (
        <b className="ba-gain" key={gain.id} style={{ left: gain.x, top: gain.y }}>
          +{gain.n}
        </b>
      ) : null}
      {shout ? (
        <div className="arc-shout" key={shout.id}>
          {shout.text}
        </div>
      ) : null}
      <Tip high>Arraste para mirar e solte. Toque na fila para trocar de balão</Tip>
      <HelpBar
        helps={phaseBook('baloes').helps}
        left={(k) => board.helps[k]! - st.helped[k]!}
        can={(k) => !flying && baloesCanHelp(board, st, k)}
        use={(k) => game.current?.help(k)}
      />
      {shots <= 0 && !st.done && !flying ? (
        <MoreOffer
          what="os tiros"
          helps={[0, 0, board.helps[2]]}
          use={(k) => game.current?.help(k)}
          end={finish}
        />
      ) : null}
    </>
  );
}
