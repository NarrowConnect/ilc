import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Siga as Pistas (serviço da polícia): três casos. Em cada um, o mapa do bairro e três pistas que só servem
 * para um lugar. Não há suspeito nem culpado: é achar uma bicicleta, quem pediu ajuda ou o dono da encomenda.
 */
export const PISTAS = { cases: 3, tries: 3 };
/** O que cada tentativa vale no caso. */
export const PISTAS_WORTH = [100, 50, 20] as const;
/** Pontos de referência: só há um de cada no mapa. */
export const PISTAS_MARKS = {
  escola: 'da escola',
  museu: 'do museu',
  fonte: 'da fonte',
  feira: 'da feira',
  coreto: 'do coreto',
} as const;
export type PistasMark = keyof typeof PISTAS_MARKS;
export const PISTAS_PLACES = { casa: 'uma casa', sobrado: 'um sobrado', loja: 'uma loja' } as const;
export type PistasPlace = keyof typeof PISTAS_PLACES;
export const PISTAS_THEMES = ['bicicleta', 'ronda', 'encomenda'] as const;
export type PistasTheme = (typeof PISTAS_THEMES)[number];

export type PistasClue =
  | { t: 'lugar'; kind: PistasPlace }
  | {
      t:
        | 'lado'
        | 'longe'
        | 'linha'
        | 'coluna'
        | 'esquerda'
        | 'direita'
        | 'acima'
        | 'abaixo'
        | 'quina'
        | 'duas';
      mark: PistasMark;
    };
export interface PistasCase {
  /** Casas do mapa, linha por linha. */
  cells: (PistasMark | PistasPlace)[];
  clues: [PistasClue, PistasClue, PistasClue];
}
export interface PistasPublic {
  theme: PistasTheme;
  w: number;
  h: number;
  cases: PistasCase[];
  /** Tentativas em cada caso; sem o campo, são três. */
  tries?: number;
}
export const pistasTries = (p: PistasPublic) => p.tries ?? PISTAS.tries;

const isPlace = (k: string): k is PistasPlace => k in PISTAS_PLACES;
/** O lugar serve para a pista? */
export function pistasFits(w: number, cells: PistasCase['cells'], at: number, c: PistasClue): boolean {
  const k = cells[at]!;
  if (!isPlace(k)) return false;
  if (c.t === 'lugar') return k === c.kind;
  const m = cells.indexOf(c.mark);
  const dx = (at % w) - (m % w);
  const dy = Math.floor(at / w) - Math.floor(m / w);
  const near = Math.abs(dx) + Math.abs(dy) === 1;
  switch (c.t) {
    case 'lado':
      return near;
    case 'longe':
      return !near;
    case 'linha':
      return dy === 0;
    case 'coluna':
      return dx === 0;
    case 'esquerda':
      return dx < 0;
    case 'direita':
      return dx > 0;
    case 'acima':
      return dy < 0;
    case 'abaixo':
      return dy > 0;
    case 'quina':
      return Math.abs(dx) === 1 && Math.abs(dy) === 1;
    case 'duas':
      return Math.abs(dx) + Math.abs(dy) === 2;
  }
}
/**
 * O lugar serve para a pista em alguma leitura dela? Quem lê "encosta" pode contar as quinas, e "dois
 * passos" pode ser só em linha reta. Um caso só vale quando a resposta é uma só em qualquer leitura.
 */
function pistasLoose(w: number, cells: PistasCase['cells'], at: number, c: PistasClue): boolean {
  if (pistasFits(w, cells, at, c)) return true;
  if (c.t === 'lugar' || !isPlace(cells[at]!)) return false;
  const m = cells.indexOf(c.mark);
  const dx = Math.abs((at % w) - (m % w));
  const dy = Math.abs(Math.floor(at / w) - Math.floor(m / w));
  if (c.t === 'lado' || c.t === 'quina') return Math.max(dx, dy) === 1;
  if (c.t === 'duas') return Math.max(dx, dy) === 2 || dx + dy === 3;
  return false;
}
export const pistasMaybe = (w: number, cells: PistasCase['cells'], clues: readonly PistasClue[]) =>
  cells.flatMap((_, i) => (clues.every((c) => pistasLoose(w, cells, i, c)) ? [i] : []));
