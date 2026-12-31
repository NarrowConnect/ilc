import { z } from 'zod';
import { MEMORIA_LEVELS, MEMORIA_PEEK_MS } from './memoria.js';

/**
 * Mini jogos do Mundo: cada um é aberto por um prédio e usa o motor de atividades da Fase 2.
 * Formato curto (~1 min), aprovado em 17/12/2026.
 */
export const MINIGAMES = {
  /**
   * Quiz Diário (doc 12): conhecimentos gerais do mundo real. Paga Đ por acerto
   * (`rewards.quiz_daily_per_hit`), uma partida paga por dia, com teto próprio
   * (`rewards.quiz_daily_cap`), fora do teto global.
   */
  quiz_diario: {
    code: 'minigame.quiz_diario',
    title: 'Quiz Diário',
    building: 'escola',
    source: 'quiz_diario',
    rounds: 5,
    secondsPerRound: 20,
    minSeconds: 8,
  },
  /**
   * Quiz Constitucional (doc 12): a Constituição fictícia da DG. Desde 18/12/2026 paga
   * aceleradores universais (uma parcela por acerto), não Đ. Código mantido de antes.
   */
  quiz: {
    code: 'minigame.quiz',
    title: 'Quiz Constitucional',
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
    minSeconds: 8,
  },
} as const;

export type MinigameId = keyof typeof MINIGAMES;
/**
 * Códigos gravados em cada partida (`activity_sessions.activity`). Quem conta partidas usa estas listas,
 * nunca o id curto do jogo.
 */
export const QUIZ_CODES = [MINIGAMES.quiz_diario.code, MINIGAMES.quiz.code] as const;
export const BUILDING_GAME_CODES = [MINIGAMES.despacho.code, MINIGAMES.memoria.code] as const;
/** Nota mínima para receber a recompensa (abaixo dela a partida só conta para a renda complementar). */
export const MINIGAME_PASS_SCORE = 60;

/**
 * Como cada mini jogo recompensa. Os quizzes pagam por acerto, sem nota mínima (doc 12:
 * "não se descontam Democratas por respostas erradas"); Despacho e Memória seguem a tabela de 17/12.
 * `dailyLimit` é a chave em `settings` com quantas partidas por dia são pagas; as seguintes são treino.
 */
export const MINIGAME_REWARD: Record<
  MinigameId,
  {
    kind: 'democratas_por_acerto' | 'aceleradores' | 'democratas_por_nota';
    passScore: number;
    dailyLimit?: string;
  }
> = {
  quiz_diario: { kind: 'democratas_por_acerto', passScore: 0, dailyLimit: 'limits.quiz_diario_per_day' },
  quiz: { kind: 'aceleradores', passScore: 0, dailyLimit: 'limits.quiz_constitucional_per_day' },
  despacho: { kind: 'democratas_por_nota', passScore: MINIGAME_PASS_SCORE },
  memoria: { kind: 'democratas_por_nota', passScore: MINIGAME_PASS_SCORE },
};
/** Tempo para ler se acertou e a explicação, entre uma pergunta e outra. Não sai do tempo de responder. */
export const QUIZ_READ_SECONDS = 20;
/** Jogos dos prédios com cinco níveis, abertos com as mesmas regras dos jogos em 3D (doc 42). */
export const LEVEL_MINIGAMES = ['despacho', 'memoria'] as const;
export type LevelMinigame = (typeof LEVEL_MINIGAMES)[number];
export const hasLevels = (id: string): id is LevelMinigame =>
  (LEVEL_MINIGAMES as readonly string[]).includes(id);
/** Despacho: segundos por processo e quantos dos cinco são de documento faltando, por nível. */
export const DESPACHO_LEVELS = [
  { seconds: 45, missing: 0 },
  { seconds: 42, missing: 0 },
  { seconds: 36, missing: 0 },
  { seconds: 45, missing: 1 },
  { seconds: 36, missing: 2 },
] as const;
/** Prazo da memória no nível mais longo, com a olhada do começo (as outras usam rodadas × segundos). */
export const MEMORY_SECONDS =
  Math.max(...MEMORIA_LEVELS.map((l) => l.seconds)) + Math.ceil(MEMORIA_PEEK_MS / 1000);

export function minigameSeconds(id: MinigameId): number {
  return id === 'memoria' ? MEMORY_SECONDS : MINIGAMES[id].rounds * MINIGAMES[id].secondsPerRound;
}

export function minigameByCode(code: string): MinigameId | null {
  return (Object.keys(MINIGAMES) as MinigameId[]).find((k) => MINIGAMES[k].code === code) ?? null;
}

/** Jogos com banco de conteúdo editável pelo admin. */
export const CONTENT_GAMES = ['quiz', 'quiz_diario', 'despacho', 'copa'] as const;
export type ContentGame = (typeof CONTENT_GAMES)[number];

const line = (max: number, min = 2) => z.string().trim().min(min).max(max);

export const quizItemSchema = z.object({
  question: line(240),
  options: z.array(line(120, 1)).length(4),
  /** Índice da alternativa correta (0–3) antes do embaralhamento. */
  correct: z.number().int().min(0).max(3),
  explanation: line(300),
  /** Tema (Quiz Diário: geografia, história, ciências…). Opcional. */
  topic: line(40).optional(),
  /** Dificuldade (doc 12, dificuldade gradual). Opcional; padrão fácil. */
  difficulty: z.enum(['facil', 'media', 'dificil']).optional(),
});
export type QuizItem = z.infer<typeof quizItemSchema>;

/** `completar` só vale nos níveis 4 e 5. A ordem é a resposta enviada: opção nova entra no fim. */
export const DECISIONS = ['deferir', 'indeferir', 'completar'] as const;
export type Decision = (typeof DECISIONS)[number];
export const DECISION_LABEL: Record<Decision, string> = {
  deferir: 'Deferir',
  indeferir: 'Indeferir',
  completar: 'Falta documento',
};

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

export const CONTENT_SCHEMAS = {
  quiz: quizItemSchema,
  quiz_diario: quizItemSchema,
  copa: quizItemSchema,
  despacho: despachoItemSchema,
} as const;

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
 * 8 pares em até 12 jogadas = 100; cada jogada extra tira 4 pontos; par que faltou tira 12,5. Com menos
 * pares, a folga diminui e a jogada extra pesa mais, na mesma proporção. `slack` são jogadas livres a mais.
 */
export function memoryScore(pairsFound: number, moves: number, pairs = 8, slack = 0): number {
  const base = (pairsFound / pairs) * 100;
  const extra = Math.max(0, moves - (pairs * 1.5 + slack));
  return Math.max(0, Math.min(100, Math.round(base - extra * (32 / pairs))));
}
