import {
  DIRECTIONS,
  TOUCH_ACTIVITY,
  TOUCH_SECONDS,
  TOUCH_SLACK,
  TOUCHES,
  touchRight,
  type Gesture,
} from '@nd/shared';
import { ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { api, ApiError } from '../../api';
import { buzz, play } from '../../sound';
import { tap } from '../../spy/tap';
import { Spinner, useToast } from '../../ui';

interface Round {
  target: number;
  /** Manda a resposta desta jogada, de 0 a 100 (ou o índice da direção). */
  send: (value: number) => void;
}
const ARROWS = [ArrowLeft, ArrowUp, ArrowRight];
/** Vaivém de 0 a 100, em ida e volta. */
const sweep = (ms: number, turn: number) => {
  const k = (ms / turn) % 2;
  return (k < 1 ? k : 2 - k) * 100;
};
/** Um valor que anda sozinho enquanto `on`. O último fica guardado para a resposta. */
function useRun(on: boolean, at: (ms: number) => number) {
  const [value, setValue] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (!on) return;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function loop(now) {
      last.current = at(Math.max(0, now - t0));
      setValue(last.current);
      raf = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return [value, last] as const;
}

const Track = ({ target, slack, value }: { target: number; slack: number; value: number }) => (
  <>
    <span className="sv-zone" style={{ left: `${target - slack}%`, width: `${slack * 2}%` }} />
    <span className="sv-knob" style={{ left: `${value}%` }} />
  </>
);

function Timing({ target, send }: Round) {
  const [value, last] = useRun(true, (ms) => sweep(ms, 1300));
  return (
    <>
      <div className="sv-track">
        <Track target={target} slack={TOUCH_SLACK.tempo} value={value} />
      </div>
      <button className="sv-go" {...tap(() => send(last.current))}>
        Agora
      </button>
    </>
  );
}

function Hold({ target, send }: Round) {
  const [on, setOn] = useState(false);
  const [value, last] = useRun(on, (ms) => Math.min(100, ms / 22));
  const stop = () => {
    if (!on) return;
    setOn(false);
    send(last.current);
  };
  return (
    <>
      <div className="sv-track">
        <span className="sv-fill" style={{ width: `${value}%` }} />
        <Track target={target} slack={TOUCH_SLACK.segurar} value={value} />
      </div>
      <button
        className="sv-go"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          buzz(10);
          setOn(true);
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') setOn(true);
        }}
        onKeyUp={stop}
        onContextMenu={(e) => e.preventDefault()}
      >
        {on ? 'Solte na marca' : 'Segure'}
      </button>
    </>
  );
}

function Drag({ target, send }: Round) {
  const [value, setValue] = useState(0);
  const held = useRef(false);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!held.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    setValue(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
  };
  return (
    <div
      className="sv-track big"
      role="slider"
      tabIndex={0}
      aria-label="Arraste até a marca"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = true;
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={() => {
        if (!held.current) return;
        held.current = false;
        send(value);
      }}
      onPointerCancel={() => (held.current = false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') setValue((v) => Math.min(100, v + 4));
        else if (e.key === 'ArrowLeft') setValue((v) => Math.max(0, v - 4));
        else if (e.key === 'Enter') send(value);
      }}
    >
      <Track target={target} slack={TOUCH_SLACK.arrastar} value={value} />
    </div>
  );
}

/** Ponto da roda: 0 e 100 no alto, no sentido do relógio. */
const onWheel = (v: number, r: number) => {
  const a = (v / 100) * Math.PI * 2;
  return [60 + Math.sin(a) * r, 60 - Math.cos(a) * r] as const;
};
function Turn({ target, send }: Round) {
  const [value, setValue] = useState(0);
  const last = useRef<number | null>(null);
  const angle = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const a = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2));
    return ((a / (Math.PI * 2)) * 100 + 100) % 100;
  };
  const slack = TOUCH_SLACK.girar;
  const [x1, y1] = onWheel(target - slack, 48);
  const [x2, y2] = onWheel(target + slack, 48);
  const [kx, ky] = onWheel(value, 48);
  return (
    <svg
      className="sv-wheel"
      viewBox="0 0 120 120"
      role="slider"
      tabIndex={0}
      aria-label="Gire até a marca"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = angle(e);
      }}
      onPointerMove={(e) => {
        if (last.current === null) return;
        const a = angle(e);
        // O quanto girou desde o último ponto, pelo caminho mais curto.
        const step = ((a - last.current + 150) % 100) - 50;
        last.current = a;
        setValue((v) => Math.max(0, Math.min(100, v + step)));
      }}
      onPointerUp={() => {
        if (last.current === null) return;
        last.current = null;
        // Um toque sem girar não gasta a jogada.
        if (value > 3) send(value);
      }}
      onPointerCancel={() => (last.current = null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') setValue((v) => Math.min(100, v + 4));
        else if (e.key === 'ArrowLeft') setValue((v) => Math.max(0, v - 4));
        else if (e.key === 'Enter') send(value);
      }}
    >
      <circle cx="60" cy="60" r="48" className="rail" />
      <path d={`M${x1} ${y1}A48 48 0 0 1 ${x2} ${y2}`} className="zone" />
      <line x1="60" y1="60" x2={kx} y2={ky} className="arm" />
      <circle cx={kx} cy={ky} r="11" className="knob" />
    </svg>
  );
}

