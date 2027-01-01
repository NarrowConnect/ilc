import { arcade } from '@nd/shared';
import { MapPin, Package } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import { ball, bake, box, C, cyl, ease, flat, put, Scene3D, THREE, town, type Placed } from './kit';
import { cargaRoute, routeLength, type P2 } from './route';
import { Chip, Clock, Gap, Hud } from './Shell';
import { PRAISE, praiseOf } from './praise';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';
import { motor } from '../sound';

const { CARGA, CARGA_LOADS, cargaStart, cargaTick, cargaRisk } = arcade;
/** Uma quadra tem 7 metros de cena. */
const U = 7 / CARGA.block;
const SIDE = CARGA.blocks * 7;
function truck(load: arcade.CargaLoad) {
  const wheel = (g: THREE.Group, x: number, z: number, r = 0.2) => {
    put(cyl(r, r, 0.17, '#232935'), x, r, z, g).rotation.z = Math.PI / 2;
    put(cyl(r * 0.45, r * 0.45, 0.18, C.metal), x, r, z, g).rotation.z = Math.PI / 2;
  };
  const g = new THREE.Group();
  for (const x of [-0.42, 0.42]) for (const z of [-0.95, 0.35, 0.8]) wheel(g, x, z);
  put(box(0.72, 0.12, 2.5, '#2c3442', 0.03), 0, 0.3, 0, g);
  put(box(0.94, 0.68, 0.72, C.red, 0.12), 0, 0.72, -0.93, g);
  put(box(0.8, 0.27, 0.06, C.glass, 0.03), 0, 0.88, -1.28, g);
  put(box(0.97, 0.22, 0.34, C.glass, 0.03), 0, 0.88, -1, g);
  put(box(0.88, 0.05, 0.62, '#fbfaf6', 0.02), 0, 1.07, -0.92, g);
  put(box(1.0, 0.09, 1.72, '#8a5f3d', 0.02), 0, 0.42, 0.38, g);
  for (const x of [-0.49, 0.49]) put(box(0.05, 0.3, 1.72, '#b57d4b', 0.015), x, 0.58, 0.38, g);
  for (const z of [-0.46, 1.22]) put(box(1.0, 0.3, 0.05, '#b57d4b', 0.015), 0, 0.58, z, g);
  const c = new THREE.Group();
  if (load === 'tabua')
    for (let y = 0; y < 3; y++)
      for (let i = 0; i < 4; i++)
        put(
          box(0.2, 0.09, 1.5, ['#d9a468', '#c08850', '#cf9759'][(i + y) % 3]!, 0.015),
          -0.33 + i * 0.22,
          0.52 + y * 0.105,
          0.38,
          c,
        );
  else if (load === 'trigo')
    for (let i = 0; i < 9; i++)
      put(
        ball(0.21, i % 2 ? C.gold : C.goldDark),
        -0.27 + (i % 3) * 0.27,
        0.62,
        -0.12 + Math.floor(i / 3) * 0.5,
        c,
      ).scale.set(1, 0.85, 1.25);
  else if (load === 'ovos')
    // Três bandejas de papelão, com os ovos à vista.
    for (let k = 0; k < 3; k++) {
      put(box(0.86, 0.12, 0.46, '#b9a88a', 0.03), 0, 0.54, -0.12 + k * 0.5, c);
      for (let i = 0; i < 8; i++)
        put(
          ball(0.1, (i + k) % 3 ? '#fff6e6' : '#dca874'),
          -0.31 + (i % 4) * 0.205,
          0.68,
          -0.23 + k * 0.5 + Math.floor(i / 4) * 0.21,
          c,
        ).scale.y = 1.3;
    }
  else for (let i = 0; i < 4; i++) put(box(0.05, 0.8, 1.35, C.glass, 0.01), -0.3 + i * 0.2, 0.87, 0.38, c);
  const body = bake(g);
  const cargo = bake(c);
  const all = new THREE.Group();
  all.add(body, cargo);
  return { all, cargo };
}

