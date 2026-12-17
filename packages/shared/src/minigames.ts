import { z } from 'zod';

/**
 * Mini jogos do Mundo: cada um é aberto por um prédio e usa o motor de atividades da Fase 2.
 * Formato curto (~1 min), aprovado em 17/12/2026.
 */
export const MINIGAMES = {
  quiz: {
    code: 'minigame.quiz',
    title: 'Quiz da Constituição',
    building: 'escola',
    source: 'quiz',
    rounds: 5,
    secondsPerRound: 20,
    minSeconds: 8,
  },
  despacho: {
    code: 'minigame.despacho',
    title: 'Despacho de Processos',
    building: 'ministerio',
    source: 'minigame',
    rounds: 5,
    secondsPerRound: 45,
    minSeconds: 12,
  },
  memoria: {
    code: 'minigame.memoria',
    title: 'Memória dos Emblemas',
    building: 'museu',
    source: 'minigame',
    rounds: 8,
    secondsPerRound: 0,
    minSeconds: 12,
  },
} as const;

export type MinigameId = keyof typeof MINIGAMES;
/** Nota mínima para receber a recompensa (abaixo dela a partida só conta para a renda complementar). */
export const MINIGAME_PASS_SCORE = 60;
/** Prazo total da memória (as outras usam rodadas × segundos por rodada). */
export const MEMORY_SECONDS = 90;

export function minigameSeconds(id: MinigameId): number {
  return id === 'memoria' ? MEMORY_SECONDS : MINIGAMES[id].rounds * MINIGAMES[id].secondsPerRound;
}

export function minigameByCode(code: string): MinigameId | null {
  return (Object.keys(MINIGAMES) as MinigameId[]).find((k) => MINIGAMES[k].code === code) ?? null;
}

/** Jogos com banco de conteúdo editável pelo admin. */
export const CONTENT_GAMES = ['quiz', 'despacho'] as const;
export type ContentGame = (typeof CONTENT_GAMES)[number];

const line = (max: number, min = 2) => z.string().trim().min(min).max(max);

export const quizItemSchema = z.object({
  question: line(240),
  options: z.array(line(120, 1)).length(4),
  /** Índice da alternativa correta (0–3) antes do embaralhamento. */
  correct: z.number().int().min(0).max(3),
  explanation: line(300),
});
export type QuizItem = z.infer<typeof quizItemSchema>;

export const DECISIONS = ['deferir', 'indeferir'] as const;
export type Decision = (typeof DECISIONS)[number];

export const despachoItemSchema = z.object({
  title: line(100),
  /** O que o cidadão ou a empresa pede. */
  request: line(300),
  /** Fatos do processo. */
  facts: z.array(line(200)).min(1).max(4),
  /** Norma que decide o caso. */
  rule: line(300),
  decision: z.enum(DECISIONS),
  explanation: line(300),
});
export type DespachoItem = z.infer<typeof despachoItemSchema>;

export const CONTENT_SCHEMAS = { quiz: quizItemSchema, despacho: despachoItemSchema } as const;

/** Emblemas dos ministérios usados na memória (imagens em /emblemas/{id}.webp). */
export const EMBLEMS = [
  { id: 'verdade', name: 'Ministério da Verdade' },
  { id: 'defesa', name: 'Ministério da Defesa' },
  { id: 'educacao', name: 'Ministério da Educação' },
  { id: 'saude', name: 'Ministério da Saúde' },
  { id: 'ciencia', name: 'Ministério da Ciência e Tecnologia' },
  { id: 'prosperidade', name: 'Ministério da Prosperidade' },
  { id: 'inteligencia', name: 'Inteligência' },
  { id: 'banco-central', name: 'Banco Central Democrata' },
] as const;

/**
 * Nota da memória a partir das jogadas: cada jogada vira duas cartas.
 * 8 pares em até 12 jogadas = 100; cada jogada extra tira 4 pontos; par que faltou tira 12,5.
 */
export function memoryScore(pairsFound: number, moves: number, pairs = 8): number {
  const base = (pairsFound / pairs) * 100;
  const extra = Math.max(0, moves - (pairs + 4));
  return Math.max(0, Math.min(100, Math.round(base - extra * 4)));
}
