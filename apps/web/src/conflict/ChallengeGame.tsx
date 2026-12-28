import {
  CHALLENGE_NAME,
  CONVOY_ACTIVITY,
  CONVOY_CARGO,
  convoyLoad,
  MESSAGE_ACTIVITY,
  ROUTE_ACTIVITY,
  ROUTE_SIZE,
  routeRisk,
  turn,
  type ConvoyRound,
  type MessageRound,
  type RouteRound,
} from '@nd/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { buzz, play } from '../sound';
import { celebrate } from '../ui/celebrate';
import { useRounds, Verdict, waitMinimum } from '../screens/rounds';
import { Button, Card, ProgressBar, Spinner, useToast } from '../ui';

const COLORS = ['#4aa8ff', '#ffc43d', '#ff6fb5'];
const NAMES = ['A', 'B', 'C'];
const RISK = ['#2f7d4f', '#5f8f3f', '#9a9233', '#b9772b', '#b8492f', '#8f1f2f'];

interface RoundProps<R> {
  round: R;
  pick: (answer: number) => void;
  /** Guarda o que está montado: se o tempo acabar, é o que vale. */
  draft: (answer: number | null) => void;
}
interface Kind<R> {
  label: string;
  Round: (p: RoundProps<R>) => React.JSX.Element;
  /** O que dizer de cada rodada no fim. */
  explain: (round: R, correct: number, chosen: number | null) => string;
}

