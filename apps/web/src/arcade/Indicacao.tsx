import { arcade } from '@nd/shared';
import { ArrowUp, CornerUpLeft, CornerUpRight, Check } from 'lucide-react';
import { useState } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { taxi } from '../world/service-models';
import { bake, box, C, city, ease, flat, put, Scene3D, sign, THREE, town, type Placed } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { INDICACAO_NAMES, INDICACAO_PLACES, indicacaoAnswer, indicacaoText } = arcade;
/** De uma esquina à outra, na cena. */
const LEN = 15;
/** Onde a escolha é travada, na fração do caminho até a esquina. */
const LOCK = 0.86;
const BEND = 2.1;
const LABEL = ['PADARIA', 'ESCOLA', 'BANCO', 'MERCADO', 'MUSEU', 'HOSPITAL', 'LOJA', 'BOMBEIROS'];
const HOMES = ['casa', 'sobrado', 'casa', 'loja', 'casa_grande', 'sobrado', 'casa'];

interface Corner {
  ride: number;
  place: number;
  side: 0 | 1;
  want: arcade.IndicacaoWay;
  /** Quando o táxi sai da esquina anterior e quando chega nesta, em ms. */
  from: number;
  to: number;
}
function corners(p: arcade.IndicacaoPublic): Corner[] {
  let t = 0;
  return p.rides.flatMap((q, ride) => {
    const want = indicacaoAnswer(q);
    t += p.read;
    return q.corners.map((c, i) => ({ ride, ...c, want: want[i]!, from: t, to: (t += p.pace) }));
  });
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
  private made: THREE.Group[] = [];
  private ways: THREE.Group[] = [];
  private arrows: THREE.Mesh[] = [];
  private turn = 0;
  private locked = false;
  private yaw = 0;
  private choice: arcade.IndicacaoWay = 1;
  private shown = -1;
  readonly moves: arcade.IndicacaoWay[] = [];
  constructor(
    host: HTMLElement,
    private p: arcade.IndicacaoPublic,
    private shell: () => Shell,
    private tell: {
      corner: (i: number, ride: number) => void;
      mark: (ok: boolean, want: number, ride: number) => void;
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
    this.made.push(this.build(-1, 0, new THREE.Vector3(0, -0.004, 0)), this.build(0, 0, this.spot));
    this.look();
    this.place(0);
    s.run((dt) => this.frame(dt));
  }
  private dir = (face: number) => new THREE.Vector3(-Math.sin(face), 0, -Math.cos(face));
  /** Monta a quadra da esquina `i`, ou uma comum, na rua que sai da esquina atual na direção `face`. */
  private build(i: number, face: number, spot: THREE.Vector3, from?: THREE.Group) {
    const c = this.list[i] ?? { ...this.list[0]!, place: -1 };
    // A mesma quadra pode aparecer nas três ruas: a cópia divide a geometria.
    const g = from?.clone() ?? block(c, i + 1);
    g.position.copy(spot);
    g.rotation.y = face;
    this.s.scene.add(g);
    return g;
  }
  /** A próxima quadra nas três ruas. A que o táxi não pegar some na curva. */
  private look() {
    let first: THREE.Group | undefined;
    this.ways = [0, 1, 2].map((w) => {
      const face = this.face - ((w - 1) * Math.PI) / 2;
      return (first = this.build(
        this.at + 1,
        face,
        this.spot.clone().addScaledVector(this.dir(face), LEN),
        first,
      ));
    });
  }
  private enter(way: number) {
    this.ways.forEach((g, w) => w !== way && this.s.scene.remove(g));
    this.made.push(this.ways[way]!);
    while (this.made.length > 3) {
      const old = this.made.shift()!;
      this.s.scene.remove(old);
      old.traverse((o) => o instanceof THREE.Mesh && (o.geometry as THREE.BufferGeometry).dispose());
    }
  }
  /** Põe o táxi no caminho; `u` vai de 0 (esquina de trás) a 1 (esquina da frente). */
  private place(u: number) {
    const d = this.dir(this.face);
    const lane = (f: number) => new THREE.Vector3(Math.cos(f), 0, -Math.sin(f)).multiplyScalar(0.95);
    const far = LEN * (1 - u);
    const o = this.cab.position;
    let face = this.face;
    const gone = LEN * u;
    if (this.before && gone < BEND && this.before.face !== this.face) {
      // Curva: da mão da rua antiga à mão da nova, em volta da esquina.
      const a = this.before.spot.clone().add(lane(this.before.face));
      const b = this.before.spot.clone().addScaledVector(d, BEND).add(lane(this.face));
      const k = gone / BEND;
      const mid = a.clone().addScaledVector(this.dir(this.before.face), BEND * 0.4);
      o.copy(a)
        .multiplyScalar((1 - k) ** 2)
        .addScaledVector(mid, 2 * k * (1 - k))
        .addScaledVector(b, k * k);
      face = this.before.face + (this.face - this.before.face) * k;
    } else o.copy(this.spot).addScaledVector(d, -far).add(lane(this.face));
    o.y = 0.03;
    this.cab.rotation.y = face + Math.PI / 2;
  }
  private frame(dt: number) {
    const { list, s } = this;
    const { live, clock } = this.shell();
    const ms = clock();
    const c = list[this.at];
    if (c && c.ride !== this.shown) {
      this.shown = c.ride;
      this.tell.corner(this.at, c.ride);
    }
    let u = c ? Math.max(0, Math.min(1, (ms - c.from) / (c.to - c.from))) : 1;
    if (live && c) {
      if (!this.locked && u >= LOCK) {
        this.locked = true;
        this.moves.push(this.choice);
        const ok = this.choice === c.want;
        play(ok ? 'certo' : 'erro');
        if (!ok) buzz(60);
        this.tell.mark(ok, c.want, c.ride);
      }
      if (u >= 1) {
        this.turn = this.moves.at(-1)! - 1;
        this.before = { spot: this.spot.clone(), face: this.face };
        this.face -= (this.turn * Math.PI) / 2;
        this.spot.addScaledVector(this.dir(this.face), LEN);
        this.at++;
        this.locked = false;
        this.choice = 1;
        if (this.at >= list.length) return this.shell().finish(this.moves);
        this.enter(this.turn + 1);
        this.look();
        if (list[this.at]!.ride === c.ride) this.tell.corner(this.at, c.ride);
        u = 0;
      }
    }
    // Entre corridas o táxi encosta; o começo e o fim de cada trecho são suaves só na parada.
    this.place(u);
    this.arrows.forEach((m, i) => {
      const f = this.face - ((i - 1) * Math.PI) / 2;
      m.position.copy(this.spot).addScaledVector(this.dir(f), 3.1);
      m.position.y = 0.08;
      m.rotation.y = f;
      (m.material as THREE.MeshBasicMaterial).color.set(this.choice === i ? C.gold : '#ffffff');
      m.scale.setScalar(this.choice === i ? 1.35 : 1);
      m.visible = !!c;
    });
    const to = this.face;
    this.yaw = ease(this.yaw, to, dt, 210);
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
  dispose = () => this.s.dispose();
}

const WAYS = [
  [CornerUpLeft, 'Esquerda'],
  [ArrowUp, 'Em frente'],
  [CornerUpRight, 'Direita'],
] as const;
export function Indicacao({ board }: GameProps<arcade.IndicacaoPublic>) {
  const shell = useShell();
  const [ride, setRide] = useState(0);
  const [way, setWay] = useState<number>(1);
  const [hits, setHits] = useState(0);
  const [bad, setBad] = useState<{ ride: number; want: number } | null>(null);
  const [host, stage] = useStage(
    (el, sh) =>
      new Ride(el, board, sh, {
        corner: (_, r) => {
          setRide(r);
          setWay(1);
        },
        mark: (ok, want, r) => {
          if (ok) setHits((n) => n + 1);
          setBad(ok ? null : { ride: r, want });
        },
      }),
  );
  const q = board.rides[ride]!;
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={75} always onEnd={() => shell.finish(stage.current?.moves ?? [])} />
        <Gap />
        <Chip icon={<Check size={20} />}>{hits}</Chip>
      </Hud>
      <div className="ind-say" key={ride} role="status">
        <small>{INDICACAO_NAMES[q.who]}, no banco de trás</small>
        <b>{indicacaoText(q)}</b>
        {bad?.ride === ride ? (
          <span>Aquela era {['à esquerda', 'em frente', 'à direita'][bad.want]}. Siga daqui.</span>
        ) : null}
      </div>
      <div className="ca-foot wide">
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
