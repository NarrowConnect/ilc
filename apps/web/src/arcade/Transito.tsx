import { arcade } from '@nd/shared';
import { ArrowBigDown, ArrowBigLeft, ArrowBigRight, ArrowBigUp, Bus, Car, Siren } from 'lucide-react';
import { useState } from 'react';
import { Mb } from '../world/models';
import { hit } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import {
  bake,
  box,
  C,
  city,
  cyl,
  ease,
  flat,
  put,
  PARTY,
  Scene3D,
  Sparks,
  THREE,
  town,
  type Placed,
} from './kit';
import { Chip, Gap, Hud, Pop, Tip, type PopNote } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';
import { onibusNovo } from '../world/service-models';
import { officer } from './team';

const { TRANSITO, transitoOpen, transitoStart, transitoTick, transitoTotal } = arcade;
/** De onde vem cada rua: norte, leste, sul, oeste. O carro anda no sentido contrário. */
const FROM = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const COLORS = ['#e2654c', '#4f7fc4', '#f1bf3b', '#fbfaf6', '#3aa39a', '#9a7ad6'];
const STOP = 1.35;
/** Espaço livre entre um veículo e outro. */
const GAP = 0.18;
/** Onde cada rua começa a aparecer. */
const FAR = [8, 5.6, 8, 5.6];

const wheels = (m: Mb, z: number) => {
  for (const s of [-1, 1]) for (const k of [-1, 1]) m.box(0.07, 0.14, 0.14, C.dark, s * 0.17, 0.02, k * z);
  return m;
};
const carShape = (color: string) =>
  wheels(new Mb(), 0.2)
    .box(0.36, 0.15, 0.68, color, 0, 0.08, 0)
    .box(0.31, 0.13, 0.34, color, 0, 0.23, -0.03)
    .box(0.315, 0.09, 0.02, C.window, 0, 0.24, 0.145)
    .box(0.315, 0.09, 0.02, C.window, 0, 0.24, -0.205)
    .box(0.33, 0.08, 0.22, C.window, 0, 0.245, -0.03)
    .box(0.09, 0.05, 0.02, C.cream, 0.11, 0.13, 0.342)
    .box(0.09, 0.05, 0.02, C.cream, -0.11, 0.13, 0.342)
    .build();
const ambulanceShape = () =>
  wheels(new Mb(), 0.24)
    .box(0.4, 0.36, 0.56, C.white, 0, 0.08, -0.1)
    .box(0.38, 0.22, 0.26, C.white, 0, 0.08, 0.28)
    .box(0.34, 0.1, 0.02, C.window, 0, 0.19, 0.41)
    .box(0.41, 0.06, 0.57, C.red, 0, 0.2, -0.1)
    .box(0.2, 0.012, 0.06, C.red, 0, 0.44, -0.12)
    .box(0.06, 0.012, 0.2, C.red, 0, 0.44, -0.12)
    .box(0.26, 0.05, 0.06, '#3b7ff0', 0, 0.44, 0.12)
    .build();

interface Ride {
  mesh: THREE.Mesh;
  road: number;
  /** Distância do meio do cruzamento, na rua de chegada (negativa depois de passar). */
  d: number;
  /** Comprimento, para ninguém encostar em ninguém. */
  long: number;
  /** A ambulância anda pelo meio da rua, ao lado da fila. */
  rush: boolean;
  /** 0 na fila, 1 passando, 2 desistiu. */
  mode: 0 | 1 | 2;
}

