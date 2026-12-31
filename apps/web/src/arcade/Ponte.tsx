import { arcade } from '@nd/shared';
import { Hammer, Lightbulb, Truck } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, ball, box, C, cyl, ease, mesh, put, Scene3D, sign, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { praiseOf, usePraise } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';
import { motor } from '../sound';

const {
  PONTE,
  PONTE_BEAMS,
  ponteCost,
  ponteNeed,
  ponteNodes,
  ponteSpare,
  ponteStress,
  ponteTip,
  ponteWorst,
} = arcade;
const THICK = [0, 0.05, 0.085, 0.125];
const TONE = {
  new: '#dfe6ee',
  rust: '#8f4d25',
  ok: '#4fae6a',
  edge: '#e5b53a',
  bad: '#d9534b',
  spare: '#5aa9e6',
};
const tone = (use: number) => (use > 1 + 1e-6 ? 'bad' : use > 0.85 ? 'edge' : 'ok');
/** Nome de cada grossura, do 1 ao 3. */
const NAME = ['', 'fina', 'média', 'grossa'];
const SIDE = 0.78;
const RUN = 4200;

function lorry() {
  const g = new THREE.Group();
  for (const z of [-0.42, 0.42])
    for (const x of [-0.8, -0.35, 0.9])
      put(cyl(0.19, 0.19, 0.16, '#232935'), x, 0.19, z, g).rotation.x = Math.PI / 2;
  put(box(2.4, 0.12, 0.72, '#2c3442'), 0, 0.3, 0, g);
  put(box(0.68, 0.68, 0.92, C.red, 0.12), 0.88, 0.7, 0, g);
  put(box(0.06, 0.27, 0.78, C.glass, 0.03), 1.21, 0.84, 0, g);
  put(box(0.3, 0.24, 0.95, C.glass, 0.03), 0.95, 0.84, 0, g);
  put(box(1.65, 0.4, 0.95, '#a8764c', 0.03), -0.36, 0.58, 0, g);
  for (const x of [-0.8, -0.35, 0.1]) put(box(0.38, 0.3, 0.7, C.goldDark, 0.05), x, 0.86, 0, g);
  return bake(g);
}

