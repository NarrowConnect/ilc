import { z } from 'zod';
import { SPY_ROOMS, type SpyPoint } from './spy-map.js';

/**
 * Regras da partida dos Infiltrados (doc 39, etapa 3). Tempos em milissegundos, distâncias em casas.
 * Aqui não há valor de economia: o prêmio fica em `settings` (`spy.*`).
 */
export const SPY_RULES = {
  /** Tempo para ler o próprio papel. */
  roleMs: 6_000,
  /** Tempo de ronda, sem contar assembleias. */
  roundMs: 8 * 60_000,
  meetingMs: 75_000,
  resultMs: 7_000,
  /** O resultado final fica na tela, e a sala volta à espera. */
  endMs: 30_000,
  /** De 8 tipos por partida, cada pessoa recebe estes. */
  tasksEach: 6,
  /** Nenhuma tarefa sai mais rápido que isto, por mais ágil que seja o celular. */
  taskMinMs: 3_000,
  useRange: 1.5,
  arrestRange: 1.6,
  reportRange: 2.4,
  firstArrestMs: 15_000,
  bellsEach: 1,
  bellAfterMs: 15_000,
  talkEveryMs: 1_200,
} as const;
/**
 * Espera entre prisões, em segundos, por número de pessoas. Saiu de simulações com jogadores de teste
 * (`pnpm --filter @nd/rooms sim`), para nenhum lado ganhar quase sempre. Rever com partidas de verdade.
 */
export const SPY_ARREST_WAIT: Record<number, number> = { 5: 24, 6: 16, 7: 13, 8: 46, 9: 31, 10: 25 };
export const spyArrestMs = (people: number) => SPY_ARREST_WAIT[Math.min(10, Math.max(5, people))]! * 1000;
export const spyInfiltrators = (people: number) => (people >= 8 ? 2 : 1);

export const SPY_TASK_KINDS = [
  'carimbar',
  'sintonizar',
  'cofre',
  'ordenar',
  'pares',
  'fios',
  'energia',
  'falso',
] as const;
export type SpyTaskKind = (typeof SPY_TASK_KINDS)[number];
export interface SpyTaskSpot extends SpyPoint {
  id: string;
  kind: SpyTaskKind;
  name: string;
}
/** Dois lugares por tipo. Cada partida sorteia um deles, então o caminho muda de um jogo para o outro. */
export const SPY_TASKS: readonly SpyTaskSpot[] = [
  { id: 'carimbar-1', kind: 'carimbar', name: 'Carimbar processos', x: 5.5, y: 20.5 },
  { id: 'carimbar-2', kind: 'carimbar', name: 'Carimbar empréstimos', x: 4, y: 4.5 },
  { id: 'sintonizar-1', kind: 'sintonizar', name: 'Sintonizar o rádio', x: 17.5, y: 2.5 },
  { id: 'sintonizar-2', kind: 'sintonizar', name: 'Ajustar as câmeras', x: 34, y: 9.5 },
  { id: 'cofre-1', kind: 'cofre', name: 'Conferir o cofre', x: 34, y: 3.5 },
  { id: 'cofre-2', kind: 'cofre', name: 'Trancar a sala de guarda', x: 33.5, y: 13.5 },
  { id: 'ordenar-1', kind: 'ordenar', name: 'Pôr as fichas em ordem', x: 17, y: 22.5 },
  { id: 'ordenar-2', kind: 'ordenar', name: 'Arrumar a estante', x: 2, y: 14.5 },
  { id: 'pares-1', kind: 'pares', name: 'Juntar documentos iguais', x: 8, y: 4.5 },
  { id: 'pares-2', kind: 'pares', name: 'Juntar fichas iguais', x: 23, y: 22.5 },
  { id: 'fios-1', kind: 'fios', name: 'Ligar os fios do alarme', x: 31, y: 20.5 },
  { id: 'fios-2', kind: 'fios', name: 'Ligar os fios da antena', x: 22.5, y: 2.5 },
  { id: 'energia-1', kind: 'energia', name: 'Religar a energia', x: 36.5, y: 20.5 },
  { id: 'energia-2', kind: 'energia', name: 'Acender o acervo', x: 9.5, y: 14.5 },
  { id: 'falso-1', kind: 'falso', name: 'Achar o carimbo falso', x: 9, y: 22.5 },
  { id: 'falso-2', kind: 'falso', name: 'Achar a cédula falsa', x: 30.5, y: 5.5 },
];
export const spyTask = (id: string) => SPY_TASKS.find((t) => t.id === id);
export const SPY_BELL: SpyPoint = { x: 20, y: 12.5 };

