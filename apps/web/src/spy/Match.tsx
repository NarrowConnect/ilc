import {
  clueText,
  SPY_BELL,
  SPY_PRISONER,
  SPY_RULES,
  spyPlaceAt,
  spyTask,
  type SpyFrame,
  type SpyPoint,
  type SpyTalk,
  type SpyView,
} from '@nd/shared';
import { Capacitor } from '@capacitor/core';
import {
  Bell,
  DoorOpen,
  Eye,
  Hand,
  Lock,
  LogOut,
  Map as MapIcon,
  Maximize,
  Megaphone,
  RotateCw,
  ScrollText,
  Wrench,
  Zap,
  WifiOff,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useBack } from '../router';
import { Button, Sheet } from '../ui';
import { ArquivoView } from './arquivo-scene';
import type { RoomConnection, RoomState } from './connection';
import { debugStore, spyLog } from './debug';
import { Clock, MapSheet, RoundAction, SabotageNote, SabotageSheet, StageCard } from './hud';
import { Meeting } from './Meeting';
import { lockLandscape } from './landscape';
import { play } from './sound';
import { TaskSheet } from './Tasks';
import { toLocal, useTurned } from './turned';

const STICK = 52;
const DEAD = 0.28;
const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

const near = (a: SpyPoint, b: SpyPoint, d: number) => Math.hypot(a.x - b.x, a.y - b.y) <= d;
/** O que dá para fazer daqui, segundo o último retrato do servidor. */
interface Reach {
  /** Tarefa ou painel de conserto. */
  task: string | null;
  fix: boolean;
  bell: boolean;
  found: boolean;
  target: number | null;
}
const NONE: Reach = { task: null, fix: false, bell: false, found: false, target: null };
function reachOf(f: SpyFrame, v: SpyView): Reach {
  const me = { x: f.me[0], y: f.me[1] };
  const active = v.state === 'ativo';
  let target: number | null = null;
  let best: number = SPY_RULES.arrestRange;
  let found = false;
  for (const [id, x, y] of f.seen) {
    const d = Math.hypot(x - me.x, y - me.y);
    if (id > SPY_PRISONER) found ||= active && id < 200 && d <= SPY_RULES.reportRange;
    else if (v.arrestIn !== null && !v.mates.includes(id) && d <= best) [target, best] = [id, d];
  }
  const fix = active && v.sabotage?.panels.find((id) => near(me, spyTask(id)!, SPY_RULES.useRange));
  return {
    fix: !!fix,
    task: fix || (v.tasks.find((t) => !t.done && near(me, spyTask(t.id)!, SPY_RULES.useRange))?.id ?? null),
    bell: v.sabotage?.kind !== 'alarme' && v.bellIn !== null && near(me, SPY_BELL, SPY_RULES.reportRange),
    found,
    target,
  };
}

