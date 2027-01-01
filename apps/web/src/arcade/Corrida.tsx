import { arcade } from '@nd/shared';
import { Heart, Mailbox, Newspaper } from 'lucide-react';
import { useEffect, useState } from 'react';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import { ball, bake, box, C, cyl, ease, mesh, person, put, Scene3D, THREE, town, walk } from './kit';
import type { Person } from './kit';
import { Chip, Clock, Gap, Hud, Tip } from './Shell';
import { useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { CORRIDA, corridaAct, corridaStart, corridaTick } = arcade;
const LANE = 1.75;
/** Metros de cena por fileira. */
const STEP = 7;
const Z = STEP / CORRIDA.gap;
const FRONT = 2.1;

const paper = () => {
  const g = new THREE.Group();
  put(cyl(0.12, 0.12, 0.66, '#fbfaf6', 12), 0, 0, 0, g);
  put(cyl(0.127, 0.127, 0.13, C.navy, 12), 0, 0, 0, g);
  return g;
};
const MAKE: Record<string, () => THREE.Group> = {
  cone() {
    const g = new THREE.Group();
    for (const x of [-0.45, 0, 0.45]) {
      put(mesh(new THREE.ConeGeometry(0.2, 0.62, 14), C.orange), x, 0.36, 0, g);
      put(cyl(0.115, 0.145, 0.11, '#fff', 14), x, 0.36, 0, g);
      put(box(0.44, 0.06, 0.44, C.orange, 0.02), x, 0.05, 0, g);
    }
    return g;
  },
  barra() {
    // Faixa alta: o vão por baixo diz que é para abaixar.
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++)
      put(box(0.31, 0.42, 0.1, i % 2 ? '#fff' : C.red, 0.01), -0.62 + i * 0.31, 1.66, 0, g);
    for (const s of [-0.74, 0.74]) put(box(0.1, 1.9, 0.12, C.metal, 0.02), s, 0.95, 0, g);
    return g;
  },
  carrinho() {
    const g = new THREE.Group();
    put(box(1.3, 0.7, 1.4, C.roofTeal, 0.08), 0, 0.75, 0, g);
    for (let i = 0; i < 8; i++)
      put(
        ball(0.17, i % 2 ? C.red : C.orange),
        -0.4 + (i % 4) * 0.27,
        1.18,
        0.3 - Math.floor(i / 4) * 0.4,
        g,
      );
    for (const s of [-1, 1]) put(cyl(0.3, 0.3, 0.12, C.dark), s * 0.68, 0.32, 0, g).rotation.z = Math.PI / 2;
    for (const s of [-0.6, 0.6]) put(box(0.07, 1.5, 0.07, C.white), s, 1.7, -0.5, g);
    put(box(1.5, 0.12, 1.5, C.red, 0.04), 0, 2.4, -0.2, g).rotation.x = 0.12;
    return g;
  },
  jornal() {
    const g = new THREE.Group();
    put(paper(), 0, 0, 0, g).rotation.z = 0.7;
    return g;
  },
  coracao() {
    const g = new THREE.Group();
    for (const k of [-1, 1]) put(ball(0.27, C.red), k * 0.2, 0.2, 0, g).scale.z = 0.7;
    const tip = put(mesh(new THREE.ConeGeometry(0.43, 0.62, 24), C.red), 0, -0.14, 0, g);
    tip.rotation.x = Math.PI;
    tip.scale.z = 0.62;
    return g;
  },
  correio() {
    const g = new THREE.Group();
    put(box(0.14, 1, 0.14, C.wood), 0, 0.5, 0, g);
    put(box(0.5, 0.5, 0.75, C.roofBlue, 0.14), 0, 1.2, 0, g);
    put(box(0.06, 0.34, 0.1, C.gold, 0.02), 0.28, 1.5, 0.1, g);
    put(mesh(new THREE.TorusGeometry(0.85, 0.07, 8, 36), '#fff'), 0, 1.15, 0, g);
    return g;
  },
};

