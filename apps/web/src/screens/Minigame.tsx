import { arcade, EMBLEMS, QUIZ_READ_SECONDS, type MinigameId } from '@nd/shared';
import { ArrowLeft, ChevronLeft, Check, Clock, RotateCcw, ScrollText, Trophy, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { ARCADE_RULES, arcadeSummary } from '../arcade/info';
import { navigate, useBack } from '../router';
import { money } from '../format';
import { Button, Card, glide, LoadFail, Spinner, ProgressBar } from '../ui';
import { Art, GameThumb, type ArtId } from '../ui/Art';
import { finaleOf } from '../ui/finale-rules';
import { BEAT, Count, FinaleView } from '../ui/Finale';
import { useExplain } from '../ui/Hint';
import { buzz, GAME_SCENES, play, useAmbient } from '../sound';
import { PhaseMap, phaseFinale, phaseGifts, PhaseRanking, type PhaseMapInfo } from './PhaseMap';
import './Minigame.css';

// Os jogos em 3D só baixam quando alguém começa uma partida.
const ArcadePlay = lazy(() => import('../arcade/Shell'));

export type AnyGame = MinigameId | arcade.ArcadeId;

/** Mini jogo como o servidor descreve (GET /minigames). */
export interface MinigameInfo {
  id: AnyGame;
  code: string;
  title: string;
  building: string;
  rounds: number;
  seconds: number;
  passScore: number;
  /** democratas_por_acerto (Quiz Diário) | aceleradores (Constitucional) | democratas_por_nota | xp (carreira) */
  rewardKind: 'democratas_por_acerto' | 'aceleradores' | 'democratas_por_nota' | 'xp';
  baseRewardCents: number;
  perHitCents: number;
  /** Partidas pagas que ainda restam hoje; null = só o teto diário geral. */
  paidLeft: number | null;
  ownCapCents: number | null;
  ownCapLeftCents: number | null;
  ready: boolean;
  /** Novos mini jogos: o nível em que a pessoa está neste jogo. */
  level?: arcade.ArcadeLevel;
  /** Jogo com mapa de fases (Feira e Balões): quantas são; `level` é a fase aberta. */
  phases?: number;
  /** Jogo de carreira (doc 43): de quem é, quanto XP dá e se está fechado para a pessoa. */
  career?: { id: string; name: string };
  xp?: number;
  locked?: boolean;
}

const isQuiz = (id: AnyGame) => id === 'quiz' || id === 'quiz_diario';

/** Resumo curto da recompensa, para listas e cartões. */
export function rewardSummary(g: MinigameInfo): string {
  if (g.locked) return `Abre na carreira ${g.career!.name}`;
  if (g.xp !== undefined)
    return g.paidLeft ? `Nível ${g.level}, ${g.xp} XP hoje` : 'XP de hoje garantido. Dá para treinar';
  const base =
    g.rewardKind === 'democratas_por_acerto'
      ? `${g.rounds} perguntas, ${money(g.perHitCents)} por acerto`
      : g.rewardKind === 'aceleradores'
        ? `${g.rounds} perguntas, 1 acelerador por acerto`
        : g.level
          ? `${g.phases ? `Fase ${g.level} de ${g.phases}` : `Nível ${g.level}`}, até ${money(g.baseRewardCents)}`
          : `${g.rounds} rodadas, até ${money(g.baseRewardCents)}`;
  if (g.paidLeft === null) return base;
  return g.paidLeft ? base : 'Já valeu hoje. Dá para treinar';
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
  previousBest: number | null;
  feedback?: RoundFeedback[] | { pairs: number; moves: number; totalPairs: number } | Record<string, number>;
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

export const MINIGAME_ART: Record<AnyGame, ArtId> = {
  quiz_diario: 'quizDiario',
  quiz: 'quizConstitucional',
  despacho: 'despacho',
  memoria: 'memoria',
  fronteira: 'fronteira',
  obras: 'obras',
  feira: 'feira',
  baloes: 'baloes',
  corrida: 'corrida',
  carga: 'carga',
  dados: 'dados',
  rede: 'rede',
  bau: 'bau',
  preco: 'preco',
  contradicao: 'contradicao',
  campo: 'campo',
  mistura: 'mistura',
  ponte: 'ponte',
  linha: 'linha',
  banco: 'banco',
  acordo: 'acordo',
  radar: 'radar',
  pistas: 'pistas',
  transito: 'transito',
  fumaca: 'fumaca',
  vistoria: 'vistoria',
};

const RULES: Record<AnyGame, string[]> = {
  ...ARCADE_RULES,
  quiz_diario: [
    '5 perguntas de conhecimentos gerais do mundo real: geografia, história, português, matemática, ciências e cultura.',
    '20 segundos por pergunta. Errar não desconta nada.',
    'Você vê na hora se acertou, com a explicação.',
  ],
  quiz: [
    '5 perguntas sobre a Constituição fictícia da Democracia Gerenciada.',
    '20 segundos por pergunta. Cada acerto vale uma parcela de acelerador universal.',
    'Você vê na hora se acertou, com a explicação.',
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

export function MinigamePage({ game: opened, onClose }: { game: MinigameInfo; onClose: () => void }) {
  const [game, setGame] = useState(opened);
  const [phase, setPhase] = useState<Phase<unknown>>({ step: 'intro' });
  const [today, setToday] = useState<{ earnedCents: number; capCents: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (phase.step !== 'intro') return;
    api<{ earnedCents: number; capCents: number }>('/rewards/today')
      .then(setToday)
      .catch(() => setToday(null));
  }, [phase.step]);

  // Jogos com mapa (docs 55 e 56): o mapa de fases toma o lugar das regras antes de começar.
  const [map, setMap] = useState<PhaseMapInfo | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const loadMap = useCallback(() => {
    if (!opened.phases) return;
    setMapFailed(false);
    api<PhaseMapInfo>(`/arcade/${opened.id}/map`)
      .then(setMap)
      .catch(() => setMapFailed(true));
  }, [opened.phases, opened.id]);
  useEffect(() => {
    if (phase.step === 'intro') loadMap();
  }, [phase.step, loadMap]);

  const start = async (level?: number) => {
    setError(null);
    setPhase({ step: 'starting' });
    try {
      const session = await api<Session<unknown>>(`/activities/${game.code}/sessions`, {
        body: level ? { level } : {},
      });
      answered.current = false;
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

  /** Já viu algum resultado: parar no meio fecha a partida com o que respondeu. */
  const answered = useRef(false);
  const stop = async (session: Session<unknown>) => {
    setPhase({ step: 'sending' });
    try {
      const result = await api<Finish>(`/sessions/${session.sessionId}/leave`, { body: {} });
      setPhase({ step: 'result', session, result });
    } catch {
      // Sem conexão ou rápido demais: o servidor fecha a partida sozinho.
      onClose();
    }
  };

  const explain = useExplain();
  const leave = () => {
    if (phase.step !== 'play') return onClose();
    if (answered.current && isQuiz(game.id)) {
      const { session } = phase;
      return explain({
        icon: <ArrowLeft />,
        title: 'Parar o quiz?',
        text: 'Vale o que você já respondeu. As perguntas que faltam ficam em branco.',
        action: { label: 'Parar', danger: true, run: () => void stop(session) },
      });
    }
    explain({
      icon: <ArrowLeft />,
      title: 'Sair da partida?',
      text: 'A partida termina agora, sem recompensa.',
      action: { label: 'Sair', danger: true, run: onClose },
    });
  };

  useAmbient(
    game.level ? GAME_SCENES[game.id as arcade.ArcadeId] : game.id === 'despacho' ? 'reparticao' : 'sala',
  );

  // Na partida dos novos jogos, o voltar é da casca deles: pausa.
  useBack(!(phase.step === 'play' && game.level), leave);

  return (
    <div className="world-page mg" role="dialog" aria-label={game.title}>
      <header className="topbar back">
        <button className="iconbtn" aria-label="Voltar" onClick={leave}>
          {phase.step === 'play' ? <X size={24} /> : <ChevronLeft size={26} />}
        </button>
        <h1 className="t">{game.title}</h1>
      </header>
      <main className="page">
        {game.phases && (phase.step === 'intro' || phase.step === 'starting') ? (
          map ? (
            <PhaseMap
              game={game.id}
              map={map}
              pick={pick}
              onPick={setPick}
              busy={phase.step === 'starting'}
              error={error}
              prizeCents={game.baseRewardCents}
              paidLeft={game.paidLeft}
              onStart={(n) => void start(n)}
              onChange={setMap}
            />
          ) : mapFailed ? (
            <LoadFail retry={loadMap} />
          ) : (
            <Spinner />
          )
        ) : phase.step === 'intro' || phase.step === 'starting' ? (
          <Intro
            game={game}
            today={today}
            error={error}
            busy={phase.step === 'starting'}
            onStart={() => void start()}
          />
        ) : null}
        {phase.step === 'play' && isQuiz(game.id) ? (
          <QuizPlay
            reveal
            session={phase.session as Session<QuizPub>}
            onAnswered={() => (answered.current = true)}
            onDone={(s) => finish(phase.session, s)}
          />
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
        {phase.step === 'play' && game.level ? (
          <Suspense
            fallback={
              <Card className="mg-center">
                <Spinner quiet />
                <div className="sm">Abrindo o jogo…</div>
              </Card>
            }
          >
            <ArcadePlay
              key={phase.session.sessionId}
              id={game.id}
              {...(phase.session.public as { level: number; board: unknown })}
              onDone={(moves) => finish(phase.session, { moves })}
              onQuit={onClose}
            />
          </Suspense>
        ) : null}
        {phase.step === 'sending' ? (
          <Card className="mg-center">
            <Spinner quiet />
            <div className="sm">Conferindo a partida…</div>
          </Card>
        ) : null}
        {phase.step === 'result' ? (
          <Result
            game={game}
            session={phase.session}
            result={phase.result}
            map={map}
            onAgain={(next) => {
              setPick(next ?? null);
              setPhase({ step: 'intro' });
              // Nível e prêmio do dia podem ter mudado com esta partida.
              api<{ items: MinigameInfo[] }>('/minigames')
                .then((r) => setGame((g) => r.items.find((x) => x.id === g.id) ?? g))
                .catch(() => {});
            }}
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
  const explain = useExplain();
  const capLeft = game.ownCapLeftCents ?? (today ? Math.max(0, today.capCents - today.earnedCents) : null);
  const prize = game.career
    ? `${game.xp} XP de ${game.career.name}`
    : game.rewardKind === 'democratas_por_acerto'
      ? `${money(game.perHitCents)} por acerto`
      : game.rewardKind === 'aceleradores'
        ? '1 acelerador por acerto'
        : `Até ${money(game.baseRewardCents)}`;
  return (
    <>
      <Art id={MINIGAME_ART[game.id]} bleed height={230} />
      <div>
        <h2 className="title">{prize}</h2>
        <p className="muted" style={{ margin: '6px 0 0' }}>
          Cerca de {Math.ceil(game.seconds / 60)} min.{' '}
          {game.career
            ? game.paidLeft
              ? 'Ganhar uma vez hoje também cumpre a missão da carreira.'
              : 'O XP de hoje já valeu; agora é treino.'
            : game.paidLeft === 0
              ? 'As partidas com prêmio de hoje já valeram; agora é treino.'
              : capLeft !== null && game.rewardKind !== 'aceleradores'
                ? `Ainda dá para ganhar ${money(capLeft)} hoje${game.ownCapCents !== null ? ' neste quiz' : ''}.${game.rewardKind === 'democratas_por_nota' && game.paidLeft ? ` Partidas com prêmio: ${game.paidLeft}.` : ''}`
                : game.paidLeft
                  ? `${game.paidLeft} partida vale prêmio hoje.`
                  : ''}
        </p>
      </div>
      <ul className="mg-rules">
        {RULES[game.id].map((r) => (
          <li key={r}>{r}</li>
        ))}
        {game.career ? <li>Nota mínima de {game.passScore}% para valer o XP do dia.</li> : null}
        {game.rewardKind === 'democratas_por_nota' ? (
          <li>Nota mínima de {game.passScore}% para receber. O prêmio acompanha a nota.</li>
        ) : null}
      </ul>
      {game.id === 'quiz' ? (
        <Button block variant="secondary" onClick={() => navigate('/governo#constituicao')}>
          <ScrollText size={18} /> Ler a Constituição antes
        </Button>
      ) : null}
      <button
        className="linkish"
        onClick={() =>
          explain({
            icon: <Trophy />,
            title: 'Como o prêmio funciona',
            text: game.career
              ? 'O jogo da carreira não paga Đ. A primeira partida do dia com nota mínima rende XP, dentro do teto diário de trabalho, e deixa a missão da carreira pronta para resgatar. Tudo é conferido no servidor.'
              : game.rewardKind === 'aceleradores'
                ? 'Cada acelerador tira 1/15 do tempo de uma obra, produção ou pesquisa. Tudo é conferido no servidor.'
                : `Tudo é conferido no servidor.${game.ownCapCents !== null ? ` Este quiz paga até ${money(game.ownCapCents)} por dia, dentro do teto geral.` : ''}`,
          })
        }
      >
        Como o prêmio funciona
      </button>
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

function Timer({
  left,
  label,
  step,
  steps,
  total,
}: {
  left: number;
  label: ReactNode;
  total: number;
  /** Com `steps`, a barra mostra as rodadas; sem, mostra o tempo que falta. */
  step?: number;
  steps?: number;
}) {
  return (
    <div className="mg-timer">
      <div className="between">
        <span className="sm">{label}</span>
        <b className={`mid ${left < 6 ? 'low' : ''}`} role="timer">
          {Math.ceil(left)}
        </b>
      </div>
      {steps ? (
        <div className="week">
          {Array.from({ length: steps }, (_, k) => (
            <i key={k} className={k <= (step ?? 0) ? 'on' : ''} />
          ))}
        </div>
      ) : (
        <div className="mg-bar">
          <div style={{ width: `${(left / total) * 100}%` }} className={left < 6 ? 'low' : ''} />
        </div>
      )}
    </div>
  );
}

export type QuizSession = Session<QuizPub>;

interface RoundCheck {
  chosen: number | null;
  correct: number;
  right: boolean;
  explanation: string;
}
/** Corrige uma pergunta no servidor. Sem resposta em 6 s, o quiz segue e a correção fica para o fim. */
const checkRound = (sessionId: string, round: number, answer: number | null) =>
  Promise.race([
    api<RoundCheck>(`/sessions/${sessionId}/answer`, { body: { round, answer } }).catch(() => null),
    sleep(6000).then(() => null),
  ]);

/**
 * Perguntas uma a uma, com tempo. Com `reveal`, cada resposta mostra na hora se acertou e a explicação
 * (doc 10, Correção na hora); sem, é a prova da Copa, que só mostra a correção quando a edição fecha.
 */
export function QuizPlay({
  session,
  onDone,
  reveal,
  onAnswered,
}: {
  session: Session<QuizPub>;
  onDone: (s: unknown) => void;
  reveal?: boolean;
  /** Avisa que a pessoa já viu um resultado. */
  onAnswered?: () => void;
}) {
  const { rounds, secondsPerRound } = session.public;
  const [i, setI] = useState(0);
  const answers = useRef<(number | null)[]>([]);
  const at = useRef(0);
  /** Pergunta já respondida: o tempo e o toque podem terminar juntos. */
  const locked = useRef(-1);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // Tela baixa: a correção rolou a página, e a pergunta nova precisa aparecer desde o começo.
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (i > 0) top.current?.scrollIntoView({ block: 'end' });
  }, [i]);
  // A escolha fica marcada enquanto a resposta é conferida, ou por um instante antes da próxima.
  const [picked, setPicked] = useState<number | null>(null);
  const [check, setCheck] = useState<RoundCheck | null>(null);
  const [frozen, setFrozen] = useState<number | null>(null);

  const next = (from: number) => {
    if (at.current !== from) return;
    at.current = from + 1;
    setPicked(null);
    setCheck(null);
    setFrozen(null);
    if (from + 1 < rounds.length) setI(from + 1);
    else onDone({ answers: rounds.map((_, k) => answers.current[k] ?? null) });
  };
  const answer = async (v: number | null) => {
    if (locked.current >= i) return;
    locked.current = i;
    answers.current[i] = v;
    setPicked(v);
    if (v !== null) buzz(10);
    if (!reveal) {
      if (v === null) next(i);
      else setTimeout(() => alive.current && next(i), 260);
      return;
    }
    setFrozen(v === null ? 0 : left);
    onAnswered?.();
    const r = await checkRound(session.sessionId, i, v);
    if (!alive.current) return;
    if (!r) return next(i);
    play(r.right ? 'certo' : 'erro');
    if (!r.right) buzz([30, 40, 30]);
    setCheck(r);
  };
  const left = useCountdown(secondsPerRound, i, () => void answer(null));
  const last = i + 1 === rounds.length;
  const r = rounds[i]!;
  return (
    <>
      <Timer
        left={frozen ?? left}
        total={secondsPerRound}
        label={`Pergunta ${i + 1} de ${rounds.length}`}
        step={i}
        steps={rounds.length}
      />
      <h2 className="mg-q" ref={top}>
        {r.question}
      </h2>
      <div className="mg-options">
        {r.options.map((o, k) => {
          const mark = !check ? '' : k === check.correct ? 'right' : k === check.chosen ? 'wrong' : 'off';
          return (
            <button
              key={`${i}-${k}`}
              data-som={reveal ? 'proprio' : undefined}
              className={`mg-opt ${picked === k ? 'on' : ''} ${mark}`}
              aria-pressed={picked === k}
              aria-disabled={frozen !== null || undefined}
              onClick={() => void answer(k)}
            >
              <span className="mg-letter">{'ABCD'[k]}</span>
              <span className="grow">{o}</span>
              {mark === 'right' ? (
                <Check size={20} aria-label="Certa" />
              ) : mark === 'wrong' ? (
                <X size={20} aria-label="Errada" />
              ) : null}
            </button>
          );
        })}
      </div>
      {check ? <Verdict key={i} check={check} last={last} onNext={() => next(i)} /> : null}
    </>
  );
}

/** Acertou ou errou, com a explicação. Segue no toque, ou sozinho quando acaba o tempo de leitura. */
function Verdict({ check, last, onNext }: { check: RoundCheck; last: boolean; onNext: () => void }) {
  const left = useCountdown(QUIZ_READ_SECONDS, 'ler', onNext);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'end', behavior: glide() });
  }, []);
  return (
    <div className={`mg-verdict ${check.right ? 'ok' : 'bad'}`} ref={box}>
      <div role="status">
        <b>
          {check.right ? <Check size={22} /> : check.chosen === null ? <Clock size={22} /> : <X size={22} />}
          {check.right ? 'Você acertou!' : check.chosen === null ? 'O tempo acabou' : 'Você errou'}
        </b>
        <p>{check.explanation}</p>
      </div>
      <Button block onClick={onNext}>
        {last ? 'Ver resultado' : 'Próxima pergunta'} ({Math.ceil(left)})
      </Button>
    </div>
  );
}

function DespachoPlay({ session, onDone }: { session: Session<DespachoPub>; onDone: (s: unknown) => void }) {
  const { cases, secondsPerRound } = session.public;
  const [i, setI] = useState(0);
  const decisions = useRef<(string | null)[]>([]);
  const decide = (v: string | null) => {
    decisions.current[i] = v;
    play(v === null ? 'erro' : 'carimbo');
    if (i + 1 < cases.length) setI(i + 1);
    else onDone({ decisions: cases.map((_, k) => decisions.current[k] ?? null) });
  };
  const left = useCountdown(secondsPerRound, i, () => decide(null));
  const c = cases[i]!;
  return (
    <>
      <Timer
        left={left}
        total={secondsPerRound}
        label={`Processo ${i + 1} de ${cases.length}`}
        step={i}
        steps={cases.length}
      />
      <Card className="mg-case">
        <h2 style={{ fontSize: 20 }}>{c.title}</h2>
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
    play('pasta');
    flips.current.push(k);
    const next = [...open, k];
    setOpen(next);
    if (next.length < 2) return;
    const [a, b] = next as [number, number];
    if (cards[a] === cards[b]) {
      const m = new Set(matched).add(a).add(b);
      setMatched(m);
      play('certo');
      buzz(15);
      setOpen([]);
      if (m.size === cards.length) setTimeout(end, 400);
    } else setTimeout(() => setOpen([]), 700);
  };

  return (
    <>
      <Timer
        left={left}
        total={seconds}
        label={`${matched.size / 2} de ${cards.length / 2} pares, ${moves} jogadas`}
      />
      <div className="mg-grid">
        {cards.map((id, k) => {
          const up = open.includes(k) || matched.has(k);
          return (
            <button
              key={k}
              data-som="proprio"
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
  map,
  onAgain,
  onClose,
}: {
  game: MinigameInfo;
  session: Session<unknown>;
  result: Finish;
  /** Mapa de fases como estava antes desta partida. */
  map: PhaseMapInfo | null;
  /** Nos jogos com fases, abre o mapa já na fase indicada. */
  onAgain: (phase?: number) => void;
  onClose: () => void;
}) {
  const { reward } = result;
  const rounds = useMemo(() => (Array.isArray(result.feedback) ? result.feedback : null), [result.feedback]);
  const data = !Array.isArray(result.feedback) ? result.feedback : null;
  const memo = data && 'totalPairs' in data ? data : null;
  const arc =
    game.level && data ? arcadeSummary(game.id as arcade.ArcadeId, data as Record<string, number>) : null;
  const played = (session.public as { level?: number }).level ?? 0;
  const phased = game.phases && data ? (data as Record<string, number>) : null;
  const f = phased
    ? phaseFinale(game.id, phased, result.score, map)
    : finaleOf({
        score: result.score,
        passed: result.passed,
        passScore: game.passScore,
        previousBest: result.previousBest,
        rounds: rounds?.length,
        // Só quem jogou no próprio nível abre o próximo.
        levelUpScore: arc && played < 3 && played === game.level ? arcade.ARCADE_LEVEL_UP_SCORE : undefined,
      });
  const gifts = phased ? phaseGifts(game.id, phased, map) : [];
  const parcels = result.accelerators?.units ?? 0;
  const prizes: { to: number; show: (n: number) => string }[] = [];
  if (reward.grantedCents > 0) prizes.push({ to: reward.grantedCents, show: (n) => `+${money(n)}` });
  if (parcels) prizes.push({ to: parcels, show: (n) => `+${n} ${n === 1 ? 'acelerador' : 'aceleradores'}` });
  const xp = game.career && result.passed && game.paidLeft ? game.xp : 0;
  // Depois do último prêmio do dia, a tela diz que o dia fechou e o botão principal é concluir.
  const left = game.paidLeft === null ? null : game.paidLeft - (result.practice || !result.passed ? 0 : 1);
  const capFull =
    !game.career && game.rewardKind !== 'aceleradores' && reward.earnedTodayCents >= reward.capCents;
  const closed = (left !== null && left <= 0) || capFull;
  return (
    <>
      <FinaleView
        f={f}
        quiet={!!game.level}
        {...(phased ? { levelUpText: 'Próxima fase aberta' } : {})}
        art={<GameThumb id={game.id} />}
        score={(skip) =>
          phased ? (
            <Count to={phased.points!} show={(n) => n.toLocaleString('pt-BR')} skip={skip} />
          ) : rounds ? (
            `${rounds.filter((r) => r.right).length} de ${rounds.length}`
          ) : (
            <Count to={result.score} show={(n) => `${n}%`} skip={skip} />
          )
        }
        detail={
          memo ? `${memo.pairs} de ${memo.totalPairs} pares em ${memo.moves} jogadas` : (arc ?? undefined)
        }
        prize={
          prizes.length || xp || gifts.length
            ? (skip) => (
                <>
                  {prizes.map((p) => (
                    <b key={p.show(p.to)}>
                      <LatePrize {...p} skip={skip} />
                    </b>
                  ))}
                  {xp ? <b>até +{xp} XP</b> : null}
                  {gifts.map((g) => (
                    <b key={g}>{g}</b>
                  ))}
                </>
              )
            : null
        }
      />
      {reward.complementaryCents ? (
        <div className="between">
          <span>Renda complementar do dia</span>
          <span className="pos">+{money(reward.complementaryCents)}</span>
        </div>
      ) : null}
      {game.rewardKind !== 'aceleradores' && !game.career ? (
        <ProgressBar
          value={reward.earnedTodayCents}
          max={Math.max(1, reward.capCents)}
          from={reward.earnedTodayCents - reward.grantedCents}
          label={game.ownCapCents !== null ? 'Ganho hoje neste quiz' : 'Ganho hoje'}
          right={`${money(reward.earnedTodayCents)} de ${money(reward.capCents)}`}
        />
      ) : null}
      {result.practice ? (
        <p className="sm">Foi um treino: o prêmio de hoje já tinha saído.</p>
      ) : closed ? (
        <p className="sm">O prêmio deste jogo por hoje está completo. Amanhã tem mais.</p>
      ) : reward.capped ? (
        <p className="sm">O teto diário de recompensas limitou o valor desta partida.</p>
      ) : null}
      {phased ? (
        <>
          <PhaseRanking game={game.id} phase={phased.phase!} />
          <div className="mg-decide">
            <Button variant="secondary" onClick={() => onAgain()}>
              Mapa
            </Button>
            <Button
              onClick={() => onAgain(phased.won ? Math.min(game.phases!, phased.phase! + 1) : phased.phase)}
            >
              {phased.won ? null : <RotateCcw size={16} />}
              {!phased.won
                ? 'Tentar de novo'
                : phased.phase! < game.phases!
                  ? 'Próxima fase'
                  : 'Jogar de novo'}
            </Button>
          </div>
        </>
      ) : (
        <div className="mg-decide">
          <Button variant={closed ? 'primary' : 'secondary'} onClick={onClose}>
            {closed ? 'Concluir' : 'Sair'}
          </Button>
          <Button variant={closed ? 'secondary' : 'primary'} onClick={() => onAgain()}>
            {result.passed || closed ? <RotateCcw size={16} /> : null}
            {closed ? 'Treinar' : result.passed ? 'Jogar de novo' : 'Tentar de novo'}
          </Button>
        </div>
      )}
      {rounds ? <Review game={game} session={session} rounds={rounds} /> : null}
    </>
  );
}

/** O valor só começa a subir quando o prêmio aparece. */
function LatePrize({ to, show, skip }: { to: number; show: (n: number) => string; skip: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), BEAT.prize);
    return () => clearTimeout(t);
  }, []);
  return on || skip ? (
    <Count to={to} show={show} ms={600} skip={skip} />
  ) : (
    <span aria-hidden="true">{show(0)}</span>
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
    if (quiz) return quiz.rounds[k]!.options[v as number] ?? '–';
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
                Sua resposta: {label(r.chosen, k)}, Certa: {label(r.correct, k)}
              </div>
            ) : null}
            <div className="sm">{r.explanation}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}