const PLACE: Record<string, string> = {
  leitura: 'na Sala de leitura',
  radio: 'no Rádio',
  cofre: 'no Cofre',
  acervo: 'no Acervo',
  salao: 'no Salão',
  vigilancia: 'na Vigilância',
  carimbos: 'nos Carimbos',
  fichario: 'no Fichário',
  deposito: 'no Depósito',
};
/** Frases prontas da assembleia. `{p}` pede uma pessoa e `{s}` uma sala. */
export const SPY_PHRASES = [
  'Desconfio de {p}',
  '{p} estava comigo',
  'Vi {p} {s}',
  'Eu estava {s}',
  'Fiz uma tarefa {s}',
  'Não vi nada',
  'Quem estava por perto?',
  'Vamos votar em branco',
  'Não fui eu',
] as const;
export const phraseNeeds = (p: number) => ({
  person: !!SPY_PHRASES[p]?.includes('{p}'),
  place: !!SPY_PHRASES[p]?.includes('{s}'),
});
/** Sem pessoa ou sala, mostra o espaço a preencher. */
export const phraseText = (p: number, person = '…', place?: string) =>
  (SPY_PHRASES[p] ?? '').replace('{p}', () => person).replace('{s}', PLACE[place ?? ''] ?? 'em …');

const seat = z.number().int().min(1).max(10);
/** Ações da partida. O servidor confere distância, vez, tempo e papel de cada uma. */
export const spyActionSchemas = [
  z.object({ t: z.literal('tarefa'), id: z.string().max(20) }),
  z.object({ t: z.literal('feita'), id: z.string().max(20) }),
  z.object({ t: z.literal('prender'), seat }),
  z.object({ t: z.literal('avisar') }),
  z.object({ t: z.literal('sino') }),
  /** 0 é voto em branco. */
  z.object({ t: z.literal('voto'), seat: seat.or(z.literal(0)) }),
  z.object({
    t: z.literal('fala'),
    p: z
      .number()
      .int()
      .min(0)
      .max(SPY_PHRASES.length - 1),
    seat: seat.optional(),
    place: z.enum(SPY_ROOMS.map((r) => r.id) as [string, ...string[]]).optional(),
  }),
] as const;
export type SpyAction = z.infer<(typeof spyActionSchemas)[number]>;

export type SpySide = 'guarda' | 'infiltrado';
export type SpyStage = 'papel' | 'ronda' | 'assembleia' | 'resultado' | 'fim';
export type SpyEndReason = 'tarefas' | 'afastados' | 'maioria' | 'tempo' | 'abandono';
/** Por que a partida não rendeu prêmio, ou rendeu menos. */
export type SpyPrizeNote = 'teste' | 'poucos' | 'curta' | 'parado' | 'limite' | 'falha';
export interface SpyPrize {
  accelerators: number;
  cents: number;
  note: SpyPrizeNote | null;
}

/**
 * O que UMA pessoa sabe da partida. O papel dos outros só aparece em `mates`, para quem é infiltrado,
 * e em `end`. Quem foi preso só aparece em `out` depois da assembleia.
 */
export interface SpyView {
  t: 'jogo';
  stage: SpyStage;
  /** Quanto falta desta parte. */
  left: number;
  role: SpySide;
  mates: number[];
  state: 'ativo' | 'preso' | 'afastado';
  tasks: { id: string; done: boolean }[];
  /** Tarefas de todos os guardas. */
  progress: [done: number, total: number];
  /** Só para infiltrado: quanto falta para poder prender de novo. */
  arrestIn: number | null;
  /** Quanto falta para o sino; nulo quando a pessoa já o tocou. */
  bellIn: number | null;
  /** Fora de ação, já anunciados. */
  out: number[];
  meeting: { by: number; found: number | null; voted: number[]; mine: number | null } | null;
  /** Total por pessoa, sem dizer quem votou em quem. */
  result: {
    seat: number | null;
    wasSpy: boolean;
    counts: [seat: number, votes: number][];
    tie: boolean;
  } | null;
  end: { winner: SpySide; why: SpyEndReason; spies: { seat: number; nickname: string }[] } | null;
  prize: SpyPrize | null;
}
export interface SpyTalk {
  t: 'fala';
  from: number;
  p: number;
  seat?: number;
  place?: string;
}
/** Nos retratos, o número diz o lugar e o que se vê: 7 é a pessoa, 107 é ela presa, 207 é ela observando. */
export const SPY_PRISONER = 100;
export const SPY_OBSERVER = 200;

/** Uma partida terminada, para gravar e premiar. Só cidadãos: jogadores de teste ficam de fora. */
export interface SpyMatchRecord {
  id: string;
  startedAt: Date;
  endedAt: Date;
  winner: SpySide;
  why: SpyEndReason;
  people: number;
  /** Houve jogador de teste ou alguém com link de teste. */
  test: boolean;
  players: { userId: string; role: SpySide; active: boolean; stayed: boolean }[];
}
