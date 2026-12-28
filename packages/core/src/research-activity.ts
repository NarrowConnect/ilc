import type { ActivityDefinition, Rng } from './activities.js';
import { DomainError } from './errors.js';

/**
 * Análise de Dados (F6-7): atividade de PP ativo. Cada rodada mostra uma sequência numérica e o
 * cidadão escolhe o próximo termo. Sequência e gabarito saem da seed no servidor.
 */
export const RESEARCH_ACTIVITY_CODE = 'pesquisa.analise';
const ROUNDS = 5;
const SECONDS_PER_ROUND = 25;

export interface AnalisePublic {
  secondsPerRound: number;
  rounds: { sequence: number[]; options: number[] }[];
}
interface AnaliseSecret {
  rounds: { correct: number; answer: number; explanation: string }[];
}

const int = (rng: Rng, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

function sequence(rng: Rng): { seq: number[]; answer: number; rule: string } {
  const kind = int(rng, 0, 3);
  const n = 5;
  const seq: number[] = [];
  let rule: string;
  if (kind === 0) {
    const a = int(rng, 1, 20);
    const d = int(rng, 2, 9);
    for (let i = 0; i <= n; i++) seq.push(a + d * i);
    rule = `Cada termo soma ${d} ao anterior.`;
  } else if (kind === 1) {
    const a = int(rng, 1, 4);
    const r = int(rng, 2, 3);
    for (let i = 0; i <= n; i++) seq.push(a * r ** i);
    rule = `Cada termo é o anterior vezes ${r}.`;
  } else if (kind === 2) {
    let x = int(rng, 1, 5);
    let y = int(rng, 1, 5);
    for (let i = 0; i <= n; i++) {
      seq.push(x);
      [x, y] = [y, x + y];
    }
    rule = 'Cada termo é a soma dos dois anteriores.';
  } else {
    const a = int(rng, 1, 6);
    const d = int(rng, 1, 4);
    for (let i = 0; i <= n; i++) seq.push((a + i * d) ** 2);
    rule = `São quadrados: a base começa em ${a} e soma ${d}.`;
  }
  return { seq: seq.slice(0, n), answer: seq[n]!, rule };
}

export const analiseActivity: ActivityDefinition<AnalisePublic, AnaliseSecret> = {
  code: RESEARCH_ACTIVITY_CODE,
  title: 'Análise de Dados',
  source: 'research',
  passScore: 0,
  instantFeedback: true,
  minSeconds: 8,
  maxSeconds: ROUNDS * SECONDS_PER_ROUND,
  dailyLimitSetting: 'limits.research_per_day',
  start(rng) {
    const pub: AnalisePublic['rounds'] = [];
    const secret: AnaliseSecret['rounds'] = [];
    for (let i = 0; i < ROUNDS; i++) {
      const { seq, answer, rule } = sequence(rng);
      const wrong = new Set<number>();
      while (wrong.size < 3) {
        const w = answer + int(rng, -9, 9);
        if (w !== answer && w > 0) wrong.add(w);
      }
      const options = [answer, ...wrong];
      for (let j = options.length - 1; j > 0; j--) {
        const k = Math.floor(rng() * (j + 1));
        [options[j], options[k]] = [options[k]!, options[j]!];
      }
      pub.push({ sequence: seq, options });
      secret.push({
        correct: options.indexOf(answer),
        answer,
        explanation: `${rule} O próximo é ${answer}.`,
      });
    }
    return { public: { secondsPerRound: SECONDS_PER_ROUND, rounds: pub }, secret: { rounds: secret } };
  },
  grade(secret, submission) {
    const list = (submission as { answers?: unknown } | null)?.answers;
    if (
      !Array.isArray(list) ||
      list.length !== secret.rounds.length ||
      !list.every((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 3))
    )
      throw new DomainError('BAD_SUBMISSION', 'Resposta inválida', 400);
    const feedback = secret.rounds.map((r, i) => ({
      chosen: list[i] as number | null,
      correct: r.correct,
      answer: r.answer,
      right: list[i] === r.correct,
    }));
    const hits = feedback.filter((f) => f.right).length;
    return { score: Math.round((hits / feedback.length) * 100), feedback, hits };
  },
};
