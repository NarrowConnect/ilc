import { EMBLEMS, type MinigameId } from '@nd/shared';
import { ArrowLeft, Check, Clock, Gamepad2, RotateCcw, Trophy, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { money } from '../format';
import { Button, Card, Pill, Spinner } from '../ui';
import { useExplain } from '../ui/Hint';
import './Minigame.css';

/** Mini jogo como o servidor descreve (GET /minigames). */
export interface MinigameInfo {
  id: MinigameId;
  code: string;
  title: string;
  building: string;
  rounds: number;
  seconds: number;
  passScore: number;
  /** democratas_por_acerto (Quiz Diário) | aceleradores (Constitucional) | democratas_por_nota */
  rewardKind: 'democratas_por_acerto' | 'aceleradores' | 'democratas_por_nota';
  baseRewardCents: number;
  perHitCents: number;
  /** Partidas pagas que ainda restam hoje; null = só o teto diário geral. */
  paidLeft: number | null;
  ownCapCents: number | null;
  ownCapLeftCents: number | null;
  ready: boolean;
}

const isQuiz = (id: MinigameId) => id === 'quiz' || id === 'quiz_diario';

/** Resumo curto da recompensa, para listas e cartões. */
export function rewardSummary(g: MinigameInfo): string {
  const base =
    g.rewardKind === 'democratas_por_acerto'
      ? `${g.rounds} perguntas · ${money(g.perHitCents)} por acerto`
      : g.rewardKind === 'aceleradores'
        ? `${g.rounds} perguntas · 1 acelerador por acerto`
        : `${g.rounds} rodadas · até ${money(g.baseRewardCents)} · nota mínima ${g.passScore}%`;
  if (g.paidLeft === null) return base;
  return `${base} · ${g.paidLeft ? `${g.paidLeft} partida que vale hoje` : 'hoje só treino'}`;
}

export interface Session<P> {
  sessionId: string;
  public: P;
  startedAt: string;
  deadlineAt: string;
  minSeconds: number;
}
export interface QuizPub {
  secondsPerRound: number;
  rounds: { question: string; options: string[] }[];
}
interface DespachoPub {
  secondsPerRound: number;
  cases: { title: string; request: string; facts: string[]; rule: string }[];
}
interface MemoriaPub {
  seconds: number;
  cards: string[];
}
interface RoundFeedback {
  chosen: number | string | null;
  correct: number | string;
  right: boolean;
  explanation: string;
}
interface Finish {
  score: number;
  passed: boolean;
  feedback?: RoundFeedback[] | { pairs: number; moves: number; totalPairs: number };
  reward: {
    grantedCents: number;
    capped: boolean;
    capCents: number;
    earnedTodayCents: number;
    complementaryCents: number;
  };
  practice: boolean;
  accelerators: { kind: string; units: number } | null;
}

const RULES: Record<MinigameId, string[]> = {
  quiz_diario: [
    '5 perguntas de conhecimentos gerais do mundo real: geografia, história, português, matemática, ciências e cultura.',
    '20 segundos por pergunta. Errar não desconta nada.',
  ],
  quiz: [
    '5 perguntas sobre a Constituição fictícia da Democracia Gerenciada.',
    '20 segundos por pergunta. Cada acerto vale uma parcela de acelerador universal.',
  ],
  despacho: [
    '5 processos chegam à sua mesa. Leia o pedido, os fatos e a norma.',
    'Decida: deferir ou indeferir. 45 segundos por processo.',
  ],
  memoria: [
    'Encontre os 8 pares de emblemas dos ministérios.',
    '90 segundos. Até 12 jogadas vale nota máxima; cada jogada a mais desconta.',
  ],
};

const emblemName = (id: string) => EMBLEMS.find((e) => e.id === id)?.name ?? id;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Phase<P> =
  | { step: 'intro' }
  | { step: 'starting' }
  | { step: 'play'; session: Session<P> }
  | { step: 'sending' }
  | { step: 'result'; session: Session<P>; result: Finish };

export function MinigamePage({ game, onClose }: { game: MinigameInfo; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase<unknown>>({ step: 'intro' });
  const [today, setToday] = useState<{ earnedCents: number; capCents: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (phase.step !== 'intro') return;
    api<{ earnedCents: number; capCents: number }>('/rewards/today')
      .then(setToday)
      .catch(() => setToday(null));
  }, [phase.step]);

  const start = async () => {
    setError(null);
    setPhase({ step: 'starting' });
    try {
      const session = await api<Session<unknown>>(`/activities/${game.code}/sessions`, { body: {} });
      setPhase({ step: 'play', session });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível começar a partida');
      setPhase({ step: 'intro' });
    }
  };

  /** Envia a resposta. Se terminou antes do tempo mínimo, espera: o servidor recusa partidas rápidas demais. */
  const finish = useCallback(async (session: Session<unknown>, submission: unknown) => {
    setPhase({ step: 'sending' });
    const minAt = new Date(session.startedAt).getTime() + session.minSeconds * 1000 + 300;
    const wait = minAt - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      const result = await api<Finish>(`/sessions/${session.sessionId}/finish`, { body: { submission } });
      setPhase({ step: 'result', session, result });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível enviar a partida');
      setPhase({ step: 'intro' });
    }
  }, []);

  const explain = useExplain();
  const leave = () => {
    if (phase.step !== 'play') return onClose();
    explain({
      icon: <ArrowLeft />,
      title: 'Sair da partida?',
      text: 'A partida termina agora, sem recompensa.',
      action: { label: 'Sair', danger: true, run: onClose },
    });
  };

  return (
    <div className="world-page mg" role="dialog" aria-label={game.title}>
      <header className="topbar">
        <button className="iconbtn" aria-label="Voltar ao mapa" onClick={leave}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <div className="t">{game.title}</div>
          <div className="s">Mini jogo</div>
        </div>
      </header>
      <main className="page">
        {phase.step === 'intro' || phase.step === 'starting' ? (
          <Intro game={game} today={today} error={error} busy={phase.step === 'starting'} onStart={start} />
        ) : null}
        {phase.step === 'play' && isQuiz(game.id) ? (
          <QuizPlay session={phase.session as Session<QuizPub>} onDone={(s) => finish(phase.session, s)} />
        ) : null}
        {phase.step === 'play' && game.id === 'despacho' ? (
          <DespachoPlay
            session={phase.session as Session<DespachoPub>}
            onDone={(s) => finish(phase.session, s)}
          />
        ) : null}
        {phase.step === 'play' && game.id === 'memoria' ? (
          <MemoriaPlay
            session={phase.session as Session<MemoriaPub>}
            onDone={(s) => finish(phase.session, s)}
          />
        ) : null}
        {phase.step === 'sending' ? (
          <Card className="mg-center">
            <Spinner />
            <div className="sm">Conferindo suas respostas…</div>
          </Card>
        ) : null}
        {phase.step === 'result' ? (
          <Result
            game={game}
            session={phase.session}
            result={phase.result}
            onAgain={() => setPhase({ step: 'intro' })}
            onClose={onClose}
          />
        ) : null}
      </main>
    </div>
  );
}

