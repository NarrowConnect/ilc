import { arcade } from '@nd/shared';
import { Delete, FlaskConical } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, cyl, drawn, ease, flat, mesh, put, Scene3D, sign, sprites, THREE } from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { PRAISE, PRAISE_TOP, praiseOf, usePraise } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { MISTURA, MISTURA_NAMES, misturaCheck, misturaMarks, misturaTries } = arcade;
const COLORS = ['#e0524a', C.gold, '#4f7fc4', '#5dbb57', '#9a7ad6', C.orange];
/** Cada cor tem um símbolo: ninguém depende só da cor. */
const symbol = (n: number) =>
  drawn(64, 64, (x) => {
    x.fillStyle = '#fff';
    x.strokeStyle = 'rgba(20,28,40,.55)';
    x.lineWidth = 5;
    x.translate(32, 32);
    x.beginPath();
    const poly = (pts: number[][]) => pts.forEach(([a, b]) => x.lineTo(a!, b!));
    if (n === 0) x.arc(0, 0, 19, 0, 7);
    else if (n === 1)
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 10 : 25;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    else if (n === 2)
      poly([
        [-18, -18],
        [18, -18],
        [18, 18],
        [-18, 18],
      ]);
    else if (n === 3)
      poly([
        [0, -23],
        [23, 18],
        [-23, 18],
      ]);
    else if (n === 4)
      poly([
        [0, -25],
        [21, 0],
        [0, 25],
        [-21, 0],
      ]);
    else
      poly([
        [-8, -23],
        [8, -23],
        [8, -8],
        [23, -8],
        [23, 8],
        [8, 8],
        [8, 23],
        [-8, 23],
        [-8, 8],
        [-23, 8],
        [-23, -8],
        [-8, -8],
      ]);
    x.closePath();
    x.stroke();
    x.fill();
  });
const lathe = (pts: number[][]) =>
  new THREE.LatheGeometry(
    pts.map(([a, b]) => new THREE.Vector2(a, b)),
    22,
  );
function flaskKit() {
  const glassGeo = lathe([
    [0, 0],
    [0.3, 0],
    [0.34, 0.06],
    [0.33, 0.14],
    [0.13, 0.5],
    [0.12, 0.72],
    [0.16, 0.75],
    [0.16, 0.8],
  ]);
  const liquidGeo = lathe([
    [0, 0.01],
    [0.31, 0.01],
    [0.35, 0.07],
    [0.34, 0.15],
    [0.17, 0.46],
    [0, 0.46],
  ]);
  const face = new THREE.PlaneGeometry(0.34, 0.34);
  const glass = new THREE.MeshLambertMaterial({ color: '#dff1f7', transparent: true, opacity: 0.32 });
  const signs = COLORS.map((_, i) => symbol(i));
  return (n: number | null) => {
    const g = new THREE.Group();
    put(mesh(glassGeo, glass), 0, 0, 0, g).castShadow = false;
    if (n === null) return g;
    put(mesh(liquidGeo, COLORS[n]!), 0, 0, 0, g);
    put(cyl(0.12, 0.1, 0.13, '#b98a5e', 12), 0, 0.82, 0, g);
    put(mesh(face, signs[n]!), 0, 0.2, 0.36, g).castShadow = false;
    return g;
  };
}
const ROW = (r: number) => 6.9 - r;
const COL = (c: number) => -1.62 + c * 1.08;
const MARK = ['#4b566a', '#ffd45e', '#58d08a'];
const SIGN = ['✕', '↔', '✓'];

