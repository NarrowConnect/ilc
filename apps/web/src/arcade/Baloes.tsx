import { arcade } from '@nd/shared';
import { Send, Target } from 'lucide-react';
import { useState } from 'react';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import { bake, box, C, cyl, ease, flat, mat, mesh, put, Scene3D, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { BALOES, baloesPath, baloesShoot, baloesStart, baloesX, baloesY } = arcade;
const COLORS = ['#e0524a', '#f1bf3b', '#4f7fc4', '#5dbb57', '#9a7ad6'];
const X = (x: number) => (x - 400) / 100;
const Y = (y: number) => 4.4 - y / 100;
const TOP = Y(0);
const GUN = Y(BALOES.shooterY);

/** Um símbolo por cor: dá para jogar sem distinguir as cores. */
function symbol(k: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const x = c.getContext('2d')!;
  x.scale(0.75, 0.75);
  x.fillStyle = 'rgba(255,255,255,.94)';
  x.beginPath();
  if (k === 0) x.arc(64, 64, 34, 0, 7);
  if (k === 1)
    for (let i = 0; i < 10; i++) {
      const [r, a] = [i % 2 ? 18 : 44, (i * Math.PI) / 5 - Math.PI / 2];
      x.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a));
    }
  if (k === 2) x.rect(34, 34, 60, 60);
  const lines = (p: [number, number][]) => p.forEach(([a, b]) => x.lineTo(a, b));
  if (k === 3)
    lines([
      [64, 26],
      [102, 94],
      [26, 94],
    ]);
  if (k === 4)
    lines([
      [64, 20],
      [100, 64],
      [64, 108],
      [28, 64],
    ]);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true });
}

interface Loose {
  o: THREE.Object3D;
  vx: number;
  vy: number;
  t: number;
  pop: boolean;
}

