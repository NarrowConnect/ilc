import { SPY_RULES, spyTask, type SpyTaskKind } from '@nd/shared';
import {
  Anchor,
  Check,
  ChevronLeft,
  ChevronRight,
  Feather,
  Key,
  Landmark,
  LockKeyhole,
  LockKeyholeOpen,
  RadioTower,
  Scale,
  Siren,
  Star,
  Vault as VaultIcon,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Sheet } from '../ui';
import { flip, newPaper, paperPlan, pick, powerPuzzle, shuffled, type Paper } from './puzzles';
import { play } from './sound';
import { buzz, tap } from './tap';

/**
 * As tarefas (doc 39, seções 0.3 e 0.7). Só toques: arrastar confunde quando a tela está desenhada girada.
 * Cada tipo tem dois lugares, e a aparência acompanha o lugar.
 */
interface GameProps {
  id: string;
  done: () => void;
}
/** Marca de erro que some sozinha, para o mesmo erro poder tremer de novo. */
function useMiss<T>() {
  const [miss, set] = useState<T | null>(null);
  useEffect(() => {
    if (miss === null) return;
    const t = setTimeout(() => set(null), 450);
    return () => clearTimeout(t);
  }, [miss]);
  return [
    miss,
    (v: T) => {
      play('erro');
      buzz(60);
      set(v);
    },
  ] as const;
}

const BOOKS = [
  { name: 'Leis', color: '#a8433f', Icon: Scale },
  { name: 'Mares', color: '#2f6fa8', Icon: Anchor },
  { name: 'Poesia', color: '#3d8a5c', Icon: Feather },
  { name: 'Cidades', color: '#8a5fa8', Icon: Landmark },
] as const;
function Book({ n, label }: { n: number; label: string }) {
  const { name, color, Icon } = BOOKS[n]!;
  return (
    <span className="tk-book">
      <small>{label}</small>
      <span style={{ background: color }}>
        <Icon size={24} />
      </span>
      <b>{name}</b>
    </span>
  );
}

/** Conferir cada papel e carimbar aprovado ou recusado. Erro troca o papel, então chutar não compensa. */
function Stamping({ id, done }: GameProps) {
  const loans = id === 'carimbar-2';
  const [plan] = useState(() => paperPlan());
  const [n, setN] = useState(0);
  const [paper, setPaper] = useState<Paper>(() => newPaper(plan[0]!));
  /** O que foi carimbado neste papel, e se estava certo. */
  const [mark, setMark] = useState<{ yes: boolean; right: boolean } | null>(null);
  const end = useRef(done);
  end.current = done;
  useEffect(() => {
    if (!mark) return;
    const last = mark.right && n + 1 === plan.length;
    if (last) {
      setN(n + 1);
      end.current();
      return;
    }
    const t = setTimeout(
      () => {
        const next = mark.right ? n + 1 : n;
        setN(next);
        setPaper(newPaper(mark.right ? plan[next]! : Math.random() < 0.5));
        setMark(null);
      },
      mark.right ? 480 : 900,
    );
    return () => clearTimeout(t);
    // Só o carimbo dispara a troca.
  }, [mark]);
  const stamp = (yes: boolean) => {
    if (mark) return;
    const right = yes === !paper.flaw;
    play(right ? 'carimbo' : 'erro');
    if (!right) buzz(60);
    setMark({ yes, right });
  };
  const signed = paper.flaw !== 1;
  const sealed = paper.flaw !== 2;
  return (
    <>
      <p className="sm">
        {loans ? 'Aprove se o livro entregue é o pedido.' : 'Aprove só com assinatura e selo.'} {n} de{' '}
        {plan.length}
      </p>
      <div className="tk-desk">
        <div
          key={`${n}-${paper.no}`}
          className={`tk-paper ${mark && !mark.right ? 'no' : ''}`}
          role="img"
          aria-label={
            loans
              ? `Pedido: ${BOOKS[paper.book]!.name}. Entregue: ${BOOKS[paper.got]!.name}`
              : `${signed ? 'Com' : 'Sem'} assinatura, ${sealed ? 'com' : 'sem'} selo`
          }
        >
          <strong>
            {loans ? 'Empréstimo' : 'Processo'} {paper.no}
          </strong>
          {loans ? (
            <span className="tk-books">
              <Book n={paper.book} label="Pedido" />
              <ChevronRight size={20} />
              <Book n={paper.got} label="Entregue" />
            </span>
          ) : (
            <>
              <span className="tk-lines" />
              <span className="tk-foot">
                <span className="tk-sign">
                  <svg viewBox="0 0 120 30" aria-hidden>
                    {signed ? (
                      <path d="M6 22c10-26 16-22 12-6s8 2 14-6 6 14 14 4 8-12 12-2 12 6 20-4 14 8 32-2" />
                    ) : null}
                  </svg>
                  <small>Assinatura</small>
                </span>
                <span className={`tk-wax ${sealed ? 'on' : ''}`}>{sealed ? <Star size={20} /> : null}</span>
              </span>
            </>
          )}
          {mark ? (
            <span className={`tk-stamp ${mark.yes ? 'yes' : ''}`}>{mark.yes ? 'Aprovado' : 'Recusado'}</span>
          ) : null}
        </div>
        <div className="tk-judge">
          <button className="yes" disabled={!!mark} {...tap(() => stamp(true))}>
            <Check size={24} /> Aprovar
          </button>
          <button disabled={!!mark} {...tap(() => stamp(false))}>
            <X size={24} /> Recusar
          </button>
        </div>
      </div>
    </>
  );
}

