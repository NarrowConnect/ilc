/** @jsxImportSource react */
// Amostra jogável das ideias para os quizzes, o Despacho e a Memória. Regras só do protótipo.
import { arcade, DAILY_QUIZ_BANK, DESPACHO_BANK } from '@nd/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { play } from '../../apps/web/src/sound';
import bancoCentral from '../../apps/web/public/emblemas/banco-central.webp';
import ciencia from '../../apps/web/public/emblemas/ciencia.webp';
import defesa from '../../apps/web/public/emblemas/defesa.webp';
import educacao from '../../apps/web/public/emblemas/educacao.webp';
import inteligencia from '../../apps/web/public/emblemas/inteligencia.webp';
import prosperidade from '../../apps/web/public/emblemas/prosperidade.webp';
import saude from '../../apps/web/public/emblemas/saude.webp';
import verdade from '../../apps/web/public/emblemas/verdade.webp';

interface Props {
  level: number;
  seed: number;
  onEnd: (score: number, text: string) => void;
  onQuit: () => void;
}
const shuffle = <T,>(list: readonly T[], seed: number): T[] => {
  const r = arcade.seeded(seed);
  const l = [...list];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
};

/** O que é igual nos três: sair, em que rodada está e os acertos seguidos. */
function Alto({
  at,
  of,
  run,
  onQuit,
  children,
}: {
  at: number;
  of: number;
  run: number;
  onQuit: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="ca-alto">
      <button onClick={onQuit}>Sair</button>
      <span className="ca-pontos" role="img" aria-label={`${at} de ${of}`}>
        {Array.from({ length: of }, (_, i) => (
          <i key={i} className={i < at ? 'on' : ''} />
        ))}
      </span>
      {children ?? <b className={run > 1 ? 'quente' : ''}>{run > 1 ? `${run} seguidos` : ''}</b>}
    </header>
  );
}

export function Quiz({ seed, onEnd, onQuit }: Props) {
  const [items] = useState(() => shuffle(DAILY_QUIZ_BANK, seed).slice(0, 5));
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [hits, setHits] = useState(0);
  const [run, setRun] = useState(0);
  const q = items[at]!;
  const answer = (i: number) => {
    if (pick !== null) return;
    const ok = i === q.correct;
    setPick(i);
    setHits(hits + Number(ok));
    setRun(ok ? run + 1 : 0);
    play(ok ? 'certo' : 'errado');
  };
  return (
    <main className="ca">
      <Alto at={at + Number(pick !== null)} of={5} run={run} onQuit={onQuit} />
      <section className="ca-perg" key={at}>
        <div className="ca-tags">
          <span>{q.topic}</span>
          <span className="nova">Nova para você</span>
        </div>
        <h1>{q.question}</h1>
        {q.options.map((o, i) => (
          <button
            key={o}
            disabled={pick !== null}
            className={pick === null ? '' : i === q.correct ? 'ok' : i === pick ? 'bad' : 'dim'}
            onClick={() => answer(i)}
          >
            {o}
          </button>
        ))}
      </section>
      {pick === null ? null : (
        <footer className="ca-fim" role="status">
          <b>{pick === q.correct ? 'Acertou!' : 'Não foi essa.'}</b> {q.explanation}
          <button
            className="ouro"
            onClick={() => {
              if (at === 4) return onEnd(hits * 20, `${hits} de 5 respostas certas`);
              setAt(at + 1);
              setPick(null);
            }}
          >
            {at === 4 ? 'Ver resultado' : 'Próxima'}
          </button>
        </footer>
      )}
    </main>
  );
}