class Square implements Stage {
  private s: Scene3D;
  private st: arcade.BaloesState;
  moves: number[] = [];
  private wall = new THREE.Group();
  private at = new Map<string, THREE.Object3D>();
  private body: THREE.BufferGeometry;
  private face = new THREE.PlaneGeometry(0.54, 0.54);
  private skin = COLORS.map((c) => mat(c, { emissive: c, emissiveIntensity: 0.12 }));
  private sym = COLORS.map((_, i) => symbol(i));
  private barrel = new THREE.Group();
  private dots: THREE.Mesh[] = [];
  private mark: THREE.Mesh;
  private next: THREE.Object3D[] = [];
  private loose: Loose[] = [];
  private fly: { o: THREE.Object3D; path: [number, number][]; d: number; then: () => void } | null = null;
  private aim = 0;
  private aiming = false;
  private drift = 0;
  constructor(
    host: HTMLElement,
    private p: arcade.BaloesPublic,
    private shell: () => Shell,
    private tell: (s: arcade.BaloesState) => void,
  ) {
    this.st = baloesStart(p);
    const s = (this.s = new Scene3D(host, { sky: ['#4fa8e0', '#d9f0f4'], amb: 1.8 }));
    s.light([-5, 9, 11]);
    const parts = new THREE.Group();
    put(mesh(new THREE.SphereGeometry(0.47, 22, 16), '#fff'), 0, 0, 0, parts).scale.y = 1.05;
    put(mesh(new THREE.ConeGeometry(0.08, 0.12, 10), '#fff'), 0, -0.52, 0, parts);
    this.body = bake(parts).geometry;
    this.body.deleteAttribute('color');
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
    const dot = new THREE.SphereGeometry(0.085, 10, 8);
    for (let i = 0; i < 26; i++) {
      const d = new THREE.Mesh(dot, flat('#fff', 1 - i * 0.022));
      d.visible = false;
      this.dots.push(d);
      s.scene.add(d);
    }
    this.mark = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 36), flat('#fff'));
    this.mark.visible = false;
    s.scene.add(this.mark, this.wall);
    s.onSize = () => {
      // O mural inteiro, o lançador e a fila sempre cabem, com folga para as peças do alto.
      const tall = 15.2;
      const half = Math.tan((s.cam.fov * Math.PI) / 360);
      const d = Math.max(tall / 2 / half, 8.7 / 2 / (half * s.aspect));
      const mid = (TOP + 1.9 + GUN - 1.5) / 2;
      s.look([0, mid, d], [0, mid, 0], 30);
    };
    s.cam.fov = 30;
    s.onSize();
    this.build();
    this.load();
    host.addEventListener('pointerdown', this.down);
    host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerup', this.up);
    host.addEventListener('pointercancel', this.cancel);
    this.host = host;
    s.run((dt) => this.frame(dt));
  }
  private host: HTMLElement;
  private balloon(k: number) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(this.body, this.skin[k]!));
    const f = new THREE.Mesh(this.face, this.sym[k]!);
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
        const b = this.balloon(v);
        b.position.set(X(baloesX(this.st, r, c)), Y(baloesY(r)), 0);
        this.wall.add(b);
        this.at.set(`${r},${c}`, b);
      }),
    );
  }
  /** O balão do lançador e os dois seguintes. */
  private load() {
    this.next.forEach((o) => this.s.scene.remove(o));
    if (this.st.done) return void (this.next = []);
    this.next = this.st.queue.slice(0, 3).map((k, i) => {
      const b = this.balloon(k);
      b.position.set(
        ...((i ? [1.2 + i * 0.85, GUN - 0.35, 1.6] : [0, GUN, 0.4]) as [number, number, number]),
      );
      b.scale.setScalar(i ? 0.72 - i * 0.06 : 1);
      this.s.scene.add(b);
      return b;
    });
  }
  private point(e: PointerEvent) {
    const r = this.host.getBoundingClientRect();
    const v = new THREE.Vector3(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
      0.5,
    ).unproject(this.s.cam);
    const c = this.s.cam.position;
    const k = -c.z / (v.z - c.z);
    const [x, y] = [c.x + (v.x - c.x) * k, c.y + (v.y - c.y) * k];
    // Dedo abaixo do lançador: cancela a mira.
    const up = y - GUN;
    if (up < 0.25) return false;
    this.aim = Math.round(Math.max(-BALOES.aim, Math.min(BALOES.aim, (x / up) * 100)));
    return true;
  }
  private down = (e: PointerEvent) => {
    if (!this.shell().live || this.fly || this.st.done) return;
    this.host.setPointerCapture(e.pointerId);
    this.aiming = this.point(e);
    this.trace();
  };
  private move = (e: PointerEvent) => {
    if (!e.buttons || this.fly || this.st.done || !this.shell().live) return;
    this.aiming = this.point(e);
    this.trace();
  };
  private up = () => {
    if (this.aiming && this.shell().live) this.shoot();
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
    const { path, row, col } = baloesPath(this.st, this.aim);
    // A linha mostra o começo do caminho e a primeira batida na parede; a casa final fica marcada.
    for (let i = 0; i < this.dots.length; i++) {
      const p = path[6 + i * 5];
      if (!p) break;
      this.dots[i]!.position.set(X(p[0]), Y(p[1]), 0.5);
      this.dots[i]!.visible = true;
    }
    this.mark.position.set(X(baloesX(this.st, row, col)), Y(baloesY(row)), 0.2);
    this.mark.visible = true;
  }
  private shoot() {
    const old = this.st;
    const { path, row, col } = baloesPath(old, this.aim);
    const color = old.queue[0]!;
    this.moves.push(this.aim);
    const st = baloesShoot(this.p, old, this.aim);
    const o = this.next.shift()!;
    play('tecla');
    this.fly = {
      o,
      path,
      d: 0,
      then: () => {
        this.st = st;
        this.s.scene.remove(o);
        const added = st.shift !== old.shift ? 1 : 0;
        const b = this.balloon(color);
        b.position.set(X(baloesX(old, row, col)), Y(baloesY(row)), 0);
        this.wall.add(b);
        this.at.set(`${row},${col}`, b);
        const gone: [string, THREE.Object3D][] = [];
        for (const [k, m] of this.at) {
          const [r, c] = k.split(',').map(Number) as [number, number];
          if ((st.rows[r + added]?.[c] ?? -1) < 0) gone.push([k, m]);
        }
        const hit = gone.length > 0;
        for (const [k, m] of gone) {
          const [r, c] = k.split(',').map(Number) as [number, number];
          const same = (r === row && c === col) || old.rows[r]?.[c] === color;
          const from = m.position.clone();
          this.wall.remove(m);
          m.position.copy(from);
          this.s.scene.add(m);
          this.loose.push({ o: m, vx: (Math.random() - 0.5) * 2, vy: same ? 0 : 1.5, t: 0, pop: same });
        }
        this.build();
        if (added) {
          this.drift = BALOES.rowH / 100;
          play('pasta');
          buzz(40);
        }
        play(hit ? (gone.length > 5 ? 'certo' : 'feita') : 'tecla');
        if (hit) buzz(Math.min(50, gone.length * 6));
        this.load();
        this.tell(st);
        if (st.done) {
          play(st.cleared ? 'venceu' : 'perdeu');
          setTimeout(() => this.shell().finish(this.moves), 1000);
        }
      },
    };
  }
  private frame(dt: number) {
    if (this.fly && (this.shell().live || this.st.done)) {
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
    this.loose = this.loose.filter((l) => {
      l.t += dt;
      if (l.pop) {
        l.o.scale.setScalar(1 + l.t / 260);
        if (l.t > 110) l.o.scale.setScalar(Math.max(0.001, 1.4 - (l.t - 110) / 60));
      } else {
        l.vy -= dt * 0.02;
        l.o.position.x += (l.vx * dt) / 1000;
        l.o.position.y += (l.vy * dt) / 1000;
        l.o.position.z = 0.8;
      }
      const end = l.pop ? l.t > 190 : l.o.position.y < GUN - 3;
      if (end) this.s.scene.remove(l.o);
      return !end;
    });
  }
  resize = () => this.s.resize();
  dispose() {
    for (const [n, f] of [
      ['pointerdown', this.down],
      ['pointermove', this.move],
      ['pointerup', this.up],
      ['pointercancel', this.cancel],
    ] as const)
      this.host.removeEventListener(n, f);
    this.sym.forEach((m) => (m.map?.dispose(), m.dispose()));
    this.s.dispose();
  }
}

export function Baloes({ board }: GameProps<arcade.BaloesPublic>) {
  const shell = useShell();
  const [st, setSt] = useState(() => baloesStart(board));
  const [host, game] = useStage((el, sh) => new Square(el, board, sh, setSt));
  const left = BALOES.misses - (st.misses % BALOES.misses);
  return (
    <>
      <div className="arc-canvas" ref={host} />
      <Hud>
        <Chip icon={<Target size={20} />} note={`de ${board.goal}`}>
          {st.popped}
        </Chip>
        <Gap />
        <Clock seconds={235} onEnd={() => shell.finish(game.current?.moves ?? [])} />
        <Chip icon={<Send size={19} />} note="tiros">
          {BALOES.shots - st.used}
        </Chip>
      </Hud>
      <div className={`ba-roof ${left <= 2 ? 'low' : ''}`}>
        {left === 1 ? 'Teto desce no próximo erro' : `Teto desce em ${left} erros`}
      </div>
      <Tip high>Arraste para mirar e solte</Tip>
    </>
  );
}