/** Estante com os oito testes e o quadro da fórmula. */
class Lab implements Stage {
  private s: Scene3D;
  private make = flaskKit();
  private cells: { at: THREE.Group; n: number | null }[][] = [];
  private hidden: THREE.Mesh[] = [];
  private ring: THREE.Mesh;
  private pop: { o: THREE.Object3D; k: number }[] = [];
  constructor(
    host: HTMLElement,
    /** Uma prateleira por teste. */
    rows: number,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#dfeef0', '#9fc0c6'], shadow: 7 }));
    s.light([-4, 11, 12], [0, 4, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.04, 1],
        [
          [-2.5, -0.3, 0.5],
          [2.5, 8.95, 0],
        ],
        64,
        158,
        30,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(40, 40, 0.3, '#b7d0d4'), 0, 4, -1.1, g);
    put(box(4.6, 1, 0.6, C.navy, 0.1), 0, 8.4, -0.3, g);
    for (let r = 0; r < rows; r++) put(box(5, 0.1, 0.9, '#a8764c', 0.03), 0, ROW(r) - 0.06, 0, g);
    for (const x of [-2.5, 2.5]) put(box(0.12, 8, 0.95, '#8a5f3d', 0.03), x, 3.75, -0.05, g);
    s.scene.add(bake(g));
    for (let i = 0; i < MISTURA.slots; i++) {
      const q = put(sign('?', 0.62, 0.72, { size: 210 }), COL(i), 8.4, 0.02, s.scene);
      q.castShadow = false;
      this.hidden.push(q);
    }
    for (let r = 0; r < rows; r++)
      this.cells.push(
        Array.from({ length: MISTURA.slots }, (_, c) => {
          const at = put(new THREE.Group(), COL(c), ROW(r), 0, s.scene);
          at.add(this.make(null));
          return { at, n: null };
        }),
      );
    this.ring = put(mesh(new THREE.TorusGeometry(0.42, 0.045, 10, 40), flat(C.gold)), 0, 0, 0.4, s.scene);
    this.ring.castShadow = false;
    s.run((dt, now) => {
      this.ring.scale.setScalar(1 + Math.sin(now / 260) * 0.05);
      this.pop = this.pop.filter((p) => {
        p.k = ease(p.k, 1, dt, 70);
        p.o.scale.setScalar(p.k);
        return p.k < 0.995;
      });
    });
  }
  /** Mostra a mistura da linha `r`, com o anel no próximo lugar vazio. */
  row(r: number, mix: (number | null)[]) {
    this.cells[r]!.forEach((c, i) => {
      if (c.n === mix[i]) return;
      c.n = mix[i]!;
      c.at.clear();
      const f = this.make(c.n);
      c.at.add(f);
      if (c.n !== null) this.pop.push({ o: f, k: 0.5 });
    });
    const next = mix.indexOf(null);
    this.ring.visible = next >= 0;
    if (next >= 0) this.ring.position.set(COL(next), ROW(r) + 0.4, 0.4);
  }
  /** Uma etiqueta embaixo de cada frasco, na mesma ordem do teste. */
  result(r: number, marks: number[]) {
    marks.forEach((m, i) => {
      const l = put(
        sign(SIGN[m]!, 0.92, 0.27, { bg: MARK[m]!, color: m ? '#14202b' : '#ffffff', size: 150 }),
        COL(i),
        ROW(r) - 0.08,
        0.5,
        this.s.scene,
      );
      l.castShadow = false;
      this.pop.push({ o: l, k: 0.2 });
    });
  }
  reveal(formula: number[]) {
    this.ring.visible = false;
    formula.forEach((n, i) => {
      this.hidden[i]!.visible = false;
      const f = put(this.make(n), COL(i), 8, 0.12, this.s.scene);
      this.pop.push({ o: f, k: 0.3 });
    });
  }
  /** Linha tocada: coluna do frasco, ou -1. */
  pick(e: { clientX: number; clientY: number }, r: number) {
    const q = this.s.touch(e, [0, 0, 1], 0.2);
    if (!q || Math.abs(q.y - ROW(r) - 0.4) > 0.65) return -1;
    const c = Math.round((q.x - COL(0)) / 1.08);
    return c >= 0 && c < MISTURA.slots ? c : -1;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

const EMPTY = (): (number | null)[] => Array(MISTURA.slots).fill(null);
const WON = 'Fórmula certa!';
export function Mistura({ board }: GameProps<arcade.MisturaPublic>) {
  const shell = useShell();
  const [praise, say] = usePraise();
  const most = misturaTries(board);
  const [host, lab] = useStage((el) => {
    const l = new Lab(el, most);
    l.row(0, EMPTY());
    return l;
  });
  const [photos] = useState(() => {
    const make = flaskKit();
    return sprites(
      COLORS.slice(0, board.colors).map((_, n) => {
        const g = new THREE.Group();
        put(make(n), 0, -0.43, 0, g);
        return g;
      }),
      128,
      0.5,
    );
  });
  const moves = useRef<number[][]>([]);
  const [mix, setMix] = useState(EMPTY);
  const [tries, setTries] = useState(0);
  const [end, setEnd] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const full = !mix.includes(null);
  const solved = end === WON ? praiseOf(arcade.MISTURA_SCORE[tries]!) : null;
  const show = (m: (number | null)[]) => {
    setMix(m);
    lab.current?.row(tries, m);
  };
  const add = (n: number) => {
    const at = mix.indexOf(null);
    if (!shell.live || end || at < 0) return;
    play('vidro');
    show(mix.map((v, i) => (i === at ? n : v)));
  };
  const drop = (i: number) => {
    if (!shell.live || end || i < 0 || mix[i] === null) return;
    play('tecla');
    show(mix.map((v, k) => (k === i ? null : v)));
  };
  const test = () => {
    if (!shell.live || end || !full) return;
    const g = mix as number[];
    moves.current.push(g);
    const { right, near } = misturaCheck(board.formula, g);
    lab.current?.result(tries, misturaMarks(board.formula, g));
    const won = right === MISTURA.slots;
    if (won || tries + 1 >= most) {
      setEnd(won ? WON : 'Acabaram os testes');
      lab.current?.reveal(board.formula);
      play(won ? 'venceu' : 'perdeu');
      timer.current = setTimeout(() => shell.finish(moves.current), 2300);
      return;
    }
    if (right === MISTURA.slots - 1 || right + near === MISTURA.slots) miss(true);
    else play(right + near ? 'pista' : 'erro');
    if (right === MISTURA.slots - 1) say('pouco', 'Só um frasco está errado', 'Quase!');
    else if (right + near === MISTURA.slots) say('pouco', 'As cores são essas, falta a ordem', 'Quase!');
    else if (right === 2) say('bom', 'Dois já estão no lugar');
    buzz(25);
    setTries(tries + 1);
    setMix(EMPTY());
    lab.current?.row(tries + 1, EMPTY());
  };
  const down = (e: PointerEvent) => lab.current && drop(lab.current.pick(e, tries));
  const note = useMemo(
    () => (board.repeat ? 'A mesma cor pode aparecer mais de uma vez' : 'Quatro cores diferentes'),
    [board.repeat],
  );
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={down} />
      <Hud>
        <Clock seconds={200} onEnd={() => shell.finish(moves.current)} />
        <Chip icon={<FlaskConical size={20} />} note={`de ${most}`}>
          {Math.min(tries + 1, most)}
        </Chip>
        <Gap />
        <div className="arc-chip mi-key">
          <i style={{ background: MARK[2] }}>✓</i>
          <small>no lugar</small>
          <i style={{ background: MARK[1] }}>↔</i>
          <small>troque</small>
        </div>
      </Hud>
      {end ? (
        <div className="arc-shout">
          {end}
          {solved && solved !== 'perfeito' ? <small>{PRAISE[solved].text} Use menos testes</small> : null}
          {solved === 'perfeito' ? <small>Perfeito!</small> : null}
        </div>
      ) : (
        <Pop note={praise} top={PRAISE_TOP} />
      )}
      <div className="ca-foot wide">
        <div className="mi-shelf">
          {photos.map((src, n) => (
            <button key={n} aria-label={MISTURA_NAMES[n]} disabled={full || !!end} {...tap(() => add(n))}>
              <img src={src} alt="" />
            </button>
          ))}
        </div>
        <div className="mi-row">
          <button
            className="ca-btn"
            aria-label="Tirar o último frasco"
            disabled={mix.every((v) => v === null) || !!end}
            {...tap(() => drop(mix.findLastIndex((v) => v !== null)))}
          >
            <Delete size={22} />
          </button>
          <button className="ca-btn main grow" disabled={!full || !!end} {...tap(test)}>
            {full ? 'Testar a mistura' : note}
          </button>
        </div>
      </div>
    </>
  );
}