type Gauge = (speed: number, risk: number) => void;
class Drive implements Stage {
  private s: Scene3D;
  private engine = motor();
  st: arcade.CargaState;
  private old: arcade.CargaState;
  moves: number[][] = [];
  steer = 0;
  pedal = 0;
  private t: ReturnType<typeof truck>;
  private zone: THREE.Mesh;
  private arrow: THREE.Mesh;
  private way: THREE.InstancedMesh;
  private routeAt = -99;
  private eye = 0;
  private back = 0;
  private shake = 0;
  private over = false;
  constructor(
    host: HTMLElement,
    private p: arcade.CargaPublic,
    private shell: () => Shell,
    private tell: (s: arcade.CargaState, route: P2[]) => void,
    /** Medidor: recebe a velocidade e o balanço da carga a cada quadro. */
    private meter: RefObject<Gauge | null>,
  ) {
    this.st = cargaStart(p);
    this.old = { ...this.st };
    const s = (this.s = new Scene3D(host, {
      sky: ['#7fc3ea', '#dff0f2'],
      shadow: 11,
      fog: [22, 60],
      amb: 1.7,
    }));
    const g = new THREE.Group();
    const mid = SIDE / 2;
    put(box(160, 0.2, 160, C.grass), mid, -0.14, mid, g);
    put(box(SIDE + 3.4, 0.1, SIDE + 3.4, C.sidewalk, 0.02), mid, -0.045, mid, g);
    put(box(SIDE + 2.4, 0.1, SIDE + 2.4, C.asphalt, 0.02), mid, -0.03, mid, g);
    for (let i = 0; i <= CARGA.blocks; i++)
      for (let k = 0; k < SIDE; k += 1.75) {
        if (k % 7 < 1.5 || k % 7 > 5.5) continue;
        put(box(0.07, 0.012, 0.7, C.line, 0.003), i * 7, 0.025, k, g);
        put(box(0.7, 0.012, 0.07, C.line, 0.003), k, 0.025, i * 7, g);
      }
    const homes = [
      'casa',
      'sobrado',
      'loja',
      'escritorio',
      'casa',
      'mercado',
      'parque',
      'residencial',
      'casa',
      'escola',
    ];
    const list: Placed[] = [];
    for (let a = 0; a < CARGA.blocks; a++)
      for (let b = 0; b < CARGA.blocks; b++) {
        const [cx, cz] = [a * 7 + 3.5, b * 7 + 3.5];
        put(box(4.75, 0.12, 4.75, C.sidewalk, 0.03), cx, 0.02, cz, g);
        put(box(3.95, 0.14, 3.95, C.grass, 0.03), cx, 0.03, cz, g);
        const n = a * 7 + b * 3;
        for (const [i, x, z] of [
          [0, -1, -1],
          [1, 1, -1],
          [2, -1, 1],
          [3, 1, 1],
        ] as const) {
          const kind = homes[(n + i * 3) % homes.length]!;
          const wide = ['mercado', 'escola', 'parque'].includes(kind);
          list.push({
            kind,
            x: cx + x * 0.86,
            z: cz + z * 0.86,
            y: 0.09,
            s: wide ? 0.85 : kind === 'residencial' ? 0.95 : 1.2,
            r: z < 0 ? Math.PI : 0,
          });
        }
        list.push({ kind: n % 2 ? 'arvore' : 'pinheiro', x: cx, z: cz, y: 0.09, s: 1.1 });
      }
    s.scene.add(bake(g));
    s.scene.add(town(list));
    this.t = truck(p.load);
    this.t.cargo.visible = false;
    s.scene.add(this.t.all);
    this.zone = new THREE.Mesh(
      new THREE.BoxGeometry(CARGA.stop * 2 * U + 0.5, 0.02, CARGA.stop * 2 * U),
      flat(C.gold, 0.6),
    );
    const a = new THREE.Group();
    put(
      new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.6, 4), new THREE.MeshLambertMaterial({ color: C.gold })),
      0,
      0,
      0,
      a,
    ).rotation.x = Math.PI;
    put(box(0.26, 0.6, 0.26, C.gold, 0.02), 0, 0.55, 0, a);
    this.arrow = bake(a);
    s.scene.add(this.zone, this.arrow);
    const v = new THREE.Shape(
      [
        [-0.2, -0.16],
        [0, 0.12],
        [0.2, -0.16],
        [0.2, 0],
        [0, 0.28],
        [-0.2, 0],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    const vg = new THREE.ShapeGeometry(v);
    vg.rotateX(-Math.PI / 2);
    this.way = new THREE.InstancedMesh(vg, flat('#ffe08a'), 60);
    this.way.frustumCulled = false;
    s.scene.add(this.way);
    this.eye = (this.st.heading / 2048) * Math.PI;
    s.cam.fov = 44;
    this.route();
    s.run((dt, now) => this.frame(dt, now));
  }
  private target = (): P2 => this.p.stops[Math.min(1, this.st.stage)]! as P2;
  private route() {
    const r = cargaRoute([this.st.x, this.st.y], this.target(), this.st.heading);
    this.tell({ ...this.st }, r);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    let n = 0;
    let skip = 260;
    for (let i = 1; i < r.length && n < 60; i++) {
      const [a, b] = [r[i - 1]!, r[i]!];
      const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      const [dx, dy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      q.setFromAxisAngle(up, Math.atan2(-dx, -dy));
      for (; skip < len && n < 60; skip += 130)
        this.way.setMatrixAt(
          n++,
          m.compose(
            // Na mão direita, longe da faixa do meio.
            new THREE.Vector3((a[0] + dx * skip) * U - dy * 0.5, 0.045, (a[1] + dy * skip) * U + dx * 0.5),
            q,
            new THREE.Vector3(1, 1, 1),
          ),
        );
      skip -= len;
    }
    this.way.count = n;
    this.way.instanceMatrix.needsUpdate = true;
    this.routeAt = this.st.tick;
  }
  private risk = 0;
  finish = () => {
    this.moves.push([this.st.tick, 0, 9]);
    this.shell().finish(this.moves);
  };
  private frame(dt: number, now: number) {
    const s = this.st;
    const { live, clock } = this.shell();
    const t = clock() / CARGA.tickMs;
    this.engine.set(live && !s.done ? Math.min(1, Math.abs(s.speed) / CARGA.top) : null);
    while (live && !s.done && s.tick < Math.floor(t)) {
      if (this.steer !== s.steer || this.pedal !== s.pedal) {
        [s.steer, s.pedal] = [this.steer, this.pedal];
        this.moves.push([s.tick, s.steer, s.pedal]);
      }
      this.old = { ...s };
      cargaTick(this.p, s);
      if (s.crashed > this.old.crashed) {
        this.shake = 1;
        play('erro');
        buzz(120);
      }
      if (s.stage !== this.old.stage) {
        play('certo');
        buzz(40);
        this.route();
      }
    }
    if (s.done && !this.over) {
      this.over = true;
      this.tell({ ...s }, []);
      play(s.stage === 2 ? 'venceu' : 'perdeu');
      setTimeout(this.finish, 1100);
    }
    if (!s.done && s.tick - this.routeAt >= 8) this.route();
    const k = live && !s.done ? Math.min(1, Math.max(0, t - s.tick)) : 1;
    const o = this.old;
    const x = (o.x + (s.x - o.x) * k) * U;
    const z = (o.y + (s.y - o.y) * k) * U;
    const turn = ((s.heading - o.heading + 6144) % 4096) - 2048;
    const a = ((o.heading + turn * k) / 2048) * Math.PI;
    this.shake = ease(this.shake, 0, dt, 160);
    // Sobe na hora e desce devagar, para dar tempo de ler.
    const risk = cargaRisk(s);
    this.risk = ease(this.risk, risk, dt, risk > this.risk ? 60 : 320);
    this.meter.current?.(o.speed + (s.speed - o.speed) * k, this.risk);
    this.t.cargo.rotation.z = Math.sin(now / 45) * Math.max(0, this.risk - 0.7) * 0.12;
    const m = this.t.all;
    m.position.set(x, Math.abs(Math.sin(now / 60)) * 0.012 * Math.min(1, Math.abs(s.speed) / 8), z);
    m.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    m.rotation.z = ease(m.rotation.z, (s.steer * s.speed) / 2200, dt, 120);
    this.t.cargo.visible = s.stage === 1;
    const [tx, tz] = this.target();
    const on = s.stage < 2;
    this.zone.visible = this.arrow.visible = this.way.visible = on;
    this.arrow.visible = on && !(Math.abs(s.x - tx) <= CARGA.stop && Math.abs(s.y - tz) <= CARGA.stop);
    this.zone.position.set(tx * U, 0.04, tz * U);
    this.arrow.position.set(tx * U, 1.5 + Math.sin(now / 260) * 0.18, tz * U);
    this.arrow.rotation.y = now / 700;
    // A câmera segue por trás, um pouco atrasada, e abre com a velocidade.
    const d = Math.atan2(Math.sin(a - this.eye), Math.cos(a - this.eye));
    this.eye += d * (1 - Math.exp(-dt / 330));
    this.back = ease(this.back, Math.abs(s.speed) / CARGA.top, dt, 500);
    const [cx, cz] = [Math.cos(this.eye), Math.sin(this.eye)];
    const far = 5 + this.back * 1.6;
    const jolt = Math.sin(now / 18) * this.shake * 0.12;
    this.s.look(
      [x - cx * far + jolt, 7.4 + this.back * 1.6, z - cz * far],
      [x + cx * (1.7 + this.back), 0, z + cz * (1.7 + this.back)],
    );
    this.s.light([x - 7, 15, z + 6], [x, 0, z]);
  }
  resize = () => this.s.resize();
  dispose = () => {
    this.engine.stop();
    this.s.dispose();
  };
}

export function Carga({ board }: GameProps<arcade.CargaPublic>) {
  const shell = useShell();
  const [st, setSt] = useState(() => cargaStart(board));
  const [route, setRoute] = useState<P2[]>([]);
  const meter = useRef<Gauge | null>(null);
  const [host, game] = useStage(
    (el, sh) =>
      new Drive(
        el,
        board,
        sh,
        (s, r) => {
          setSt(s);
          setRoute(r);
        },
        meter,
      ),
  );
  const [shout, setShout] = useState<string | null>(null);
  const whole = Math.floor(st.cargo / 10);
  const how = st.stage === 2 ? praiseOf(whole) : null;
  useEffect(() => {
    if (!st.stage) return;
    setShout(st.stage === 1 ? 'Carga no caminhão!' : how ? PRAISE[how].text : 'Entregue!');
  }, [st.stage, how]);
  // Teclado, para quem abre no computador.
  useEffect(() => {
    const on = new Set<string>();
    const set = (e: KeyboardEvent, v: boolean) => {
      if (!e.key.startsWith('Arrow') || !game.current) return;
      if (v) on.add(e.key);
      else on.delete(e.key);
      game.current.steer = (on.has('ArrowRight') ? 3 : 0) - (on.has('ArrowLeft') ? 3 : 0);
      game.current.pedal = on.has('ArrowDown') ? -1 : on.has('ArrowUp') ? 1 : 0;
    };
    const d = (e: KeyboardEvent) => set(e, true);
    const u = (e: KeyboardEvent) => set(e, false);
    window.addEventListener('keydown', d);
    window.addEventListener('keyup', u);
    return () => {
      window.removeEventListener('keydown', d);
      window.removeEventListener('keyup', u);
    };
  }, [game]);
  const left = Math.round(routeLength(route) / 10);
  const [tx, ty] = board.stops[Math.min(1, st.stage)]!;
  const here = Math.abs(st.x - tx) <= CARGA.stop && Math.abs(st.y - ty) <= CARGA.stop;
  const name = CARGA_LOADS[board.load].name;
  const map = (p: P2) => `${8 + (p[0] / 5000) * 76} ${8 + (p[1] / 5000) * 76}`;
  const dot = (p: P2) => ({ cx: map(p).split(' ')[0], cy: map(p).split(' ')[1] });
  return (
    <>
      <div className="arc-canvas" ref={host} />
      <Hud>
        <Clock seconds={CARGA.seconds} always onEnd={() => game.current?.finish()} />
        <Chip icon={<Package size={20} />} note={st.stage ? name.toLowerCase() : undefined}>
          {st.stage ? `${Math.round(st.cargo / 10)}%` : `Buscar ${name.toLowerCase()}`}
        </Chip>
        <Gap />
        <Chip icon={<MapPin size={20} />}>{left} m</Chip>
      </Hud>
      {here && st.stage < 2 ? <div className="cg-where">Pare aqui</div> : null}
      <svg className="cg-map" viewBox="0 0 92 92" aria-hidden="true">
        <rect width="92" height="92" fill="rgba(11,16,24,.86)" />
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d={`M${8 + i * 15.2} 8V84M8 ${8 + i * 15.2}H84`}
            stroke="#566174"
            strokeWidth="5"
            strokeLinecap="round"
          />
        ))}
        {route.length > 1 ? (
          <path d={`M${route.map(map).join('L')}`} stroke="#e5bc4b" strokeWidth="3" fill="none" />
        ) : null}
        <circle {...dot([tx, ty])} r="4.5" fill="#e5bc4b" />
        <circle {...dot([st.x, st.y])} r="4.5" fill="#fff" />
      </svg>
      {shout ? (
        <div className="arc-shout" key={shout}>
          {shout}
          {st.stage === 2 ? <small>{whole}% da carga chegou inteira</small> : null}
        </div>
      ) : null}
      <Meter meter={meter} loaded={st.stage === 1} />
      <Wheel turned={shell.turned} onTurn={(v) => game.current && (game.current.steer = v)} />
      <Pedals onPress={(v) => game.current && (game.current.pedal = v)} />
    </>
  );
}

