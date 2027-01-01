import { arcade } from '@nd/shared';
import { Handshake } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import {
  bake,
  ball,
  box,
  C,
  cyl,
  ease,
  HAIRS,
  mesh,
  person,
  put,
  rod,
  Scene3D,
  SKINS,
  THREE,
  town,
} from './kit';
import type { Person } from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { PRAISE, PRAISE_TOP, praiseOf, usePraise } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { ACORDO_STORIES, acordoReact, acordoTries } = arcade;
/** O motivo da briga, em miniatura, no meio da mesa. A ordem segue ACORDO_STORIES. */
const PROPS: ((g: THREE.Group) => void)[] = [
  (g) => {
    put(rod([-0.12, 0.2, 0], [-0.06, 0.85, 0], 0.055, C.wood), -0.09, 0.52, 0, g);
    for (const [x, y, r] of [
      [-0.2, 1.05, 0.3],
      [0.12, 1, 0.27],
      [-0.05, 1.27, 0.24],
    ] as const)
      put(mesh(new THREE.IcosahedronGeometry(r, 1), C.leaf), x, y, 0, g);
    for (const x of [-0.28, 0, 0.2]) put(ball(0.055, C.gold), x, 1 + x / 3, 0.26, g);
  },
  (g) => {
    put(cyl(0.26, 0.26, 0.3, C.red), 0, 0.45, 0, g);
    put(cyl(0.27, 0.27, 0.04, '#fbfaf6'), 0, 0.61, 0, g);
    for (const x of [-0.34, 0.34]) {
      put(cyl(0.02, 0.02, 0.6, '#8390a6'), x, 0.5, -0.1, g);
      put(cyl(0.17, 0.17, 0.03, C.gold), x, 0.82, -0.1, g).rotation.x = 0.3;
    }
  },
  (g) => {
    put(box(0.5, 0.24, 0.22, '#a56b3e', 0.09), 0, 0.5, 0, g);
    put(box(0.24, 0.24, 0.22, '#a56b3e', 0.08), 0.32, 0.66, 0, g);
    put(box(0.14, 0.1, 0.12, '#2c2320', 0.04), 0.47, 0.61, 0, g);
    for (const x of [-0.18, 0.18])
      for (const z of [-0.07, 0.07]) put(cyl(0.04, 0.04, 0.26, '#a56b3e'), x, 0.33, z, g);
    put(cyl(0.03, 0.02, 0.24, '#a56b3e'), -0.29, 0.64, 0, g).rotation.z = 0.7;
    for (const x of [-0.45, 0.6]) put(ball(0.08, C.pink), x, 0.3, 0.35, g);
  },
  (g) => {
    put(box(0.9, 0.22, 0.42, C.roofBlue, 0.08), 0, 0.42, 0, g);
    put(box(0.5, 0.2, 0.38, C.glass, 0.07), -0.03, 0.6, 0, g);
    for (const x of [-0.28, 0.28])
      for (const z of [-0.2, 0.2])
        put(cyl(0.1, 0.1, 0.07, '#232935'), x, 0.33, z, g).rotation.x = Math.PI / 2;
    put(cyl(0.025, 0.025, 0.7, '#8390a6'), 0.62, 0.58, 0.2, g);
    put(box(0.24, 0.24, 0.03, C.roofBlue, 0.02), 0.62, 0.95, 0.2, g);
  },
  (g) => {
    for (let l = 0; l < 4; l++)
      for (let i = 0; i < 4 - (l > 2 ? 1 : 0); i++)
        put(
          box(0.23, 0.12, 0.2, l % 2 ? '#c4653f' : '#b5563a', 0.02),
          -0.36 + i * 0.25 + (l % 2) * 0.08,
          0.29 + l * 0.13,
          0,
          g,
        );
    put(cyl(0.15, 0.11, 0.24, C.gold), 0.5, 0.34, 0.25, g);
  },
  (g) => {
    put(box(1, 0.16, 0.6, '#7a5133', 0.04), 0, 0.3, 0, g);
    for (let i = 0; i < 8; i++) {
      const [x, z] = [-0.36 + (i % 4) * 0.24, i < 4 ? -0.14 : 0.14];
      put(mesh(new THREE.ConeGeometry(0.09, 0.22, 7), C.leaf), x, 0.47, z, g);
      if (i % 2) put(ball(0.05, C.red), x, 0.5, z + 0.07, g);
    }
  },
];