/** O vão, a treliça dos dois lados e o caminhão. */
class Span implements Stage {
  private s: Scene3D;
  private nodes: [number, number][];
  private beams: {
    m: THREE.Mesh[];
    r: number;
    mats: THREE.MeshLambertMaterial;
    tag: ReturnType<typeof sign>;
  }[];
  private bridge = new THREE.Group();
  private truck: THREE.Mesh;
  private stress: number[][];
  private engine = motor();
  private trip: {
    t: number;
    sizes: number[];
    fail: number | null;
    back: number;
    done: (ok: boolean) => void;
  } | null = null;
  private sag = 0;
  constructor(
    host: HTMLElement,
    private p: arcade.PontePublic,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#6fbbe8', '#e6f3f0'], shadow: 9 }));
    s.light([-5, 10, 9]);
    s.onSize = () =>
      s.fit(
        [0, 0.2, 1],
        [
          [-4.1, -0.5, 0.8],
          [4.1, 2.1, 0.8],
        ],
        64,
        78,
        34,
      );
    s.onSize();
    this.nodes = ponteNodes(p);
    this.stress = ponteStress(p);
    const g = new THREE.Group();
    put(box(90, 0.2, 50, '#4fb4e0'), 0, -2.7, -10, g);
    for (const k of [-1, 1]) {
      put(box(14, 3.6, 5.4, '#b98a5e', 0.15), k * 10.4, -1.98, -0.4, g);
      put(box(14.1, 0.24, 5.5, C.grass, 0.08), k * 10.4, -0.18, -0.4, g);
      put(box(14, 0.08, 1.5, C.asphalt, 0.01), k * 10.3, -0.02, 0, g);
      put(box(1.1, 2.8, 2, '#cfc6b3', 0.06), k * 3.66, -1.65, 0, g);
    }
    for (const [x, k] of [
      [-11, 8],
      [-1, 9],
      [10, 8],
    ] as const)
      put(mesh(new THREE.ConeGeometry(k, k * 0.7, 7), '#8fb6c2'), x, 0, -24, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'casa', x: -5.7, z: -1.9, s: 1.4 },
        { kind: 'arvore', x: -4.3, z: -2, s: 1.2 },
        { kind: 'fabrica', x: 5.9, z: -2, s: 1.15 },
        { kind: 'pinheiro', x: 4.3, z: -2.1, s: 1.2 },
        { kind: 'pinheiro', x: -7.6, z: -2.1, s: 1.3 },
        { kind: 'arvore', x: 8, z: -2, s: 1.3 },
      ]),
    );
    const deck = new THREE.Group();
    put(box(6.5, 0.1, 1.4, '#a56b3e', 0.02), 0, -0.02, 0, deck);
    for (const z of [-SIDE, SIDE]) for (const [x, y] of this.nodes) put(ball(0.14, '#f3f1ea'), x, y, z, deck);
    this.bridge.add(bake(deck));
    this.beams = PONTE_BEAMS.map(([a, b], i) => {
      const [p1, p2] = [this.nodes[a]!, this.nodes[b]!];
      const mats = new THREE.MeshLambertMaterial({ color: p.rust.includes(i) ? TONE.rust : TONE.new });
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const m = [-SIDE, SIDE].map((z) => {
        const c = cyl(1, 1, len, mats, 12);
        c.rotation.z = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) - Math.PI / 2;
        return put(c, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, z, this.bridge);
      });
      const tag = put(
        sign('', 0.86, 0.3, { size: 60, bg: '#7d1f24' }),
        (p1[0] + p2[0]) / 2,
        (p1[1] + p2[1]) / 2,
        SIDE + 0.2,
        this.bridge,
      );
      tag.castShadow = tag.visible = false;
      tag.renderOrder = 5;
      return { m, r: THICK[1]!, mats, tag };
    });
    s.scene.add(this.bridge);
    this.truck = put(lorry(), -6.6, 0.03, 0, s.scene);
    s.run((dt, now) => {
      this.beams.forEach((b) => {
        const k = ease(b.m[0]!.scale.x, b.r, dt, 60);
        b.m.forEach((m) => m.scale.set(k, 1, k));
      });
      if (this.blink) {
        const { i } = this.blink;
        const on = (this.blink.t -= dt) > 0;
        const k = on ? 1.7 + Math.sin(now / 90) * 0.7 : 1;
        this.beams[i]!.m.forEach((m) => m.scale.set(m.scale.x * k, 1, m.scale.z * k));
        this.beams[i]!.mats.emissive.set(on ? '#7a5a00' : '#000000');
        if (!on) this.blink = null;
      }
      this.drive(dt, now);
      this.bridge.position.y = ease(this.bridge.position.y, this.sag, dt, 90);
    });
  }
  private drive(dt: number, now: number) {
    const t = this.trip;
    this.engine.set(t ? (t.fail !== null && t.fail > 0 ? 0.1 : 0.45) : null);
    if (!t) return;
    const last = t.t;
    t.t += t.fail === null ? dt : t.fail > 0 ? 0 : -dt * 1.2;
    if (t.fail !== null && t.fail > 0) t.fail -= dt;
    const x = -6.6 + (t.t / RUN) * 13.2;
    this.truck.position.x = x;
    this.truck.position.y =
      0.03 + Math.abs(Math.sin(now / 60)) * 0.012 + (Math.abs(x) < 3.2 ? this.bridge.position.y : 0);
    // Esforço no ponto onde o caminhão está: entre dois nós, a carga se divide.
    const at = Math.max(0, Math.min(4, x / PONTE.span + 2));
    const [i, k] = [Math.min(3, Math.floor(at)), at - Math.min(3, Math.floor(at))];
    const use = t.sizes.map((s, b) => (this.stress[i]![b]! * (1 - k) + this.stress[i + 1]![b]! * k) / s);
    if (t.fail === null) use.forEach((u, b) => this.beams[b]!.mats.color.set(TONE[tone(u)]));
    if (t.fail === null && use.some((u) => u > 1 + 1e-6)) {
      t.fail = 900;
      this.sag = -0.22;
      play('racha');
      buzz(160);
    }
    if (t.fail !== null && t.fail <= 0 && x < -3.8) this.sag = 0;
    if (t.t >= RUN || (t.fail !== null && t.t <= 0 && last > 0)) {
      const ok = t.fail === null;
      this.trip = null;
      this.read(t.sizes);
      t.done(ok);
    }
  }
  /** Depois do teste: a cor e a medida de cada viga no pior momento. */
  private read(sizes: number[]) {
    const need = ponteNeed(this.p);
    ponteWorst(this.p).forEach((w, i) => {
      const use = w / sizes[i]!;
      const b = this.beams[i]!;
      const bad = use > 1 + 1e-6;
      b.mats.color.set(TONE[!bad && sizes[i]! > need[i]! ? 'spare' : tone(use)]);
      // Nos três primeiros níveis, a grossura que resolve; depois, quanto a viga sofreu.
      b.tag.visible = bad;
      if (bad) b.tag.set((this.p.tips ?? 0) > 2 ? NAME[need[i]!]! : `${Math.ceil(use * 100)}%`);
    });
  }
  size(i: number, n: number) {
    const b = this.beams[i]!;
    b.r = THICK[n]!;
    b.tag.visible = false;
    b.mats.color.set(this.p.rust.includes(i) ? TONE.rust : TONE.new);
  }
  /** Faz piscar a viga da dica. */
  point(i: number) {
    this.blink = { i, t: 2600 };
  }
  private blink: { i: number; t: number } | null = null;
  go(sizes: number[], done: (ok: boolean) => void) {
    this.beams.forEach((b) => (b.tag.visible = false));
    this.trip = { t: 1, sizes, fail: null, back: 0, done };
  }
  /** Viga mais perto do dedo, no lado da frente. */
  pick(e: { clientX: number; clientY: number }) {
    const q = this.s.touch(e, [0, 0, 1], SIDE);
    if (!q) return -1;
    let best = -1;
    let near = 0.42;
    PONTE_BEAMS.forEach(([a, b], i) => {
      const [p1, p2] = [this.nodes[a]!, this.nodes[b]!];
      const [dx, dy] = [p2[0] - p1[0], p2[1] - p1[1]];
      // Perto dos nós várias vigas se encontram: só vale o meio de cada uma.
      const k = Math.max(0.2, Math.min(0.8, ((q.x - p1[0]) * dx + (q.y - p1[1]) * dy) / (dx * dx + dy * dy)));
      const d = Math.hypot(q.x - p1[0] - dx * k, q.y - p1[1] - dy * k);
      if (d < near) [best, near] = [i, d];
    });
    return best;
  }
  resize = () => this.s.resize();
  dispose = () => {
    this.engine.stop();
    this.s.dispose();
  };
}