/** Ponto do arco do velocímetro, de 0 (esquerda) a 1 (direita). */
const onArc = (f: number, r = 40) => `${50 - Math.cos(f * Math.PI) * r} ${48 - Math.sin(f * Math.PI) * r}`;
const arc = (a: number, b: number) => `M${onArc(a)}A40 40 0 0 1 ${onArc(b)}`;
/** Velocidade com as zonas da curva e do freio, e o balanço da carga. */
function Meter({ meter, loaded }: { meter: RefObject<Gauge | null>; loaded: boolean }) {
  const needle = useRef<SVGPathElement>(null);
  const bar = useRef<HTMLElement>(null);
  const word = useRef<HTMLElement>(null);
  useEffect(() => {
    meter.current = (speed, risk) => {
      needle.current?.setAttribute(
        'transform',
        `rotate(${(Math.min(1, Math.abs(speed) / CARGA.top) * 180).toFixed(1)} 50 48)`,
      );
      if (!bar.current || !word.current) return;
      const zone = risk >= 1 ? 2 : risk >= 0.7 ? 1 : 0;
      bar.current.style.transform = `scaleX(${Math.min(1, risk / 1.3).toFixed(3)})`;
      bar.current.style.background = ['#43d17a', '#f1bf3b', '#ff6a60'][zone]!;
      const text = ['Carga firme', 'Cuidado', 'Está quebrando!'][zone]!;
      if (word.current.textContent !== text) word.current.textContent = text;
    };
    return () => void (meter.current = null);
  }, [meter]);
  return (
    <div className="cg-meter" aria-hidden="true">
      <svg viewBox="0 0 100 54">
        <path d={arc(0, 14 / 26 - 0.012)} stroke="#43d17a" />
        <path d={arc(14 / 26 + 0.012, 17 / 26 - 0.012)} stroke="#f1bf3b" />
        <path d={arc(17 / 26 + 0.012, 1)} stroke="#ff6a60" />
        <path ref={needle} d="M50 45.5L15 48L50 50.5Z" className="n" />
        <circle cx="50" cy="48" r="4.5" fill="#fff" />
      </svg>
      {loaded ? (
        <>
          <span>
            <i ref={bar} />
          </span>
          <b ref={word}>Carga firme</b>
        </>
      ) : (
        <b>Verde é seguro</b>
      )}
    </div>
  );
}

