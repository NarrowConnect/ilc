import { ROUTE_ACTIVITY, ROUTE_SIZE, routeRisk, type RouteRound } from '@nd/shared';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { buzz, play } from '../sound';
import { celebrate } from '../ui/celebrate';
import { Button, Card, ProgressBar, Spinner, useToast } from '../ui';

const COLORS = ['#4aa8ff', '#ffc43d', '#ff6fb5'];
const NAMES = ['A', 'B', 'C'];
const RISK = ['#2f7d4f', '#5f8f3f', '#9a9233', '#b9772b', '#b8492f', '#8f1f2f'];

/** Desafio de rota do serviço de risco. O gabarito e a decisão ficam no servidor. */
export function RouteGame({ onDone }: { onDone: (passed: boolean) => void }) {
  const toast = useToast();
  const [game, setGame] = useState<{ id: string; seconds: number; rounds: RouteRound[] } | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [time, setTime] = useState(0);
  const [result, setResult] = useState<{
    passed: boolean;
    feedback: { correct: number; chosen: number | null; right: boolean }[];
  } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // Começa uma vez só, mesmo com o efeito rodando em dobro no desenvolvimento.
    if (started.current) return;
    started.current = true;
    api<{ sessionId: string; public: { secondsPerRound: number; rounds: RouteRound[] } }>(
      `/activities/${ROUTE_ACTIVITY}/sessions`,
      { body: {} },
    )
      .then((s) => setGame({ id: s.sessionId, seconds: s.public.secondsPerRound, rounds: s.public.rounds }))
      .catch((e) => {
        toast(e instanceof ApiError ? e.message : 'Não foi possível começar', 'danger');
        onDone(false);
      });
  }, []);

  const index = answers.length;
  const round = game && index < game.rounds.length ? game.rounds[index]! : null;

  const pick = (i: number | null) => {
    if (!game || index >= game.rounds.length) return;
    const next = [...answers, i];
    setAnswers(next);
    if (next.length < game.rounds.length) return;
    api<NonNullable<typeof result>>(`/sessions/${game.id}/finish`, {
      body: { submission: { answers: next } },
    })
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
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    if (!round || !game) return;
    const end = Date.now() + game.seconds * 1000;
    setTime(game.seconds);
    const t = setInterval(() => {
      const s = Math.max(0, (end - Date.now()) / 1000);
      setTime(s);
      if (s <= 0) {
        clearInterval(t);
        pickRef.current(null);
      }
    }, 250);
    return () => clearInterval(t);
  }, [index, game]);

  if (result)
    return (
      <Card title={result.passed ? 'Missão cumprida' : 'A rota falhou'}>
        <p className="sm">
          {result.feedback.filter((f) => f.right).length} de {result.feedback.length} rotas certas.{' '}
          {result.passed
            ? 'O XP foi creditado e o material chegou à nação.'
            : 'Você vai passar um tempo no hospital. Seu XP e seus Đ não mudam.'}
        </p>
        {result.feedback.map((f, i) => (
          <p key={i} className="sm">
            Mapa {i + 1}: a melhor era {NAMES[f.correct]} (risco {routeRisk(game!.rounds[i]!, f.correct)}).{' '}
            {f.chosen === null
              ? 'O tempo acabou.'
              : f.right
                ? 'Você acertou.'
                : `Você escolheu ${NAMES[f.chosen]} (risco ${routeRisk(game!.rounds[i]!, f.chosen)}).`}
          </p>
        ))}
        <Button block style={{ marginTop: 10 }} onClick={() => onDone(result.passed)}>
          Voltar ao quartel
        </Button>
      </Card>
    );
  if (!game || !round) return <Spinner />;
  const cell = 100 / ROUTE_SIZE;
  const at = (n: number) => (n + 0.5) * cell;
  return (
    <Card title={`Mapa ${index + 1} de ${game.rounds.length}`}>
      <ProgressBar
        value={time}
        max={game.seconds}
        label="Some o risco das casas de cada rota"
        right={`${Math.ceil(time)} s`}
      />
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
    </Card>
  );
}
