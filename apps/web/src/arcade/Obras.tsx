import { arcade } from '@nd/shared';
import { Building2, Check, Trophy } from 'lucide-react';
import { useState } from 'react';
import { hit, miss as wrong } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, cyl, ease, flat, lerp, PARTY, put, Scene3D, Sparks, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud, Pop, Tip } from './Shell';
import { PRAISE_TOP, praiseCut, usePraise, type Praise } from './praise';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { OBRAS, obrasDrop, obrasHook, obrasPerfect, obrasStart } = arcade;
const U = 3.1 / OBRAS.width;
const H = 1.09;
const DEEP = 2.7;
const PAINT = [C.wallYellow, C.wallPink, C.wallBlue, C.wallGreen];

function floor(w: number, color: string) {
  const g = new THREE.Group();
  put(box(w, 0.95, DEEP, color, 0.05), 0, 0.5, 0, g);
  put(box(w + 0.14, 0.14, DEEP + 0.14, C.white, 0.04), 0, 1.02, 0, g);
  const n = Math.max(1, Math.round(w / 0.75));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (w / n) - w / 2;
    const k = Math.min(1, (w / n) * 1.7);
    put(box(0.4 * k, 0.5, 0.08, C.white, 0.02), x, 0.52, DEEP / 2, g);
    put(box(0.31 * k, 0.41, 0.1, C.glassDark, 0.01), x, 0.52, DEEP / 2 + 0.01, g);
  }
  for (let i = 0; i < 4; i++) {
    const z = (i + 0.5) * (DEEP / 4) - DEEP / 2;
    put(box(0.08, 0.5, 0.4, C.white, 0.02), w / 2, 0.52, z, g);
    put(box(0.1, 0.41, 0.31, C.glassDark, 0.01), w / 2 + 0.01, 0.52, z, g);
  }
  return bake(g);
}