function Intro({
  game,
  today,
  error,
  busy,
  onStart,
}: {
  game: MinigameInfo;
  today: { earnedCents: number; capCents: number } | null;
  error: string | null;
  busy: boolean;
  onStart: () => void;
}) {
  const capLeft = game.ownCapLeftCents ?? (today ? Math.max(0, today.capCents - today.earnedCents) : null);
  return (
    <>
      <Card>
        <div className="row">
          <div className="ico g">
            <Gamepad2 size={20} />
          </div>
          <div className="grow">
            <div className="h" style={{ fontSize: 18 }}>
              {game.title}
            </div>
            <div className="sm">
              <Clock size={12} /> cerca de {Math.ceil(game.seconds / 60)} min
            </div>
          </div>
        </div>
        <ul className="mg-rules">
          {RULES[game.id].map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Card>
      <Card className="list">
        {game.rewardKind === 'democratas_por_acerto' ? (
          <div className="it">
            <div className="grow sm">Por acerto</div>
            <span className="num">{money(game.perHitCents)}</span>
          </div>
        ) : null}
        {game.rewardKind === 'aceleradores' ? (
          <div className="it">
            <div className="grow sm">Por acerto</div>
            <span className="num">1 parcela universal</span>
          </div>
        ) : null}
        {game.rewardKind === 'democratas_por_nota' ? (
          <>
            <div className="it">
              <div className="grow sm">Recompensa máxima</div>
              <span className="num">{money(game.baseRewardCents)}</span>
            </div>
            <div className="it">
              <div className="grow sm">Nota mínima para receber</div>
              <span className="num">{game.passScore}%</span>
            </div>
          </>
        ) : null}
        {game.paidLeft !== null ? (
          <div className="it">
            <div className="grow sm">Partidas que ainda valem hoje</div>
            <span className="num">{game.paidLeft}</span>
          </div>
        ) : null}
        {capLeft !== null && game.rewardKind !== 'aceleradores' ? (
          <div className="it">
            <div className="grow sm">
              {game.ownCapCents !== null ? 'Ainda pode ganhar hoje neste quiz' : 'Ainda pode ganhar hoje'}
            </div>
            <span className="num">{money(capLeft)}</span>
          </div>
        ) : null}
      </Card>
      <p className="sm">
        {game.paidLeft === 0
          ? 'Você já usou a partida que vale hoje. Pode jogar para treinar: a correção aparece, mas sem recompensa.'
          : game.rewardKind === 'aceleradores'
            ? 'Cada parcela tira 1/15 do tempo de uma obra, produção ou pesquisa. Tudo é conferido no servidor.'
            : game.rewardKind === 'democratas_por_acerto'
              ? `Você recebe por acerto, sem nota mínima.${game.ownCapCents !== null ? ` Este quiz tem teto próprio de ${money(game.ownCapCents)} por dia e não conta no teto geral.` : ''} Tudo é conferido no servidor.`
              : 'A recompensa é proporcional à nota. Tudo é conferido no servidor.'}
      </p>
      {error ? <div className="mg-error">{error}</div> : null}
      {game.ready ? (
        <Button block disabled={busy} onClick={onStart}>
          {busy ? 'Preparando…' : 'Começar'}
        </Button>
      ) : (
        <div className="mg-error">Este mini jogo ainda não tem conteúdo. Avise a administração.</div>
      )}
    </>
  );
}

/** Relógio regressivo de uma rodada; chama `onEnd` uma vez quando zera. */
function useCountdown(seconds: number, key: unknown, onEnd: () => void) {
  const [left, setLeft] = useState(seconds);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    const until = Date.now() + seconds * 1000;
    setLeft(seconds);
    let fired = false;
    const t = setInterval(() => {
      const l = Math.max(0, (until - Date.now()) / 1000);
      setLeft(l);
      if (l <= 0 && !fired) {
        fired = true;
        endRef.current();
      }
    }, 200);
    return () => clearInterval(t);
  }, [seconds, key]);
  return left;
}

