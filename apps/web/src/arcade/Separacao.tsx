import { arcade } from '@nd/shared';
import { Flame, Recycle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, ball, box, C, cap, cyl, ease, mat, mesh, PARTY, put, Scene3D, Sparks, THREE } from './kit';
import { Chip, Clock, Gap, Hud, Pop, type PopNote } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const {
  SEPARACAO,
  SEPARACAO_BINS,
  SEPARACAO_COLORS,
  SEPARACAO_ITEMS,
  separacaoBin,
  separacaoFresh,
  separacaoOrder,
  separacaoTime,
} = arcade;
const glass = (c: string) => mat(c, { transparent: true, opacity: 0.86 });
const PAPER = '#f6f1e2';
const bottle = (g: THREE.Group, c: THREE.Material, h: number, r: number, neck: number) => {
  put(cyl(r, r, h, c), 0, h / 2, 0, g);
  put(cyl(neck, r, 0.26, c), 0, h + 0.13, 0, g);
  put(cyl(neck, neck, 0.2, c), 0, h + 0.35, 0, g);
};
/** Os quinze itens, na ordem das regras. */
const DRAW: ((g: THREE.Group) => void)[] = [
  (g) => {
    for (let i = 0; i < 3; i++)
      put(box(1.05, 0.09, 0.78, i % 2 ? '#e5dfcc' : PAPER, 0.02), 0, 0.06 + i * 0.1, 0, g);
    put(box(0.8, 0.02, 0.14, C.dark, 0.005), 0, 0.31, -0.24, g);
    for (const z of [0, 0.12, 0.24]) put(box(0.8, 0.02, 0.05, '#9aa0a8', 0.005), 0, 0.31, z, g);
  },
  (g) => {
    put(box(0.95, 0.7, 0.75, '#c08850'), 0, 0.35, 0, g);
    put(box(0.15, 0.71, 0.76, '#e8d3a4', 0.01), 0, 0.35, 0, g);
  },
  (g) => {
    bottle(g, glass('#8fd0ee'), 0.75, 0.25, 0.09);
    put(cyl(0.11, 0.11, 0.12, C.roofBlue), 0, 1.24, 0, g);
    put(cyl(0.26, 0.26, 0.26, C.roofBlue), 0, 0.42, 0, g);
  },
  (g) => {
    put(cyl(0.33, 0.24, 0.72, C.white), 0, 0.36, 0, g);
    put(cyl(0.35, 0.35, 0.05, C.white), 0, 0.72, 0, g);
    put(cyl(0.29, 0.29, 0.02, '#d9d4c7'), 0, 0.745, 0, g);
    for (const y of [0.22, 0.36, 0.5])
      put(cyl(0.24 + y * 0.125, 0.24 + y * 0.12, 0.03, '#d9d4c7'), 0, y, 0, g);
  },
  (g) => {
    bottle(g, glass('#4fae62'), 0.8, 0.28, 0.1);
    put(cyl(0.29, 0.29, 0.34, '#fbf3da'), 0, 0.4, 0, g);
  },
  (g) => {
    put(cyl(0.34, 0.34, 0.62, glass('#bfe6ee')), 0, 0.31, 0, g);
    put(cyl(0.3, 0.3, 0.36, glass('#c2385a')), 0, 0.2, 0, g);
    put(cyl(0.29, 0.29, 0.14, glass('#bfe6ee')), 0, 0.68, 0, g);
  },
  (g) => {
    put(cyl(0.29, 0.29, 0.78, C.red), 0, 0.42, 0, g);
    put(cyl(0.25, 0.29, 0.07, '#c9d1dc'), 0, 0.84, 0, g);
    put(cyl(0.29, 0.25, 0.07, '#c9d1dc'), 0, 0.03, 0, g);
    put(cyl(0.295, 0.295, 0.16, C.white), 0, 0.42, 0, g);
  },
  (g) => {
    put(cyl(0.38, 0.38, 0.55, '#c9d1dc'), 0, 0.28, 0, g);
    put(cyl(0.385, 0.385, 0.32, C.leafDark), 0, 0.28, 0, g);
    const lid = put(cyl(0.37, 0.37, 0.04, '#e5eaf0'), 0, 0.72, -0.28, g);
    lid.rotation.x = -1;
  },
  (g) => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const m = put(cap(0.13, 0.62, C.gold), Math.sin(a) * 0.32, 0.18, Math.cos(a) * 0.32, g);
      m.rotation.set(Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25);
      m.scale.z = 0.8;
    }
    put(cap(0.13, 0.3, C.gold), 0, 0.42, 0, g);
    put(cyl(0.05, 0.07, 0.14, C.wood), 0, 0.72, 0, g);
  },
  (g) => {
    put(cyl(0.15, 0.15, 0.62, '#f7ecc8'), 0, 0.36, 0, g);
    put(cyl(0.16, 0.34, 0.2, C.red), 0, 0.64, 0, g);
    put(cyl(0.34, 0.18, 0.2, C.red), 0, 0.1, 0, g);
    put(cyl(0.025, 0.025, 0.24, C.wood), 0, 0.84, 0, g);
    for (const x of [-0.05, 0.05]) put(ball(0.04, C.dark), x, 0.38, 0.14, g);
  },
  (g) => {
    put(box(0.76, 0.14, 1, C.purple), 0, 0.09, 0, g);
    put(box(0.7, 0.1, 0.96, PAPER), 0.05, 0.1, 0.01, g);
    put(box(0.44, 0.02, 0.24, PAPER, 0.005), 0.05, 0.165, -0.18, g);
    for (let i = 0; i < 6; i++) put(ball(0.045, '#c9d1dc'), -0.38, 0.14, -0.38 + i * 0.15, g);
  },
  (g) => {
    put(box(0.6, 0.8, 0.34, C.pink, 0.12), 0, 0.4, 0, g);
    put(box(0.42, 0.34, 0.35, C.white, 0.04), 0, 0.4, 0, g);
    put(cyl(0.13, 0.13, 0.2, C.white), 0, 0.88, 0, g);
  },
  (g) => {
    put(cyl(0.32, 0.23, 0.82, glass('#c8ecf2')), 0, 0.41, 0, g);
    put(cyl(0.25, 0.21, 0.1, glass('#8fcbd8')), 0, 0.06, 0, g);
  },
  (g) => {
    const t = new THREE.Group();
    put(cyl(0.52, 0.55, 0.07, '#c9d1dc', 30), 0, 0, 0, t);
    put(cyl(0.3, 0.5, 0.1, '#e5eaf0', 30), 0, 0.08, 0, t);
    put(cyl(0.1, 0.07, 0.14, C.dark), 0, 0.2, 0, t);
    t.rotation.x = 0.5;
    put(t, 0, 0.34, 0, g);
  },
  (g) => {
    const half = (x: number, r: number) => {
      const m = mesh(
        new THREE.SphereGeometry(0.34, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mat('#f6e3cc', { side: THREE.DoubleSide }),
      );
      put(m, x, 0.3, 0, g).rotation.set(Math.PI * 0.92, 0, r);
    };
    half(-0.3, 0.5);
    half(0.36, -0.6);
    put(ball(0.05, '#f6e3cc'), 0.02, 0.05, 0.4, g);
  },
];