/** Cruzamento visto do alto, com o policial no meio. As regras correm em `@nd/shared`. */
class Crossing implements Stage {
  private s: Scene3D;
  readonly state = transitoStart();
  readonly moves: [number, number][] = [];
  private rides = new Map<number, Ride>();
  private cop = officer();
  private lights: THREE.MeshBasicMaterial[] = [];
  private ended = false;
  private sparks: Sparks;
  private hop = 0;
  constructor(
    host: HTMLElement,
    private p: arcade.TransitoPublic,
    private shell: () => Shell,
    private tell: {
      spots: (s: { x: number; y: number }[]) => void;
      tick: () => void;
      note: (n: Omit<PopNote, 'id'>) => void;
    },
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#cfe9f5', '#a9d3ea'], shadow: 8, amb: 1.7 }));
    s.light([-5, 11, 6]);
    s.onSize = () => {
      const [x, z] = [3.1, 6.1];
      s.fit(
        [0, 1, 0.5],
        [
          [-x, 0, -z],
          [x, 0, -z],
          [-x, 0, z],
          [x, 0, z],
        ],
        76,
        24,
        32,
      );
      // Botão na calçada, ao lado da boca de cada rua.
      this.tell.spots(
        [
          [1.35, 0, -2.5],
          [2.35, 0, 1.4],
          [-1.35, 0, 2.6],
          [-2.35, 0, -1.4],
        ].map((q) => s.spot(q as [number, number, number])),
      );
    };
    const g = new THREE.Group();
    put(box(60, 0.2, 60, C.grass), 0, -0.24, 0, g);
    put(box(60, 0.12, 2.5, C.sidewalk), 0, -0.13, 0, g);
    put(box(2.5, 0.121, 60, C.sidewalk), 0, -0.13, 0, g);
    put(box(60, 0.14, 1.7, C.asphalt, 0.01), 0, -0.12, 0, g);
    put(box(1.7, 0.141, 60, C.asphalt, 0.01), 0, -0.12, 0, g);
    for (const [fx, fz] of FROM) {
      for (let i = 0; i < 14; i++) {
        const d = 1.7 + i * 0.75;
        put(box(fx ? 0.36 : 0.05, 0.02, fx ? 0.05 : 0.36, C.line, 0.005), fx * d, -0.045, fz * d, g);
      }
      // Faixa de pedestres.
      for (let i = -3; i < 4; i++)
        put(
          box(fx ? 0.34 : 0.13, 0.02, fx ? 0.13 : 0.34, C.white, 0.005),
          fx * 1.08 + (fx ? 0 : i * 0.24),
          -0.045,
          fz * 1.08 + (fz ? 0 : i * 0.24),
          g,
        );
    }
    put(cyl(0.23, 0.26, 0.14, C.white, 28), 0, 0.02, 0, g);
    put(cyl(0.235, 0.235, 0.05, C.red, 28), 0, 0.03, 0, g);
    s.scene.add(bake(g));
    const kinds = ['casa', 'loja', 'sobrado', 'arvore', 'casa', 'arvore', 'loja', 'pinheiro', 'sobrado'];
    const around: Placed[] = [];
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 5; j++)
          around.push({
            kind: kinds[(i * 4 + j * 7 + (sx! > 0 ? 3 : 0) + (sz! > 0 ? 5 : 0)) % kinds.length]!,
            x: sx! * (2 + i * 1.25),
            z: sz! * (3.4 + j * 1.25),
            r: sz! > 0 ? Math.PI : 0,
          });
    s.scene.add(town(around));
    put(this.cop, 0, 0.12, 0, s.scene).scale.setScalar(0.72);
    for (const [fx, fz] of FROM) {
      const m = flat(C.red);
      this.lights.push(m);
      // Linha de parada que muda de cor, no lado de quem chega.
      const bar = put(
        box(fx ? 0.1 : 0.78, 0.03, fx ? 0.78 : 0.1, m, 0.01),
        fx * 1.33 + fz * 0.42,
        -0.03,
        fz * 1.33 - fx * 0.42,
        s.scene,
      );
      bar.castShadow = false;
    }
    const cars = COLORS.map(carShape);
    const amb = ambulanceShape();
    // O modelo do ônibus anda para o leste; os carros daqui andam para a frente (z).
    const bus = onibusNovo()
      .build()
      .rotateY(-Math.PI / 2)
      .scale(1.05, 1.05, 0.82);
    p.cars.forEach(([, road, rush], i) => {
      const mesh = new THREE.Mesh(rush === 1 ? amb : rush === 2 ? bus : cars[(i * 5) % cars.length]!, city);
      mesh.castShadow = true;
      mesh.visible = false;
      s.scene.add(mesh);
      mesh.geometry.computeBoundingBox();
      const { max, min } = mesh.geometry.boundingBox!;
      this.rides.set(i, {
        mesh,
        road,
        d: FAR[road]!,
        long: max.z - min.z,
        rush: rush === 1,
        mode: 0,
      });
    });
    this.sparks = new Sparks(s.scene, 0.11);
    s.onSize();
    s.run((dt) => this.frame(dt));
  }
  /** Alguém passou: festa pequena por carro, maior ao esvaziar a rua ou salvar a ambulância. */
  private pass(i: number, quick: number) {
    const { state: st, p } = this;
    const r = this.rides.get(i)!;
    r.mode = 1;
    const saved = st.quick > quick;
    const clear = !st.queues[r.road]!.length && ++this.row >= 3;
    this.sparks.burst([0, 1.1, 0], PARTY, saved ? 40 : clear ? 26 : 4, saved ? 4.5 : 3);
    this.hop = 1;
    if (r.rush)
      this.tell.note(
        saved
          ? { text: 'Ambulância passou!', small: 'Bem na hora', tone: 'gold' }
          : { text: 'Ambulância atrasada', tone: 'bad' },
      );
    else if (clear) this.tell.note({ text: 'Rua livre!', tone: 'ok' });
    else if (p.cars[i]![2] === 2) this.tell.note({ text: 'Ônibus: vale 3', tone: 'ok' });
    if (saved || clear) hit();
    if (clear) this.row = 0;
    else this.row += st.queues[r.road]!.length ? 1 : 0;
  }
  /** Carros seguidos da mesma rua, para o aviso de rua livre. */
  private row = 0;
  private frame(dt: number) {
    this.sparks.step(dt);
    this.hop = ease(this.hop, 0, dt, 170);
    this.cop.position.y = 0.12 + this.hop * 0.12;
    const { state: st, p } = this;
    if (this.shell().live) {
      const want = Math.floor(this.shell().clock() / TRANSITO.tick);
      let changed = false;
      while (st.tick < want && !st.done) {
        const arrived = st.next;
        const quick = st.quick;
        const o = transitoTick(p, st);
        for (let i = arrived; i < st.next; i++) {
          this.rides.get(i)!.mesh.visible = true;
          if (p.cars[i]![2] === 1) play('sirene');
        }
        if (o.went !== null) this.pass(o.went, quick);
        for (const i of o.left) this.rides.get(i)!.mode = 2;
        if (o.left.length) {
          buzz(30);
          this.tell.note({ text: 'Rua cheia!', small: 'Um motorista desistiu', tone: 'bad' });
        }
        changed = true;
      }
      if (changed) this.tell.tick();
      if (st.done && !this.ended) {
        this.ended = true;
        this.shell().finish(this.moves);
      }
    }
    // Cada um segue quem vai na frente na mesma faixa, sem encostar e sem dar ré.
    st.queues.forEach((q, road) => {
      const ends = [STOP + 0.1, STOP - 0.2];
      for (const [i, r] of this.rides)
        if (r.road === road && r.mode === 1 && !q.includes(i))
          ends[+r.rush] = Math.max(ends[+r.rush]!, r.d + r.long / 2 + GAP);
      for (const i of q) {
        const r = this.rides.get(i)!;
        const to = ends[+r.rush]! + r.long / 2;
        r.d = Math.min(r.d, Math.max(to, r.d - dt * 0.0078));
        ends[+r.rush] = Math.max(r.d, to) + r.long / 2 + GAP;
      }
    });
    for (const [i, r] of this.rides) {
      if (r.mode) r.d -= dt * (r.mode === 1 ? 0.0064 : -0.004);
      if (r.d < -9 || (r.mode === 2 && r.d > FAR[r.road]! + 1)) {
        this.s.scene.remove(r.mesh);
        this.rides.delete(i);
        continue;
      }
      const [fx, fz] = FROM[r.road]!;
      // Mão da direita; quem desiste volta pela outra.
      // A ambulância vem pelo meio e entra na faixa antes de cruzar.
      const side = r.mode === 2 ? -0.42 : r.rush ? 0.42 * Math.min(1, Math.max(0, (1.2 - r.d) / 0.45)) : 0.42;
      r.mesh.position.set(fx * r.d + fz * side, -0.04, fz * r.d - fx * side);
      r.mesh.rotation.y = Math.atan2(-fx, -fz) + (r.mode === 2 ? Math.PI : 0);
    }
    this.lights.forEach((m, i) =>
      m.color.set(i !== st.open ? '#d4463e' : st.wait > TRANSITO.gap ? C.gold : '#43d17a'),
    );
    const [fx, fz] = st.open < 0 ? [0, 1] : FROM[st.open]!;
    const to = Math.atan2(fx, fz);
    const now = this.cop.rotation.y;
    this.cop.rotation.y = ease(now, now + Math.atan2(Math.sin(to - now), Math.cos(to - now)), dt, 90);
    const [l, a] = this.cop.joints.arms;
    a.rotation.x = ease(
      a.rotation.x,
      st.open < 0 ? 0 : -1.9 + Math.sin(performance.now() / 160) * 0.35,
      dt,
      90,
    );
    l.rotation.z = ease(l.rotation.z, st.open < 0 ? -0.35 : -1.45, dt, 90);
  }
  open(road: number) {
    const st = this.state;
    if (st.done || st.open === road) return;
    transitoOpen(st, road);
    this.row = 0;
    this.moves.push([st.tick, road]);
    play('tecla');
    this.tell.tick();
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

const ICONS = [ArrowBigDown, ArrowBigLeft, ArrowBigUp, ArrowBigRight];
const NAMES = ['de cima', 'da direita', 'de baixo', 'da esquerda'];
export function Transito({ board }: GameProps<arcade.TransitoPublic>) {
  const shell = useShell();
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);
  const [, redraw] = useState(0);
  const [note, setNote] = useState<(Omit<PopNote, 'id'> & { id: number }) | null>(null);
  const [host, stage] = useStage(
    (el, sh) =>
      new Crossing(el, board, sh, {
        spots: setSpots,
        tick: () => redraw((n) => n + 1),
        note: (n) => setNote((o) => ({ ...n, id: (o?.id ?? 0) + 1 })),
      }),
  );
  const st = stage.current?.state;
  const left = Math.ceil(((TRANSITO.ticks - (st?.tick ?? 0)) * TRANSITO.tick) / 1000);
  return (
    <>
      <div className="ca-host" ref={host} />
      {spots.map((s, i) => {
        const Icon = ICONS[i]!;
        const q = st?.queues[i] ?? [];
        const rush = q.some((k) => board.cars[k]![2] === 1);
        const bus = q.some((k) => board.cars[k]![2] === 2);
        const on = st?.open === i;
        return (
          <button
            key={i}
            className={`tr-road ${on ? 'on' : ''} ${rush ? 'rush' : q.length >= TRANSITO.room - 1 ? 'full' : ''}`}
            style={{ left: s.x, top: s.y }}
            aria-label={`Abrir a rua ${NAMES[i]}, ${q.length} na fila${rush ? ', com ambulância' : bus ? ', com ônibus' : ''}`}
            aria-pressed={on}
            {...tap(() => shell.live && stage.current?.open(i))}
          >
            {rush ? <Siren size={26} /> : bus ? <Bus size={26} /> : <Icon size={28} fill="currentColor" />}
            <b>{q.length}</b>
          </button>
        );
      })}
      <Hud>
        <div className={`arc-chip ${left <= 10 ? 'low' : ''}`} role="timer">
          <b>{left}s</b>
        </div>
        <Gap />
        <Chip icon={<Car size={20} />} note={`de ${transitoTotal(board)}`}>
          {st?.passed ?? 0}
        </Chip>
      </Hud>
      <Pop note={note} top="calc(var(--t) + 100px)" />
      <Tip>Toque numa seta para abrir a rua. O número é a fila.</Tip>
    </>
  );
}