/** Escolher a rota de menor risco. */
function RouteView({ round, pick }: RoundProps<RouteRound>) {
  const cell = 100 / ROUTE_SIZE;
  const at = (n: number) => (n + 0.5) * cell;
  return (
    <>
      <svg className="route-map" viewBox="0 0 100 100" role="img" aria-label="Mapa de risco com três rotas">
        {round.risk.map((line, r) =>
          line.map((v, c) => (
            <rect
              key={`${r}-${c}`}
              x={c * cell + 0.5}
              y={r * cell + 0.5}
              width={cell - 1}
              height={cell - 1}
              rx="2"
              fill={RISK[v]}
            />
          )),
        )}
        {round.routes.map((rows, i) => (
          <polyline
            key={i}
            points={rows.map((r, c) => `${at(c)},${at(r) + (i - 1) * 3.4}`).join(' ')}
            fill="none"
            stroke={COLORS[i]}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {round.risk.map((line, r) =>
          line.map((v, c) => (
            <text
              key={`${r}-${c}`}
              x={c * cell + 3}
              y={r * cell + 6.5}
              fontSize="5.5"
              fontWeight="700"
              fill="#fff"
            >
              {v}
            </text>
          )),
        )}
      </svg>
      <div className="route-pick">
        {NAMES.map((n, i) => (
          <button key={n} style={{ borderColor: COLORS[i] }} onClick={() => pick(i)}>
            Rota {n}
          </button>
        ))}
      </div>
    </>
  );
}

/** Encher o caminhão com o que mais vale sem passar do peso. */
function ConvoyView({ round, pick, draft }: RoundProps<ConvoyRound>) {
  const [mask, setMask] = useState(0);
  const load = convoyLoad(round, mask);
  const heavy = load.weight > round.capacity;
  const toggle = (i: number) => {
    const next = mask ^ (1 << i);
    setMask(next);
    draft(next);
  };
  return (
    <>
      <div className="convoy-sum">
        <span className={heavy ? 'over' : ''}>
          Peso{' '}
          <b>
            {load.weight} de {round.capacity}
          </b>
        </span>
        <span>
          Valor <b>{load.value}</b>
        </span>
      </div>
      <div className="convoy-items">
        {round.items.map((it, i) => (
          <button key={i} aria-pressed={!!(mask & (1 << i))} onClick={() => toggle(i)}>
            <b>{CONVOY_CARGO[i]}</b>
            <span>Pesa {it.weight}</span>
            <span>Vale {it.value}</span>
          </button>
        ))}
      </div>
      <Button block disabled={!mask || heavy} onClick={() => pick(mask)}>
        {heavy ? 'Pesado demais' : 'Fechar a carga'}
      </Button>
    </>
  );
}

/** Girar o disco até a palavra aparecer. */
function MessageView({ round, pick, draft }: RoundProps<MessageRound>) {
  const [shift, setShift] = useState(0);
  const set = (n: number) => {
    const next = (n + 26) % 26;
    setShift(next);
    draft(next);
  };
  return (
    <>
      <p className="cipher">{turn(round.cipher, -shift)}</p>
      <div className="cipher-dial">
        <button aria-label="Voltar uma letra" onClick={() => set(shift - 1)}>
          <ChevronLeft size={24} />
        </button>
        <input
          type="range"
          min={0}
          max={25}
          value={shift}
          aria-label="Disco de letras"
          onChange={(e) => set(Number(e.target.value))}
        />
        <button aria-label="Avançar uma letra" onClick={() => set(shift + 1)}>
          <ChevronRight size={24} />
        </button>
      </div>
      <Button block disabled={!shift} onClick={() => pick(shift)}>
        É esta palavra
      </Button>
    </>
  );
}

const KINDS: Record<string, Kind<never>> = {
  [ROUTE_ACTIVITY]: {
    label: 'Some o risco das casas de cada rota',
    Round: RouteView,
    explain: (r, correct, chosen) =>
      `A melhor era ${NAMES[correct]} (risco ${routeRisk(r, correct)}). ${
        chosen === null
          ? 'O tempo acabou.'
          : chosen === correct
            ? 'Você acertou.'
            : `Você escolheu ${NAMES[chosen]} (risco ${routeRisk(r, chosen)}).`
      }`,
  } satisfies Kind<RouteRound>,
  [CONVOY_ACTIVITY]: {
    label: 'Leve o maior valor sem passar do peso',
    Round: ConvoyView,
    explain: (r, correct, chosen) =>
      `Dava para levar valor ${convoyLoad(r, correct).value}. ${
        chosen === null
          ? 'O tempo acabou.'
          : convoyLoad(r, chosen).weight > r.capacity
            ? 'Sua carga passou do peso.'
            : `Você levou ${convoyLoad(r, chosen).value}.`
      }`,
  } satisfies Kind<ConvoyRound>,
  [MESSAGE_ACTIVITY]: {
    label: 'Gire o disco até ler uma palavra',
    Round: MessageView,
    explain: (r, correct, chosen) =>
      `Era ${turn(r.cipher, -correct)}. ${
        chosen === null
          ? 'O tempo acabou.'
          : chosen === correct
            ? 'Você acertou.'
            : `Você parou em ${turn(r.cipher, -chosen)}.`
      }`,
  } satisfies Kind<MessageRound>,
};

interface Started {
  sessionId: string;
  startedAt: string;
  minSeconds: number;
  public: { secondsPerRound: number; rounds: unknown[] };
}
interface Outcome {
  passed: boolean;
  feedback: { correct: number; chosen: number | null; right: boolean }[];
}

/** Desafio final do serviço de risco. O gabarito e a decisão ficam no servidor. */
export function ChallengeGame({ code, onDone }: { code: string; onDone: (passed: boolean) => void }) {
  const kind = KINDS[code] as unknown as Kind<unknown>;
  const toast = useToast();
  const [game, setGame] = useState<Started | null>(null);
  const [result, setResult] = useState<Outcome | null>(null);
  const [sending, setSending] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // Começa uma vez só, mesmo com o efeito rodando em dobro no desenvolvimento.
    if (started.current) return;
    started.current = true;
    api<Started>(`/activities/${code}/sessions`, { body: {} })
      .then(setGame)
      .catch((e) => {
        toast(e instanceof ApiError ? e.message : 'Não foi possível começar', 'danger');
        onDone(false);
      });
  }, []);

  const finish = (answers: (number | null)[]) => {
    setSending(true);
    waitMinimum(game!)
      .then(() => api<Outcome>(`/sessions/${game!.sessionId}/finish`, { body: { submission: { answers } } }))
      .then((r) => {
        setResult(r);
        play(r.passed ? 'conquista' : 'perdeu');
        if (!r.passed) return;
        buzz([20, 60, 40]);
        celebrate();
      })
      .catch((e) => {
        toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
        onDone(false);
      });
  };

  if (result)
    return (
      <Card title={result.passed ? 'Missão cumprida' : 'O desafio falhou'}>
        <p className="sm">
          {result.feedback.filter((f) => f.right).length} de {result.feedback.length} certas.{' '}
          {result.passed
            ? 'O XP foi creditado e o material chegou à nação.'
            : 'Você vai passar um tempo no hospital. Seu XP e seus Đ não mudam.'}
        </p>
        {result.feedback.map((f, i) => (
          <p key={i} className="sm">
            Rodada {i + 1}: {kind.explain(game!.public.rounds[i], f.correct, f.chosen)}
          </p>
        ))}
        <Button block style={{ marginTop: 10 }} onClick={() => onDone(result.passed)}>
          Voltar ao quartel
        </Button>
      </Card>
    );
  if (!game || sending) return <Spinner />;
  return <Rounds title={CHALLENGE_NAME[code]!} kind={kind} game={game} onDone={finish} />;
}

function Rounds({
  title,
  kind,
  game,
  onDone,
}: {
  title: string;
  kind: Kind<unknown>;
  game: Started;
  onDone: (answers: (number | null)[]) => void;
}) {
  const { rounds, secondsPerRound } = game.public;
  const draft = useRef<number | null>(null);
  const { i, left, check, busy, last, answer, next } = useRounds({
    sessionId: game.sessionId,
    count: rounds.length,
    seconds: secondsPerRound,
    onTimeout: () => draft.current,
    onDone,
  });
  // O que foi montado numa rodada não passa para a outra.
  useEffect(() => {
    draft.current = null;
  }, [i]);
  return (
    <Card title={`${title}: ${i + 1} de ${rounds.length}`}>
      <ProgressBar value={left} max={secondsPerRound} label={kind.label} right={`${Math.ceil(left)} s`} />
      {/* Respondida, a rodada fica na tela para comparar com a correção, sem aceitar toque. */}
      <div inert={busy}>
        <kind.Round key={i} round={rounds[i]} pick={answer} draft={(a) => (draft.current = a)} />
      </div>
      {check ? (
        <div style={{ marginTop: 14 }}>
          <Verdict
            key={i}
            check={{
              ...check,
              explanation: kind.explain(rounds[i], check.correct, check.chosen).replace(' Você acertou.', ''),
            }}
            last={last}
            onNext={next}
            nextLabel="Próxima rodada"
          />
        </div>
      ) : null}
    </Card>
  );
}
