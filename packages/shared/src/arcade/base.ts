/**
 * Base dos novos mini jogos (doc 41): as mesmas regras rodam no aparelho, para mostrar a partida,
 * e no servidor, que refaz os toques enviados e calcula a nota. Por isso aqui só há contas que dão
 * o mesmo resultado em qualquer aparelho: soma, produto, divisão, raiz e tabelas arredondadas.
 */
export type Rand = () => number;
export type ArcadeLevel = 1 | 2 | 3;
export const ARCADE_LEVELS: ArcadeLevel[] = [1, 2, 3];
/** Nota que abre o nível seguinte do mesmo jogo. */
export const ARCADE_LEVEL_UP_SCORE = 80;

/** Toque que a regra não permite: o aparelho verdadeiro nunca envia um. */
export class BadPlay extends Error {}

export interface ArcadeOutcome {
  /** 0 a 100. */
  score: number;
  /** Tempo mínimo que a partida enviada levaria num aparelho, em ms. Zero: o jogo não corre sozinho. */
  playMs: number;
  /** Números do resumo final. */
  summary: Record<string, number>;
  /** Correção item a item, quando há certo e errado. */
  review?: unknown;
}

export interface ArcadeGame<Pub = unknown, Secret = unknown> {
  id: string;
  title: string;
  /** Prédio do Mundo que abre o jogo. */
  building: string;
  /** Carreira que abre o jogo; sem ela, é de todos. */
  career?: string;
  grade: 1 | 2 | 3 | 4 | 5;
  landscape?: boolean;
  /** Jogo com mapa de fases: quantas são. Nele, `level` é o número da fase, e não o nível de 1 a 3. */
  phases?: number;
  minSeconds: number;
  maxSeconds: number;
  /**
   * Monta a partida. `secret` nunca sai do servidor antes do fim. `theme` escolhe a história da
   * partida quando ela vem de uma ocorrência do bairro (doc 53); sem ele, a história é sorteada.
   */
  setup(rand: Rand, level: ArcadeLevel, theme?: string): { pub: Pub; secret: Secret };
  /** Refaz a partida a partir dos toques. Lança BadPlay se algum não for possível. */
  replay(pub: Pub, secret: Secret, moves: unknown): ArcadeOutcome;
}

/** Sorteio com semente numérica, para o que aparece durante a partida (peças que caem, próximos balões). */
export function seeded(seed: number): Rand & { state(): number } {
  let a = seed | 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Quem guarda o estado da partida guarda este número, nunca a função: simular uma jogada
  // (linha de mira, dica) não pode mudar o que vem depois.
  return Object.assign(next, { state: () => a });
}
export const roll = (r: Rand, n: number) => Math.floor(r() * n);
export const pick = <T>(r: Rand, list: readonly T[]): T => list[roll(r, list.length)]!;
export const newSeed = (r: Rand) => roll(r, 2 ** 31);
export const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
export function moveList(moves: unknown, max: number): unknown[] {
  if (!Array.isArray(moves) || moves.length > max) throw new BadPlay('lista de toques inválida');
  return moves;
}
/** Lê um toque no formato [a, b, …], cada número dentro da sua faixa. */
export function tuple(v: unknown, ranges: [number, number][]): number[] {
  if (!Array.isArray(v) || v.length !== ranges.length || !v.every((n, i) => isInt(n, ...ranges[i]!)))
    throw new BadPlay('toque inválido');
  return v as number[];
}