function Timer({ left, total, label }: { left: number; total: number; label: ReactNode }) {
  const pct = (left / total) * 100;
  return (
    <div className="mg-timer">
      <div className="between sm">
        <span>{label}</span>
        <span className={`num ${left < 6 ? 'neg' : ''}`}>{Math.ceil(left)}s</span>
      </div>
      <div className="mg-bar">
        <div style={{ width: `${pct}%` }} className={left < 6 ? 'low' : ''} />
      </div>
    </div>
  );
}

export type QuizSession = Session<QuizPub>;

/** Perguntas uma a uma, com tempo. Também é a prova da Copa. */
export function QuizPlay({ session, onDone }: { session: Session<QuizPub>; onDone: (s: unknown) => void }) {
  const { rounds, secondsPerRound } = session.public;
  const [i, setI] = useState(0);
  const answers = useRef<(number | null)[]>([]);
  const answer = (v: number | null) => {
    answers.current[i] = v;
    if (i + 1 < rounds.length) setI(i + 1);
    else onDone({ answers: rounds.map((_, k) => answers.current[k] ?? null) });
  };
  const left = useCountdown(secondsPerRound, i, () => answer(null));
  const r = rounds[i]!;
  return (
    <>
      <Timer left={left} total={secondsPerRound} label={`Pergunta ${i + 1} de ${rounds.length}`} />
      <Card>
        <div className="h mg-q">{r.question}</div>
      </Card>
      <div className="mg-options">
        {r.options.map((o, k) => (
          <button key={`${i}-${k}`} className="mg-opt" onClick={() => answer(k)}>
            <span className="mg-letter">{'ABCD'[k]}</span>
            {o}
          </button>
        ))}
      </div>
    </>
  );
}

