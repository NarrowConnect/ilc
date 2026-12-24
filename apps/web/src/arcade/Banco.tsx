import { arcade } from '@nd/shared';
import { Coins, Landmark, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, ball, box, C, cyl, drawn, ease, mesh, put, Scene3D, sign, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { BANCO, BANCO_MOVES, BANCO_NEWS, bancoCan, bancoGrade, bancoStart, bancoStep } = arcade;
const pct = (n: number) => `${(n / 10).toFixed(1).replace('.', ',')}%`;
/** Faixas dos mostradores: inflação de 0 a 10%, emprego de 84% a 99%. */
const INF = (n: number) => Math.max(0, Math.min(1, n / 100));
const JOBS = (n: number) => Math.max(0, Math.min(1, (n - 840) / 150));

class Desk implements Stage {
  private s: Scene3D;
  private dials: { needle: THREE.Group; text: ReturnType<typeof sign>; at: number; to: number }[] = [];
  constructor(host: HTMLElement, st: arcade.BancoState) {
    const s = (this.s = new Scene3D(host, { sky: ['#7fc3ea', '#eef3e8'], shadow: 7 }));
    s.light([-5, 9, 9], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.22, 1],
        [
          [-2.2, 0, 0],
          [2.2, 2.2, 0],
          [0, 2.75, 0],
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
    this.set(st);
    s.run((dt) => {
      for (const d of this.dials) {
        d.at = ease(d.at, d.to, dt, 260);
        d.needle.rotation.z = Math.PI * (1 - d.at);
      }
    });
  }
  set(st: arcade.BancoState) {
    this.dials[0]!.to = INF(st.inf);
    this.dials[1]!.to = JOBS(st.jobs);
    this.dials[0]!.text.set(pct(st.inf));
    this.dials[1]!.text.set(pct(st.jobs));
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
  const [st, setSt] = useState(() => bancoStart(board));
  const [host, desk] = useStage((el) => new Desk(el, bancoStart(board)));
  const [at, setAt] = useState(0);
  const [sum, setSum] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const moves = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const round = board.rounds[at]!;
  const news = BANCO_NEWS[round.news]!;
  const choose = (m: number) => {
    if (!shell.live || picked !== null || !bancoCan(st, m)) return;
    const next = bancoStep(board, st, at, m);
    moves.current.push(m);
    setPicked(m);
    setSt(next);
    setSum(sum + bancoGrade(next));
    desk.current?.set(next);
    const good = bancoGrade(next) >= 80;
    play('carimbo');
    setTimeout(() => play(good ? 'certo' : 'erro'), 250);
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
      <div className="ct-desk bc-desk" key={at}>
        <section className="bc-news">
          <small>Diário Oficial</small>
          <h3>{news.title}</h3>
          <p>
            <Push name="Preços" by={(news.inf * board.force) / 10} />
            <Push name="Emprego" by={(news.jobs * board.force) / 10} />
          </p>
        </section>
        <p className="ct-who" role="status">
          {picked === null ? 'O que o banco faz agora?' : <b>{verdict(st)}</b>}
        </p>
        <div className="ct-lines">
          {round.options.map((m) => {
            const o = BANCO_MOVES[m]!;
            const can = bancoCan(st, m) || picked === m;
            return (
              <button
                key={m}
                disabled={picked !== null || !can}
                className={picked === m ? 'on' : picked !== null || !can ? 'dim' : ''}
                {...tap(() => choose(m))}
              >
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