export function Ponte({ board }: GameProps<arcade.PontePublic>) {
  const shell = useShell();
  const [praise, cheer] = usePraise();
  const [host, span] = useStage((el) => new Span(el, board));
  const [sizes, setSizes] = useState<number[]>(() => PONTE_BEAMS.map(() => 1));
  const [tests, setTests] = useState(0);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const moves = useRef<number[][]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const used = Math.round((ponteCost(board, sizes) / board.budget) * 100);
  const [tips, setTips] = useState(board.tips ?? 0);
  /** Dica: pisca uma viga e diz o que fazer com ela. */
  const tip = () => {
    if (!shell.live || busy || !tips || !span.current) return;
    const t = ponteTip(board, sizes);
    const extra = ponteSpare(board, sizes);
    // Sem material para o reforço, a dica certa é onde economizar.
    const cost = (k: number, v: number) =>
      ponteCost(
        board,
        sizes.map((s, i) => (i === k ? v : s)),
      );
    const thin = extra >= 0 && (!t || cost(t.beam, t.size) > board.budget);
    if (!t && !thin) {
      setSay('Todas estão firmes. Pode testar!');
      return;
    }
    setTips(tips - 1);
    span.current.point(thin ? extra : t!.beam);
    play('pista');
    setSay(
      thin
        ? 'A viga que pisca está mais grossa do que precisa: afine'
        : `A viga que pisca precisa ser ${NAME[t!.size]}`,
    );
  };
  const press = (e: PointerEvent<HTMLDivElement>) => {
    if (!shell.live || busy || !span.current) return;
    let at = { clientX: e.clientX, clientY: e.clientY };
    if (shell.turned) {
      // Tela girada: desfaz o giro para a conta do toque.
      const r = e.currentTarget.getBoundingClientRect();
      at = {
        clientX: r.left + ((e.clientY - r.top) / r.height) * r.width,
        clientY: r.top + ((r.right - e.clientX) / r.width) * r.height,
      };
    }
    const i = span.current.pick(at);
    if (i < 0) return;
    let n = (sizes[i]! % PONTE.sizes) + 1;
    const plan = (v: number) => sizes.map((s, k) => (k === i ? v : s));
    if (n > 1 && ponteCost(board, plan(n)) > board.budget) {
      setSay('Falta material: afine outra viga');
      play('erro');
      if (sizes[i] === 1) return;
      n = 1;
    } else {
      setSay(null);
      play('metal');
    }
    setSizes(plan(n));
    span.current.size(i, n);
  };
  const test = () => {
    if (!shell.live || busy || !span.current) return;
    setBusy(true);
    setSay(null);
    play('pasta');
    moves.current.push(sizes);
    const n = tests + 1;
    setTests(n);
    span.current.go(sizes, (ok) => {
      if (ok || n >= PONTE.tests) {
        if (ok) {
          // A mesma conta do servidor: material de sobra e testes a mais tiram pontos.
          const how = praiseOf(arcade.ponte.replay(board, null, moves.current).score);
          cheer(how, how === 'perfeito' ? undefined : 'Menos material e menos testes valem mais');
        }
        setSay(ok ? 'A ponte aguentou!' : 'Acabaram os testes');
        play(ok ? 'venceu' : 'perdeu');
        timer.current = setTimeout(() => shell.finish(moves.current), 1700);
        return;
      }
      setBusy(false);
      const weak = arcade.ponteNeed(board).filter((need, i) => sizes[i]! < need).length;
      setSay(
        weak < 4
          ? `Quase! ${weak > 1 ? `Só ${weak} vigas cederam` : 'Só uma viga cedeu'}. Engrosse ${weak > 1 ? 'as vermelhas' : 'a vermelha'}`
          : (board.tips ?? 0) > 2
            ? 'Vermelha: engrosse até o que está escrito. Azul: pode afinar'
            : 'Vermelha: passou de 100%, engrosse. Azul: pode afinar',
      );
    });
  };
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={press} />
      <Hud>
        <Clock seconds={200} onEnd={() => shell.finish(moves.current)} />
        <Chip icon={<Hammer size={20} />} note="do material">
          {used}%
        </Chip>
        <Gap />
        <Chip icon={<Truck size={20} />}>{board.load.toFixed(1).replace('.', ',')} t</Chip>
        <Chip note={`de ${PONTE.tests}`}>Teste {Math.min(PONTE.tests, busy ? tests : tests + 1)}</Chip>
      </Hud>
      <Pop note={praise} />
      <div className="po-foot">
        <div className="po-key">
          <span>
            <i style={{ background: TONE.rust }} />
            Ferrugem
          </span>
          <span>
            <i style={{ background: TONE.ok }} />
            Firme
          </span>
          <span>
            <i style={{ background: TONE.edge }} />
            No limite
          </span>
          <span>
            <i style={{ background: TONE.bad }} />
            Reforçar
          </span>
          <span>
            <i style={{ background: TONE.spare }} />
            Pode afinar
          </span>
        </div>
        <p role="status">
          {say ??
            (busy
              ? 'Observe a cor das vigas'
              : 'Toque na viga: fina, média, grossa. Reforce as com ferrugem')}
        </p>
        {board.tips ? (
          <button className="ca-btn po-tip" disabled={busy || !tips} {...tap(tip)}>
            <Lightbulb size={19} /> Dica <small>{tips}</small>
          </button>
        ) : null}
        <button className="ca-btn main" disabled={busy} {...tap(test)}>
          Testar
        </button>
      </div>
    </>
  );
}
