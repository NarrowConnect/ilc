import { spyPlaceAt, type SpyFrame } from '@nd/shared';
import { Capacitor } from '@capacitor/core';
import { DoorOpen, Eye, LogOut, Maximize, RotateCw, WifiOff } from 'lucide-react';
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

/** A ronda (doc 39, etapa 2): andar pelo Arquivo, sempre na horizontal. */
export default function Match({
  room,
  lost,
  conn,
  frames,
  bug,
  panel,
}: {
  room: RoomState;
  lost: boolean;
  conn: RefObject<RoomConnection | null>;
  /** Por onde os retratos chegam, dez vezes por segundo, sem passar pelo React. */
  frames: RefObject<((f: SpyFrame) => void) | null>;
  bug: ReactNode;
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

  // ─── Direção: uma só, venha do dedo ou do teclado ───
  const want = useRef({ x: 0, y: 0 });
  const sent = useRef({ x: 0, y: 0, at: 0 });
  const steer = useCallback((x: number, y: number) => {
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

  // Janela aberta ou conexão caída: o boneco não segue andando sozinho.
  useEffect(() => {
    if (!lost && !leaving) return;
    setStick(null);
    steer(0, 0);
  }, [lost, leaving, steer]);

  // ─── Cena ───
  useEffect(() => {
    let v: ArquivoView;
    try {
      v = new ArquivoView(canvas.current!, (p) => setPlace(spyPlaceAt(p.x, p.y)));
    } catch {
      spyLog('Este aparelho não abriu o 3D');
      setBroken(true);
      return;
    }
    view.current = v;
    frames.current = (f) => v.frame(f);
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
    view.current?.setPeople(room.you, new Map(room.players.map((p) => [p.seat, p.nickname])));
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
        <button className="iconbtn" aria-label="Sair da ronda" onClick={() => setLeaving(true)}>
          <DoorOpen size={22} />
        </button>
        <strong role="status">{place}</strong>
        <span className="match-right">
          {canFull && !document.fullscreenElement ? (
            <button className="iconbtn" aria-label="Tela cheia" onClick={() => void goFull()}>
              <Maximize size={20} />
            </button>
          ) : null}
          {bug}
        </span>
      </div>

      {lost ? (
        <div className="match-note" role="status">
          <WifiOff size={18} /> Voltando para a ronda…
        </div>
      ) : broken ? (
        <div className="match-note" role="alert">
          Este aparelho não conseguiu abrir o mapa em 3D.
        </div>
      ) : hint ? (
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

      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Sair da ronda?">
        <div className="stack">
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