export function pistasText(c: PistasClue): string {
  if (c.t === 'lugar') return `É ${PISTAS_PLACES[c.kind]}`;
  const of = PISTAS_MARKS[c.mark];
  const to = of.replace(/^d/, '');
  return {
    lado: `Fica ao lado ${of}`,
    longe: `Não fica ao lado ${of}`,
    linha: `Fica na mesma linha ${of}`,
    coluna: `Fica na mesma coluna ${of}`,
    esquerda: `Fica mais à esquerda que ${to}`,
    direita: `Fica mais à direita que ${to}`,
    acima: `Fica mais para cima que ${to}`,
    abaixo: `Fica mais para baixo que ${to}`,
    quina: `Fica na diagonal ${of}`,
    duas: `Fica a duas casas ${of}`,
  }[c.t];
}
/** Lugares que servem para todas as pistas. Num caso montado, é sempre um só. */
export const pistasLeft = (w: number, cells: PistasCase['cells'], clues: readonly PistasClue[]) =>
  cells.flatMap((_, i) => (clues.every((c) => pistasFits(w, cells, i, c)) ? [i] : []));
export const pistasAnswer = (p: PistasPublic, c: PistasCase) => pistasLeft(p.w, c.cells, c.clues)[0]!;

const WAYS = ['lado', 'longe', 'linha', 'coluna', 'esquerda', 'direita', 'acima', 'abaixo'] as const;
const MORE = [...WAYS, 'quina', 'duas'] as const;
function makeCase(r: Rand, w: number, h: number, marks: number, more: boolean): PistasCase {
  for (;;) {
    const cells: PistasCase['cells'] = Array.from({ length: w * h }, () =>
      pick(r, ['casa', 'casa', 'sobrado', 'loja'] as const),
    );
    const names = Object.keys(PISTAS_MARKS) as PistasMark[];
    for (let i = 0; i < marks; i++) {
      let at = roll(r, cells.length);
      while (!isPlace(cells[at]!)) at = roll(r, cells.length);
      cells[at] = names.splice(roll(r, names.length), 1)[0]!;
    }
    const here = (Object.keys(PISTAS_MARKS) as PistasMark[]).filter((m) => cells.includes(m));
    const places = cells.flatMap((k, i) => (isPlace(k) ? [i] : []));
    const target = pick(r, places);
    const all: PistasClue[] = [
      { t: 'lugar', kind: cells[target] as PistasPlace },
      ...here.flatMap((mark) => (more ? MORE : WAYS).map((t) => ({ t, mark }))),
    ];
    const good = all.filter((c) => pistasFits(w, cells, target, c));
    for (let k = 0; k < 60; k++) {
      const clues = [pick(r, good), pick(r, good), pick(r, good)] as PistasCase['clues'];
      if (new Set(clues.map((c) => JSON.stringify(c))).size < 3) continue;
      if (pistasLeft(w, cells, clues).length !== 1 || pistasMaybe(w, cells, clues).length !== 1) continue;
      // "Não encosta" com o lugar na quina deixaria dúvida.
      if (clues.some((c) => c.t === 'longe' && pistasFits(w, cells, target, { t: 'quina', mark: c.mark })))
        continue;
      // Toda pista precisa ajudar: com duas delas ainda sobra mais de um lugar.
      const need = clues.every(
        (_, i) =>
          pistasLeft(
            w,
            cells,
            clues.filter((_, j) => j !== i),
          ).length > 1,
      );
      if (need) return { cells, clues };
    }
  }
}

/** Toques: em cada caso, as casas tentadas, até acertar ou acabar as tentativas. */
export const pistas: ArcadeGame<PistasPublic, null> = {
  id: 'pistas',
  title: 'Siga as Pistas',
  building: 'delegacia',
  grade: 2,
  minSeconds: 5,
  maxSeconds: 75,
  setup(r, level, theme) {
    const [w, h, marks] = (
      [
        [4, 4, 3],
        [4, 4, 4],
        [4, 5, 4],
        [5, 5, 5],
        [5, 6, 5],
      ] as const
    )[level - 1]!;
    return {
      pub: {
        theme: PISTAS_THEMES.find((t) => t === theme) ?? pick(r, PISTAS_THEMES),
        w,
        h,
        cases: Array.from({ length: PISTAS.cases }, () => makeCase(r, w, h, marks, level >= 4)),
        tries: PISTAS.tries,
      },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.cases.length);
    let sum = 0;
    let hits = 0;
    let first = 0;
    let taps = 0;
    list.forEach((m, i) => {
      const c = pub.cases[i]!;
      const want = pistasAnswer(pub, c);
      const tried = moveList(m, pistasTries(pub));
      tried.forEach((at, k) => {
        if (!isInt(at, 0, c.cells.length - 1) || !isPlace(c.cells[at]!) || tried.indexOf(at) !== k)
          throw new BadPlay('lugar inválido');
        if (k && tried[k - 1] === want) throw new BadPlay('o caso já tinha acabado');
        taps++;
      });
      const k = tried.indexOf(want);
      if (k < 0) return;
      hits++;
      if (!k) first++;
      sum += PISTAS_WORTH[k]!;
    });
    return {
      score: clampScore(sum / pub.cases.length),
      playMs: taps * 600,
      summary: { hits, first, total: pub.cases.length },
    };
  },
};