const FRONT = 2.9;
/** Esteira que vem do fundo; o item da frente espera a escolha. */
class Belt implements Stage {
  private s: Scene3D;
  private ribs: THREE.Object3D;
  private list: THREE.Object3D[];
  private ring: THREE.Mesh;
  private sparks: Sparks;
  private flying: { o: THREE.Object3D; bin: number; at: number; ok: boolean; t: number }[] = [];
  /** Item da frente e o momento em que ele chega. */
  now = 0;
  private due = 0;
  readonly moves: [number, number][] = [];
  constructor(
    host: HTMLElement,
    private p: arcade.SeparacaoPublic,
    private shell: () => Shell,
    private tell: (at: number, lost: boolean) => void,
    private bar: () => HTMLElement | null,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#b9d6cf', '#e8efe0'], shadow: 8, amb: 1.7 }));
    s.light([-4, 11, 7], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.72, 1],
        [
          [-1.75, 0, 3.6],
          [1.75, 0, 3.6],
          [-1.5, 1.6, -4.4],
          [1.5, 1.6, -4.4],
        ],
        74,
        188,
        40,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(40, 0.3, 40, '#9aa79c'), 0, -0.2, 0, g);
    put(box(40, 12, 0.3, '#dce7da'), 0, 4, -8, g);
    put(box(40, 1.3, 0.34, '#2f8a5a'), 0, 0.4, -7.95, g);
    for (const x of [-3.2, 0, 3.2]) put(box(2.1, 1.5, 0.3, C.glass), x, 4.4, -7.9, g);
    put(box(2.5, 0.5, 13, '#5d6878', 0.1), 0, 0.5, -2.6, g);
    put(box(2.1, 0.06, 13, '#2c3442', 0.02), 0, 0.77, -2.6, g);
    for (const x of [-1.18, 1.18]) put(box(0.16, 0.34, 13, C.gold, 0.05), x, 0.78, -2.6, g);
    // O caçamba do aterro, no fim da esteira.
    put(box(2.7, 0.9, 0.9, '#4a5466', 0.08), 0, 0.2, 4.5, g);
    put(box(2.4, 0.1, 0.7, '#20242e'), 0, 0.64, 4.5, g);
    // Fardos prontos, dos lados.
    SEPARACAO_COLORS.forEach((c, i) => {
      for (const k of [-1, 1]) {
        const [x, z] = [k * (2.6 + (i % 2) * 1.1), -5.6 + i * 1.3];
        put(box(1, 0.9, 1, c, 0.06), x, 0.42, z, g);
        for (const y of [0.2, 0.62]) put(box(1.03, 0.06, 1.03, '#e8e2d4', 0.01), x, y, z, g);
      }
    });
    s.scene.add(bake(g));
    const r = new THREE.Group();
    for (let i = 0; i < 27; i++) put(box(2.1, 0.02, 0.07, '#4a5466', 0.005), 0, 0.805, -9 + i * 0.5, r);
    this.ribs = bake(r);
    s.scene.add(this.ribs);
    this.ring = put(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.86, 0.05, 8, 40).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#f1bf3b' }),
      ),
      0,
      0.84,
      FRONT,
      s.scene,
    );
    this.ring.castShadow = false;
    this.list = p.items.map((k, i) => {
      const o = new THREE.Group();
      DRAW[k]!(o);
      put(o, 0, 0.81, -20, s.scene).rotation.y = ((i * 37) % 60) / 100 - 0.3;
      o.scale.setScalar(1.12);
      o.visible = false;
      return o;
    });
    this.sparks = new Sparks(s.scene, 0.12);
    s.run((dt) => this.frame(dt));
  }
  private frame(dt: number) {
    this.sparks.step(dt);
    const { live, clock } = this.shell();
    const ms = clock();
    if (live && ms - this.due >= separacaoTime(this.p, this.now) * 10) this.sort(-1);
    const most = separacaoTime(this.p, this.now) * 10;
    const el = this.bar();
    if (el) el.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - (ms - this.due) / most))})`;
    let moved = 0;
    for (let i = this.now; i < Math.min(this.now + 6, this.list.length); i++) {
      const o = this.list[i]!;
      const want = FRONT - (i - this.now) * 1.75;
      if (!o.visible) {
        o.visible = true;
        o.position.z = Math.min(want, -7);
      }
      const z = ease(o.position.z, want, dt, 110);
      if (i === this.now) moved = z - o.position.z;
      o.position.z = z;
    }
    this.ribs.position.z = (this.ribs.position.z + moved) % 0.5;
    for (const f of this.flying) {
      f.t += dt / 420;
      const k = Math.min(1, f.t);
      const x = f.bin < 0 ? 0 : (f.at - 2) * 0.86;
      f.o.position.set(
        x * k,
        0.81 + Math.sin(k * Math.PI) * (f.bin < 0 ? 0.3 : 1.5) - k * 0.8,
        FRONT + k * 1.9,
      );
      f.o.rotation.x += dt / 160;
      f.o.scale.setScalar(1.12 * (1 - k * 0.45));
      if (k === 1) {
        f.o.visible = false;
        if (f.ok)
          this.sparks.burst([x, 0.7, FRONT + 1.7], [SEPARACAO_COLORS[f.bin]!, ...PARTY.slice(3)], 14, 3.2);
      }
    }
    this.flying = this.flying.filter((f) => f.t < 1);
  }
  /** Quem demora na primeira vez de um objeto ganha a dica da lixeira. */
  slow(): boolean {
    const wait = this.shell().clock() - this.due;
    return !!this.p.teach && separacaoFresh(this.p, this.now) && wait > 2600;
  }
  /** Manda o item da frente para uma lixeira; -1: ninguém separou. */
  sort(bin: number): boolean | null {
    const ms = this.shell().clock();
    const wait = Math.floor((ms - this.due) / 10);
    if (wait < 0) return null;
    const most = separacaoTime(this.p, this.now);
    this.moves.push([bin < 0 ? most : Math.min(wait, most), bin]);
    this.due += (this.moves.at(-1)![0] + SEPARACAO.gap) * 10;
    const ok = bin === separacaoBin(this.p.items[this.now]!);
    const at = separacaoOrder(this.p, this.now).indexOf(bin);
    this.flying.push({ o: this.list[this.now]!, bin, at, ok, t: 0 });
    this.now++;
    this.tell(this.now, bin < 0);
    return ok;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Separacao({ board }: GameProps<arcade.SeparacaoPublic>) {
  const shell = useShell();
  const [at, setAt] = useState(0);
  const [hits, setHits] = useState(0);
  const [run, setRun] = useState(0);
  const [help, setHelp] = useState(false);
  const [pop, setPop] = useState<PopNote | null>(null);
  const [note, setNote] = useState<{ text: string; bin: number; ok: boolean } | null>(null);
  const bar = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = (text: string, bin: number, ok: boolean) => {
    setNote({ text, bin, ok });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), ok ? 350 : 1000);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const t = setInterval(() => setHelp(!!belt.current?.slow()), 200);
    return () => clearInterval(t);
  });
  const where = (i: number) => {
    const k = SEPARACAO_ITEMS[board.items[i]!]!;
    return `${k[0]}: ${SEPARACAO_BINS[k[1]]}`;
  };
  const lost = useRef((i: number) => say(where(i), separacaoBin(board.items[i]!), false));
  const [host, belt] = useStage(
    (el, sh) =>
      new Belt(
        el,
        board,
        sh,
        (n, missed) => {
          setAt(n);
          setHelp(false);
          if (!missed) return;
          setRun(0);
          miss();
          lost.current(n - 1);
        },
        () => bar.current,
      ),
  );
  const pick = (bin: number) => {
    const b = belt.current;
    if (!shell.live || !b) return;
    const i = b.now;
    const ok = b.sort(bin);
    if (ok === null) return;
    if (ok) hit();
    else miss();
    if (ok) {
      setHits((n) => n + 1);
      setRun(run + 1);
      if ((run + 1) % 5 === 0) {
        setPop({ id: i, text: `${run + 1} seguidos!`, tone: 'gold' });
        play('pista');
      }
      say('', bin, true);
    } else {
      buzz(60);
      setRun(0);
      say(where(i), separacaoBin(board.items[i]!), false);
    }
  };
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={SEPARACAO.time / 100} always onEnd={() => shell.finish(belt.current?.moves ?? [])} />
        <Gap />
        {run > 1 ? <Chip icon={<Flame size={20} />}>{run}</Chip> : null}
        <Chip icon={<Recycle size={20} />} note={`de ${board.goal}`}>
          {hits}
        </Chip>
      </Hud>
      <Pop note={pop} top="34cqh" />
      <div className="se-foot">
        <div className={`se-name ${note && !note.ok ? 'bad' : ''}`}>
          <b role="status">{note && !note.ok ? note.text : SEPARACAO_ITEMS[board.items[at]!]![0]}</b>
          {separacaoFresh(board, at) && !(note && !note.ok) ? (
            <small>{help ? 'Olhe a lixeira que pisca' : 'Objeto novo: pense com calma'}</small>
          ) : null}
          <span>
            <i ref={bar} />
          </span>
        </div>
        {/* A chave refaz a entrada quando as lixeiras trocam de lugar. */}
        <div
          className={`se-bins ${board.orders && at >= SEPARACAO.turn ? 'swap' : ''}`}
          key={board.orders ? Math.floor(at / SEPARACAO.turn) : 0}
        >
          {separacaoOrder(board, at).map((i) => (
            <button
              key={i}
              className={`se-bin b${i} ${note?.bin === i ? (note.ok ? 'ok' : 'here') : ''} ${help && separacaoBin(board.items[at]!) === i ? 'hint' : ''}`}
              style={{ '--c': SEPARACAO_COLORS[i] } as React.CSSProperties}
              {...tap(() => pick(i))}
            >
              <i />
              {SEPARACAO_BINS[i]}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
