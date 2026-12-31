import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Siga a Indicação (serviço do táxi): o passageiro explica o caminho por lugares da cidade, e o motorista
 * escolhe a rua em cada esquina. Quem não escolhe segue em frente.
 */
export const INDICACAO_PLACES = [
  ['padaria', 'a padaria'],
  ['escola', 'a escola'],
  ['banco_central', 'o banco'],
  ['mercado', 'o mercado'],
  ['museu', 'o museu'],
  ['hospital', 'o hospital'],
  ['loja', 'a loja'],
  ['bombeiros', 'os bombeiros'],
] as const;
export const INDICACAO_NAMES = ['Rita', 'Seu Nilo', 'Marta', 'Caio', 'Dona Zefa', 'Lia', 'Otávio', 'Bento'];
/** 0: esquerda; 1: em frente; 2: direita. */
export type IndicacaoWay = 0 | 1 | 2;
export type IndicacaoTurn = 0 | 2;
/**
 * O que o passageiro pede:
 * - `em`: virar na esquina de um lugar;
 * - `depois`: passar por um lugar e virar na esquina seguinte;
 * - `segunda` e `terceira`: virar na segunda ou na terceira esquina;
 * - `dois`: virar num lugar e depois em outro.
 */
export type IndicacaoKind = 'em' | 'depois' | 'segunda' | 'terceira' | 'dois';
export interface IndicacaoRide {
  who: number;
  kind: IndicacaoKind;
  /** Lugares citados e a direção de cada virada. */
  places: number[];
  turns: IndicacaoTurn[];
  /** O lugar que se vê em cada esquina, ou -1, e de que lado ele está. */
  corners: { place: number; side: 0 | 1 }[];
}
export interface IndicacaoPublic {
  rides: IndicacaoRide[];
  /** Segundos de uma esquina à outra e o tempo a mais para ler o pedido, em ms. */
  pace: number;
  read: number;
  /** Mostra o nome da próxima esquina, para aprender o jogo (níveis 1 a 3). */
  guide?: boolean;
}
const SIDE = { 0: 'esquerda', 2: 'direita' } as const;
/** "a padaria" vira "na padaria" e "pela padaria"; "os bombeiros", "nos bombeiros". */
const at = (place: number) => `n${INDICACAO_PLACES[place]![1]}`;
const by = (place: number) => `pel${INDICACAO_PLACES[place]![1]}`;
export function indicacaoText(q: IndicacaoRide): string {
  const [a, b] = q.turns.map((t) => SIDE[t]);
  if (q.kind === 'em') return `Vire à ${a} ${at(q.places[0]!)}.`;
  if (q.kind === 'segunda') return `Vire à ${a} na 2ª esquina.`;
  if (q.kind === 'terceira') return `Vire à ${a} na 3ª esquina.`;
  if (q.kind === 'depois') return `Passe ${by(q.places[0]!)} e vire à ${a} na próxima esquina.`;
  return `Vire à ${a} ${at(q.places[0]!)} e depois à ${b} ${at(q.places[1]!)}.`;
}
/** O mesmo pedido em passos, para o desenho: o lugar, ou o número da esquina, e o que fazer nela. */
export interface IndicacaoStep {
  /** Lugar da placa; -1 quando o que vale é contar as esquinas. */
  place: number;
  /** Quantas esquinas contar, a partir do passo anterior ou do começo da corrida. */
  count: number;
  way: IndicacaoWay;
  /** Em que esquina da corrida o passo acontece. */
  corner: number;
}
export function indicacaoSteps(q: IndicacaoRide): IndicacaoStep[] {
  const where = (p: number) => q.corners.findIndex((c) => c.place === p);
  if (q.kind === 'segunda' || q.kind === 'terceira') {
    const n = q.kind === 'segunda' ? 2 : 3;
    return Array.from({ length: n }, (_, i) => ({
      place: -1,
      count: i + 1,
      way: i === n - 1 ? q.turns[0]! : 1,
      corner: i,
    }));
  }
  if (q.kind === 'depois') {
    const i = where(q.places[0]!);
    return [
      { place: q.places[0]!, count: 0, way: 1, corner: i },
      { place: -1, count: 1, way: q.turns[0]!, corner: i + 1 },
    ];
  }
  return q.places.map((p, k) => ({ place: p, count: 0, way: q.turns[k]!, corner: where(p) }));
}
/** O caminho certo de uma corrida, esquina por esquina. */
export function indicacaoAnswer(q: IndicacaoRide): IndicacaoWay[] {
  const where = (p: number) => q.corners.findIndex((c) => c.place === p);
  return q.corners.map((_, i) => {
    if (q.kind === 'segunda') return i === 1 ? q.turns[0]! : 1;
    if (q.kind === 'terceira') return i === 2 ? q.turns[0]! : 1;
    if (q.kind === 'depois') return i === where(q.places[0]!) + 1 ? q.turns[0]! : 1;
    const k = q.places.findIndex((p) => where(p) === i);
    return k < 0 ? 1 : q.turns[k]!;
  });
}
function ride(r: Rand, who: number, kind: IndicacaoKind, extra: number): IndicacaoRide {
  const left = INDICACAO_PLACES.map((_, i) => i);
  const place = () => left.splice(roll(r, left.length), 1)[0]!;
  const turn = (): IndicacaoTurn => (r() < 0.5 ? 0 : 2);
  const count = kind === 'segunda' || kind === 'terceira';
  const places = count ? [] : kind === 'dois' ? [place(), place()] : [place()];
  // Esquinas de distração antes de cada virada; metade tem outro lugar da cidade.
  const other = () => (r() < 0.6 ? place() : -1);
  const some = () => Array.from({ length: roll(r, extra + 1) }, other);
  const line =
    kind === 'segunda'
      ? [other(), other()]
      : kind === 'terceira'
        ? [other(), other(), other()]
        : kind === 'depois'
          ? [...some(), places[0]!, other()]
          : kind === 'dois'
            ? [...some().slice(0, 1), places[0]!, ...some().slice(0, 1), places[1]!]
            : [...some(), places[0]!];
  return {
    who,
    kind,
    places,
    turns: places.length === 2 ? [turn(), turn()] : [turn()],
    corners: line.map((p) => ({ place: p, side: roll(r, 2) as 0 | 1 })),
  };
}