/** A partida (doc 39, etapas 2 e 3), sempre na horizontal. */
export default function Match({
  room,
  game,
  talks,
  lost,
  conn,
  frames,
  bug,
  panel,
  onWrite,
  onPerson,
}: {
  room: RoomState;
  /** O que o servidor contou da partida e quando chegou. */
  game: { view: SpyView; at: number } | null;
  talks: SpyTalk[];
  lost: boolean;
  conn: RefObject<RoomConnection | null>;
  /** Por onde os retratos chegam, dez vezes por segundo, sem passar pelo React. */
  frames: RefObject<((f: SpyFrame) => void) | null>;
  bug: ReactNode;
  /** Escrever e agir sobre uma pessoa abrem fora do desenho girado. */
  onWrite: () => void;
  onPerson: (seat: number) => void;
  panel: ReactNode;
}) {
  const turned = useTurned();
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ArquivoView | null>(null);
  const [place, setPlace] = useState('Salão');
  const [broken, setBroken] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [hint, setHint] = useState(true);
  const [stick, setStick] = useState<{ id: number; x: number; y: number; dx: number; dy: number } | null>(
    null,
  );
  const { ping } = useSyncExternalStore(debugStore.subscribe, debugStore.get);
  const hosting = room.you === room.host;
  useBack(true, () => setLeaving(true));

  const v = game?.view;
  const at = game?.at ?? 0;
  const [reach, setReach] = useState<Reach>(NONE);
  const [task, setTask] = useState<string | null>(null);
  const [map, setMap] = useState(false);
  const [sabotaging, setSabotaging] = useState(false);
  const [clue, setClue] = useState<string | null>(null);
  const name = useCallback(
    (s: number) => room.players.find((p) => p.seat === s)?.nickname ?? `Pessoa ${s}`,
    [room],
  );
  const spot = useRef<SpyPoint>({ x: 0, y: 0 });
  const latest = useRef(v);
  latest.current = v;
  const send = useCallback((m: Parameters<RoomConnection['send']>[0]) => conn.current?.send(m), [conn]);
  const onRound = v?.stage === 'ronda';
  const still = lost || leaving || !onRound || !!task || map || sabotaging;
  // Virou assembleia ou fim: as janelas da ronda se fecham.
  useEffect(() => {
    if (onRound) return;
    setTask(null);
    setMap(false);
    setSabotaging(false);
    setReach(NONE);
  }, [onRound]);
  const closeTask = useCallback(() => setTask(null), []);
  const doneTask = useCallback(
    (id: string) => {
      send({ t: 'feita', id });
      setTask(null);
    },
    [send],
  );
  useEffect(() => {
    view.current?.setSpots(
      onRound ? v!.tasks.filter((t) => !t.done).map((t) => spyTask(t.id)!) : [],
      !!v && v.state !== 'ativo',
    );
  }, [v, onRound]);
  // Portas, painéis e escuro.
  const sab = v?.sabotage;
  useEffect(() => {
    const active = v?.state === 'ativo';
    view.current?.setSabotage(
      sab?.doors ?? [],
      sab && active ? sab.panels.map((id) => spyTask(id)!) : [],
      sab?.kind === 'luzes' && active && v?.role === 'guarda',
    );
    // Alguém consertou antes: a janela do painel se fecha.
    setTask((t) => (t && !v?.tasks.some((x) => x.id === t) && !sab?.panels.includes(t) ? null : t));
  }, [v, sab]);
  useEffect(() => {
    if (sab?.kind !== 'alarme') return;
    play('alarme');
    const t = setInterval(() => play('alarme'), 1500);
    return () => clearInterval(t);
  }, [sab?.kind]);

  // Sons e avisos: só do que esta pessoa já sabe pela própria tela.
  const before = useRef<SpyView | null>(null);
  useEffect(() => {
    const o = before.current;
    before.current = v ?? null;
    if (!v) return;
    if (v.stage !== o?.stage) {
      if (v.stage === 'papel') play(v.role === 'guarda' ? 'papelGuarda' : 'papelInfiltrado');
      if (v.stage === 'assembleia') play('sino');
      if (v.stage === 'fim' && v.end) play(v.end.winner === v.role ? 'venceu' : 'perdeu');
    }
    // Quem acabou de voltar de uma queda não ouve tudo de uma vez.
    if (!o) return;
    if (v.state === 'preso' && o.state === 'ativo') play('preso');
    if (v.sabotage && !o.sabotage && (v.sabotage.kind === 'luzes' || v.role === 'infiltrado'))
      if (v.sabotage.kind !== 'alarme') play(v.sabotage.kind);
    if (v.meeting && o.meeting && v.meeting.voted.length > o.meeting.voted.length) play('voto');
    if (v.clues.length > o.clues.length) {
      play('pista');
      setClue(clueText(v.clues.at(-1)!, name));
    } else if (v.tasks.filter((t) => t.done).length > o.tasks.filter((t) => t.done).length) play('feita');
  }, [v, name]);
  useEffect(() => {
    if (!clue) return;
    const t = setTimeout(() => setClue(null), 7000);
    return () => clearTimeout(t);
  }, [clue]);

  const state = v?.state;
  useEffect(() => {
    if (state === 'preso') navigator.vibrate?.(200);
  }, [state]);

  // ─── Direção: uma só, venha do dedo ou do teclado ───
  const want = useRef({ x: 0, y: 0 });
  const sent = useRef({ x: 0, y: 0, at: 0 });
  const frozen = useRef(still);
  frozen.current = still;
  const steer = useCallback((x: number, y: number) => {
    if (frozen.current) x = y = 0;
    const len = Math.hypot(x, y);
    // 32 direções bastam ao dedo e poupam mensagens.
    const a = Math.round((Math.atan2(y, x) / Math.PI) * 16) * (Math.PI / 16);
    want.current = len < DEAD ? { x: 0, y: 0 } : { x: Math.cos(a), y: Math.sin(a) };
    view.current?.setDir(want.current.x, want.current.y);
  }, []);
  useEffect(() => {
    const t = setInterval(() => {
      const { x, y } = want.current;
      const s = sent.current;
      const now = Date.now();
      if (x === s.x && y === s.y && (!(x || y) || now - s.at < 500)) return;
      sent.current = { x, y, at: now };
      conn.current?.send({ t: 'andar', x, y });
    }, 80);
    return () => clearInterval(t);
  }, [conn]);

  useEffect(() => {
    const down = new Set<string>();
    const apply = () => {
      let x = 0;
      let y = 0;
      for (const k of down) {
        x += KEYS[k]![0];
        y += KEYS[k]![1];
      }
      steer(x, y);
    };
    const on = (e: KeyboardEvent) => {
      if (!KEYS[e.code] || (e.target as HTMLElement).matches?.('input, textarea')) return;
      e.preventDefault();
      if (e.type === 'keydown') down.add(e.code);
      else down.delete(e.code);
      apply();
    };
    const stop = () => {
      down.clear();
      setStick(null);
      steer(0, 0);
    };
    window.addEventListener('keydown', on);
    window.addEventListener('keyup', on);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      window.removeEventListener('keydown', on);
      window.removeEventListener('keyup', on);
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [steer]);

  // Janela aberta, assembleia ou conexão caída: o boneco não segue andando sozinho.
  useEffect(() => {
    if (!still) return;
    setStick(null);
    steer(0, 0);
  }, [still, steer]);

  // ─── Cena ───
  useEffect(() => {
    let v: ArquivoView;
    try {
      v = new ArquivoView(canvas.current!, (p) => {
        spot.current = p;
        setPlace(spyPlaceAt(p.x, p.y));
      });
    } catch {
      spyLog('Este aparelho não abriu o 3D');
      setBroken(true);
      return;
    }
    view.current = v;
    frames.current = (f) => {
      v.frame(f);
      const now = latest.current;
      if (now?.stage !== 'ronda') return;
      const r = reachOf(f, now);
      setReach((o) =>
        o.task === r.task &&
        o.fix === r.fix &&
        o.bell === r.bell &&
        o.found === r.found &&
        o.target === r.target
          ? o
          : r,
      );
    };
    const wake = setInterval(() => conn.current?.ping(), 2000);
    const t = setTimeout(() => setHint(false), 5000);
    return () => {
      clearInterval(wake);
      clearTimeout(t);
      frames.current = null;
      view.current = null;
      v.dispose();
    };
  }, [frames, conn]);
  useEffect(() => view.current?.setPing(ping), [ping]);
  useEffect(() => view.current?.resize(), [turned]);
  useEffect(() => {
    view.current?.setPeople(
      room.you,
      new Map(room.players.map((p) => [p.seat, { name: p.nickname, look: p.look }])),
    );
  }, [room]);

  // ─── Tela cheia, onde o navegador aceita girar ───
  const canFull = !Capacitor.isNativePlatform() && document.fullscreenEnabled;
  const goFull = async () => {
    try {
      await document.documentElement.requestFullscreen();
      await (screen.orientation as LockableOrientation).lock?.('landscape');
    } catch {
      spyLog('O navegador não girou a tela');
    }
  };
  useEffect(() => {
    lockLandscape(true);
    return () => lockLandscape(false);
  }, []);
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    },
    [],
  );

  const touch = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointerdown') {
      if (stick) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setHint(false);
      const box = e.currentTarget.getBoundingClientRect();
      const at = toLocal(turned.on, e.clientX - (turned.on ? box.right : box.left), e.clientY - box.top);
      setStick({ id: e.pointerId, ...at, dx: 0, dy: 0 });
      from.current = { x: e.clientX, y: e.clientY };
      return;
    }
    if (stick?.id !== e.pointerId) return;
    if (e.type !== 'pointermove') {
      setStick(null);
      steer(0, 0);
      return;
    }
    const d = toLocal(turned.on, e.clientX - from.current.x, e.clientY - from.current.y);
    const k = Math.min(1, STICK / Math.max(1, Math.hypot(d.x, d.y)));
    setStick({ ...stick, dx: d.x * k, dy: d.y * k });
    steer((d.x * k) / STICK, (d.y * k) / STICK);
  };
  const from = useRef({ x: 0, y: 0 });

  const inMeeting = v?.stage === 'assembleia' && !!v.meeting;
  const exit = (
    <button className="iconbtn" aria-label="Sair da ronda" onClick={() => setLeaving(true)}>
      <DoorOpen size={22} />
    </button>
  );
  return (
    <div
      className={`match ${turned.on ? 'turned' : ''}`}
      style={
        turned.on
          ? { width: turned.h, height: turned.w, transform: `translateX(${turned.w}px) rotate(90deg)` }
          : undefined
      }
    >
      <canvas ref={canvas} aria-label="Arquivo Nacional visto do alto" />
      <div
        className="match-pad"
        onPointerDown={touch}
        onPointerMove={touch}
        onPointerUp={touch}
        onPointerCancel={touch}
      >
        <span
          className={`match-stick ${stick ? 'on' : ''}`}
          style={stick ? { left: stick.x, top: stick.y, bottom: 'auto' } : undefined}
        >
          <i style={stick ? { transform: `translate(${stick.dx}px, ${stick.dy}px)` } : undefined} />
        </span>
      </div>

      <div className="match-bar">
        {inMeeting ? <span /> : exit}
        <div className="match-top">
          <strong>{place}</strong>
          {v && onRound ? (
            <>
              <Clock left={v.left} at={at} />
              <span
                className="match-prog"
                role="progressbar"
                aria-label="Tarefas dos guardas"
                aria-valuenow={v.progress[0]}
                aria-valuemax={v.progress[1]}
              >
                <i style={{ width: `${(v.progress[0] / Math.max(1, v.progress[1])) * 100}%` }} />
              </span>
            </>
          ) : null}
        </div>
        <span className="match-right">
          {onRound ? (
            <button className="iconbtn" aria-label="Mapa e tarefas" onClick={() => setMap(true)}>
              <MapIcon size={20} />
            </button>
          ) : null}
          {canFull && !document.fullscreenElement ? (
            <button className="iconbtn" aria-label="Tela cheia" onClick={() => void goFull()}>
              <Maximize size={20} />
            </button>
          ) : null}
          {inMeeting ? null : bug}
        </span>
      </div>

      {v && onRound ? <SabotageNote view={v} at={at} /> : null}
      {v && onRound ? (
        <div className="match-acts">
          {v.role === 'infiltrado' && v.state === 'ativo' && room.rules.sabotage ? (
            <RoundAction
              icon={<Zap size={28} />}
              label="Sabotar"
              wait={v.sabotageIn ?? 0}
              at={at}
              disabled={v.sabotageIn === null}
              onPress={() => setSabotaging(true)}
            />
          ) : null}
          {v.arrestIn !== null ? (
            <RoundAction
              icon={<Lock size={28} />}
              label="Prender"
              tone="arrest"
              wait={v.arrestIn}
              at={at}
              disabled={!reach.target}
              onPress={() => reach.target && send({ t: 'prender', seat: reach.target })}
            />
          ) : null}
          {reach.found ? (
            <RoundAction
              icon={<Megaphone size={28} />}
              label="Avisar"
              tone="main"
              at={at}
              onPress={() => send({ t: 'avisar' })}
            />
          ) : reach.bell && !reach.task ? (
            <RoundAction
              icon={<Bell size={28} />}
              label="Tocar o sino"
              tone="main"
              wait={v.bellIn ?? 0}
              at={at}
              onPress={() => send({ t: 'sino' })}
            />
          ) : (
            <RoundAction
              icon={reach.fix ? <Wrench size={28} /> : <Hand size={28} />}
              label={reach.fix ? 'Consertar' : v.role === 'infiltrado' ? 'Fingir' : 'Tarefa'}
              tone="main"
              at={at}
              disabled={!reach.task}
              onPress={() => {
                if (!reach.task) return;
                send({ t: 'tarefa', id: reach.task });
                setTask(reach.task);
              }}
            />
          )}
        </div>
      ) : null}
      {v?.stage === 'assembleia' && v.meeting ? (
        <Meeting
          key={v.meeting.by}
          room={room}
          view={v}
          at={at}
          talks={talks}
          act={send}
          onWrite={onWrite}
          onPerson={onPerson}
          right={
            <>
              {bug}
              {exit}
            </>
          }
        />
      ) : v && !onRound ? (
        <StageCard
          room={room}
          view={v}
          onLobby={hosting && v.stage === 'fim' ? () => send({ t: 'encerrar' }) : undefined}
        />
      ) : null}

      {lost ? (
        <div className="match-note" role="status">
          <WifiOff size={18} /> Voltando para a ronda…
        </div>
      ) : broken ? (
        <div className="match-note" role="alert">
          Este aparelho não conseguiu abrir o mapa em 3D.
        </div>
      ) : clue && onRound ? (
        <div className="match-note clue" role="status">
          <ScrollText size={18} /> {clue}
        </div>
      ) : v && onRound && v.state !== 'ativo' ? (
        <div className="match-note" role="status">
          {v.state === 'preso' ? <Lock size={18} /> : <Eye size={18} />}
          {v.role === 'infiltrado'
            ? 'Você está fora. Observe até o fim.'
            : 'Você está fora, mas suas tarefas ainda contam.'}
        </div>
      ) : hint && onRound ? (
        <div className="match-note" role="status">
          {turned.on ? (
            <>
              <RotateCw size={18} /> Vire o celular e arraste o polegar esquerdo para andar
            </>
          ) : (
            <>
              <Eye size={18} /> Arraste no lado esquerdo para andar. Você só vê o que está à vista
            </>
          )}
        </div>
      ) : null}

      <TaskSheet id={task} onClose={closeTask} onDone={doneTask} />
      <MapSheet
        open={map}
        onClose={() => setMap(false)}
        me={spot.current}
        seat={room.you}
        tasks={v?.tasks ?? []}
        panels={v?.state === 'ativo' ? (sab?.panels ?? []) : []}
        clues={v?.clues ?? []}
        name={name}
      />
      <SabotageSheet
        open={sabotaging}
        onClose={() => setSabotaging(false)}
        onPick={(kind, where) => {
          send({ t: 'sabotar', kind, ...(where ? { room: where } : {}) });
          setSabotaging(false);
        }}
      />
      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Sair da ronda?">
        <div className="stack">
          {v && v.stage !== 'fim' ? <p className="sm">Quem sai antes do fim fica sem prêmio.</p> : null}
          <Button block variant="danger" onClick={() => conn.current?.send({ t: 'sair' })}>
            <LogOut size={18} /> Sair da sala
          </Button>
          {hosting ? (
            <Button block variant="secondary" onClick={() => conn.current?.send({ t: 'encerrar' })}>
              Encerrar e levar todos à sala de espera
            </Button>
          ) : null}
          <Button block variant="ghost" onClick={() => setLeaving(false)}>
            Continuar na ronda
          </Button>
        </div>
      </Sheet>
      {panel}
    </div>
  );
}