class Run implements Stage {
  private s: Scene3D;
  st = corridaStart();
  moves: [number, number][] = [];
  private me: Person;
  private hero = new THREE.Group();
  private bag: THREE.Mesh;
  private track = new THREE.Group();
  private things: { o: THREE.Object3D; row: number; lane: number; what: string }[] = [];
  private chunks: THREE.Object3D[] = [];
  private thrown: { o: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  private throwGeo: THREE.Mesh;
  private step = 0;
  private shake = 0;
  private over = false;
  constructor(
    host: HTMLElement,
    private p: arcade.CorridaPublic,
    private shell: () => Shell,
    private tell: (s: arcade.CorridaState) => void,
  ) {
    const s = (this.s = new Scene3D(host, {
      sky: ['#58aee6', '#e6e9dc'],
      shadow: 11,
      fog: [26, 62],
      horizon: 0.14,
      amb: 1.7,
    }));
    s.light([-8, 16, 9], [0, 0, -6]);
    s.cam.fov = 48;
    const g = new THREE.Group();
    put(box(90, 0.2, 140, C.grass), 0, -0.14, -50, g);
    put(box(5.5, 0.1, 140, C.asphalt, 0.01), 0, -0.03, -50, g);
    for (const k of [-1, 1]) put(box(1.5, 0.2, 140, C.sidewalk, 0.02), k * 3.5, 0, -50, g);
    s.scene.add(bake(g));
    const side: [string, string][] = [
      ['casa', 'sobrado'],
      ['loja', 'escritorio'],
      ['residencial', 'casa'],
      ['mercado', 'loja'],
      ['sobrado', 'escola'],
      ['escritorio', 'residencial'],
      ['casa', 'loja'],
      ['residencial', 'sobrado'],
    ];
    // Dois quarteirões iguais, um atrás do outro, que se revezam.
    for (let n = 0; n < 2; n++) {
      const block = new THREE.Group();
      const marks = new THREE.Group();
      for (const k of [-1, 1])
        for (let i = 0; i < 16; i++)
          put(box(0.1, 0.02, 1.1, C.line, 0.005), k * 0.875, 0.03, -i * 2.5, marks);
      block.add(bake(marks));
      block.add(
        town(
          side.flatMap((pair, i) =>
            pair.flatMap((kind, j) => {
              const k = j ? 1 : -1;
              const big = ['mercado', 'escola'].includes(kind) ? 1.8 : 2.6;
              return [
                { kind, x: k * 6.3, z: -i * 5, s: big, r: (-k * Math.PI) / 2 },
                { kind: i % 2 ? 'arvore' : 'pinheiro', x: k * 4.2, z: -2.5 - i * 5, s: 1.35 },
              ];
            }),
          ),
        ),
      );
      this.chunks.push(block);
      s.scene.add(block);
    }
    const geo = Object.fromEntries(Object.entries(MAKE).map(([k, f]) => [k, bake(f())]));
    this.p.rows.forEach((r, row) =>
      r.forEach((what, lane) => {
        if (what === 'livre') return;
        const o = new THREE.Mesh(geo[what]!.geometry, geo[what]!.material);
        o.castShadow = true;
        o.position.set(
          (lane - 1) * LANE,
          what === 'jornal' ? 0.85 : what === 'coracao' ? 0.95 : 0,
          -(row + 1) * STEP,
        );
        o.visible = false;
        this.track.add(o);
        this.things.push({ o, row, lane, what });
      }),
    );
    // Linha de chegada
    const end = new THREE.Group();
    for (const k of [-3, 3]) put(box(0.25, 4, 0.25, C.navy), k, 2, 0, end);
    put(box(6.4, 0.8, 0.2, C.gold), 0, 4, 0, end);
    this.track.add(put(bake(end), 0, 0, -(p.rows.length + 0.7) * STEP));
    s.scene.add(this.track);
    this.throwGeo = bake(paper());
    this.me = person({
      skin: '#9c6440',
      hair: '#1d1a1c',
      shirt: '#e0524a',
      pants: '#1f3a68',
      hat: '#f1bf3b',
    });
    this.me.rotation.y = Math.PI;
    const bag = new THREE.Group();
    put(box(0.5, 0.4, 0.24, '#b98a5e', 0.08), 0, 0, 0, bag);
    put(paper(), -0.08, 0.26, 0, bag).rotation.z = 0.2;
    put(paper(), 0.12, 0.24, 0, bag).rotation.z = -0.15;
    this.bag = bake(bag);
    this.bag.position.set(0, 0.28, -0.36);
    this.me.joints.body.add(this.bag);
    this.hero.add(this.me);
    this.hero.scale.setScalar(1.1);
    put(this.hero, 0, 0.05, FRONT, s.scene);
    s.onSize = () => {
      // Em pé, a câmera sobe e recua para as três faixas caberem.
      const k = Math.max(1, 0.6 / s.aspect);
      s.look([0, 5.6 * k, FRONT + 8 * k], [0, 1, -3.4]);
    };
    s.onSize();
    s.run((dt, now) => this.frame(dt, now));
  }
  act(a: arcade.CorridaAction) {
    const s = this.st;
    if (!this.shell().live || s.done) return;
    this.moves.push([s.tick, a]);
    corridaAct(s, a);
    play(a < 2 ? 'tecla' : 'pasta');
  }
  finish = () => {
    this.moves.push([this.st.tick, -1]);
    this.shell().finish(this.moves);
  };
  private pass(row: number, before: arcade.CorridaState) {
    const s = this.st;
    const t = this.things.find((x) => x.row === row && x.lane === before.lane);
    if (s.falls > before.falls) {
      this.shake = 1;
      play('erro');
      buzz(110);
    } else if (t?.what === 'coracao') {
      t.o.scale.setScalar(0.001);
      play(s.falls < before.falls ? 'certo' : 'feita');
    } else if (s.papers > before.papers) {
      if (t) t.o.scale.setScalar(0.001);
      play('feita');
    } else if (s.deliveries > before.deliveries) {
      const o = new THREE.Mesh(this.throwGeo.geometry, this.throwGeo.material);
      this.s.scene.add(o);
      this.thrown.push({
        o,
        from: this.hero.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        to: new THREE.Vector3((before.lane - 1) * LANE, 1.2, FRONT + 0.4),
        t: 0,
      });
      play('certo');
      buzz(25);
    }
  }
  private frame(dt: number, now: number) {
    const s = this.st;
    const { live, clock } = this.shell();
    const t = clock() / CORRIDA.tickMs;
    while (live && !s.done && s.tick < Math.floor(t)) {
      const old = { ...s };
      corridaTick(this.p, s);
      if (s.row !== old.row) {
        this.pass(old.row, old);
        this.tell({ ...s });
      }
    }
    if (s.done && !this.over) {
      this.over = true;
      play(s.falls >= CORRIDA.falls ? 'perdeu' : 'venceu');
      setTimeout(this.finish, 900);
    }
    // Entre dois passos, desliza: a tela pode ter mais quadros que o jogo.
    const len = this.p.rows.length * CORRIDA.gap;
    const v = (this.p.v0 + ((this.p.v1 - this.p.v0) * s.dist) / len) * (s.slow ? 0.5 : 1);
    const dist = (s.dist + (live && !s.done ? v * Math.min(1, t - s.tick) : 0)) * Z;
    this.track.position.z = FRONT + dist;
    this.chunks.forEach((c, i) => {
      const at = (dist % 80) - i * 40;
      c.position.z = FRONT + 8 + (at > 40 ? at - 80 : at);
    });
    for (const x of this.things) {
      const z = x.o.position.z + this.track.position.z;
      x.o.visible = z > -58 && z < 9;
      if (x.what === 'jornal' || x.what === 'coracao') x.o.rotation.y = now / 380;
    }
    const moving = live && !s.done;
    const h = this.hero;
    h.position.x = ease(h.position.x, (s.lane - 1) * LANE, dt, 48);
    h.rotation.z = ((s.lane - 1) * LANE - h.position.x) * -0.13;
    const j = s.jump / CORRIDA.air;
    const d = s.duck / CORRIDA.air;
    h.position.y = 0.05 + (j ? 4 * j * (1 - j) * 1.55 : 0);
    const low = d ? Math.min(1, Math.min(d, 1 - d) * 6 + 0.25) : 0;
    this.me.scale.y = ease(this.me.scale.y, 1 - low * 0.5, dt, 35);
    if (moving && !j) this.step += dt * (s.slow ? 0.008 : 0.0155);
    walk(this.me, j ? 1.2 : this.step, moving ? 1.25 : 0.1);
    this.me.joints.body.rotation.x = moving ? 0.16 + low * 0.5 : 0;
    this.shake = ease(this.shake, 0, dt, 220);
    this.me.rotation.x = -this.shake * 0.35;
    this.me.visible = !(s.slow && Math.floor(now / 90) % 2);
    for (const p of this.thrown) {
      p.t += dt;
      const k = Math.min(1, p.t / 260);
      p.o.position.lerpVectors(p.from, p.to, k);
      p.o.position.y += Math.sin(k * Math.PI) * 0.8;
      p.o.rotation.z = p.t / 60;
      if (k === 1) p.o.visible = false;
    }
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Corrida({ board }: GameProps<arcade.CorridaPublic>) {
  const [st, setSt] = useState(corridaStart());
  const [host, game] = useStage((el, sh) => new Run(el, board, sh, setSt));
  const boxes = board.rows.flat().filter((x) => x === 'correio').length;
  useEffect(() => {
    // O gesto vale assim que o dedo anda um pouco, sem esperar soltar.
    let from: { x: number; y: number } | null = null;
    const el = host.current!;
    const down = (e: PointerEvent) => (from = { x: e.clientX, y: e.clientY });
    const move = (e: PointerEvent) => {
      if (!from) return;
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
      from = null;
      game.current?.act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 0) : dy < 0 ? 2 : 3);
    };
    const key = (e: KeyboardEvent) => {
      const a = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key);
      if (a >= 0) game.current?.act(a as arcade.CorridaAction);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    window.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      window.removeEventListener('keydown', key);
    };
  }, [host, game]);
  return (
    <>
      <div className="arc-canvas" ref={host} />
      <Hud>
        <Chip icon={<Newspaper size={20} />}>{st.papers}</Chip>
        <Chip icon={<Mailbox size={20} />} note={`de ${boxes}`}>
          {st.deliveries}
        </Chip>
        <Gap />
        <Clock seconds={128} onEnd={() => game.current?.finish()} />
        <div className="arc-chip" role="img" aria-label={`${CORRIDA.falls - st.falls} chances`}>
          {Array.from({ length: CORRIDA.falls }, (_, i) => (
            <Heart
              key={i}
              size={19}
              fill={i < CORRIDA.falls - st.falls ? 'var(--danger)' : 'none'}
              color={i < CORRIDA.falls - st.falls ? 'var(--danger)' : 'var(--muted)'}
            />
          ))}
        </div>
      </Hud>
      <div className="co-road">
        <i style={{ width: `${(st.row / board.rows.length) * 100}%` }} />
      </div>
      <Tip>Deslize: lados trocam de faixa, cima pula, baixo abaixa</Tip>
    </>
  );
}