/** O que a câmera do corredor mostra. Quanto mais longe do ajuste, mais chuvisco. */
function Camera({ off }: { off: number }) {
  return (
    <div className="tk-cam" style={{ '--off': off } as CSSProperties} aria-hidden>
      <svg viewBox="0 0 480 130" preserveAspectRatio="xMidYMid slice">
        <path d="M0 0h480v130H0z" fill="#31425e" />
        <path d="M0 0l170 34v52L0 130zM480 0L310 34v52l170 44z" fill="#465a7c" />
        <path d="M170 34h140v52H170z" fill="#5d7398" />
        <path d="M0 130l170-44h140l170 44z" fill="#2a3448" />
        <path d="M220 44h40v42h-40z" fill="#c79a3d" />
        <circle cx="253" cy="66" r="2.5" fill="#2a2010" />
        <path d="M60 28l50 10v58l-50 14zM420 28l-50 10v58l50 14z" fill="#38496a" />
        <g fill="#e8edf5">
          <circle cx="196" cy="62" r="8" />
          <path d="M184 72h24l4 28h-32z" fill="#4f8df0" />
          <path d="M186 100h8v14h-8zM198 100h8v14h-8z" />
        </g>
      </svg>
      <span className="tk-snow" />
      <small>CAM 3{off ? '' : ', corredor norte'}</small>
    </div>
  );
}

/** Ajustar até a onda cobrir a outra, ou até a câmera ficar nítida, e segurar. */
function Tuning({ id, done }: GameProps) {
  const camera = id === 'sintonizar-2';
  const [goal] = useState(() => (Math.random() < 0.5 ? 2 + pick(3) : 9 + pick(3)));
  const [v, setV] = useState(6);
  const holding = useRef(0);
  const hit = v === goal;
  const end = useRef(done);
  end.current = done;
  useEffect(() => {
    if (!hit) return;
    play('certo');
    const t = setTimeout(() => end.current(), 1200);
    return () => clearTimeout(t);
  }, [hit]);
  const step = (d: number) => {
    play('chiado');
    setV((x) => Math.max(1, Math.min(12, x + d)));
  };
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
  const off = Math.abs(v - goal);
  return (
    <>
      <p className="sm">
        {camera
          ? 'Ajuste até a imagem ficar nítida e espere.'
          : 'Ajuste até as duas ondas ficarem iguais e espere.'}
      </p>
      {camera ? (
        <Camera off={off} />
      ) : (
        <svg className="tk-wave" viewBox="0 0 480 120" preserveAspectRatio="none" aria-hidden>
          <path d={wave(goal)} className="goal" />
          <path d={wave(v)} className={hit ? 'hit' : ''} />
        </svg>
      )}
      <div className="tk-dial">
        <button className="btn btn-secondary" aria-label="Menos" {...hold(-1)}>
          <ChevronLeft size={26} />
        </button>
        <strong role="status" className={hit ? 'hit' : ''}>
          {camera
            ? hit
              ? 'Imagem nítida'
              : off < 3
                ? 'Quase'
                : 'Sem imagem'
            : hit
              ? 'Sinal encontrado'
              : off < 3
                ? 'Quase'
                : 'Sem sinal'}
        </strong>
        <button className="btn btn-secondary" aria-label="Mais" {...hold(1)}>
          <ChevronRight size={26} />
        </button>
      </div>
    </>
  );
}

