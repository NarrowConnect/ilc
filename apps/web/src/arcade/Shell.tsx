import { arcade } from '@nd/shared';
import { Pause, Play, Timer, Volume2, VolumeX } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useBack } from '../router';
import { lockLandscape } from '../spy/landscape';
import { play, setSound, useSound, wakeSound } from '../spy/sound';
import { tap } from '../spy/tap';
import { useTurned } from '../spy/turned';
import { Button } from '../ui';
import { Baloes } from './Baloes';
import { Bau } from './Bau';
import { Campo } from './Campo';
import { Carga } from './Carga';
import { Contradicao } from './Contradicao';
import { Corrida } from './Corrida';
import { Dados } from './Dados';
import { Feira } from './Feira';
import { Fronteira } from './Fronteira';
import { Obras } from './Obras';
import { Preco } from './Preco';
import { Rede } from './Rede';
import { Mistura } from './Mistura';
import { Ponte } from './Ponte';
import { Linha } from './Linha';
import { Banco } from './Banco';
import { Acordo } from './Acordo';
import { Radar } from './Radar';
import { Pistas } from './Pistas';
import { Transito } from './Transito';
import { Fumaca } from './Fumaca';
import { Vistoria } from './Vistoria';
import { Coleta } from './Coleta';
import { Separacao } from './Separacao';
import { Plantao } from './Plantao';
import { Raiox } from './Raiox';
import { Trajeto } from './Trajeto';
import { Ponto } from './Ponto';
import { Indicacao } from './Indicacao';
import { Troco } from './Troco';
import { ShellContext, useShell, type GameProps } from './shell-context';
import { startHits, useAmbient, useLastSeconds } from '../sound';
import './arcade.css';

const GAMES: Record<string, ComponentType<GameProps<never>>> = {
  fronteira: Fronteira,
  obras: Obras,
  feira: Feira,
  baloes: Baloes,
  corrida: Corrida,
  carga: Carga,
  dados: Dados,
  rede: Rede,
  bau: Bau,
  preco: Preco,
  contradicao: Contradicao,
  campo: Campo,
  mistura: Mistura,
  ponte: Ponte,
  linha: Linha,
  banco: Banco,
  acordo: Acordo,
  radar: Radar,
  pistas: Pistas,
  transito: Transito,
  fumaca: Fumaca,
  vistoria: Vistoria,
  coleta: Coleta,
  separacao: Separacao,
  plantao: Plantao,
  raiox: Raiox,
  trajeto: Trajeto,
  ponto: Ponto,
  indicacao: Indicacao,
  troco: Troco,
};