function DespachoPlay({ session, onDone }: { session: Session<DespachoPub>; onDone: (s: unknown) => void }) {
  const { cases, secondsPerRound } = session.public;
  const [i, setI] = useState(0);
  const decisions = useRef<(string | null)[]>([]);
  const decide = (v: string | null) => {
    decisions.current[i] = v;
    if (i + 1 < cases.length) setI(i + 1);
    else onDone({ decisions: cases.map((_, k) => decisions.current[k] ?? null) });
  };
  const left = useCountdown(secondsPerRound, i, () => decide(null));
  const c = cases[i]!;
  return (
    <>
      <Timer left={left} total={secondsPerRound} label={`Processo ${i + 1} de ${cases.length}`} />
      <Card className="mg-case">
        <Pill tone="muted">Processo nº {String(i + 1).padStart(3, '0')}</Pill>
        <div className="h" style={{ fontSize: 18, marginTop: 8 }}>
          {c.title}
        </div>
        <p>{c.request}</p>
        <div className="sm mg-label">Fatos</div>
        <ul>
          {c.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div className="mg-rule">
          <div className="sm mg-label">Norma</div>
          {c.rule}
        </div>
      </Card>
      <div className="mg-decide">
        <Button variant="danger" onClick={() => decide('indeferir')}>
          <X size={16} /> Indeferir
        </Button>
        <Button onClick={() => decide('deferir')}>
          <Check size={16} /> Deferir
        </Button>
      </div>
    </>
  );
}

function MemoriaPlay({ session, onDone }: { session: Session<MemoriaPub>; onDone: (s: unknown) => void }) {
  const { cards, seconds } = session.public;
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const flips = useRef<number[]>([]);
  const done = useRef(false);
  const end = useCallback(() => {
    if (done.current) return;
    done.current = true;
    // Uma carta virada sozinha no fim não é jogada completa: fica de fora.
    const f = flips.current.length % 2 ? flips.current.slice(0, -1) : flips.current;
    onDone({ flips: f });
  }, [onDone]);
  const left = useCountdown(seconds, session.sessionId, end);
  const moves = Math.floor(flips.current.length / 2);

  const flip = (k: number) => {
    if (open.length === 2 || open.includes(k) || matched.has(k) || done.current) return;
    flips.current.push(k);
    const next = [...open, k];
    setOpen(next);
    if (next.length < 2) return;
    const [a, b] = next as [number, number];
    if (cards[a] === cards[b]) {
      const m = new Set(matched).add(a).add(b);
      setMatched(m);
      setOpen([]);
      if (m.size === cards.length) setTimeout(end, 400);
    } else setTimeout(() => setOpen([]), 700);
  };

  return (
    <>
      <Timer
        left={left}
        total={seconds}
        label={`${matched.size / 2} de ${cards.length / 2} pares · ${moves} jogadas`}
      />
      <div className="mg-grid">
        {cards.map((id, k) => {
          const up = open.includes(k) || matched.has(k);
          return (
            <button
              key={k}
              className={`mg-card ${up ? 'up' : ''} ${matched.has(k) ? 'ok' : ''}`}
              aria-label={up ? emblemName(id) : `Carta ${k + 1}`}
              onClick={() => flip(k)}
            >
              {up ? <img src={`/emblemas/${id}.webp`} alt="" /> : <span>Đ</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Result({
  game,
  session,
  result,
  onAgain,
  onClose,
}: {
  game: MinigameInfo;
  session: Session<unknown>;
  result: Finish;
  onAgain: () => void;
  onClose: () => void;
}) {
  const { reward } = result;
  const rounds = useMemo(() => (Array.isArray(result.feedback) ? result.feedback : null), [result.feedback]);
  const memo = !Array.isArray(result.feedback) ? result.feedback : null;
  return (
    <>
      <Card className="mg-center">
        <div className={`mg-score ${result.passed ? 'ok' : ''}`}>
          <Trophy size={22} />
          <span className="num">{result.score}%</span>
        </div>
        {result.practice ? (
          <Pill tone="info">Treino: a partida que vale hoje já foi usada</Pill>
        ) : (
          <Pill tone={result.passed ? 'ok' : 'warn'}>
            {result.passed
              ? game.rewardKind === 'democratas_por_nota'
                ? 'Aprovado'
                : 'Concluído'
              : `Abaixo de ${game.passScore}%: sem recompensa`}
          </Pill>
        )}
        {memo ? (
          <div className="sm">
            {memo.pairs} de {memo.totalPairs} pares em {memo.moves} jogadas
          </div>
        ) : null}
      </Card>
      <Card className="list">
        {game.rewardKind !== 'aceleradores' ? (
          <div className="it">
            <div className="grow sm">Recompensa</div>
            <span className="num pos">{money(reward.grantedCents)}</span>
          </div>
        ) : null}
        {game.rewardKind === 'aceleradores' ? (
          <div className="it">
            <div className="grow sm">Aceleradores ganhos</div>
            <span className="num pos">
              {result.accelerators ? `+${result.accelerators.units} universal` : 'nenhum'}
            </span>
          </div>
        ) : null}
        {reward.complementaryCents ? (
          <div className="it">
            <div className="grow sm">Renda complementar do dia</div>
            <span className="num pos">{money(reward.complementaryCents)}</span>
          </div>
        ) : null}
        <div className="it">
          <div className="grow sm">{game.ownCapCents !== null ? 'Ganho hoje neste quiz' : 'Ganho hoje'}</div>
          <span className="num">
            {money(reward.earnedTodayCents)} de {money(reward.capCents)}
          </span>
        </div>
      </Card>
      {reward.capped ? (
        <p className="sm">O teto diário de recompensas limitou o valor desta partida.</p>
      ) : null}
      {rounds ? <Review game={game} session={session} rounds={rounds} /> : null}
      <div className="mg-decide">
        <Button variant="secondary" onClick={onClose}>
          Sair
        </Button>
        <Button onClick={onAgain}>
          <RotateCcw size={16} /> Jogar de novo
        </Button>
      </div>
    </>
  );
}

/** Correção rodada a rodada, com a explicação de cada resposta. */
function Review({
  game,
  session,
  rounds,
}: {
  game: MinigameInfo;
  session: Session<unknown>;
  rounds: RoundFeedback[];
}) {
  const quiz = isQuiz(game.id) ? (session.public as QuizPub) : null;
  const desp = game.id === 'despacho' ? (session.public as DespachoPub) : null;
  const label = (v: number | string | null, k: number) => {
    if (v === null) return 'Sem resposta';
    if (quiz) return quiz.rounds[k]!.options[v as number] ?? '—';
    return v === 'deferir' ? 'Deferir' : 'Indeferir';
  };
  return (
    <Card title="Correção">
      <div className="mg-review">
        {rounds.map((r, k) => (
          <div key={k} className={`mg-rev ${r.right ? 'ok' : 'bad'}`}>
            <div className="mg-rev-h">
              {r.right ? <Check size={16} /> : <X size={16} />}
              <span>{quiz ? quiz.rounds[k]!.question : desp!.cases[k]!.title}</span>
            </div>
            {!r.right ? (
              <div className="sm">
                Sua resposta: {label(r.chosen, k)} · Certa: {label(r.correct, k)}
              </div>
            ) : null}
            <div className="sm">{r.explanation}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}
