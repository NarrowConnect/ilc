/**
 * Base dos novos mini jogos (doc 41): as mesmas regras rodam no aparelho, para mostrar a partida,
 * e no servidor, que refaz os toques enviados e calcula a nota. Por isso aqui só há contas que dão
 * o mesmo resultado em qualquer aparelho: soma, produto, divisão, raiz e tabelas arredondadas.
 */
export type Rand = () => number;
export type ArcadeLevel = 1 | 2 | 3 | 4 | 5;
export const ARCADE_LEVELS: ArcadeLevel[] = [1, 2, 3, 4, 5];
/** Os chamados da cidade param aqui: neles a pessoa não escolhe o nível. */
export const ARCADE_CALL_LEVEL: ArcadeLevel = 3;
/** Nota que abre o nível seguinte do mesmo jogo. */
export const ARCADE_LEVEL_UP_SCORE = 80;
/** Estrelas de uma nota: passou, abriu o nível seguinte, quase perfeito. */
export const scoreStars = (score: number): 0 | 1 | 2 | 3 =>
  score >= 95 ? 3 : score >= ARCADE_LEVEL_UP_SCORE ? 2 : score >= 60 ? 1 : 0;
/** Nível mais alto aberto, dadas as melhores notas do nível 1 ao 5. */
export const openLevel = (best: readonly number[]): ArcadeLevel =>
  Math.min(5, best.reduce((top, n, i) => (n >= ARCADE_LEVEL_UP_SCORE ? i + 1 : top), 0) + 1) as ArcadeLevel;

/** Derrotas seguidas no mesmo nível que fazem o jogo voltar a oferecer o anterior. */
export const ARCADE_FALL = 3;
/**
 * Nível que o jogo oferece ao abrir. Começa no mais alto aberto; três partidas seguidas abaixo de 60 nele
 * descem um, e uma nota alta sobe de novo. Nada se perde: o nível mais alto segue aberto para quem quiser.
 * `recent` vem da partida mais antiga para a mais nova.
 */
export function offerLevel(best: readonly number[], recent: readonly { level: number; score: number }[]) {
  const open = openLevel(best);
  let level: number = open;
  let miss = 0;
  for (const r of recent) {
    if (r.level !== level) continue;
    if (r.score >= 60) miss = 0;
    else if (++miss === ARCADE_FALL && level > 1) [level, miss] = [level - 1, 0];
    if (r.score >= ARCADE_LEVEL_UP_SCORE && level < open) level++;
  }
  return level as ArcadeLevel;
}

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
  /** Jogo com mapa de fases: quantas são. Nele, `level` é o número da fase, e não o nível de 1 a 5. */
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

/** Jogos com mapa de fases (docs 55 e 56): as mesmas ajudas, estrelas e prêmios de ajuda. */
export type PhaseHelps = [number, number, number];
/** O que o servidor lê do tabuleiro de um jogo com fases. */
export interface PhasePublic {
  phase: number;
  /** Quantas ajudas de cada tipo a pessoa tem. */
  helps: PhaseHelps;
}
/** Estrelas de uma partida vencida: 1, 2 ou 3 pelos pontos. Sem vencer, zero. */
export const phaseStars = (p: { stars: [number, number] }, won: boolean, points: number): 0 | 1 | 2 | 3 =>
  !won ? 0 : points >= p.stars[1] ? 3 : points >= p.stars[0] ? 2 : 1;
/**
 * Ajudas que a fase rende: uma na primeira vez com 3 estrelas, e uma de cada ao vencer pela primeira
 * vez uma fase múltipla de 5. `before` são as estrelas que já tinha.
 */
export function phaseGift(phase: number, before: number, now: number): PhaseHelps {
  const gift: PhaseHelps = [0, 0, 0];
  if (now >= 3 && before < 3) gift[phase % 3]!++;
  if (now > 0 && !before && phase % 5 === 0) gift.forEach((n, i) => (gift[i] = n + 1));
  return gift;
}