class Tower implements Stage {
  private s: Scene3D;
  private st: arcade.ObrasState;
  moves: number[] = [];
  /** Quando o andar atual apareceu no gancho, no relógio do jogo. */
  private from = 0;
  private hook: THREE.Mesh;
  private crane = new THREE.Group();
  private guide: THREE.Mesh;
  private drop: {
    m: THREE.Mesh;
    y: number;
    t: number;
    miss: boolean;
    x: number;
    how: Praise;
    late: boolean;
  } | null = null;
  private bits: { m: THREE.Mesh; vx: number; vy: number; r: number }[] = [];
  private y = 0;
  private wide = 1;
  private bump = 0;
  private sparks: Sparks;
  /** Anéis de luz que abrem no andar encaixado. */
  private waves: { m: THREE.Mesh; t: number }[] = [];
  constructor(
    host: HTMLElement,
    private p: arcade.ObrasPublic,
    private shell: () => Shell,
    private tell: (s: arcade.ObrasState, how: Praise | null, late: boolean) => void,
  ) {
    this.st = obrasStart(p);
    const s = (this.s = new Scene3D(host, {
      sky: ['#5fb2e6', '#dff0f2'],
      shadow: 9,
      fog: [45, 190],
      horizon: 0.3,
    }));
    s.cam.fov = 46;
    const g = new THREE.Group();
    put(box(900, 0.2, 900, C.grass), 0, -0.1, 0, g);
    put(box(60, 0.06, 1.6, C.asphalt, 0.01), 0, 0.02, 3.4, g);
    put(box(60, 0.06, 1.6, C.asphalt, 0.01), 0, 0.02, -5.2, g);
    put(box(4.3, 0.24, 4.3, C.stoneDark), 0, 0.1, 0, g);
    s.scene.add(bake(g));
    s.scene.add(
      town(
        (
          [
            ['casa', -5, 1],
            ['sobrado', -3.6, 1],
            ['arvore', -2.6, 1.4],
            ['loja', 4.6, 0.4],
            ['arvore', 3, 1.8],
            ['escritorio', -5.4, -2.6],
            ['mercado', 5.4, -2.6],
            ['residencial', -7.5, -8],
            ['escola', 0, -9],
            ['museu', 5.5, -9],
            ['parque', -8, 6],
            ['casa', 6.5, 5.4],
            ['pinheiro', 7.8, 0.6],
            ['residencial', -13, -12],
            ['escritorio', 12, -13],
            ['casa', -11, -3],
            ['casa', 11, -4],
            ['arvore', -6, 5],
          ] as [string, number, number][]
        ).map(([kind, x, z]) => ({ kind, x, z, s: 1.15 })),
      ),
    );
    const rig = new THREE.Group();
    put(box(0.5, 0.42, 0.42, C.gold, 0.08), 0, 3.45, 0, rig);
    put(cyl(0.03, 0.03, 14, C.dark), 0, 10.5, 0, rig);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const [a, b] = [new THREE.Vector3(x * 0.8, 1.08, z * 1.15), new THREE.Vector3(0, 3.3, 0)];
        const c = put(
          cyl(0.028, 0.028, a.distanceTo(b), C.dark, 6),
          ...a.clone().lerp(b, 0.5).toArray(),
          rig,
        );
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
      }
    this.crane.add(bake(rig));
    s.scene.add(this.crane);
    this.guide = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, DEEP), flat('#fff', 0.4));
    s.scene.add(this.guide);
    this.sparks = new Sparks(s.scene, 0.15, 160);
    this.hook = this.lift();
    s.onSize = () => this.aim(0);
    this.y = 1.2;
    this.aim(0);
    s.run((dt) => this.frame(dt));
  }
  private top = () => 0.22 + this.st.floors * H;
  private lift() {
    const m = floor(this.st.w * U, PAINT[this.st.floors % 4]!);
    this.s.scene.add(m);
    return m;
  }
  /** Passos desde que o andar apareceu. */
  private tick = () => Math.max(1, Math.round((this.shell().clock() - this.from) / OBRAS.tickMs));

  tap() {
    if (!this.shell().live || this.drop || this.st.over) return;
    const now = this.shell().clock();
    if (now < this.from + 60) return;
    const tick = this.tick();
    const old = this.st;
    const x = obrasHook(this.p, old.floors, tick);
    const y = this.top();
    this.moves.push(tick);
    const st = (this.st = obrasDrop(this.p, old, tick));
    const miss = st.floors === old.floors;
    const how = praiseCut(st.cut, obrasPerfect(this.p, old.floors), old.w);
    // Passou do meio para o lado em que ia: era para soltar antes.
    const late = (x - old.x) * (x - obrasHook(this.p, old.floors, tick - 1)) > 0;
    this.from = now + OBRAS.settle * OBRAS.tickMs;
    this.drop = { m: this.hook, y, t: 0, miss, x: x * U, how, late };
    play('tecla');
  }
  /** O andar encostou: corta a sobra, comemora ou deixa cair. */
  private land() {
    const { m, y, miss, x, how, late } = this.drop!;
    const st = this.st;
    const scene = this.s.scene;
    const color = PAINT[(st.floors + (miss ? 0 : 3)) % 4]!;
    if (miss) {
      this.bits.push({ m, vx: x > 0 ? 1.6 : -1.6, vy: 0, r: x > 0 ? -1.8 : 1.8 });
      wrong();
      buzz(120);
      this.tell(st, null, late);
      setTimeout(() => this.shell().finish(this.moves), 1100);
      return;
    }
    const perfect = !st.cut;
    if (!perfect || st.streak % OBRAS.streak === 0) {
      scene.remove(m);
      m.geometry.dispose();
      const n = floor(st.w * U, color);
      n.position.set(st.x * U, y, 0);
      scene.add(n);
      if (!perfect) {
        const w = Math.abs(st.cut) * U;
        const b = floor(Math.max(0.08, w), color);
        const side = Math.sign(st.cut);
        b.position.set(st.x * U + side * ((st.w * U) / 2 + w / 2), y, 0);
        scene.add(b);
        this.bits.push({ m: b, vx: side * 1.3, vy: 0.4, r: -side * 2.4 });
      }
    } else m.position.set(st.x * U, y, 0);
    play('pasta');
    hit(how);
    buzz(perfect ? 25 : 12);
    this.bump = 1;
    this.cheer(st, y, perfect);
    this.tell(st, how, late);
    if (st.over) setTimeout(() => this.shell().finish(this.moves), 900);
    else this.hook = this.lift();
  }
  /** Festa do andar: maior a cada perfeito seguido, e a maior de todas na nota cheia. */
  private cheer(st: arcade.ObrasState, y: number, perfect: boolean) {
    const [x, w] = [st.x * U, st.w * U];
    const front = DEEP / 2 + 0.1;
    if (st.floors === OBRAS.target)
      for (const k of [-1, 0, 1]) this.sparks.burst([x + k * 1.4, y + 1.4, front], PARTY, 50, 8);
    else if (perfect) {
      const n = 10 + Math.min(4, st.streak) * 5;
      for (const k of [-1, 1]) this.sparks.burst([x + (k * w) / 2, y + 0.4, front], PARTY, n, 5);
    } else this.sparks.burst([x, y + 0.1, front], ['#d9cdb8', '#c4b69c'], 8, 2);
    if (!perfect) return;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.2, 0.1, DEEP + 0.2),
      flat(st.streak >= 3 ? '#f1bf3b' : '#ffffff', 0.85),
    );
    m.position.set(x, y + 0.05, 0);
    this.s.scene.add(m);
    this.waves.push({ m, t: 0 });
  }
  private frame(dt: number) {
    this.sparks.step(dt);
    this.waves = this.waves.filter((w) => {
      w.t += dt / 480;
      w.m.scale.set(1 + w.t * 0.45, 1, 1 + w.t * 0.45);
      (w.m.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - w.t);
      if (w.t < 1) return true;
      this.s.scene.remove(w.m);
      w.m.geometry.dispose();
      return false;
    });
    const live = this.shell().live;
    if (this.drop && (live || this.st.over)) {
      const d = this.drop;
      d.t += dt;
      const k = Math.min(1, d.t / 230);
      d.m.position.set(d.x, lerp(d.y + 2.15, d.y, k * k), 0);
      d.m.rotation.z = 0;
      if (k === 1) {
        this.land();
        this.drop = null;
      }
    }
    const st = this.st;
    const y = this.top();
    if (!this.drop && !st.over) {
      const x = obrasHook(this.p, st.floors, this.tick()) * U;
      this.hook.position.set(x, y + 2.15, 0);
      this.crane.position.set(x, y + 2.15, 0);
      this.crane.scale.x = Math.max(0.3, st.w / OBRAS.width);
      this.guide.visible = true;
      this.guide.scale.x = st.w * U;
      this.guide.position.set(x, y + 0.02, 0);
    } else {
      this.guide.visible = false;
      this.crane.position.y += dt * 0.004;
    }
    for (const b of this.bits) {
      b.vy -= dt * 0.016;
      b.m.position.x += (b.vx * dt) / 1000;
      b.m.position.y += (b.vy * dt) / 1000;
      b.m.rotation.z += (b.r * dt) / 1000;
      if (b.m.position.y < -4) b.m.visible = false;
    }
    this.aim(dt);
  }
  private aim(dt: number) {
    this.y = ease(this.y, this.top(), dt, 260);
    this.bump = ease(this.bump, 0, dt, 90);
    // Em pé, a câmera se afasta para o vão inteiro do gancho caber.
    this.wide = Math.max(1, 0.62 / this.s.aspect);
    const k = 1.02 * this.wide;
    const y = this.y;
    this.s.look([8.4 * k, y + 4.6 * k + this.bump * 0.12, 17.6 * k], [0, y + 0.9 * k, 0]);
    this.s.light([-9, y + 14, 12], [0, y - 3, 0]);
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Obras({ board }: GameProps<arcade.ObrasPublic>) {
  const shell = useShell();
  const [st, setSt] = useState(() => obrasStart(board));
  const [praise, say] = usePraise();
  const [shout, setShout] = useState<{
    id: number;
    text: string;
    note?: string;
    hot?: boolean;
  } | null>(null);
  const [host, game] = useStage(
    (el, sh) =>
      new Tower(el, board, sh, (s, how, late) => {
        setSt(s);
        if (s.floors === OBRAS.target) {
          setShout({ id: s.floors, text: 'Prédio pronto!', note: 'Continue subindo se quiser', hot: true });
          play('venceu');
          return;
        }
        if (!how) return;
        if (how !== 'perfeito') {
          setShout(null);
          say(how, late ? 'Solte um pouco antes' : 'Solte um pouco depois');
          return;
        }
        say(null);
        const left = OBRAS.streak - (s.streak % OBRAS.streak);
        setShout({
          id: s.floors,
          text: s.streak > 1 ? `Perfeito! x${s.streak}` : 'Perfeito!',
          hot: s.streak >= OBRAS.streak,
          note:
            left === OBRAS.streak
              ? 'A largura voltou um pouco'
              : left === 1
                ? 'Mais um seguido devolve largura'
                : undefined,
        });
      }),
  );
  const full = st.floors >= OBRAS.target;
  return (
    <>
      <div className="arc-canvas" ref={host} onPointerDown={() => game.current?.tap()} />
      <Hud>
        <Clock seconds={175} onEnd={() => shell.finish(game.current?.moves ?? [])} />
        <Gap />
        <Chip icon={<Building2 size={20} />} note={`de ${OBRAS.target}`}>
          {st.floors}
        </Chip>
        <Chip icon={<Trophy size={20} />} note={st.perfects === 1 ? 'perfeito' : 'perfeitos'}>
          {st.perfects}
        </Chip>
      </Hud>
      <Pop note={praise} top={PRAISE_TOP} />
      {shout ? (
        <div className={`arc-shout ${shout.hot ? 'hot' : ''}`} key={shout.id}>
          {shout.text}
          {shout.note ? <small>{shout.note}</small> : null}
        </div>
      ) : null}
      {full && !st.over ? (
        <button className="arc-end" {...tap(() => shell.live && shell.finish(game.current?.moves ?? []))}>
          <Check size={20} /> Nota cheia: entregar a obra
        </button>
      ) : (
        <Tip>Toque para soltar o andar</Tip>
      )}
    </>
  );
}
