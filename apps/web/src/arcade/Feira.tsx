import { arcade } from '@nd/shared';
import { Move, Plus, Shuffle, Sparkles, Star } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { Button } from '../ui';
import { crateArt, goalArt, goalName, hammerArt, HELP_NAMES, pieceArt } from './feira-art';
import { Chip, Clock, Hud } from './Shell';
import { useShell, type GameProps } from './shell-context';

const {
  FEIRA,
  FEIRA_HELPS,
  FEIRA_PARCEL,
  FEIRA_PROMO,
  feiraCanHelp,
  feiraDone,
  feiraHelp,
  feiraLeft,
  feiraMoves,
  feiraSpecial,
  feiraStart,
  feiraSwap,
} = arcade;
const N = FEIRA.size;

/** Peça na tela: guarda o mesmo `id` enquanto cai, para deslizar em vez de piscar. */
interface Piece {
  id: number;
  v: number;
  x: number;
  y: number;
  gone?: boolean;
  born?: boolean;
  bad?: [number, number] | undefined;
}
interface Beam extends arcade.FeiraFire {
  id: number;
}
let nextId = 1;
const lay = (grid: number[]): Piece[] =>
  grid.flatMap((v, i) => (v < 0 ? [] : [{ id: nextId++, v, x: i % N, y: Math.floor(i / N) }]));
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const KIND = ['', 'row', 'col', 'basket', 'promo'] as const;
const CHEER = ['', '', 'Boa!', 'Que venda!', 'Feira cheia!', 'Feira lotada!'];