type Decisao = 'deferir' | 'indeferir' | 'faltou';
interface Caso {
  title: string;
  request: string;
  facts: readonly string[];
  rule: string;
  decision: Decisao;
  explanation: string;
}
const FALTA: Caso[] = [
  {
    title: 'Mudança de endereço',
    request: 'Cidadão pede para trocar o endereço do cadastro.',
    facts: ['O pedido traz o novo endereço.', 'Nenhum comprovante foi anexado.'],
    rule: 'A troca de endereço exige comprovante. Pedido incompleto volta para o cidadão completar.',
    decision: 'faltou',
    explanation:
      'O pedido pode ser aceito, mas só depois do comprovante. Por isso ele volta, e não é recusado.',
  },
  {
    title: 'Abertura de barraca na feira',
    request: 'Cidadã pede uma vaga para montar uma barraca na feira.',
    facts: ['Há vaga livre no sábado.', 'O pedido não diz o que será vendido.'],
    rule: 'O pedido deve dizer o produto. Pedido incompleto volta para o cidadão completar.',
    decision: 'faltou',
    explanation: 'Falta uma informação exigida pela regra, então o pedido volta para ser completado.',
  },
];
const CARIMBO: Record<Decisao, string> = {
  deferir: 'Deferido',
  indeferir: 'Indeferido',
  faltou: 'Falta documento',
};