/** Toques: a escolha em cada esquina, na ordem das corridas. */
export const indicacao: ArcadeGame<IndicacaoPublic, null> = {
  id: 'indicacao',
  title: 'Siga a Indicação',
  building: 'ponto_taxi',
  grade: 1,
  minSeconds: 20,
  maxSeconds: 75,
  setup(r, level) {
    const [kinds, extra, pace, read] = (
      [
        [['em', 'em', 'segunda'], 2, 4200, 3200],
        [['em', 'segunda', 'depois', 'dois'], 2, 3700, 3000],
        [['depois', 'segunda', 'dois', 'dois'], 2, 3200, 2800],
        [['depois', 'terceira', 'dois', 'dois'], 2, 2700, 2500],
        [['depois', 'terceira', 'dois', 'dois'], 3, 2300, 2300],
      ] as const
    )[level - 1]!;
    const rides: IndicacaoRide[] = [];
    // As corridas cabem todas no tempo, com folga para a última curva.
    for (let left = 71_000; ;) {
      const next = ride(r, roll(r, INDICACAO_NAMES.length), pick(r, kinds), extra);
      if (rides.at(-1)?.who === next.who) continue;
      left -= read + next.corners.length * pace;
      if (left < 0) break;
      rides.push(next);
    }
    return { pub: { rides, pace, read, ...(level < 4 ? { guide: true } : {}) }, secret: null };
  },
  replay(pub, _secret, moves) {
    const want = pub.rides.flatMap(indicacaoAnswer);
    const list = moveList(moves, want.length);
    if (!list.every((m) => isInt(m, 0, 2))) throw new BadPlay('direção inválida');
    const total = want.length;
    const hits = list.filter((m, i) => m === want[i]).length;
    const straight = want.filter((w) => w === 1).length;
    let done = 0;
    const rides = pub.rides.filter((q) => {
      const from = done;
      done += q.corners.length;
      return done <= list.length && indicacaoAnswer(q).every((w, i) => list[from + i] === w);
    }).length;
    return {
      // Seguir sempre em frente vale zero.
      score: clampScore(((hits - straight) / (total - straight)) * 100),
      playMs: list.length * pub.pace * 0.8,
      summary: { hits, total, rides, all: pub.rides.length },
    };
  },
};