export function Feira({ board }: GameProps<arcade.FeiraPublic>) {
  const shell = useShell();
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
  /** O que a tela mostra agora: acompanha a animação, e não o resultado final da jogada. */
  const [view, setView] = useState(() => ({
    dust: board.dust,
    crate: board.crate,
    net: board.net,
    got: st.current.got,
    points: 0,
  }));
  const [turn, setTurn] = useState(st.current);
  const [held, setHeld] = useState<number | null>(null);
  const [hint, setHint] = useState<number[]>([]);
  const [hammer, setHammer] = useState(false);
  const [beams, setBeams] = useState<Beam[]>([]);
  const [gain, setGain] = useState<{ id: number; n: number; x: number; y: number } | null>(null);
  const [shout, setShout] = useState<{ id: number; text: string } | null>(null);
  const live = useRef(shell.live);
  live.current = shell.live;
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  // Parado por 7 segundos: mostra uma troca possível.
  useEffect(() => {
    if (!shell.live || turn.done) return;
    const t = setTimeout(() => {
      const m = feiraMoves(st.current)[0];
      if (m && !busy.current) setHint([m[0], m[0] + (m[1] ? N : 1)]);
    }, 7000);
    return () => clearTimeout(t);
  }, [shell.live, turn]);

  /** Mostra os passos da jogada, um a um, e fecha com o estado final. */
  const animate = useCallback(
    async (steps: arcade.FeiraStep[], end: arcade.FeiraTurn) => {
      let swept = false;
      for (const e of steps) {
        const k = e.sweep ? 0.62 : 1;
        if (e.sweep && !swept) {
          swept = true;
          setShout({ id: nextId++, text: 'Hora do Feirão!' });
          play('conquista');
          await wait(650);
        }
        if (e.turned.length) {
          const turned = new Map(e.turned);
          show(
            now.current.map((p) => (turned.has(p.y * N + p.x) ? { ...p, v: turned.get(p.y * N + p.x)! } : p)),
          );
          play('habilidade');
          await wait(320 * k);
        }
        const gone = new Set(e.cleared);
        const made = new Map(e.made);
        show(now.current.map((p) => (gone.has(p.y * N + p.x) ? { ...p, gone: true } : p)));
        setBeams(e.fires.map((f) => ({ ...f, id: nextId++ })));
        setView({ dust: e.dust, crate: e.crate, net: e.net, got: e.got, points: e.points });
        if (e.gain && e.cleared.length) {
          const mid = (f: (i: number) => number) =>
            e.cleared.reduce((a, i) => a + f(i), 0) / e.cleared.length;
          setGain({ id: nextId++, n: e.gain, x: mid((i) => i % N), y: mid((i) => Math.floor(i / N)) });
        }
        const strong = e.fires.some((f) => f.kind === 'promo' || f.wide > 0);
        if (e.fires.length) play(strong ? 'racha' : 'lanca');
        else if (made.size) play('habilidade');
        else
          play((['feita', 'certo', 'estrela1', 'estrela2', 'estrela3'] as const)[Math.min(4, e.chain - 1)]!);
        buzz(strong ? [18, 30, 26] : Math.min(40, 6 + e.cleared.length * 3));
        if (!e.sweep && e.chain >= 2) setShout({ id: nextId++, text: CHEER[Math.min(5, e.chain)]! });
        await wait((e.fires.length ? 300 : 190) * k);
        if (!alive.current) return;

        const by = new Map(now.current.map((p) => [p.y * N + p.x, p]));
        const next: Piece[] = [];
        const born = new Set<number>();
        const fresh = Array<number>(N).fill(0);
        e.from.forEach((was, i) => was < 0 && fresh[i % N]!++);
        e.grid.forEach((v, i) => {
          if (v < 0) return;
          const [x, y] = [i % N, Math.floor(i / N)];
          const old = by.get(e.from[i]!);
          if (old) next.push({ ...old, v, x, y, gone: false, born: made.has(e.from[i]!) });
          else {
            const p = { id: nextId++, v, x, y };
            born.add(p.id);
            next.push(p);
          }
        });
        // Nascem acima do tabuleiro e, no quadro seguinte, caem no lugar.
        show(next.map((p) => (born.has(p.id) ? { ...p, y: p.y - Math.max(1, fresh[p.x]!) } : p)));
        await wait(24);
        show(next);
        await wait(230 * k);
        if (!alive.current) return;
      }
      setBeams([]);
      const s = end.state;
      const last = steps.at(-1);
      if (end.shuffled) {
        setShout({ id: nextId++, text: 'Bancas trocadas' });
        play('pasta');
        show(lay(s.grid));
        await wait(250);
      } else if (last && last.crate.some((c, i) => c !== s.crate[i])) {
        // As formigas tomaram mais uma casa.
        play('chiado');
        show(now.current.filter((p) => s.grid[p.y * N + p.x]! >= 0));
      }
      setView({ dust: s.dust, crate: s.crate, net: s.net, got: s.got, points: s.points });
      setTurn(s);
      busy.current = false;
      if (s.done) {
        if (s.won) play('venceu');
        await wait(s.won ? 700 : 500);
        if (alive.current) shell.finish(moves.current);
      } else if (feiraLeft(board, s) <= 3 && feiraLeft(board, s) > 0 && last) {
        const n = feiraLeft(board, s);
        setShout({ id: nextId++, text: n === 1 ? 'Última jogada' : `Faltam ${n} jogadas` });
      }
    },
    [board, shell],
  );

  const swap = useCallback(
    async (cell: number, dir: 0 | 1) => {
      if (busy.current || !live.current || feiraLeft(board, st.current) <= 0) return;
      const [cx, cy] = [cell % N, Math.floor(cell / N)];
      if (dir ? cy === N - 1 : cx === N - 1) return;
      const other = cell + (dir ? N : 1);
      const at = (i: number) => now.current.find((p) => p.y * N + p.x === i);
      const [a, b] = [at(cell), at(other)];
      if (!a || !b) return;
      busy.current = true;
      setHint([]);
      const steps: arcade.FeiraStep[] = [];
      let end: arcade.FeiraTurn;
      try {
        end = feiraSwap(board, st.current, cell, dir, (e) => steps.push(e));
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
      st.current = end.state;
      moves.current.push([cell, dir]);
      // A contagem de jogadas muda já no toque; o resto acompanha a animação.
      setTurn((t) => ({ ...t, used: end.state.used }));
      show(
        now.current.map((p) =>
          p.id === a.id ? { ...p, x: b.x, y: b.y } : p.id === b.id ? { ...p, x: a.x, y: a.y } : p,
        ),
      );
      play('tecla');
      await wait(200);
      await animate(steps, end);
    },
    [board, animate],
  );

  const help = async (k: number, cell = 0) => {
    if (busy.current || !live.current || !feiraCanHelp(board, st.current, k)) return;
    const steps: arcade.FeiraStep[] = [];
    let end: arcade.FeiraTurn;
    try {
      end = feiraHelp(board, st.current, k, cell, (e) => steps.push(e));
    } catch {
      play('erro');
      return;
    }
    busy.current = true;
    setHint([]);
    setHammer(false);
    st.current = end.state;
    moves.current.push([cell, 2 + k]);
    setTurn((t) => ({ ...t, helped: end.state.helped }));
    play(k === 0 ? 'carimbo' : 'habilidade');
    if (k === 1) setShout({ id: nextId++, text: `Mais ${FEIRA.extraMoves} jogadas` });
    await animate(steps, end);
  };

  // Deslizar a partir da peça, ou tocar em duas vizinhas.
  const drag = useRef<{ cell: number; x: number; y: number; size: number } | null>(null);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const size = r.width / N;
    const [x, y] = [Math.floor((e.clientX - r.left) / size), Math.floor((e.clientY - r.top) / size)];
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const cell = y * N + x;
    if (hammer) {
      void help(0, cell);
      return;
    }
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

  const left = feiraLeft(board, turn);
  const done = feiraDone(board, view);
  const [two, three] = board.stars;
  const full = three * 1.1;
  // Acabaram as jogadas, mas ainda há jogadas extras guardadas.
  const offer = left <= 0 && !turn.done && turn === st.current;

  return (
    <>
      <Hud>
        <Chip icon={<Move size={20} />} note={left === 1 ? 'jogada' : 'jogadas'}>
          {Math.max(0, left)}
        </Chip>
        <div className="fe-stars" role="img" aria-label={`${view.points} pontos`}>
          <b>{view.points.toLocaleString('pt-BR')}</b>
          <i style={{ '--v': `${Math.min(100, (view.points / full) * 100)}%` } as CSSProperties} />
          {[0, two, three].map((n, i) => (
            <Star
              key={n}
              size={17}
              className={view.points >= n && (i > 0 || view.points > 0) ? 'on' : ''}
              style={{ left: `calc(12px + (100% - 24px) * ${n / full})` }}
            />
          ))}
        </div>
        <Clock seconds={890} onEnd={() => shell.finish(moves.current)} />
      </Hud>
      <div className="fe-orders" style={{ '--n': board.goals.length } as CSSProperties}>
        {board.goals.map((g, i) => {
          const img = goalArt(g);
          return (
            <div className={`fe-order ${done[i]! >= g.n ? 'ok' : ''}`} key={i}>
              {img ? (
                <img src={img} alt={goalName(g)} />
              ) : (
                <span className={`fe-goal ${g.kind}`} role="img" aria-label={goalName(g)}>
                  {g.kind === 'points' ? <Star size={26} fill="currentColor" /> : <Sparkles size={24} />}
                </span>
              )}
              <b>{done[i]!.toLocaleString('pt-BR')}</b>
              <small>de {g.n.toLocaleString('pt-BR')}</small>
              <i style={{ '--v': `${(done[i]! / g.n) * 100}%` } as CSSProperties} />
            </div>
          );
        })}
      </div>
      <div className={`fe-stall ${beams.some((b) => b.wide > 0 || b.kind === 'promo') ? 'shake' : ''}`}>
        <div
          className={`fe-grid ${hammer ? 'aim' : ''}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {board.holes.map((h, i) => (
            <i
              key={i}
              className={h ? 'fe-cell hole' : `fe-cell ${view.dust[i] ? `dust d${view.dust[i]}` : ''}`}
              style={{ '--x': i % N, '--y': Math.floor(i / N) } as CSSProperties}
            />
          ))}
          {[...pieces]
            .sort((a, b) => a.id - b.id)
            .map((p) => {
              const i = p.y * N + p.x;
              return (
                <div
                  key={p.id}
                  className={[
                    'fe-piece',
                    KIND[feiraSpecial(p.v)],
                    p.v === FEIRA_PROMO || p.v === FEIRA_PARCEL ? 'solo' : '',
                    p.gone ? 'gone' : '',
                    p.born ? 'born' : '',
                    p.bad ? 'bad' : '',
                    held === i ? 'held' : '',
                    hint.includes(i) ? 'hint' : '',
                  ].join(' ')}
                  style={{ '--x': p.x, '--y': p.y, '--dx': p.bad?.[0], '--dy': p.bad?.[1] } as CSSProperties}
                >
                  <img src={pieceArt(p.v)} alt="" draggable={false} />
                </div>
              );
            })}
          {view.crate.map((c, i) =>
            c ? (
              <div
                key={`c${i}-${c}`}
                className="fe-block"
                style={{ '--x': i % N, '--y': Math.floor(i / N) } as CSSProperties}
              >
                <img src={crateArt(c)} alt="" draggable={false} />
              </div>
            ) : null,
          )}
          {view.net.map((n, i) =>
            n ? (
              <div
                key={`n${i}`}
                className="fe-block fe-net"
                style={{ '--x': i % N, '--y': Math.floor(i / N) } as CSSProperties}
              />
            ) : null,
          )}
          {beams.map((b) => (
            <i
              key={b.id}
              className={`fe-beam ${b.kind}`}
              style={
                { '--x': b.cell % N, '--y': Math.floor(b.cell / N), '--w': b.wide * 2 + 1 } as CSSProperties
              }
            />
          ))}
          {gain ? (
            <b className="fe-gain" key={gain.id} style={{ '--x': gain.x, '--y': gain.y } as CSSProperties}>
              +{gain.n}
            </b>
          ) : null}
        </div>
      </div>
      {shout ? (
        <div className="arc-shout" key={shout.id}>
          {shout.text}
        </div>
      ) : null}
      {hammer ? <div className="arc-tip fe-tip">Toque onde o martelo vai bater</div> : null}
      <div className="fe-helps">
        {FEIRA_HELPS.map((h, k) => {
          const n = board.helps[k]! - turn.helped[k]!;
          const can = feiraCanHelp(board, turn, k);
          return (
            <button
              key={h}
              className={k === 0 && hammer ? 'on' : ''}
              disabled={!can}
              aria-label={`${HELP_NAMES[h].name}: ${n}. ${HELP_NAMES[h].text}`}
              {...tap(() => (k === 0 ? can && !busy.current && setHammer((x) => !x) : void help(k)))}
            >
              {k === 0 ? (
                <img src={hammerArt()} alt="" />
              ) : k === 1 ? (
                <Plus size={26} />
              ) : (
                <Shuffle size={24} />
              )}
              <span>{HELP_NAMES[h].name}</span>
              <b>{n}</b>
            </button>
          );
        })}
      </div>
      {offer ? (
        <div className="arc-paused fe-offer" role="dialog" aria-label="Acabaram as jogadas">
          <h2 className="title">Acabaram as jogadas</h2>
          <p>
            Você tem {board.helps[1]} {board.helps[1] === 1 ? 'ajuda' : 'ajudas'} de mais 5 jogadas.
          </p>
          <Button block onClick={() => void help(1)}>
            <Plus size={18} /> Usar e continuar
          </Button>
          <Button block variant="secondary" onClick={() => shell.finish(moves.current)}>
            Encerrar a partida
          </Button>
        </div>
      ) : null}
    </>
  );
}