/** Os dois vizinhos à mesa redonda. */
class Table implements Stage {
  private s: Scene3D;
  private folk: Person[];
  private mood = [50, 50];
  private deal = false;
  private t = 0;
  constructor(host: HTMLElement, p: arcade.AcordoPublic) {
    const s = (this.s = new Scene3D(host, { sky: ['#7fc3ea', '#e9f4ee'], shadow: 6 }));
    s.light([-5, 9, 9], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.42, 1],
        [
          [-1.9, 0.1, 0.9],
          [1.9, 0.1, 0.9],
          [0, 2.1, -0.9],
          [0, -0.1, 1.9],
        ],
        62,
        6,
        34,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(30, 0.2, 30, '#a8764c'), 0, -1.15, 0, g);
    for (const k of [-1, 1]) put(box(9, 14, 0.4, '#e9dcc0'), k * 7.1, 3, -4.5, g);
    put(box(6, 3, 0.4, '#e9dcc0'), 0, -0.1, -4.5, g);
    put(box(5.4, 0.16, 0.6, '#fbfaf6', 0.03), 0, 1.45, -4.3, g);
    for (const x of [-2.6, 0, 2.6]) put(box(0.12, 7, 0.2, '#fbfaf6', 0.03), x, 4.5, -4.4, g);
    put(cyl(2.1, 2.1, 0.18, '#a8764c', 48), 0, 0.02, 0.6, g);
    put(cyl(0.4, 0.6, 2.4, '#8a5f3d'), 0, -1.3, 0.6, g);
    put(box(2.9, 0.12, 1.3, C.grass, 0.05), 0, 0.17, 0.8, g);
    for (let i = 0; i < 3; i++) put(box(0.07, 0.3, 0.2, '#fbfaf6', 0.015), 0, 0.37, 1.06 + i * 0.16, g);
    const it = new THREE.Group();
    PROPS[p.story]!(it);
    put(it, 0, 0, 0.72, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'casa', x: -0.98, z: 0.8, y: 0.22, s: 0.8 },
        { kind: 'sobrado', x: 0.98, z: 0.8, y: 0.22, s: 0.8 },
        { kind: 'tribunal', x: 0, z: -15, y: 0.6, s: 2.6 },
      ]),
    );
    this.folk = p.sides.map((q, i) => {
      const f = put(
        person({
          skin: SKINS[q.look.skin]!,
          hair: HAIRS[q.look.hair]!,
          style: q.look.style,
          glasses: q.look.glasses,
          shirt: i ? C.purple : C.orange,
          pants: '#3b4a66',
        }),
        i ? 1.15 : -1.15,
        -0.95,
        -1,
        s.scene,
      );
      f.scale.setScalar(1.5);
      f.rotation.y = i ? -0.3 : 0.3;
      return f;
    });
    s.run((dt) => {
      this.t += dt;
      this.folk.forEach((f, i) => {
        const m = this.mood[i]!;
        // Contente: braços soltos e aceno. Bravo: braços à frente e cabeça de lado a lado.
        const [a, b] = f.joints.arms;
        a.rotation.x = ease(
          a.rotation.x,
          this.deal ? -2.6 + Math.sin(this.t / 130) * 0.2 : m < 55 ? -1.1 : -0.3,
          dt,
          120,
        );
        b.rotation.x = ease(
          b.rotation.x,
          this.deal ? -2.6 - Math.sin(this.t / 130) * 0.2 : m < 55 ? -1.1 : -0.3,
          dt,
          120,
        );
        f.joints.head.rotation.y = Math.sin(this.t / (m < 55 ? 190 : 900) + i) * (m < 55 ? 0.24 : 0.12);
        f.joints.head.rotation.x = ease(
          f.joints.head.rotation.x,
          m >= 100 ? Math.sin(this.t / 160) * 0.16 : 0,
          dt,
          60,
        );
      });
    });
  }
  react(a: number, b: number, deal: boolean) {
    this.mood = [a, b];
    this.deal = deal;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Acordo({ board }: GameProps<arcade.AcordoPublic>) {
  const shell = useShell();
  const [praise, say] = usePraise();
  const story = ACORDO_STORIES[board.story]!;
  const [host, table] = useStage((el) => new Table(el, board));
  const [plan, setPlan] = useState<(number | null)[]>([null, null, null]);
  const [tries, setTries] = useState(0);
  const [last, setLast] = useState<{ plan: string; sides: ReturnType<typeof acordoReact> } | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const moves = useRef<number[][]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const ready = !plan.includes(null) && !end;
  const done = end && last?.sides.every((s) => s.ok) ? praiseOf(arcade.ACORDO_SCORE[tries - 1]!) : null;
  const same = last?.plan === plan.join();
  const propose = () => {
    if (!shell.live || !ready || same) return;
    const p = plan as number[];
    const sides = acordoReact(board, p);
    const deal = sides.every((s) => s.ok);
    moves.current.push(p);
    setTries(tries + 1);
    setLast({ plan: p.join(), sides });
    table.current?.react(sides[0].mood, sides[1].mood, deal);
    play('carimbo');
    if (deal || tries + 1 >= acordoTries(board)) {
      setEnd(deal ? 'Acordo fechado!' : 'Sem acordo hoje');
      setTimeout(() => play(deal ? 'venceu' : 'perdeu'), 250);
      timer.current = setTimeout(() => shell.finish(moves.current), 2000);
    } else {
      const near = sides.some((s) => s.ok);
      setTimeout(() => (near ? miss(true) : play('pista')), 250);
      const open = sides.findIndex((s) => !s.ok);
      if (near) say('pouco', `Só falta agradar a ${board.sides[open]!.name}`, 'Quase!');
      buzz(30);
    }
  };
  return (
    <>
      <div className="ca-half ac-half" ref={host} />
      <Hud>
        <Chip icon={<Handshake size={20} />} note={`de ${acordoTries(board)}`}>
          {Math.min(tries + (end ? 0 : 1), acordoTries(board))}
        </Chip>
        <Gap />
        <Clock seconds={150} always onEnd={() => shell.finish(moves.current)} />
      </Hud>
      {end ? (
        <div className="arc-shout ac-shout">
          {end}
          {done ? <small>{PRAISE[done].text}</small> : null}
        </div>
      ) : (
        <Pop note={praise} top={PRAISE_TOP} />
      )}
      <div className="ct-desk ac-desk">
        <div className="ac-sides">
          {board.sides.map((s, i) => {
            const r = last?.sides[i];
            return (
              <section key={i} className={r?.ok ? 'ok' : ''}>
                <h3>{s.name}</h3>
                <small>{story.wants[i]}</small>
                <div
                  className="ac-bar"
                  role="meter"
                  aria-valuenow={r?.mood ?? 0}
                  aria-label={`Quanto agrada a ${s.name}`}
                >
                  <i style={{ width: `${r?.mood ?? 0}%`, background: r?.ok ? '#4fae6a' : '#e5b53a' }} />
                </div>
                <em>
                  {!r
                    ? 'Espera a proposta'
                    : r.ok
                      ? 'Aceita'
                      : `Incomoda: ${story.topics[r.sore]!.title.toLowerCase()}`}
                </em>
              </section>
            );
          })}
        </div>
        {story.topics.map((t, k) => (
          <div className="ac-topic" key={k} role="radiogroup" aria-label={t.title}>
            <small>{t.title}</small>
            <div>
              {t.options.map((o, i) => (
                <button
                  key={i}
                  role="radio"
                  aria-checked={plan[k] === i}
                  className={plan[k] === i ? 'on' : ''}
                  {...tap(() => {
                    if (!shell.live || end) return;
                    play('tecla');
                    setPlan(plan.map((v, n) => (n === k ? i : v)));
                  })}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button className="ca-btn main" disabled={!ready || same} {...tap(propose)}>
          {same && !end ? 'Mude algo na proposta' : 'Propor o acordo'}
        </button>
      </div>
    </>
  );
}
