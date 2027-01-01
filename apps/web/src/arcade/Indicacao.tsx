import { arcade } from '@nd/shared';
import { ArrowUp, CornerUpLeft, CornerUpRight, Check } from 'lucide-react';
import { useRef, useState } from 'react';
import { motor, hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { taxi } from '../world/service-models';
import { bake, box, C, city, ease, flat, put, Scene3D, sign, THREE, town, type Placed } from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { INDICACAO_NAMES, INDICACAO_PLACES, indicacaoAnswer, indicacaoSteps, indicacaoText } = arcade;
/** De uma esquina à outra, na cena. */
const LEN = 15;
/** A curva começa e acaba a esta distância do meio da esquina; a escolha vale até ela começar. */
const BEND = 2.7;
const LOCK = 1 - (BEND + 0.15) / LEN;
/** Onde o táxi encosta para trocar de passageiro, depois da esquina, e em quanto tempo. */
const PARK = 5.4;
const BRAKE = 1300;
const LABEL = ['PADARIA', 'ESCOLA', 'BANCO', 'MERCADO', 'MUSEU', 'HOSPITAL', 'LOJA', 'BOMBEIROS'];
const HOMES = ['casa', 'sobrado', 'casa', 'loja', 'casa_grande', 'sobrado', 'casa'];

interface Corner {
  ride: number;
  place: number;
  side: 0 | 1;
  want: arcade.IndicacaoWay;
  /** Quando o táxi deixa a esquina anterior, quando arranca e quando chega nesta, em ms. */
  since: number;
  from: number;
  to: number;
}
function corners(p: arcade.IndicacaoPublic): Corner[] {
  let t = 0;
  return p.rides.flatMap((q, ride) => {
    const want = indicacaoAnswer(q);
    return q.corners.map((c, i) => {
      const since = t;
      if (!i) t += p.read;
      return { ride, ...c, want: want[i]!, since, from: t, to: (t += p.pace) };
    });
  });
}

/** Curva suave de `a` a `b` com as velocidades das pontas: sem tranco ao encostar nem ao arrancar. */
const glide = (k: number, a: number, va: number, b: number, vb: number) =>
  a * (2 * k ** 3 - 3 * k * k + 1) +
  va * (k ** 3 - 2 * k * k + k) +
  b * (3 * k * k - 2 * k ** 3) +
  vb * (k ** 3 - k * k);
/** Quanto do trecho até a esquina `c` o táxi já andou, de 0 a LEN. */
function run(c: Corner, ms: number, first: boolean): number {
  const pace = c.to - c.from;
  const k = Math.max(0, Math.min(1, (ms - c.from) / pace));
  if (c.since === c.from) return LEN * k;
  // Corrida nova: chega à esquina, encosta, espera o passageiro e arranca.
  if (ms >= c.from) return glide(k, PARK, 0, LEN, LEN);
  if (first) return PARK;
  const b = Math.min(1, (ms - c.since) / BRAKE);
  return glide(b, 0, (LEN / pace) * BRAKE, PARK, 0);
}

/** A quadra até a esquina, de costas para +Z: a rua, as casas e o lugar que o passageiro pode citar. */
function block(c: Corner, n: number): THREE.Group {
  const g = new THREE.Group();
  const flatBits = new THREE.Group();
  put(box(4, 0.06, LEN - 3.6, C.asphalt, 0.01), 0, 0, LEN / 2, flatBits);
  put(box(4, 0.061, 4, C.asphalt, 0.01), 0, 0, 0, flatBits);
  for (const [x, z, w, d] of [
    [0, -LEN / 2, 4, LEN - 3.6],
    [-LEN / 2, 0, LEN - 3.6, 4],
    [LEN / 2, 0, LEN - 3.6, 4],
  ] as const)
    put(box(w, 0.06, d, C.asphalt, 0.01), x, 0, z, flatBits);
  for (const s of [-1, 1]) {
    put(box(0.9, 0.12, LEN - 5.8, C.sidewalk, 0.02), s * 2.45, 0, LEN / 2, flatBits);
    put(box(LEN - 5.8, 0.12, 0.9, C.sidewalk, 0.02), s * (LEN / 2), 0, 2.45, flatBits);
    put(box(LEN - 5.8, 0.12, 0.9, C.sidewalk, 0.02), s * (LEN / 2), 0, -2.45, flatBits);
  }
  for (let i = 0; i < 6; i++) put(box(0.12, 0.012, 1, C.line, 0.004), 0, 0.034, 4 + i * 1.9, flatBits);
  for (let i = 0; i < 7; i++)
    put(box(0.32, 0.012, 0.9, '#fff', 0.004), -1.65 + i * 0.55, 0.036, 2.5, flatBits);
  g.add(bake(flatBits));
  const list: Placed[] = [];
  for (const s of [-1, 1]) {
    const r = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    const mark = c.place >= 0 && (c.side ? 1 : -1) === s;
    if (mark) {
      const kind = INDICACAO_PLACES[c.place]![0];
      const big = !['padaria', 'loja'].includes(kind);
      list.push({ kind, x: s * (big ? 5.4 : 4.6), z: big ? 5.1 : 4.6, s: big ? 1.55 : 2.4, r });
    } else list.push({ kind: HOMES[(n * 3 + (s > 0 ? 2 : 0)) % HOMES.length]!, x: s * 4.3, z: 4.2, s: 2, r });
    list.push({ kind: HOMES[(n * 5 + (s > 0 ? 3 : 2)) % HOMES.length]!, x: s * 4.3, z: 7.3, s: 2, r });
    list.push({ kind: 'arvore', x: s * 3.4, z: 9, s: 1.4 });
    // Do outro lado da esquina, para as ruas não darem no vazio.
    list.push({ kind: HOMES[(n + (s > 0 ? 4 : 1)) % HOMES.length]!, x: s * 4.4, z: -4.6, s: 2 });
  }
  g.add(town(list));
  if (c.place >= 0) {
    const x = (c.side ? 1 : -1) * 2.75;
    put(box(0.09, 2.5, 0.09, C.dark), x, 1.25, 3.2, g);
    const plate = put(sign(LABEL[c.place]!, 2.3, 0.62, { bg: '#7a2d3b', size: 44 }), x * 0.96, 2.62, 3.26, g);
    plate.castShadow = false;
  }
  return g;
}
const arrow = () => {
  const s = new THREE.Shape();
  (
    [
      [-0.28, -0.8],
      [0.28, -0.8],
      [0.28, 0.1],
      [0.65, 0.1],
      [0, 0.85],
      [-0.65, 0.1],
      [-0.28, 0.1],
    ] as const
  ).forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
};

/** A cidade vista de trás do táxi. Cada quadra é montada à frente da anterior, na rua escolhida. */
class Ride implements Stage {
  private s: Scene3D;
  private cab: THREE.Mesh;
  private list: Corner[];
  /** Esquina a que o táxi está indo, onde ela fica e a direção em que ele chega. */
  private at = 0;
  private spot = new THREE.Vector3(0, 0, -LEN);
  private face = 0;
  private before: { spot: THREE.Vector3; face: number } | null = null;
  /** As quadras são montadas antes de começar: nenhuma trava a direção no meio do caminho. */
  private kinds: THREE.Group[];
  private made: THREE.Group[] = [];
  private ways: THREE.Group[] = [];
  /** Ruas que o táxi não pegou: somem só quando já ficaram para trás. */
  private gone: THREE.Group[] = [];
  private arrows: THREE.Mesh[] = [];
  private blinks: THREE.Mesh[] = [];
  private locked = false;
  private yaw = 0;
  private heading = 0;
  private choice: arcade.IndicacaoWay = 1;
  private shown = -1;
  readonly moves: arcade.IndicacaoWay[] = [];
  constructor(
    host: HTMLElement,
    private p: arcade.IndicacaoPublic,
    private shell: () => Shell,
    private tell: {
      corner: (i: number, ride: number) => void;
      mark: (ok: boolean, want: number) => void;
    },
  ) {
    const s = (this.s = new Scene3D(host, {
      sky: ['#7cc4ee', '#dff0f2'],
      shadow: 12,
      amb: 1.75,
      fog: [26, 58],
      horizon: 0.5,
    }));
    s.onSize = () => {
      s.cam.fov = s.aspect < 0.8 ? 58 : 44;
      s.cam.updateProjectionMatrix();
    };
    s.onSize();
    this.list = corners(p);
    put(box(400, 0.1, 400, C.grass), 0, -0.09, 0, s.scene);
    this.cab = new THREE.Mesh(taxi().build(), city);
    this.cab.castShadow = true;
    this.cab.scale.setScalar(2.7);
    s.scene.add(this.cab);
    const shape = arrow();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(shape, flat('#ffffff', 0.92));
      this.arrows.push(m);
      s.scene.add(m);
    }
    // Setas do táxi: piscam do lado escolhido.
    for (const k of [-1, 1])
      for (const x of [-1, 1]) {
        const m = put(box(0.07, 0.07, 0.05, flat('#ffb02e'), 0.01), x * 0.3, 0.2, k * 0.13, this.cab);
        m.userData.side = k;
        m.castShadow = false;
        this.blinks.push(m);
      }
    this.kinds = this.list.map((c, i) => block(c, i + 1));
    this.kinds.push(block({ ...this.list[0]!, place: -1 }, 0));
    this.made.push(this.build(-1, 0, new THREE.Vector3(0, -0.004, 0)), this.build(0, 0, this.spot));
    this.look();
    const o = this.path(PARK);
    this.cab.position.copy(o.at);
    this.yaw = this.heading = this.face;
    s.run((dt) => this.frame(dt));
  }
  private dir = (face: number) => new THREE.Vector3(-Math.sin(face), 0, -Math.cos(face));
  /** Põe a quadra da esquina `i`, ou uma comum, na rua que sai da esquina atual na direção `face`. */
  private build(i: number, face: number, spot: THREE.Vector3) {
    // A mesma quadra pode aparecer nas três ruas: a cópia divide a geometria.
    const g = (this.list[i] ? this.kinds[i]! : this.kinds.at(-1)!).clone();
    g.position.copy(spot);
    g.rotation.y = face;
    this.s.scene.add(g);
    return g;
  }
  /** A próxima quadra nas três ruas. */
  private look() {
    this.ways = [0, 1, 2].map((w) => {
      const face = this.face - ((w - 1) * Math.PI) / 2;
      return this.build(this.at + 1, face, this.spot.clone().addScaledVector(this.dir(face), LEN));
    });
  }
  private enter(way: number) {
    this.gone.push(...this.ways.filter((_, w) => w !== way));
    this.made.push(this.ways[way]!);
    while (this.made.length > 3) this.s.scene.remove(this.made.shift()!);
  }
  /** Mão da direita de uma rua. */
  private lane = (f: number) => new THREE.Vector3(Math.cos(f), 0, -Math.sin(f)).multiplyScalar(0.95);
  /** Lugar e rumo do táxi a `d` da esquina de trás. A curva sai de uma mão e entra na outra sem quina. */
  private path(d: number): { at: THREE.Vector3; face: number } {
    const bend = (spot: THREE.Vector3, f0: number, f1: number, k: number) => {
      const mid = spot.clone().add(this.lane(f0)).add(this.lane(f1));
      const a = spot.clone().addScaledVector(this.dir(f0), -BEND).add(this.lane(f0));
      const b = spot.clone().addScaledVector(this.dir(f1), BEND).add(this.lane(f1));
      const at = a
        .multiplyScalar((1 - k) ** 2)
        .addScaledVector(mid, 2 * k * (1 - k))
        .addScaledVector(b, k * k);
      return { at, face: f0 + (f1 - f0) * (k * k * (3 - 2 * k)) };
    };
    if (this.before && d < BEND && this.before.face !== this.face)
      return bend(this.before.spot, this.before.face, this.face, 0.5 + d / (2 * BEND));
    const left = LEN - d;
    if (this.locked && this.choice !== 1 && left < BEND)
      return bend(
        this.spot,
        this.face,
        this.face - ((this.choice - 1) * Math.PI) / 2,
        (BEND - left) / (2 * BEND),
      );
    return {
      at: this.spot.clone().addScaledVector(this.dir(this.face), -left).add(this.lane(this.face)),
      face: this.face,
    };
  }
  private engine = motor();
  private frame(dt: number) {
    const { list, s } = this;
    const { live, clock } = this.shell();
    const ms = clock();
    const c = list[this.at];
    this.engine.set(live && c ? 0.5 : null);
    if (c && c.ride !== this.shown) {
      this.shown = c.ride;
      this.tell.corner(this.at, c.ride);
    }
    let d = c ? run(c, ms, !this.at) : LEN;
    if (live && c) {
      if (!this.locked && d >= LOCK * LEN) {
        this.locked = true;
        this.moves.push(this.choice);
        const ok = this.choice === c.want;
        if (ok) hit();
        else miss();
        if (!ok) buzz(60);
        this.tell.mark(ok, c.want);
      }
      if (ms >= c.to) {
        const way = this.moves.at(-1)!;
        this.before = { spot: this.spot.clone(), face: this.face };
        this.face -= ((way - 1) * Math.PI) / 2;
        this.spot.addScaledVector(this.dir(this.face), LEN);
        this.at++;
        this.locked = false;
        this.choice = 1;
        if (this.at >= list.length) return this.shell().finish(this.moves);
        this.enter(way);
        this.look();
        if (list[this.at]!.ride === c.ride) this.tell.corner(this.at, c.ride);
        d = run(list[this.at]!, ms, false);
      }
    }
    if (this.gone.length && d > BEND + 1.5 && d < LEN - BEND)
      for (const g of this.gone.splice(0)) s.scene.remove(g);
    const { at, face } = this.path(d);
    // O carro acompanha o caminho com um tico de atraso: a velocidade nunca muda de repente.
    const cab = this.cab.position;
    cab.set(ease(cab.x, at.x, dt, 70), 0.03, ease(cab.z, at.z, dt, 70));
    this.heading = ease(this.heading, face, dt, 70);
    this.cab.rotation.y = this.heading + Math.PI / 2;
    this.blinks.forEach((m) => {
      m.visible = this.choice !== 1 && m.userData.side === this.choice - 1 && ms % 640 < 380;
    });
    this.arrows.forEach((m, i) => {
      const f = this.face - ((i - 1) * Math.PI) / 2;
      m.position.copy(this.spot).addScaledVector(this.dir(f), 3.1);
      m.position.y = 0.08;
      m.rotation.y = f;
      (m.material as THREE.MeshBasicMaterial).color.set(this.choice === i ? C.gold : '#ffffff');
      m.scale.setScalar(this.choice === i ? 1.35 : 1);
      m.visible = !!c && !this.locked;
    });
    this.yaw = ease(this.yaw, face, dt, 240);
    const back = this.dir(this.yaw);
    // A câmera fica entre o táxi e o meio da rua, para as placas dos dois lados caberem.
    const o = this.cab.position
      .clone()
      .addScaledVector(new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), -0.6);
    // Baixa e atrás, para as placas aparecerem abaixo da fala do passageiro.
    s.cam.position.set(o.x - back.x * 7.5, 5.1, o.z - back.z * 7.5);
    s.cam.lookAt(o.x + back.x * 8, 0, o.z + back.z * 8);
    s.light([o.x - 9, 16, o.z + 7], [o.x + back.x * 5, 0, o.z + back.z * 5]);
  }
  pick(w: arcade.IndicacaoWay): boolean {
    if (this.locked || !this.shell().live || this.at >= this.list.length) return false;
    this.choice = w;
    return true;
  }
  resize = () => this.s.resize();
  dispose = () => {
    this.engine.stop();
    for (const g of this.kinds)
      g.traverse((o) => o instanceof THREE.Mesh && (o.geometry as THREE.BufferGeometry).dispose());
    this.s.dispose();
  };
}