function Pick({ target, send }: Round) {
  const Sign = ARROWS[target]!;
  return (
    <>
      <span className="sv-sign" role="img" aria-label={DIRECTIONS[target]}>
        <Sign size={44} />
      </span>
      <div className="sv-dirs">
        {DIRECTIONS.map((d, i) => {
          const I = ARROWS[i]!;
          return (
            <button key={d} aria-label={d} {...tap(() => send(i))}>
              <I size={26} />
            </button>
          );
        })}
      </div>
    </>
  );
}
const GAMES: Record<Gesture, (r: Round) => React.JSX.Element> = {
  tempo: Timing,
  segurar: Hold,
  arrastar: Drag,
  girar: Turn,
  escolher: Pick,
};

/** Ajuda na cena: três jogadas curtas. O servidor sorteia os alvos, confere e aplica o bônus. */
export function Touch({ onHit, onDone }: { onHit: () => void; onDone: (passed: boolean) => void }) {
  const toast = useToast();
  const [game, setGame] = useState<{
    id: string;
    service: string;
    gesture: Gesture;
    targets: number[];
  } | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const started = useRef(false);
  const fail = (e: unknown) => {
    toast(e instanceof ApiError ? e.message : 'Não foi possível ajudar agora', 'danger');
    onDone(false);
  };
  useEffect(() => {
    // Começa uma vez só, mesmo com o efeito rodando em dobro no desenvolvimento.
    if (started.current) return;
    started.current = true;
    api<{ sessionId: string; public: { service: string; gesture: Gesture; targets: number[] } }>(
      `/activities/${TOUCH_ACTIVITY}/sessions`,
      { body: {} },
    )
      .then((s) => setGame({ id: s.sessionId, ...s.public }))
      .catch(fail);
  }, []);

  const index = answers.length;
  const over = !!game && index >= game.targets.length;
  const send = (value: number | null) => {
    if (!game || over) return;
    const right = touchRight(game.gesture, game.targets[index]!, value);
    play(right ? 'certo' : 'erro');
    if (right) {
      buzz(20);
      onHit();
    }
    const next = [...answers, value];
    setAnswers(next);
    if (next.length < game.targets.length) return;
    api<{ passed: boolean }>(`/sessions/${game.id}/finish`, { body: { submission: { answers: next } } })
      .then((r) => onDone(r.passed))
      .catch(fail);
  };
  const late = useRef(send);
  late.current = send;
  useEffect(() => {
    if (!game || over) return;
    const t = setTimeout(() => late.current(null), TOUCH_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [index, game]);

  if (!game || over) return <Spinner />;
  const Game = GAMES[game.gesture];
  return (
    <div className="sv-touch">
      <div className="sv-touch-top">
        <b>{TOUCHES[game.service]!.text}</b>
        <span className="sv-dots" aria-label={`Jogada ${index + 1} de ${game.targets.length}`}>
          {game.targets.map((t, i) => (
            <i
              key={i}
              className={
                i < index ? (touchRight(game.gesture, t, answers[i]!) ? 'ok' : 'no') : i === index ? 'on' : ''
              }
            />
          ))}
        </span>
      </div>
      <span className="sv-time" key={index} style={{ animationDuration: `${TOUCH_SECONDS}s` }} />
      <Game key={`jogada${index}`} target={game.targets[index]!} send={send} />
    </div>
  );
}
