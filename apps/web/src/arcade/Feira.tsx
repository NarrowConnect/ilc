import { arcade } from '@nd/shared';
import { Move } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import { goods } from './goods';
import { sprites } from './kit';
import { Chip, Clock, Gap, Hud, Tip } from './Shell';
import { useShell, type GameProps } from './shell-context';

const { FEIRA, feiraMoves, feiraStart, feiraSwap } = arcade;
const N = 7;
const NAMES: Record<string, string> = {
  trigo: 'Trigo',
  farinha: 'Farinha',
  pao: 'Pão',
  tabua: 'Tábua',
  minerio: 'Minério',
  aco: 'Aço',
};
/** Peça na tela: guarda o mesmo `id` enquanto cai, para deslizar em vez de piscar. */
interface Piece {
  id: number;
  v: number;
  x: number;
  y: number;
  gone?: boolean;
  bad?: [number, number];
}
let nextId = 1;
const lay = (grid: number[]): Piece[] =>
  grid.map((v, i) => ({ id: nextId++, v, x: i % N, y: Math.floor(i / N) }));
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export function Feira({ board }: GameProps<arcade.FeiraPublic>) {
  const shell = useShell();
  const art = useMemo(() => sprites(goods(), 160, 0.34), []);
  const st = useRef(feiraStart(board));
  const moves = useRef<[number, number][]>([]);
  const busy = useRef(false);
  const alive = useRef(true);
  const [pieces, setPieces] = useState<Piece[]>(() => lay(board.grid));
  const now = useRef(pieces);
  const show = (p: Piece[]) => {
    now.current = p;
    if (alive.current) setPieces(p);
  };
  const [got, setGot] = useState(st.current.got);
  const [used, setUsed] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const [hint, setHint] = useState<number[]>([]);
  const [shout, setShout] = useState<{ id: number; text: string } | null>(null);
  const live = useRef(shell.live);
  live.current = shell.live;
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  // Parado por 7 segundos: mostra uma troca possível.
  useEffect(() => {
    if (!shell.live) return;
    const t = setTimeout(() => {
      const m = feiraMoves(st.current.grid)[0];
      if (m && !busy.current) setHint([m[0], m[0] + (m[1] ? N : 1)]);
    }, 7000);
    return () => clearTimeout(t);
  }, [shell.live, used, pieces]);

  const swap = useCallback(
    async (cell: number, dir: 0 | 1) => {
      if (busy.current || !live.current) return;
      const [cx, cy] = [cell % N, Math.floor(cell / N)];
      if (dir ? cy === N - 1 : cx === N - 1) return;
      const other = cell + (dir ? N : 1);
      busy.current = true;
      setHint([]);
      const at = (i: number) => now.current.find((p) => p.y * N + p.x === i)!;
      const [a, b] = [at(cell), at(other)];
      const steps: arcade.FeiraStep[] = [];
      let next: arcade.FeiraState;
      try {
        next = feiraSwap(board, st.current, cell, dir, (e) => steps.push(e));
      } catch {
        const [dx, dy] = dir ? [0, 1] : [1, 0];
        const back = (on: boolean) =>
          show(
            now.current.map((p) => ({
              ...p,
              bad: on ? (p.id === a.id ? [dx, dy] : p.id === b.id ? [-dx, -dy] : undefined) : undefined,
            })),
          );
        back(true);
        play('erro');
        await wait(250);
        back(false);
        busy.current = false;
        return;
      }
      st.current = next;
      moves.current.push([cell, dir]);
      setUsed(next.used);
      show(
        now.current.map((p) =>
          p.id === a.id ? { ...p, x: b.x, y: b.y } : p.id === b.id ? { ...p, x: a.x, y: a.y } : p,
        ),
      );
      play('tecla');
      await wait(200);
      for (const [n, e] of steps.entries()) {
        const gone = new Set(e.cleared);
        const made = new Map(e.made);
        show(now.current.map((p) => (gone.has(p.y * N + p.x) ? { ...p, gone: true } : p)));
        setGot(e.got);
        play(made.size || e.cleared.length > 4 ? 'certo' : 'feita');
        buzz(Math.min(40, e.cleared.length * 4));
        if (n > 0) setShout({ id: nextId++, text: n === 1 ? 'Em cadeia!' : `Cadeia de ${n + 1}!` });
        await wait(180);
        const left: Piece[] = [];
        const fresh: Piece[] = [];
        for (let x = 0; x < N; x++) {
          const stay: Piece[] = [];
          for (let y = N - 1; y >= 0; y--) {
            const i = y * N + x;
            const p = now.current.find((q) => q.y === y && q.x === x)!;
            if (made.has(i)) stay.push({ ...p, id: nextId++, v: made.get(i)!, gone: false });
            else if (!gone.has(i)) stay.push(p);
          }
          stay.forEach((p, k) => left.push({ ...p, y: N - 1 - k }));
          const holes = N - stay.length;
          for (let y = 0; y < holes; y++)
            fresh.push({ id: nextId++, v: e.grid[y * N + x]!, x, y: y - holes });
        }
        // Nascem acima do tabuleiro e, no quadro seguinte, caem no lugar.
        const holes = (x: number) => fresh.filter((p) => p.x === x).length;
        show([...left, ...fresh]);
        await wait(24);
        show([...left, ...fresh.map((p) => ({ ...p, y: p.y + holes(p.x) }))]);
        await wait(220);
        if (!alive.current) return;
      }
      if (steps.at(-1)!.grid.some((v, i) => v !== next.grid[i])) {
        setShout({ id: nextId++, text: 'Bancas trocadas' });
        show(lay(next.grid));
      }
      busy.current = false;
      if (next.done) {
        play('venceu');
        await wait(500);
        shell.finish(moves.current);
      }
    },
    [board, shell],
  );

  // Deslizar a partir da peça, ou tocar em duas vizinhas.
  const drag = useRef<{ cell: number; x: number; y: number; size: number } | null>(null);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const size = r.width / N;
    const [x, y] = [Math.floor((e.clientX - r.left) / size), Math.floor((e.clientY - r.top) / size)];
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const cell = y * N + x;
    if (held !== null && held !== cell) {
      const d = cell - held;
      if (Math.abs(d) === N || (Math.abs(d) === 1 && Math.floor(cell / N) === Math.floor(held / N))) {
        setHeld(null);
        void swap(Math.min(cell, held), Math.abs(d) === N ? 1 : 0);
        return;
      }
    }
    setHeld(held === cell ? null : cell);
    drag.current = { cell, x: e.clientX, y: e.clientY, size };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < d.size * 0.38) return;
    drag.current = null;
    setHeld(null);
    const [x, y] = [d.cell % N, Math.floor(d.cell / N)];
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) void swap(d.cell, 0);
      else if (x > 0) void swap(d.cell - 1, 0);
    } else if (dy > 0) void swap(d.cell, 1);
    else if (y > 0) void swap(d.cell - N, 1);
  };

  return (
    <>
      <Hud>
        <Chip icon={<Move size={20} />} note="jogadas">
          {FEIRA.moves - used}
        </Chip>
        <Gap />
        <Clock seconds={235} onEnd={() => shell.finish(moves.current)} />
      </Hud>
      <div className="fe-orders">
        {board.orders.map((o, i) => (
          <div className={`fe-order ${got[i]! >= o.amount ? 'ok' : ''}`} key={o.good}>
            <img src={art[o.good]} alt={NAMES[arcade.FEIRA_GOODS[o.good]!]} />
            <b>{Math.min(got[i]!, o.amount)}</b>
            <small>de {o.amount}</small>
            <i style={{ '--v': `${Math.min(100, (got[i]! / o.amount) * 100)}%` } as CSSProperties} />
          </div>
        ))}
      </div>
      <div className="fe-stall">
        <div
          className="fe-grid"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {[...pieces]
            .sort((a, b) => a.id - b.id)
            .map((p) => {
              const i = p.y * N + p.x;
              return (
                <div
                  key={p.id}
                  className={[
                    'fe-piece',
                    p.v >= 20 ? 'all' : p.v >= 10 ? 'row' : '',
                    p.gone ? 'gone' : '',
                    p.bad ? 'bad' : '',
                    held === i ? 'held' : '',
                    hint.includes(i) ? 'hint' : '',
                  ].join(' ')}
                  style={{ '--x': p.x, '--y': p.y, '--dx': p.bad?.[0], '--dy': p.bad?.[1] } as CSSProperties}
                >
                  <img src={art[p.v % 10]} alt="" draggable={false} />
                </div>
              );
            })}
        </div>
      </div>
      {shout ? (
        <div className="arc-shout" key={shout.id}>
          {shout.text}
        </div>
      ) : null}
      <Tip>Deslize um produto para juntar três iguais</Tip>
    </>
  );
}