export function Despacho({ level, seed, onEnd, onQuit }: Props) {
  const hard = level > 3;
  const [items] = useState<Caso[]>(() => {
    const base = shuffle(DESPACHO_BANK, seed) as Caso[];
    return hard ? shuffle([...base.slice(0, 3), ...FALTA], seed + 1) : base.slice(0, 5);
  });
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<Decisao | null>(null);
  const [hits, setHits] = useState(0);
  const [run, setRun] = useState(0);
  const c = items[at]!;
  const answer = (d: Decisao) => {
    if (pick) return;
    const ok = d === c.decision;
    setPick(d);
    setHits(hits + Number(ok));
    setRun(ok ? run + 1 : 0);
    play('pasta');
    setTimeout(() => play(ok ? 'certo' : 'errado'), 260);
  };
  return (
    <main className="ca mesa">
      <Alto at={at + Number(!!pick)} of={5} run={run} onQuit={onQuit} />
      <article className="papel" key={at}>
        <small>Ministério, pedido {at + 1} de 5</small>
        <h1>{c.title}</h1>
        <p>{c.request}</p>
        <ul>
          {c.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="regra">
          <b>A regra</b>
          {c.rule}
        </p>
        {pick ? <span className={`carimbo ${pick}`}>{CARIMBO[pick]}</span> : null}
      </article>
      {pick ? (
        <footer className="ca-fim" role="status">
          <b>
            {pick === c.decision ? 'Decisão certa!' : `O certo era: ${CARIMBO[c.decision].toLowerCase()}.`}
          </b>{' '}
          {c.explanation}
          <button
            className="ouro"
            onClick={() => {
              if (at === 4) return onEnd(hits * 20, `${hits} de 5 decisões certas`);
              setAt(at + 1);
              setPick(null);
            }}
          >
            {at === 4 ? 'Ver resultado' : 'Próximo pedido'}
          </button>
        </footer>
      ) : (
        <footer className="ca-dec">
          <button className="nao" onClick={() => answer('indeferir')}>
            Indeferir
          </button>
          {hard ? (
            <button className="falta" onClick={() => answer('faltou')}>
              Falta documento
            </button>
          ) : null}
          <button className="sim" onClick={() => answer('deferir')}>
            Deferir
          </button>
        </footer>
      )}
    </main>
  );
}

const EMBLEMAS = [bancoCentral, ciencia, defesa, educacao, inteligencia, prosperidade, saude, verdade];
const PARES = [4, 6, 6, 8, 8];
/** Os emblemas são todos dourados: a cor da carta ajuda a guardar cada um. */
const CORES = ['#e8b23a', '#4aa3df', '#6f8f3c', '#e2703a', '#7a5fc0', '#2f9d6a', '#d6455a', '#2bb0a8'];
/** Nos níveis 4 e 5, duas cartas fechadas trocam de lugar a cada tantas jogadas. */
const TROCA = [0, 0, 0, 5, 3];

export function Memoria({ level, seed, onEnd, onQuit }: Props) {
  const pairs = PARES[level - 1]!;
  const [cards, setCards] = useState(() => {
    const kinds = shuffle([0, 1, 2, 3, 4, 5, 6, 7], seed).slice(0, pairs);
    return shuffle(
      [...kinds, ...kinds].map((kind, key) => ({ kind, key })),
      seed + 1,
    );
  });
  const [open, setOpen] = useState<number[]>([]);
  const [won, setWon] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [peek, setPeek] = useState(true);
  const [swap, setSwap] = useState<number[]>([]);
  const busy = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => setPeek(false), 1600);
    return () => clearTimeout(t);
  }, []);
  const flip = (key: number) => {
    if (busy.current || peek || open.includes(key) || won.includes(key)) return;
    play('pasta');
    const now = [...open, key];
    setOpen(now);
    if (now.length < 2) return;
    busy.current = true;
    const n = moves + 1;
    setMoves(n);
    const kind = (k: number) => cards.find((c) => c.key === k)!.kind;
    const ok = kind(now[0]!) === kind(now[1]!);
    const all = ok ? [...won, ...now] : won;
    setTimeout(
      () => {
        if (ok) {
          play('certo');
          setWon(all);
        }
        setOpen([]);
        busy.current = false;
        if (all.length === pairs * 2) {
          const score = Math.max(
            0,
            Math.min(100, Math.round(100 - Math.max(0, n - pairs * 1.6) * (60 / pairs))),
          );
          setTimeout(() => onEnd(score, `${pairs} pares em ${n} jogadas`), 700);
          return;
        }
        const every = TROCA[level - 1]!;
        const shut = cards.filter((c) => !all.includes(c.key));
        if (every && n % every === 0 && shut.length > 3) {
          const [a, b] = shuffle(shut, seed + n);
          setSwap([a!.key, b!.key]);
          setCards(cards.map((c) => (c === a ? b! : c === b ? a! : c)));
          play('feita');
          setTimeout(() => setSwap([]), 900);
        }
      },
      ok ? 420 : 900,
    );
  };
  const cols = pairs > 6 ? 4 : pairs > 4 ? 3 : 2;
  const rows = (pairs * 2) / cols;
  return (
    <main className="ca">
      <Alto at={won.length / 2} of={pairs} run={0} onQuit={onQuit}>
        <b>{moves} jogadas</b>
      </Alto>
      <div className="baralho" style={{ aspectRatio: `${cols} / ${rows * 1.15}` }}>
        {[...cards]
          .sort((a, b) => a.key - b.key)
          .map((c) => {
            const place = cards.indexOf(c);
            const up = peek || open.includes(c.key) || won.includes(c.key);
            return (
              <button
                key={c.key}
                className={`carta ${up ? 'up' : ''} ${won.includes(c.key) ? 'ok' : ''} ${swap.includes(c.key) ? 'troca' : ''}`}
                style={{
                  width: `${100 / cols}%`,
                  height: `${100 / rows}%`,
                  left: `${((place % cols) * 100) / cols}%`,
                  top: `${(Math.floor(place / cols) * 100) / rows}%`,
                }}
                aria-label={up ? `Emblema ${c.kind + 1}` : `Carta ${place + 1}`}
                onClick={() => flip(c.key)}
              >
                <span>
                  <i>Đ</i>
                  <img src={EMBLEMAS[c.kind]} alt="" style={{ background: CORES[c.kind] }} />
                </span>
              </button>
            );
          })}
      </div>
      <p className="ca-dica" role="status">
        {peek
          ? 'Olhe bem as cartas.'
          : swap.length
            ? 'Duas cartas trocaram de lugar!'
            : 'Ache os pares com poucas jogadas.'}
      </p>
    </main>
  );
}
