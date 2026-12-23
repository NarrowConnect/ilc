import { SPY_RULES, spyTask, type SpyTaskKind } from '@nd/shared';
import { Anchor, ChevronLeft, ChevronRight, Feather, Key, Landmark, Scale, Stamp, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../ui';

/** As tarefas só usam toques: arrastar confunde quando a tela está desenhada girada. */
const pick = (n: number) => Math.floor(Math.random() * n);

/** Carimbar o lugar marcado em cada papel. */
function Stamping({ done }: { done: () => void }) {
  const ALL = 6;
  const [n, setN] = useState(0);
  const [at, setAt] = useState({ x: 50, y: 50 });
  const next = () => {
    if (n >= ALL) return;
    setN(n + 1);
    if (n + 1 === ALL) return done();
    setAt({ x: 14 + pick(73), y: 24 + pick(53) });
  };
  return (
    <>
      <p className="sm">Carimbe o lugar marcado em cada papel.</p>
      <div className="tk-paper" key={n}>
        <span className="tk-lines" />
        {n < ALL ? (
          <button
            className="tk-mark"
            style={{ left: `${at.x}%`, top: `${at.y}%` }}
            onClick={next}
            aria-label="Carimbar aqui"
          >
            <Stamp size={24} />
          </button>
        ) : null}
      </div>
      <strong role="status">
        {n} de {ALL}
      </strong>
    </>
  );
}

/** Ajustar a onda até ela cobrir a outra, e segurar. */
function Tuning({ done }: { done: () => void }) {
  const [goal] = useState(() => (Math.random() < 0.5 ? 2 + pick(3) : 9 + pick(3)));
  const [v, setV] = useState(6);
  const holding = useRef(0);
  const hit = v === goal;
  const end = useRef(done);
  end.current = done;
  useEffect(() => {
    if (!hit) return;
    const t = setTimeout(() => end.current(), 1200);
    return () => clearTimeout(t);
  }, [hit]);
  const step = (d: number) => setV((x) => Math.max(1, Math.min(12, x + d)));
  const hold = (d: number) => ({
    onPointerDown: () => {
      step(d);
      window.clearInterval(holding.current);
      holding.current = window.setInterval(() => step(d), 380);
    },
    onPointerUp: () => window.clearInterval(holding.current),
    onPointerLeave: () => window.clearInterval(holding.current),
    onPointerCancel: () => window.clearInterval(holding.current),
    onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && step(d),
  });
  useEffect(() => () => window.clearInterval(holding.current), []);
  const wave = (f: number) =>
    Array.from(
      { length: 121 },
      (_, i) => `${i ? 'L' : 'M'}${i * 4} ${60 + Math.sin((i / 120) * Math.PI * f) * 42}`,
    ).join('');
  return (
    <>
      <p className="sm">Ajuste até as duas ondas ficarem iguais e espere o sinal.</p>
      <svg className="tk-wave" viewBox="0 0 480 120" preserveAspectRatio="none" aria-hidden>
        <path d={wave(goal)} className="goal" />
        <path d={wave(v)} className={hit ? 'hit' : ''} />
      </svg>
      <div className="tk-dial">
        <button className="btn btn-secondary" aria-label="Menos" {...hold(-1)}>
          <ChevronLeft size={26} />
        </button>
        <strong role="status">{hit ? 'Sinal encontrado' : 'Sem sinal'}</strong>
        <button className="btn btn-secondary" aria-label="Mais" {...hold(1)}>
          <ChevronRight size={26} />
        </button>
      </div>
    </>
  );
}

/** Decorar a senha e digitar. */
function Vault({ done }: { done: () => void }) {
  const SIZE = 4;
  const [code] = useState(() => Array.from({ length: SIZE }, () => 1 + pick(9)));
  const [show, setShow] = useState(true);
  const [typed, setTyped] = useState<number[]>([]);
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), 2200);
    return () => clearTimeout(t);
  }, [show]);
  const press = (n: number) => {
    if (show || typed.length === SIZE) return;
    if (code[typed.length] !== n) {
      setTyped([]);
      setShow(true);
      return;
    }
    const now = [...typed, n];
    setTyped(now);
    if (now.length === SIZE) done();
  };
  return (
    <div className="tk-vault">
      <div>
        <p className="sm">{show ? 'Decore a senha.' : 'Digite a senha. Se errar, ela aparece de novo.'}</p>
        <div
          className="tk-code"
          role="status"
          aria-label={show ? code.join(' ') : `${typed.length} de ${SIZE}`}
        >
          {code.map((c, i) => (
            <span key={i} className={i < typed.length ? 'ok' : ''}>
              {show || i < typed.length ? c : ''}
            </span>
          ))}
        </div>
      </div>
      <div className="tk-keys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} className="btn btn-secondary" disabled={show} onClick={() => press(n)}>
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

const shuffled = <T,>(list: readonly T[]) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

/** Tocar as pastas do menor número para o maior. */
function Sorting({ done }: { done: () => void }) {
  const [files] = useState(() =>
    shuffled(shuffled(Array.from({ length: 80 }, (_, i) => i + 10)).slice(0, 8)),
  );
  const [n, setN] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const order = [...files].sort((a, b) => a - b);
  return (
    <>
      <p className="sm">Toque nas pastas do menor número para o maior.</p>
      <div className="tk-grid">
        {files.map((f) => {
          const ok = order.indexOf(f) < n;
          return (
            <button
              key={f}
              className={`tk-cell ${ok ? 'ok' : ''} ${wrong === f ? 'no' : ''}`}
              disabled={ok}
              onClick={() => {
                if (order[n] !== f) return setWrong(f);
                setWrong(null);
                setN(n + 1);
                if (n + 1 === files.length) done();
              }}
            >
              {f}
            </button>
          );
        })}
      </div>
    </>
  );
}

const SHAPES = [Landmark, Scale, Key, Feather, Anchor, Star] as const;

/** Jogo da memória curto, com quatro pares. */
function Pairs({ done }: { done: () => void }) {
  const [cards] = useState(() => {
    const four = shuffled([0, 1, 2, 3, 4, 5]).slice(0, 4);
    return shuffled([...four, ...four]);
  });
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  useEffect(() => {
    if (open.length < 2) return;
    const t = setTimeout(() => setOpen([]), 650);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <>
      <p className="sm">Vire dois de cada vez e junte os iguais.</p>
      <div className="tk-grid">
        {cards.map((c, i) => {
          const Icon = SHAPES[c]!;
          const ok = found.includes(c);
          const up = ok || open.includes(i);
          return (
            <button
              key={i}
              className={`tk-cell ${ok ? 'ok' : ''} ${up ? 'up' : ''}`}
              aria-label={up ? `Documento ${c + 1}` : 'Documento virado'}
              disabled={up || open.length === 2}
              onClick={() => {
                const now = [...open, i];
                setOpen(now);
                if (now.length < 2 || cards[now[0]!] !== c) return;
                const all = [...found, c];
                setFound(all);
                if (all.length === 4) done();
              }}
            >
              {up ? <Icon size={26} /> : null}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Ligar cada fio ao seu par. Cor e símbolo, para quem não distingue cores. */
const WIRES = [
  { color: '#e4574f', Icon: Star },
  { color: '#5b9cf0', Icon: Anchor },
  { color: '#f0c44c', Icon: Key },
  { color: '#5cc08a', Icon: Feather },
] as const;
function Wires({ done }: { done: () => void }) {
  const [left] = useState(() => shuffled([0, 1, 2, 3]));
  const [right] = useState(() => shuffled([0, 1, 2, 3]));
  const [on, setOn] = useState<number | null>(null);
  const [linked, setLinked] = useState<number[]>([]);
  const end = (w: number, side: 'e' | 'd') => {
    const { color, Icon } = WIRES[w]!;
    return (
      <button
        key={w}
        className={`tk-end ${side === 'e' && on === w ? 'on' : ''}`}
        style={{ background: color }}
        disabled={linked.includes(w) || (side === 'd' && on === null)}
        aria-label={`Fio ${w + 1}, lado ${side === 'e' ? 'esquerdo' : 'direito'}`}
        onClick={() => {
          if (side === 'e') return setOn(w);
          setOn(null);
          if (on !== w) return;
          const all = [...linked, w];
          setLinked(all);
          if (all.length === WIRES.length) done();
        }}
      >
        <Icon size={22} />
      </button>
    );
  };
  return (
    <>
      <p className="sm">Toque num fio à esquerda e depois no par dele à direita.</p>
      <div className="tk-wires">
        <div>{left.map((w) => end(w, 'e'))}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {linked.map((w) => {
            const y1 = left.indexOf(w) * 25 + 12.5;
            const y2 = right.indexOf(w) * 25 + 12.5;
            return <path key={w} d={`M0 ${y1}C50 ${y1} 50 ${y2} 100 ${y2}`} stroke={WIRES[w]!.color} />;
          })}
        </svg>
        <div>{right.map((w) => end(w, 'd'))}</div>
      </div>
    </>
  );
}

/** Deixar as chaves como no desenho. */
function Power({ done }: { done: () => void }) {
  const [goal] = useState(() => shuffled([true, true, true, false, false, false]));
  const [now, setNow] = useState(() => goal.map((g, i) => (i % 2 ? g : !g)));
  const ready = now.every((v, i) => v === goal[i]);
  return (
    <>
      <p className="sm">Deixe cada chave como a luz acima dela mostra.</p>
      <div className="tk-power">
        {goal.map((g, i) => (
          <button
            key={i}
            role="switch"
            aria-checked={now[i]}
            aria-label={`Chave ${i + 1}, a luz pede ${g ? 'ligada' : 'desligada'}`}
            disabled={ready}
            onClick={() => {
              const next = now.map((v, k) => (k === i ? !v : v));
              setNow(next);
              if (next.every((v, k) => v === goal[k])) done();
            }}
          >
            <i className={g ? 'lit' : ''} />
            <span className={now[i] ? 'up' : ''} />
          </button>
        ))}
      </div>
    </>
  );
}

/** Achar o selo que tem um traço a menos, três vezes. */
function Forgery({ done }: { done: () => void }) {
  const ALL = 3;
  const [n, setN] = useState(0);
  const [odd, setOdd] = useState(() => pick(10));
  const [wrong, setWrong] = useState<number | null>(null);
  return (
    <>
      <p className="sm">
        Ache o que é diferente. {n} de {ALL}
      </p>
      <div className="tk-grid five">
        {Array.from({ length: 10 }, (_, i) => {
          const rays = i === odd ? 7 : 8;
          return (
            <button
              key={`${n}-${i}`}
              className={`tk-cell seal ${wrong === i ? 'no' : ''}`}
              aria-label={`Selo ${i + 1}, ${rays} raios`}
              onClick={() => {
                if (n >= ALL) return;
                if (i !== odd) return setWrong(i);
                setWrong(null);
                setN(n + 1);
                if (n + 1 === ALL) return done();
                setOdd(pick(10));
              }}
            >
              <svg viewBox="-20 -20 40 40" aria-hidden>
                <circle r="7" />
                {Array.from({ length: rays }, (_, k) => (
                  <path key={k} d="M0-10V-17" transform={`rotate(${k * 45})`} />
                ))}
              </svg>
            </button>
          );
        })}
      </div>
    </>
  );
}

const GAME: Record<SpyTaskKind, typeof Stamping> = {
  carimbar: Stamping,
  sintonizar: Tuning,
  cofre: Vault,
  ordenar: Sorting,
  pares: Pairs,
  fios: Wires,
  energia: Power,
  falso: Forgery,
};

export function TaskSheet({
  id,
  onClose,
  onDone,
}: {
  id: string | null;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const task = id ? spyTask(id) : undefined;
  const began = useRef(0);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    began.current = performance.now();
    setFinished(false);
  }, [id]);
  useEffect(() => {
    if (!finished || !id) return;
    // O servidor recusa tarefa rápida demais: quem é ágil espera o que falta.
    const left = SPY_RULES.taskMinMs + 300 - (performance.now() - began.current);
    const t = setTimeout(() => onDone(id), Math.max(500, left));
    return () => clearTimeout(t);
  }, [finished, id, onDone]);
  const Game = task && GAME[task.kind];
  return (
    <Sheet open={!!task} onClose={onClose} title={finished ? 'Tarefa feita' : task?.name}>
      <div className="tk">{Game ? <Game key={id} done={() => setFinished(true)} /> : null}</div>
    </Sheet>
  );
}
