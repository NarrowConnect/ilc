import { arcade } from '@nd/shared';
import {
  Coins,
  Factory,
  Fuel,
  HardHat,
  Hourglass,
  Landmark,
  Luggage,
  Ship,
  ShoppingBag,
  Star,
  TrendingDown,
  TrendingUp,
  Vault,
  Wallet,
  Wheat,
  WheatOff,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import {
  bake,
  ball,
  box,
  C,
  cyl,
  drawn,
  ease,
  HAIRS,
  mesh,
  person,
  put,
  Scene3D,
  sign,
  SKINS,
  Sparks,
  THREE,
  town,
  type Person,
} from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { PRAISE_TOP, praiseOf, usePraise } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { BANCO, BANCO_MOVES, BANCO_NEWS, bancoCan, bancoGrade, bancoStart, bancoStep } = arcade;
const pct = (n: number) => `${(n / 10).toFixed(1).replace('.', ',')}%`;
/** Faixas dos mostradores: inflação de 0 a 10%, emprego de 84% a 99%. */
const INF = (n: number) => Math.max(0, Math.min(1, n / 100));
const JOBS = (n: number) => Math.max(0, Math.min(1, (n - 840) / 150));

/** Desenho e cor de cada notícia e de cada medida, na ordem das regras. */
const NEWS_LOOK: [LucideIcon, string][] = [
  [WheatOff, '#c4572f'],
  [Wheat, '#2f8a57'],
  [Factory, '#6b4aa8'],
  [ShoppingBag, '#c43f6e'],
  [Fuel, '#a83f35'],
  [Ship, '#2f5fb3'],
  [Luggage, '#1f7568'],
  [Wallet, '#8a6420'],
];
const MOVE_LOOK: [LucideIcon, string][] = [
  [TrendingUp, '#c4572f'],
  [TrendingDown, '#2f8a57'],
  [Ship, '#2f5fb3'],
  [HardHat, '#b67a12'],
  [Vault, '#6b4aa8'],
  [Hourglass, '#5a6780'],
];

class Desk implements Stage {
  private s: Scene3D;
  private folk: { p: Person; mood: number; to: number }[] = [];
  private coins: THREE.Mesh[] = [];
  private sparks: Sparks;
  private dials: { needle: THREE.Group; text: ReturnType<typeof sign>; at: number; to: number }[] = [];
  constructor(host: HTMLElement, st: arcade.BancoState) {
    const s = (this.s = new Scene3D(host, { sky: ['#7fc3ea', '#eef3e8'], shadow: 7 }));
    s.light([-5, 9, 9], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.22, 1],
        [
          [-2.35, 0, 0.6],
          [2.35, 2.2, 0.6],
          [0, 2.6, 0],
        ],
        62,
        12,
        34,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(90, 0.2, 60, C.grass), 0, 0.3, -38, g);
    // Janela larga: parede em volta e montantes.
    for (const k of [-1, 1]) put(box(9, 14, 0.4, '#2b4470'), k * 7.7, 1, -4, g);
    put(box(7, 6, 0.4, '#2b4470'), 0, 8.3, -4, g);
    put(box(7, 3, 0.4, '#2b4470'), 0, -1.4, -4, g);
    for (const x of [-3.2, 0, 3.2]) put(box(0.14, 6, 0.3, '#fbfaf6', 0.03), x, 3, -3.9, g);
    put(box(6.6, 0.18, 0.5, '#fbfaf6', 0.03), 0, 0.15, -3.8, g);
    put(box(14, 0.24, 5, '#6d4a31', 0.08), 0, -0.12, 0.9, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'banco_central', x: 0, z: -14, y: 0.4, s: 2.6 },
        { kind: 'arvore', x: -4, z: -13, y: 0.4, s: 2.4 },
        { kind: 'arvore', x: 4, z: -13, y: 0.4, s: 2.4 },
      ]),
    );
    const dial = (x: number, name: string, value: number, good: [number, number]) => {
      const face = drawn(256, 256, (c) => {
        c.fillStyle = '#fbfaf6';
        c.fillRect(0, 0, 256, 256);
        const arc = (a: number, b: number, color: string) => {
          c.strokeStyle = color;
          c.lineWidth = 24;
          c.beginPath();
          c.arc(128, 135, 92, Math.PI * (1 + a), Math.PI * (1 + b));
          c.stroke();
        };
        arc(0, 1, '#d9534b');
        arc(Math.max(0, good[0] - 0.1), Math.min(1, good[1] + 0.1), '#e5b53a');
        arc(good[0], good[1], '#4fae6a');
        c.fillStyle = '#1b2230';
        c.textAlign = 'center';
        c.font = `700 27px ${getComputedStyle(document.body).fontFamily}`;
        c.fillText(name, 128, 216);
      });
      put(cyl(1.02, 1.02, 0.2, C.gold, 48), x, 1.24, 0, s.scene).rotation.x = Math.PI / 2;
      put(mesh(new THREE.CircleGeometry(0.94, 48), face), x, 1.24, 0.11, s.scene).castShadow = false;
      put(box(0.9, 0.22, 0.4, C.goldDark, 0.05), x, 0.1, -0.1, s.scene);
      const needle = new THREE.Group();
      put(box(0.66, 0.05, 0.03, '#1b2230', 0.01), 0.3, 0, 0, needle);
      put(ball(0.075, '#1b2230'), 0, 0, 0, needle);
      put(needle, x, 1.19, 0.17, s.scene);
      const text = put(sign('', 1, 0.36, { color: '#1b2230', size: 82 }), x, 0.94, 0.13, s.scene);
      text.castShadow = false;
      this.dials.push({ needle, text, at: value, to: value });
    };
    dial(-1.08, 'Inflação', INF(st.inf), [INF(BANCO.inflation[0]), INF(BANCO.inflation[1])]);
    dial(1.08, 'Emprego', JOBS(st.jobs), [JOBS(BANCO.jobs), 1]);
    // Quem sente a economia: o padeiro, pelos preços, e o operário, pelo emprego.
    [
      { x: -2.02, shirt: '#fbfaf6', hat: '#fbfaf6', i: 0 },
      { x: 2.02, shirt: C.orange, hat: C.gold, i: 3 },
    ].forEach(({ x, shirt, hat, i }) => {
      const o = person({
        skin: SKINS[i % SKINS.length]!,
        hair: HAIRS[i % HAIRS.length]!,
        style: 0,
        shirt,
        pants: '#3b4a66',
      });
      put(cyl(0.3, i ? 0.32 : 0.25, i ? 0.16 : 0.3, hat), 0, 0.3, 0, o.joints.head);
      put(o, x, -0.02, 0.75, s.scene).scale.setScalar(0.82);
      this.folk.push({ p: o, mood: 0, to: 0 });
    });
    // A reserva em cima da mesa: uma moeda grande por ponto.
    for (let i = 0; i < 5; i++) {
      const c = put(cyl(0.27, 0.27, 0.1, C.gold, 28), 0, 0.06 + i * 0.115, 1.05, s.scene);
      put(cyl(0.2, 0.2, 0.11, C.goldDark, 28), 0, 0, 0, c);
      this.coins.push(c);
    }
    this.sparks = new Sparks(s.scene, 0.07, 60);
    this.set(st);
    s.run((dt, now) => {
      this.sparks.step(dt, 6);
      this.folk.forEach((f, i) => {
        f.mood = ease(f.mood, f.to, dt, 200);
        const up = Math.max(0, f.mood);
        // Contente, pula de braços erguidos; preocupado, abaixa a cabeça.
        f.p.position.y = -0.02 + Math.abs(Math.sin(now / 190 + i)) * 0.13 * up;
        f.p.joints.arms.forEach((a, k) => (a.rotation.z = (k ? 1 : -1) * (0.12 + up * 2.3)));
        f.p.joints.head.rotation.x = Math.max(0, -f.mood) * 0.5;
      });
      for (const d of this.dials) {
        d.at = ease(d.at, d.to, dt, 260);
        d.needle.rotation.z = Math.PI * (1 - d.at);
      }
    });
  }
  set(st: arcade.BancoState) {
    const ok = [st.inf >= BANCO.inflation[0] && st.inf <= BANCO.inflation[1], st.jobs >= BANCO.jobs];
    this.folk.forEach((f, i) => (f.to = ok[i] ? 1 : -1));
    this.coins.forEach((c, i) => (c.visible = i < st.reserve));
    this.dials[0]!.to = INF(st.inf);
    this.dials[1]!.to = JOBS(st.jobs);
    this.dials[0]!.text.set(pct(st.inf));
    this.dials[1]!.text.set(pct(st.jobs));
  }
  party() {
    for (const x of [-1.08, 1.08]) this.sparks.burst([x, 1.6, 0.4], ['#f1bf3b', '#4fae6a', '#ffffff'], 18, 3);
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

/** Força do efeito, em setas: uma, duas ou três. */
function Push({ name, by }: { name: string; by: number }) {
  if (!by) return null;
  const n = Math.abs(by) <= 5 ? 1 : Math.abs(by) <= 11 ? 2 : 3;
  return (
    <span className="bc-push" aria-label={`${name}: ${by > 0 ? 'sobe' : 'desce'}, força ${n} de 3`}>
      {name}
      <i>{(by > 0 ? '▲' : '▼').repeat(n)}</i>
    </span>
  );
}
const verdict = (s: arcade.BancoState) => {
  if (bancoGrade(s) === 100) return 'Tudo na faixa boa';
  if (s.inf > BANCO.inflation[1]) return 'Preços altos demais';
  if (s.jobs < BANCO.jobs) return 'Falta emprego';
  return 'Preços parados demais';
};

export function Banco({ board }: GameProps<arcade.BancoPublic>) {
  const shell = useShell();
  const [praise, say] = usePraise();
  const [st, setSt] = useState(() => bancoStart(board));
  const [host, desk] = useStage((el) => new Desk(el, bancoStart(board)));
  const [at, setAt] = useState(0);
  const [sum, setSum] = useState(0);
  const [log, setLog] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const moves = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const round = board.rounds[at]!;
  const news = BANCO_NEWS[round.news]!;
  const Paper = NEWS_LOOK[round.news]![0];
  const choose = (m: number) => {
    if (!shell.live || picked !== null || !bancoCan(st, m)) return;
    const next = bancoStep(board, st, at, m);
    moves.current.push(m);
    setPicked(m);
    setSt(next);
    setSum(sum + bancoGrade(next));
    setLog([...log, bancoGrade(next)]);
    if (bancoGrade(next) === 100) desk.current?.party();
    desk.current?.set(next);
    const how = praiseOf(bancoGrade(next));
    say(how);
    const good = bancoGrade(next) >= 60;
    play('carimbo');
    setTimeout(() => (good ? hit(how!) : miss(how === 'pouco')), 250);
    if (!good) buzz(50);
    timer.current = setTimeout(() => {
      if (at + 1 >= BANCO.rounds) return shell.finish(moves.current);
      setPicked(null);
      setAt(at + 1);
    }, 1700);
  };
  return (
    <>
      <div className="ca-half bc-half" ref={host} />
      <Hud>
        <Clock seconds={165} onEnd={() => shell.finish(moves.current)} />
        <Chip icon={<Landmark size={20} />} note={`de ${BANCO.rounds}`}>
          {at + 1}
        </Chip>
        <Gap />
        <Chip icon={<Coins size={20} />} note="reserva">
          {st.reserve}
        </Chip>
        <Chip icon={<Star size={20} />}>{Math.round(sum / BANCO.rounds)}</Chip>
      </Hud>
      <Pop note={praise} top={PRAISE_TOP} />
      <div className="ct-desk bc-desk" key={at}>
        <ol className="bc-days" aria-label="Rodadas">
          {board.rounds.map((_, i) => (
            <li
              key={i}
              className={
                i < log.length ? (log[i]! >= 80 ? 'ok' : log[i]! >= 50 ? 'so' : 'bad') : i === at ? 'now' : ''
              }
            />
          ))}
        </ol>
        <section className="bc-news">
          <span className="ico" style={{ background: NEWS_LOOK[round.news]![1] }}>
            <Paper size={30} />
          </span>
          <h3>{news.title}</h3>
          <p>
            <Push name="Preços" by={(news.inf * board.force) / 10} />
            <Push name="Emprego" by={(news.jobs * board.force) / 10} />
          </p>
        </section>
        <p className="ct-who" role="status">
          {picked === null ? (
            'O que o banco faz agora?'
          ) : (
            <b className={log.at(-1)! >= 80 ? 'up' : 'low'}>
              {verdict(st)}: {Math.round(log.at(-1)!)} pontos
            </b>
          )}
        </p>
        <div className="ct-lines">
          {round.options.map((m) => {
            const o = BANCO_MOVES[m]!;
            const can = bancoCan(st, m) || picked === m;
            const [Icon, color] = MOVE_LOOK[m]!;
            return (
              <button
                key={m}
                disabled={picked !== null || !can}
                className={picked === m ? 'on' : picked !== null || !can ? 'dim' : ''}
                {...tap(() => choose(m))}
              >
                <i className="ico" style={{ background: color }}>
                  <Icon size={26} />
                </i>
                <b>{o.title}</b>
                <small>{can ? o.note : 'Sem reserva para isso'}</small>
                <span>
                  <Push name="Preços" by={o.inf} />
                  <Push name="Emprego" by={o.jobs} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
