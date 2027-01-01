import { QUIZ_READ_SECONDS } from '@nd/shared';
import { Check, Clock, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { buzz, hit, miss, startHits, useLastSeconds } from '../sound';
import { Button, glide } from '../ui';
import './Minigame.css';

/**
 * Perguntas e provas que dizem na hora se a pessoa acertou (doc 10, Correção na hora).
 * Tela nova de perguntas usa `useRounds` e `Verdict`; quem corrige é sempre o servidor.
 */

/** Relógio regressivo de uma rodada; chama `onEnd` uma vez quando zera. */
export function useCountdown(seconds: number, key: unknown, onEnd: () => void) {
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

/** Espera o tempo mínimo da partida: o servidor recusa entrega rápida demais. */
export const waitMinimum = (s: { startedAt: string; minSeconds: number }) =>
  new Promise((ok) =>
    setTimeout(ok, Math.max(0, Date.parse(s.startedAt) + s.minSeconds * 1000 + 300 - Date.now())),
  );

export interface RoundCheck {
  chosen: number | null;
  correct: number;
  right: boolean;
  explanation: string;
}

/** Corrige uma resposta no servidor. Sem retorno em 6 s, o jogo segue e a correção fica para o fim. */
const checkRound = (sessionId: string, round: number, answer: number | null) =>
  Promise.race([
    api<RoundCheck>(`/sessions/${sessionId}/answer`, { body: { round, answer } }).catch(() => null),
    new Promise<null>((ok) => setTimeout(ok, 6000, null)),
  ]);

/** Rodadas com tempo: responde, mostra a correção com o relógio parado e segue. */
export function useRounds({
  sessionId,
  count,
  seconds,
  onDone,
  onAnswered,
  onTimeout,
  timed,
}: {
  sessionId: string;
  count: number;
  seconds: number;
  onDone: (answers: (number | null)[]) => void;
  onAnswered?: () => void;
  /** O que vale quando o tempo acaba. Padrão: sem resposta. */
  onTimeout?: () => number | null;
  /** Avisa o servidor quando a leitura acaba, para ela não contar no tempo de jogo. */
  timed?: boolean;
}) {
  const [i, setI] = useState(0);
  const answers = useRef<(number | null)[]>([]);
  const at = useRef(0);
  /** Rodada já respondida: o tempo e o toque podem terminar juntos. */
  const locked = useRef(-1);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    startHits();
    return () => {
      alive.current = false;
    };
  }, []);
  // A escolha fica marcada enquanto a resposta é conferida.
  const [picked, setPicked] = useState<number | null>(null);
  const [check, setCheck] = useState<RoundCheck | null>(null);
  const [frozen, setFrozen] = useState<number | null>(null);
  /** Acertos seguidos até agora. */
  const [run, setRun] = useState(0);

  const go = (from: number) => {
    if (at.current !== from) return;
    at.current = from + 1;
    if (from + 1 >= count) {
      onDone(Array.from({ length: count }, (_, k) => answers.current[k] ?? null));
      return;
    }
    if (timed) void api(`/sessions/${sessionId}/next`, { body: { round: from } }).catch(() => null);
    setPicked(null);
    setCheck(null);
    setFrozen(null);
    setI(from + 1);
  };
  const send = async (v: number | null, stopped: number) => {
    if (locked.current >= i) return;
    locked.current = i;
    answers.current[i] = v;
    setPicked(v);
    setFrozen(stopped);
    if (v !== null) buzz(10);
    onAnswered?.();
    const r = await checkRound(sessionId, i, v);
    if (!alive.current) return;
    if (!r) return go(i);
    if (r.right) hit();
    else miss();
    if (!r.right) buzz([30, 40, 30]);
    setCheck(r);
    setRun((n) => (r.right ? n + 1 : 0));
  };
  const left = useCountdown(seconds, i, () => void send(onTimeout?.() ?? null, 0));
  useLastSeconds(frozen === null ? left : null, 3);
  return {
    i,
    left: frozen ?? left,
    picked,
    check,
    run,
    busy: frozen !== null,
    last: i + 1 === count,
    answer: (v: number) => void send(v, left),
    next: () => go(i),
  };
}

/** Acertou ou errou, com a explicação. Segue no toque, ou sozinho quando acaba o tempo de leitura. */
export function Verdict({
  check,
  last,
  onNext,
  nextLabel = 'Próxima pergunta',
}: {
  check: RoundCheck;
  last: boolean;
  onNext: () => void;
  nextLabel?: string;
}) {
  const left = useCountdown(QUIZ_READ_SECONDS, 'ler', onNext);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: glide() });
  }, []);
  return (
    <div className={`mg-verdict ${check.right ? 'ok' : 'bad'}`} ref={box}>
      <div role="status">
        <b>
          {check.right ? <Check size={22} /> : check.chosen === null ? <Clock size={22} /> : <X size={22} />}
          {check.right ? 'Você acertou!' : check.chosen === null ? 'O tempo acabou' : 'Você errou'}
        </b>
        {check.explanation ? <p>{check.explanation}</p> : null}
      </div>
      <Button block onClick={onNext}>
        {last ? 'Ver resultado' : nextLabel} ({Math.ceil(left)})
      </Button>
    </div>
  );
}