/** Decorar a senha e digitar. */
function Vault({ id, done }: GameProps) {
  const SIZE = 4;
  const [code] = useState(() => Array.from({ length: SIZE }, () => 1 + pick(9)));
  const [show, setShow] = useState(true);
  const [typed, setTyped] = useState<number[]>([]);
  const [miss, fail] = useMiss<true>();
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
      fail(true);
      return;
    }
    const now = [...typed, n];
    setTyped(now);
    play(now.length === SIZE ? 'certo' : 'tecla');
    if (now.length === SIZE) done();
  };
  const open = typed.length === SIZE;
  const Icon = id.startsWith('alarme')
    ? Siren
    : id === 'cofre-2'
      ? open
        ? LockKeyhole
        : LockKeyholeOpen
      : VaultIcon;
  return (
    <div className="tk-vault">
      <div>
        <span className={`tk-lock ${open ? 'ok' : ''}`}>
          <Icon size={34} />
        </span>
        <div
          className={`tk-code ${miss ? 'no' : ''}`}
          role="status"
          aria-label={show ? code.join(' ') : `${typed.length} de ${SIZE}`}
        >
          {code.map((c, i) => (
            <span key={i} className={i < typed.length ? 'ok' : ''}>
              {show || i < typed.length ? c : ''}
            </span>
          ))}
        </div>
        <p className="sm">{show ? 'Decore a senha.' : 'Digite. Se errar, ela aparece de novo.'}</p>
      </div>
      <div className="tk-keys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} disabled={show} {...tap(() => press(n))}>
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Guardar as pastas, ou os livros da estante, do menor número para o maior. */
function Sorting({ id, done }: GameProps) {
  const shelf = id === 'ordenar-2';
  const [files] = useState(() =>
    shuffled(shuffled(Array.from({ length: 80 }, (_, i) => i + 10)).slice(0, 8)),
  );
  const [n, setN] = useState(0);
  const [miss, fail] = useMiss<number>();
  const order = [...files].sort((a, b) => a - b);
  return (
    <>
      <p className="sm">{shelf ? 'Toque nos livros' : 'Toque nas pastas'} do menor número para o maior.</p>
      <div className={shelf ? 'tk-shelf' : 'tk-grid'}>
        {files.map((f, i) => {
          const ok = order.indexOf(f) < n;
          return (
            <button
              key={f}
              className={`${shelf ? 'tk-spine' : 'tk-folder'} ${ok ? 'ok' : ''} ${miss === f ? 'no' : ''}`}
              style={
                shelf ? { background: BOOKS[i % 4]!.color, height: `${82 + ((i * 7) % 4) * 6}%` } : undefined
              }
              disabled={ok}
              {...tap(() => {
                if (order[n] !== f) return fail(f);
                play('pasta');
                setN(n + 1);
                if (n + 1 === files.length) done();
              })}
            >
              <span>{f}</span>
              {ok ? <Check size={20} aria-label="guardada" /> : null}
            </button>
          );
        })}
      </div>
    </>
  );
}

const SHAPES = [Landmark, Scale, Key, Feather, Anchor, Star] as const;

/** Jogo da memória curto, com quatro pares. */
function Pairs({ id, done }: GameProps) {
  const cardsLook = id === 'pares-2' ? 'index' : 'doc';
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
              className={`tk-card ${cardsLook} ${ok ? 'ok' : ''} ${up ? 'up' : ''}`}
              aria-label={up ? `Documento ${c + 1}` : 'Documento virado'}
              disabled={up}
              {...tap(() => {
                // Par errado ainda aberto: o toque seguinte já vale.
                const now = open.length === 2 ? [i] : [...open, i];
                setOpen(now);
                if (now.length < 2 || cards[now[0]!] !== c) return play('pasta');
                play('certo');
                const all = [...found, c];
                setFound(all);
                if (all.length === 4) done();
              })}
            >
              {up ? <Icon size={30} /> : <i />}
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
function Wires({ id, done }: GameProps) {
  const [left] = useState(() => shuffled([0, 1, 2, 3]));
  const [right] = useState(() => shuffled([0, 1, 2, 3]));
  const [on, setOn] = useState<number | null>(null);
  const [linked, setLinked] = useState<number[]>([]);
  const [miss, fail] = useMiss<number>();
  const y = (side: number[], w: number) => side.indexOf(w) * 25 + 12.5;
  const all = linked.length === WIRES.length;
  const Icon = id === 'fios-2' ? RadioTower : Siren;
  const end = (w: number, side: 'e' | 'd') => {
    const { color, Icon: Mark } = WIRES[w]!;
    const joined = linked.includes(w);
    return (
      <button
        key={w}
        className={`tk-end ${side} ${joined ? 'joined' : ''} ${side === 'e' && on === w ? 'on' : ''} ${side === 'd' && miss === w ? 'no' : ''}`}
        style={{ background: color }}
        disabled={joined || (side === 'd' && on === null)}
        aria-label={`Fio ${w + 1}, lado ${side === 'e' ? 'esquerdo' : 'direito'}`}
        {...tap(() => {
          if (side === 'e') {
            play('tecla');
            return setOn(w);
          }
          setOn(null);
          if (on !== w) return fail(w);
          play('faisca');
          const now = [...linked, w];
          setLinked(now);
          if (now.length === WIRES.length) done();
        })}
      >
        <Mark size={22} />
      </button>
    );
  };
  return (
    <>
      <p className="sm">Toque num fio à esquerda e depois no par dele à direita.</p>
      <div className="tk-wires">
        <div>{left.map((w) => end(w, 'e'))}</div>
        <div className="tk-box">
          <Icon size={44} className={all ? 'ok' : ''} aria-hidden />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {WIRES.map(({ color }, w) => {
              const a = y(left, w);
              const b = y(right, w);
              return linked.includes(w) ? (
                <path key={w} d={`M0 ${a}C50 ${a} 50 ${b} 100 ${b}`} stroke={color} className="live" />
              ) : (
                <path key={w} d={`M0 ${a}h${on === w ? 24 : 9}M100 ${b}h-9`} stroke={color} />
              );
            })}
          </svg>
          {linked.length ? (
            <b key={linked.length} className="tk-spark" style={{ top: `${y(right, linked.at(-1)!)}%` }} />
          ) : null}
        </div>
        <div>{right.map((w) => end(w, 'd'))}</div>
      </div>
    </>
  );
}

/** Deixar as chaves como as luzes pedem. Nas tarefas, o cabo leva o toque também à chave da direita. */
function Power({ id, done }: GameProps) {
  // Conserto da sabotagem não tem cabo: é urgente e feito no escuro.
  const linked = id !== 'luzes';
  const [puzzle] = useState(() => powerPuzzle(linked));
  const { goal } = puzzle;
  const [now, setNow] = useState(puzzle.now);
  const ready = now.every((v, i) => v === goal[i]);
  return (
    <>
      <p className="sm">
        {linked
          ? 'Deixe as chaves como as luzes pedem. O cabo mexe também na chave da direita.'
          : 'Deixe cada chave como a luz acima dela pede.'}
      </p>
      <div className={`tk-power ${ready ? 'ready' : ''}`}>
        {goal.map((g, i) => (
          <button
            key={i}
            role="switch"
            aria-checked={now[i]}
            aria-label={`Chave ${i + 1}, a luz pede ${g ? 'ligada' : 'desligada'}`}
            className={now[i] === g ? 'ok' : ''}
            disabled={ready}
            {...tap(() => {
              const next = flip(now, i, linked);
              setNow(next);
              const over = next.every((v, k) => v === goal[k]);
              play(over ? 'certo' : 'chave');
              if (over) done();
            })}
          >
            <i className={g ? 'lit' : ''} />
            <span className={now[i] ? 'up' : ''} />
            {linked && i < goal.length - 1 ? <em aria-hidden /> : null}
          </button>
        ))}
      </div>
    </>
  );
}

/** Os três jeitos de falsificar, um por rodada. O texto descreve a peça para quem usa leitor de tela. */
const FAKE_STAMP = [
  (odd: boolean) => (odd ? '7 raios' : '8 raios'),
  (odd: boolean) => (odd ? 'miolo vazio' : 'miolo cheio'),
  (odd: boolean) => (odd ? 'um aro' : 'dois aros'),
];
const FAKE_NOTE = [
  (odd: boolean) => (odd ? 'letra sem traço' : 'letra com traço'),
  (odd: boolean) => (odd ? 'uma listra' : 'duas listras'),
  (odd: boolean) => (odd ? 'sem estrela' : 'com estrela'),
];
function Seal({ how, odd }: { how: number; odd: boolean }) {
  const rays = how === 0 && odd ? 7 : 8;
  return (
    <svg viewBox="-24 -24 48 48" aria-hidden>
      <circle r="22" />
      {how === 2 && odd ? null : <circle r="19" strokeWidth="1.5" />}
      <circle r="5" className={how === 1 && odd ? '' : 'full'} />
      {Array.from({ length: rays }, (_, k) => (
        <path key={k} d="M0-8V-15" transform={`rotate(${k * 45})`} />
      ))}
    </svg>
  );
}
function Note({ how, odd }: { how: number; odd: boolean }) {
  return (
    <svg viewBox="0 0 120 60" aria-hidden>
      <rect x="2" y="2" width="116" height="56" rx="5" className="note" />
      <rect x="8" y="8" width="104" height="44" rx="3" strokeWidth="1.5" />
      <circle cx="60" cy="30" r="17" />
      <path d="M54 20h6a10 10 0 0 1 0 20h-6z" strokeWidth="4" />
      {how === 0 && odd ? null : <path d="M48 30h13" strokeWidth="4" />}
      <path d="M94 14v32" strokeWidth="4" />
      {how === 1 && odd ? null : <path d="M102 14v32" strokeWidth="4" />}
      {how === 2 && odd ? null : (
        <path d="M24 21l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z" className="full" strokeWidth="1" />
      )}
    </svg>
  );
}
function Forgery({ id, done }: GameProps) {
  const money = id === 'falso-2';
  const SIZE = money ? 6 : 10;
  const [ways] = useState(() => shuffled([0, 1, 2]));
  const [n, setN] = useState(0);
  const [odd, setOdd] = useState(() => pick(SIZE));
  const [miss, fail] = useMiss<number>();
  const how = ways[Math.min(n, ways.length - 1)]!;
  return (
    <>
      <p className="sm">
        Ache {money ? 'a cédula falsa' : 'o carimbo falso'}. {n} de {ways.length}
      </p>
      <div className={`tk-grid ${money ? 'three' : 'five'}`}>
        {Array.from({ length: SIZE }, (_, i) => (
          <button
            key={`${n}-${i}`}
            className={`${money ? 'tk-note' : 'tk-seal'} ${miss === i ? 'no' : ''}`}
            aria-label={`${money ? 'Cédula' : 'Carimbo'} ${i + 1}, ${(money ? FAKE_NOTE : FAKE_STAMP)[how]!(i === odd)}`}
            {...tap(() => {
              if (n >= ways.length) return;
              if (i !== odd) return fail(i);
              play('certo');
              setN(n + 1);
              if (n + 1 === ways.length) return done();
              setOdd(pick(SIZE));
            })}
          >
            {money ? <Note how={how} odd={i === odd} /> : <Seal how={how} odd={i === odd} />}
          </button>
        ))}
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
    const t = setTimeout(() => onDone(id), Math.max(700, left));
    return () => clearTimeout(t);
  }, [finished, id, onDone]);
  const Game = task && GAME[task.kind];
  return (
    <Sheet solid open={!!task} onClose={onClose} title={finished ? 'Tarefa feita' : task?.name}>
      <div className="tk">{Game ? <Game key={id} id={id!} done={() => setFinished(true)} /> : null}</div>
    </Sheet>
  );
}