/** Casca dos novos mini jogos (doc 42): contagem, relógio, pausa, som, giro da tela e fim. */
export default function ArcadePlay({
  id,
  level,
  board,
  onDone,
  onQuit,
}: {
  id: string;
  level: number;
  board: unknown;
  onDone: (moves: unknown[]) => void;
  onQuit: () => void;
}) {
  const g = arcade.arcadeGame(id)!;
  const Game = GAMES[id]!;
  const [count, setCount] = useState(3);
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState(false);
  const [held, hold] = useState(false);
  const [failed, setFailed] = useState(false);
  const sound = useSound();
  const screen = useTurned();
  const turned = !!g.landscape && screen.on;
  const live = !count && !paused && !held && !ended && !failed;

  useEffect(() => {
    if (paused || !count) return;
    play('tecla');
    const t = setTimeout(() => {
      if (count === 1) play('certo');
      setCount(count - 1);
    }, 700);
    return () => clearTimeout(t);
  }, [count, paused]);

  // Relógio que para com a pausa.
  const spent = useRef(0);
  const since = useRef<number | null>(null);
  useEffect(() => {
    if (!live) return;
    since.current = performance.now();
    return () => {
      spent.current += performance.now() - since.current!;
      since.current = null;
    };
  }, [live]);
  const clock = useCallback(
    () => spent.current + (since.current === null ? 0 : performance.now() - since.current),
    [],
  );

  useAmbient(paused ? 'silencio' : null);
  useEffect(() => {
    startHits(id);
    return () => startHits();
  }, [id]);

  const sent = useRef(false);
  const finish = useCallback(
    (moves: unknown[]) => {
      if (sent.current) return;
      sent.current = true;
      setEnded(true);
      onDone(moves);
    },
    [onDone],
  );

  // Saiu do app no meio: pausa sozinho.
  useEffect(() => {
    const hide = () => document.hidden && !sent.current && setPaused(true);
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  useBack(true, () => setPaused((p) => !p));
  useEffect(() => {
    if (!g.landscape) return;
    lockLandscape(true);
    return () => lockLandscape(false);
  }, [g.landscape]);

  const fail = useCallback(() => setFailed(true), []);
  const shell = useMemo(
    () => ({ live, clock, finish, fail, hold, turned }),
    [live, clock, finish, fail, turned],
  );
  const resume = () => {
    wakeSound();
    setPaused(false);
    if (!count) setCount(3);
  };

  // Fora da página: o jogo cobre a tela inteira, por cima de tudo.
  return createPortal(
    <ShellContext.Provider value={shell}>
      <div
        className={`arc arc-${id} ${turned ? 'turned' : ''}`}
        style={
          turned
            ? { width: screen.h, height: screen.w, transform: `translateX(${screen.w}px) rotate(90deg)` }
            : undefined
        }
      >
        <Game board={board as never} level={level} />
        <button className="arc-pause" aria-label="Pausar" {...tap(() => setPaused(true))}>
          <Pause size={21} />
        </button>
        {count && !paused && !failed ? (
          <div className="arc-count" key={count} role="status">
            {count}
          </div>
        ) : null}
        {failed ? (
          <div className="arc-paused" role="alert">
            <h2 className="title">A cena não abriu</h2>
            <p>Este aparelho não conseguiu abrir o 3D. Feche outros aplicativos e tente de novo.</p>
            <Button block onClick={onQuit}>
              Voltar
            </Button>
          </div>
        ) : paused ? (
          <div className="arc-paused" role="dialog" aria-label="Jogo pausado">
            <h2 className="title">Pausado</h2>
            <Button block onClick={resume}>
              <Play size={18} /> Continuar
            </Button>
            <Button block variant="secondary" onClick={() => setSound(!sound)}>
              {sound ? <Volume2 size={18} /> : <VolumeX size={18} />} {sound ? 'Som ligado' : 'Som desligado'}
            </Button>
            <Button block variant="danger" onClick={onQuit}>
              Sair sem prêmio
            </Button>
          </div>
        ) : null}
      </div>
    </ShellContext.Provider>,
    document.body,
  );
}

/** Linha do alto, ao lado do botão de pausa. */
export const Hud = ({ children }: { children: ReactNode }) => <div className="arc-hud">{children}</div>;
export function Chip({ icon, children, note }: { icon?: ReactNode; children: ReactNode; note?: string }) {
  // Número que sobe dá um pulo: o ponto é visto sem a pessoa parar de olhar o jogo.
  const el = useRef<HTMLElement>(null);
  const last = useRef(children);
  useEffect(() => {
    const was = last.current;
    last.current = children;
    if (typeof children !== 'number' || typeof was !== 'number' || children <= was) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.current?.animate([{ transform: 'scale(1.5)', color: '#f3d27a' }, { transform: 'none' }], {
      duration: 320,
      easing: 'ease-out',
    });
  }, [children]);
  return (
    <div className="arc-chip">
      {icon}
      <b ref={el}>{children}</b>
      {note ? <small>{note}</small> : null}
    </div>
  );
}
export const Gap = () => <span className="grow" />;
/** Dica que some depois de uns segundos de jogo. */
/** `high` fica no meio da tela; `top`, logo abaixo do placar, quando a ação está embaixo. */
export function Tip({ children, high, top }: { children: ReactNode; high?: boolean; top?: boolean }) {
  const { live } = useShell();
  const [off, setOff] = useState(false);
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => setOff(true), 5000);
    return () => clearTimeout(t);
  }, [live]);
  return <div className={`arc-tip ${off ? 'off' : ''} ${high ? 'high' : top ? 'top' : ''}`}>{children}</div>;
}

/** O que o jogo diz na hora do acerto ou do erro. Um `id` novo faz saltar de novo. */
export interface PopNote {
  id: number;
  text: string;
  small?: string;
  tone?: 'ok' | 'bad' | 'gold' | 'soft';
}
export function Pop({ note, top }: { note: PopNote | null; top?: string }) {
  if (!note) return null;
  return (
    <div
      className={`arc-pop ${note.tone ?? 'ok'} ${note.small ? 'more' : ''}`}
      key={note.id}
      role="status"
      style={top ? ({ '--pop': top } as CSSProperties) : undefined}
    >
      {note.text}
      {note.small ? <small>{note.small}</small> : null}
    </div>
  );
}

/**
 * Tempo que falta. Com `always`, aparece sempre; sem, só nos últimos 30 segundos.
 * No fim, encerra com o que já foi jogado.
 */
export function Clock({ seconds, always, onEnd }: { seconds: number; always?: boolean; onEnd: () => void }) {
  const { live, clock } = useShell();
  const [left, setLeft] = useState(seconds);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      const l = Math.max(0, Math.ceil(seconds - clock() / 1000));
      setLeft(l);
      if (!l) {
        clearInterval(t);
        end.current();
      }
    }, 200);
    return () => clearInterval(t);
  }, [live, clock, seconds]);
  useLastSeconds(live ? left : null);
  if (!always && left > 30) return null;
  return (
    <div className={`arc-chip ${left <= 10 ? 'low' : ''}`} role="timer">
      <Timer size={20} />
      <b>
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </b>
    </div>
  );
}
