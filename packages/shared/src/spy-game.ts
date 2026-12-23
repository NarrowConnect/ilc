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
  resultMs: 7_000,
  /** O resultado final fica na tela, e a sala volta à espera. */
  endMs: 30_000,
  /** Nenhuma tarefa sai mais rápido que isto, por mais ágil que seja o celular. */
  taskMinMs: 3_000,
  useRange: 1.5,
  arrestRange: 1.6,
  reportRange: 2.4,
  firstArrestMs: 15_000,
  bellsEach: 1,
  bellAfterMs: 15_000,
  talkEveryMs: 1_200,
  /** Sabotagens: primeira só depois disto, e a seguinte este tempo depois do fim da anterior. */
  sabotageFirstMs: 25_000,
  sabotageWaitMs: 35_000,
  lightsMs: 30_000,
  doorsMs: 10_000,
  /** Sem conserto neste prazo, o alarme dá a vitória aos infiltrados. */
  alarmMs: 45_000,
  textMax: 140,
} as const;
/**
 * Espera entre prisões, em segundos, por número de pessoas. Saiu de simulações com jogadores de teste
 * (`pnpm --filter @nd/rooms sim`), para nenhum lado ganhar quase sempre. Rever com partidas de verdade.
 */
export const SPY_ARREST_WAIT: Record<number, number> = { 5: 31, 6: 19, 7: 14, 8: 59, 9: 38, 10: 27 };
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

export const SPY_SABOTAGES = ['luzes', 'portas', 'alarme'] as const;
export type SpySabotage = (typeof SPY_SABOTAGES)[number];
/** Onde se conserta uma sabotagem. O alarme tem dois painéis, em lados opostos do prédio. */
export const SPY_PANELS: readonly (SpyTaskSpot & { of: SpySabotage })[] = [
  { id: 'luzes', of: 'luzes', kind: 'energia', name: 'Acender as luzes', x: 30.5, y: 22.5 },
  { id: 'alarme-1', of: 'alarme', kind: 'cofre', name: 'Desligar o alarme', x: 37.5, y: 13.5 },
  { id: 'alarme-2', of: 'alarme', kind: 'cofre', name: 'Desligar o alarme', x: 9.5, y: 9.5 },
];
/** Uma tarefa ou um painel de conserto. */
export const spyTask = (id: string): SpyTaskSpot | undefined =>
  SPY_TASKS.find((t) => t.id === id) ?? SPY_PANELS.find((t) => t.id === id);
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
  corredor: 'no corredor',
};
export const spyPlaceText = (id: string) => PLACE[id] ?? 'no Arquivo';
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
  'Minha pista: um infiltrado esteve {s}',
  'Minha pista aponta para {p}',
] as const;
export const phraseNeeds = (p: number) => ({
  person: !!SPY_PHRASES[p]?.includes('{p}'),
  place: !!SPY_PHRASES[p]?.includes('{s}'),
});
/** Sem pessoa ou sala, mostra o espaço a preencher. */
export const phraseText = (p: number, person = '…', place?: string) =>
  (SPY_PHRASES[p] ?? '').replace('{p}', () => person).replace('{s}', PLACE[place ?? ''] ?? 'em …');

/**
 * Dossiê: pista verdadeira, mas parcial, que só quem fez a tarefa recebe. `at` é o que o relógio da ronda
 * marcava. Ninguém confere o que a pessoa conta depois: infiltrado também pode dizer que tem pista.
 */
export type SpyClue =
  | { k: 'sala'; place: string; at: number }
  | { k: 'prisao'; place: string; at: number }
  | { k: 'grupo'; seats: number[] };
export function clueText(c: SpyClue, name: (seat: number) => string): string {
  if (c.k === 'grupo') {
    const names = c.seats.map(name);
    return `Há infiltrado entre ${names.slice(0, -1).join(', ')} e ${names.at(-1)}.`;
  }
  const s = Math.max(0, Math.round(c.at / 1000));
  const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return c.k === 'sala'
    ? `Um infiltrado estava ${spyPlaceText(c.place)} quando o relógio marcava ${clock}.`
    : `Alguém foi preso ${spyPlaceText(c.place)} quando o relógio marcava ${clock}.`;
}

/** Regras que quem cria a sala ajusta. Nenhuma muda o prêmio. */
export const SPY_MEETING_SECONDS = [45, 75, 120] as const;
export const SPY_TASK_COUNTS = [4, 6, 8] as const;
export const SPY_WAITS = { curta: 0.75, normal: 1, longa: 1.35 } as const;
export const spyRoomRulesSchema = z.object({
  meeting: z.union(SPY_MEETING_SECONDS.map((n) => z.literal(n))),
  tasks: z.union(SPY_TASK_COUNTS.map((n) => z.literal(n))),
  /** Espera entre prisões. */
  wait: z.enum(['curta', 'normal', 'longa']),
  sabotage: z.boolean(),
  clues: z.boolean(),
  /** Texto livre na assembleia. Desligado, só frases prontas. */
  text: z.boolean(),
  /** Aparece na lista de salas abertas: entra quem quiser, sem chave. */
  open: z.boolean(),
});
export type SpyRoomRules = z.infer<typeof spyRoomRulesSchema>;
export const SPY_ROOM_RULES: SpyRoomRules = {
  meeting: 75,
  tasks: 6,
  wait: 'normal',
  sabotage: true,
  clues: true,
  text: true,
  open: false,
};
/** Menos tarefas ajudam os guardas; mais tarefas e sabotagem, os infiltrados. A espera compensa. */
const TASK_WAIT: Record<number, number> = { 4: 0.5, 6: 1, 8: 1.45 };
export const spyArrestMs = (people: number, r: SpyRoomRules = SPY_ROOM_RULES) =>
  SPY_ARREST_WAIT[Math.min(10, Math.max(5, people))]! *
  1000 *
  TASK_WAIT[r.tasks]! *
  (r.sabotage ? 1 : 0.8) *
  SPY_WAITS[r.wait];

const ROOM_ID = z.enum(SPY_ROOMS.map((r) => r.id) as [string, ...string[]]);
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
    place: ROOM_ID.optional(),
  }),
  z.object({ t: z.literal('texto'), text: z.string().trim().min(1).max(SPY_RULES.textMax) }),
  /** `room` só para as portas. */
  z.object({ t: z.literal('sabotar'), kind: z.enum(SPY_SABOTAGES), room: ROOM_ID.optional() }),
] as const;
export type SpyAction = z.infer<(typeof spyActionSchemas)[number]>;

export type SpySide = 'guarda' | 'infiltrado';
export type SpyStage = 'papel' | 'ronda' | 'assembleia' | 'resultado' | 'fim';
export type SpyEndReason = 'tarefas' | 'afastados' | 'maioria' | 'tempo' | 'alarme' | 'abandono';
/** Por que a partida não rendeu prêmio, ou rendeu menos. */
export type SpyPrizeNote = 'teste' | 'poucos' | 'curta' | 'parado' | 'repetido' | 'limite' | 'falha';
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
  /** Só para infiltrado em ação: quanto falta para sabotar de novo. */
  sabotageIn: number | null;
  /** A sabotagem em curso, igual para todos. Não diz quem a fez. */
  sabotage: { kind: SpySabotage; left: number; panels: string[]; doors: number[] } | null;
  /** O meu dossiê. */
  clues: SpyClue[];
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
  /** Frase pronta, ou então `text`. */
  p?: number;
  text?: string;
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