const WAYS = [
  [CornerUpLeft, 'Esquerda'],
  [ArrowUp, 'Em frente'],
  [CornerUpRight, 'Direita'],
] as const;
const TURN = ['à esquerda', 'em frente', 'à direita'];
export function Indicacao({ board }: GameProps<arcade.IndicacaoPublic>) {
  const shell = useShell();
  const [{ ride, corner }, setAt] = useState({ ride: 0, corner: 0 });
  const [way, setWay] = useState<number>(1);
  const [hits, setHits] = useState(0);
  const [mark, setMark] = useState<{ id: number; ok: boolean; want: number } | null>(null);
  const starts = useRef<number[]>([]);
  const [host, stage] = useStage(
    (el, sh) =>
      new Ride(el, board, sh, {
        corner: (i, r) => {
          starts.current[r] ??= i;
          setAt({ ride: r, corner: i - starts.current[r] });
          setWay(1);
        },
        mark: (ok, want) => {
          if (ok) setHits((n) => n + 1);
          setMark((m) => ({ id: (m?.id ?? 0) + 1, ok, want }));
        },
      }),
  );
  const q = board.rides[ride]!;
  const here = q.corners[corner]?.place ?? -1;
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={75} always onEnd={() => shell.finish(stage.current?.moves ?? [])} />
        <Gap />
        <Chip icon={<Check size={20} />}>{hits}</Chip>
      </Hud>
      <div className="ind-say" key={ride} role="status">
        <small>{INDICACAO_NAMES[q.who]} pede:</small>
        <b>{indicacaoText(q)}</b>
        <ol className="ind-steps">
          {indicacaoSteps(q).map((x, i) => {
            const Icon = WAYS[x.way]![0];
            return (
              <li key={i} className={corner > x.corner ? 'done' : corner === x.corner ? 'now' : ''}>
                <Icon size={26} />
                {x.place >= 0 ? (
                  <span className="plate">{LABEL[x.place]}</span>
                ) : (
                  <span>{q.kind === 'depois' ? 'próxima esquina' : `${x.count}ª esquina`}</span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <Pop
        top="47cqh"
        note={
          mark && {
            id: mark.id,
            text: mark.ok ? 'Isso!' : `Era ${TURN[mark.want]}`,
            tone: mark.ok ? 'ok' : 'bad',
          }
        }
      />
      <div className="ca-foot wide">
        {board.guide ? (
          <p className="ind-next">
            Chegando: <b>{here < 0 ? `${corner + 1}ª esquina, sem placa` : LABEL[here]}</b>
          </p>
        ) : null}
        <div className="ind-act">
          {WAYS.map(([Icon, name], i) => (
            <button
              key={name}
              className={way === i ? 'on' : ''}
              aria-pressed={way === i}
              {...tap(() => {
                if (!stage.current?.pick(i as arcade.IndicacaoWay)) return;
                play('tecla');
                setWay(i);
              })}
            >
              <Icon size={28} />
              {name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
