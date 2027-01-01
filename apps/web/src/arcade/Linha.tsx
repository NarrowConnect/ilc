import { arcade } from '@nd/shared';
import { Check, X } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import {
  bake,
  ball,
  box,
  C,
  cyl,
  ease,
  flat,
  person,
  put,
  Scene3D,
  sprites,
  THREE,
  type Person,
} from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { LINHA, LINHA_FLAWS, linhaAt } = arcade;
/** Peça da linha: 0 boa, 1 dente quebrado, 2 ferrugem, 3 sem furo, 4 amassada. */
function gear(flaw: number) {
  const g = new THREE.Group();
  const c = flaw === 2 ? '#a9562c' : '#d5deea';
  put(cyl(0.44, 0.44, 0.2, c, 32), 0, 0, 0, g);
  for (let i = 0; i < 10; i++) {
    if (flaw === 1 && (i === 1 || i === 2 || i === 3)) continue;
    const a = (i / 10) * Math.PI * 2;
    put(box(0.2, 0.2, 0.24, c, 0.03), Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5, g).rotation.y = a;
  }
  if (flaw === 2)
    for (const [x, z, r] of [
      [0.27, 0.2, 0.12],
      [-0.3, 0.1, 0.1],
      [0.02, -0.33, 0.11],
    ] as const)
      put(cyl(r, r, 0.215, '#6e3318', 12), x, 0, z, g);
  if (flaw !== 3) {
    put(cyl(0.27, 0.27, 0.22, flaw === 2 ? '#7d4326' : '#8390a6', 28), 0, 0, 0, g);
    put(cyl(0.15, 0.15, 0.23, '#1b2230', 22), 0, 0, 0, g);
  }
  const m = bake(g);
  // Amassada: achatada de um lado, com os dentes tortos.
  if (flaw === 4) m.geometry.scale(0.62, 1, 1.08);
  return m;
}
const Z = (at: number) => at - 6.4;