const FULL = 100;
/** Volante: gira com o dedo e volta ao centro quando ele solta. */
function Wheel({ turned, onTurn }: { turned: boolean; onTurn: (v: number) => void }) {
  const [rot, setRot] = useState(0);
  const grab = useRef<{ a: number; rot: number } | null>(null);
  const angle = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    const [x, y] = [e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)];
    return (Math.atan2(turned ? -x : y, turned ? y : x) * 180) / Math.PI;
  };
  const set = (v: number) => {
    setRot(v);
    onTurn(Math.round((v / FULL) * 4) || 0);
  };
  const off = () => {
    grab.current = null;
    set(0);
  };
  return (
    <div className="cg-hold">
      <div
        className="cg-wheel"
        role="slider"
        aria-label="Volante"
        aria-valuemin={-4}
        aria-valuemax={4}
        aria-valuenow={Math.round((rot / FULL) * 4)}
        style={{ transform: `rotate(${rot}deg)` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          grab.current = { a: angle(e), rot };
        }}
        onPointerMove={(e) => {
          const g = grab.current;
          if (!g) return;
          const a = angle(e);
          const d = ((a - g.a + 540) % 360) - 180;
          const v = Math.max(-FULL, Math.min(FULL, g.rot + d));
          grab.current = { a, rot: v };
          set(v);
        }}
        onPointerUp={off}
        onPointerCancel={off}
        onLostPointerCapture={off}
      />
    </div>
  );
}
/** Os dois pedais: o último encostado vale, e soltar volta ao outro. */
function Pedals({ onPress }: { onPress: (v: -1 | 0 | 1) => void }) {
  const [on, setOn] = useState<number[]>([]);
  const press = (v: -1 | 1, down: boolean) =>
    setOn((l) => (down ? [...l.filter((x) => x !== v), v] : l.filter((x) => x !== v)));
  const now = (on.at(-1) ?? 0) as -1 | 0 | 1;
  const send = useRef(onPress);
  send.current = onPress;
  useEffect(() => {
    send.current(now);
  }, [now]);
  const bind = (v: -1 | 1) => ({
    className: now === v ? 'on' : '',
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      buzz(8);
      press(v, true);
    },
    onPointerUp: () => press(v, false),
    onPointerCancel: () => press(v, false),
    onLostPointerCapture: () => press(v, false),
  });
  return (
    <div className="cg-pedals">
      <button {...bind(-1)}>Freio e ré</button>
      <button {...bind(1)}>Acelera</button>
    </div>
  );
}