/** A esteira vista de cima, com a conferência no fundo e os cestos dos lados. */
class Belt implements Stage {
  private s: Scene3D;
  private items: { m: THREE.Mesh; out: number; side: number; t: number; gone: boolean; k: number }[];
  private ribs: THREE.Group;
  private lamp: THREE.Mesh;
  private folk: Person;
  private flash = 0;
  constructor(
    host: HTMLElement,
    private p: arcade.LinhaPublic,
    private shell: () => Shell,
    private miss: () => void,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#c7d2dc', '#8f9fae'], shadow: 9 }));
    s.light([-5, 12, 6], [0, 0, 0]);
    s.onSize = () =>
      s.fit(
        [0, 1, 0.62],
        [
          [-2.35, 0, -5.2],
          [2.35, 0, -5.2],
          [-1.9, 0, 5.4],
          [1.9, 0, 5.4],
        ],
        118,
        18,
        40,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(60, 0.2, 60, '#a9b5c0'), 0, -1.2, 0, g);
    for (const x of [-3.1, 3.1]) put(box(0.12, 0.02, 50, C.gold, 0.005), x, -1.08, 0, g);
    put(box(2.2, 0.34, 22, '#39434f', 0.05), 0, -0.2, 0, g);
    for (const k of [-1, 1]) {
      put(box(0.16, 0.46, 22, C.roofBlue, 0.05), k * 1.15, -0.15, 0, g);
      for (const z of [-8, -5, -2, 1, 4, 7]) put(box(0.18, 1, 0.18, '#2c3442'), k * 1.05, -0.75, z, g);
      put(box(0.4, 2.1, 1.1, C.roofTeal, 0.08), k * 1.5, 0, -5.4, g);
      for (const e of [-1, 1]) {
        put(box(0.08, 0.8, 3.4, C.red, 0.03), k * 2.05 + e * 0.6, -0.7, 1.4, g);
        put(box(1.28, 0.8, 0.08, C.red, 0.03), k * 2.05, -0.7, 1.4 + e * 1.7, g);
      }
      put(box(1.2, 0.06, 3.4, '#2c3442'), k * 2.05, -1.05, 1.4, g);
    }
    put(box(3.5, 0.6, 1.2, C.roofTeal, 0.1), 0, 1.25, -5.4, g);
    put(box(1.7, 0.36, 0.06, '#1b2a33', 0.04), 0, 1.25, -4.78, g);
    s.scene.add(bake(g));
    this.lamp = put(ball(0.13, flat('#58d08a')), 0, 1.25, -4.74, s.scene);
    this.folk = put(
      person({ skin: '#c98d62', hair: '#3a261c', shirt: C.orange, pants: C.navy, hat: C.gold }),
      -2.05,
      -1.1,
      -2.4,
      s.scene,
    );
    this.folk.rotation.y = 1.2;
    this.ribs = new THREE.Group();
    const r = new THREE.Group();
    for (let i = 0; i < 40; i++) put(box(2, 0.02, 0.07, '#4b5766', 0.005), 0, -0.02, 9 - i * 0.5, r);
    this.ribs.add(bake(r));
    s.scene.add(this.ribs);
    const kinds = [0, 1, 2, 3, 4].map(gear);
    this.items = p.pieces.map((q) => {
      const m = put(kinds[q.flaw]!.clone(), q.x / 100, 0.11, -20, s.scene);
      m.rotation.y = (q.r / 180) * Math.PI;
      m.visible = false;
      return { m, out: 0, side: 1, t: 0, gone: false, k: 1 };
    });
    s.run((dt) => {
      const { live, clock } = this.shell();
      const ms = clock();
      this.flash -= dt;
      (this.lamp.material as THREE.MeshBasicMaterial).color.set(this.flash > 0 ? '#ff6a5e' : '#58d08a');
      this.ribs.position.z = arcade.linhaDist(this.p, ms) % 0.5;
      for (const arm of this.folk.joints.arms) arm.rotation.x = -0.9 + Math.sin(ms / 240) * 0.15;
      this.items.forEach((o, i) => {
        const at = linhaAt(this.p, i, ms);
        if (o.out) {
          o.t += dt;
          const k = Math.min(1, o.t / 380);
          o.m.position.x = this.p.pieces[i]!.x / 100 + (o.side * 2.05 - this.p.pieces[i]!.x / 100) * k;
          o.m.position.y = 0.11 + Math.sin(k * Math.PI) * 0.9 - k * 0.95;
          o.m.position.z = ease(o.m.position.z, Math.max(0, Math.min(2.7, o.out)), dt, 160);
          if (k < 1) o.m.rotation.x += dt / 130;
          else if (o.t > 2600) o.m.visible = false;
          return;
        }
        o.m.visible = at > 0 && at < LINHA.length + 1.5;
        o.m.position.z = Z(at);
        if (live && !o.gone && at >= LINHA.length) {
          o.gone = true;
          if (this.p.pieces[i]!.flaw) {
            this.flash = 500;
            this.miss();
          }
        }
      });
    });
  }
  /** Peça sob o dedo: a mais perto, com folga, porque ela anda. */
  pick(e: { clientX: number; clientY: number }) {
    const q = this.s.touch(e, [0, 1, 0], 0.1);
    if (!q) return -1;
    let best = -1;
    let near = 0.95;
    this.items.forEach((o, i) => {
      if (o.out || o.gone || !o.m.visible) return;
      const d = Math.abs(q.z - o.m.position.z) + Math.abs(q.x - o.m.position.x) * 0.3;
      if (d < near) [best, near] = [i, d];
    });
    return best;
  }
  toss(i: number, side: number) {
    const o = this.items[i]!;
    if (o.out || o.gone) return false;
    o.out = o.m.position.z || 0.01;
    o.side = side;
    return true;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Linha({ board, level }: GameProps<arcade.LinhaPublic>) {
  const shell = useShell();
  const [caught, setCaught] = useState(0);
  const [lost, setLost] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useRef((t: string) => {
    setNote(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), 1000);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  const [host, belt] = useStage(
    (el, sh) =>
      new Belt(el, board, sh, () => {
        miss();
        setLost((n) => n + 1);
        say.current('Passou uma com defeito');
      }),
  );
  const flaws = [1, 2, 3, 4].slice(0, level);
  const [photos] = useState(() =>
    sprites(
      flaws.map((f) => {
        const g = new THREE.Group();
        put(gear(f), 0, 0, 0, g).rotation.x = Math.PI / 2 - 0.25;
        return g;
      }),
      112,
      0.7,
    ),
  );
  const moves = useRef<number[]>([]);
  const grip = useRef<{ i: number; x: number } | null>(null);
  const move = (e: PointerEvent) => {
    const g = grip.current;
    if (!g || !shell.live || Math.abs(e.clientX - g.x) < 20) return;
    grip.current = null;
    if (!belt.current?.toss(g.i, Math.sign(e.clientX - g.x))) return;
    moves.current.push(g.i);
    play('lanca');
    if (board.pieces[g.i]!.flaw) {
      setCaught((n) => n + 1);
      hit();
      buzz(15);
    } else {
      miss();
      buzz(70);
      say.current('Essa estava boa');
    }
  };
  return (
    <>
      <div
        className="ca-host"
        ref={host}
        onPointerDown={(e) => {
          const i = shell.live ? (belt.current?.pick(e) ?? -1) : -1;
          grip.current = i < 0 ? null : { i, x: e.clientX };
        }}
        onPointerMove={move}
        onPointerUp={() => (grip.current = null)}
        onPointerCancel={() => (grip.current = null)}
      />
      <Hud>
        <Clock seconds={LINHA.ms / 1000} always onEnd={() => shell.finish(moves.current)} />
        <Gap />
        {lost ? <Chip icon={<X size={20} />}>{lost}</Chip> : null}
        <Chip icon={<Check size={20} />} note="achadas">
          {caught}
        </Chip>
      </Hud>
      <div className={`fr-rule li-rule ${flaws.length > 3 ? 'many' : ''}`}>
        <span>Tire:</span>
        {flaws.map((f, i) => (
          <span key={f}>
            <img src={photos[i]} alt="" />
            {LINHA_FLAWS[f]}
          </span>
        ))}
      </div>
      {note ? (
        <div className="arc-tip" role="status">
          {note}
        </div>
      ) : null}
    </>
  );
}
