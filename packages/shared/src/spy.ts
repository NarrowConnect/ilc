import { z } from 'zod';
import {
  spyActionSchemas,
  spyRoomRulesSchema,
  type SpyRoomRules,
  type SpyTalk,
  type SpyView,
} from './spy-game.js';
import type { SpyLook } from './spy-look.js';

/** Jogo dos espiões (doc 39). Etapa 1: salas com chave, sala de espera e volta depois da queda. */

/** Sem 0, O, 1 e I, que se confundem ao ditar a chave. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_SIZE = 6;
export const ROOM_MIN_PLAYERS = 5;
export const ROOM_MAX_PLAYERS = 10;
/** Tempo para voltar ao mesmo lugar depois de perder a conexão. */
export const ROOM_GRACE_MS = 45_000;
/** Sala sem ninguém se fecha depois disto. */
export const ROOM_EMPTY_MS = 5 * 60_000;
/** Validade do bilhete que a API entrega para entrar no serviço de salas. */
export const SPY_TICKET_MS = 30_000;
/** O serviço de salas avisa que está vivo neste intervalo; sem sinal por três deles, o jogo fica fechado. */
export const ROOMS_BEAT_MS = 30_000;

export const normalizeRoomCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const roomCodeSchema = z
  .string()
  .max(20)
  .transform(normalizeRoomCode)
  .refine((c) => c.length === ROOM_CODE_SIZE && [...c].every((x) => ROOM_CODE_ALPHABET.includes(x)));

export const SPY_ABUSE_REASONS = [
  { id: 'ofensa', name: 'Ofendeu alguém' },
  { id: 'apelido', name: 'Apelido impróprio' },
  { id: 'trapaca', name: 'Combinou resultado ou trapaceou' },
  { id: 'atrapalha', name: 'Atrapalha a partida de propósito' },
] as const;
/** Uma denúncia, com o trecho da conversa que quem denuncia ouviu. */
export interface SpyAbuse {
  reporterId: string;
  targetId: string;
  matchId: string | null;
  reason: string;
  excerpt: { who: string; text: string; target: boolean }[];
}
/** Sala aberta, na lista de quem está procurando partida. */
export interface OpenRoom {
  code: string;
  host: string;
  players: number;
  size: number;
}

/** O que o celular manda. Só intenções: quem decide é o servidor. */
export const roomClientSchema = z.discriminatedUnion('t', [
  /** Primeira mensagem. Sem `code`, cria uma sala. O bilhete vem aqui, e não no endereço, que pode parar em log. */
  z.object({ t: z.literal('entrar'), ticket: z.string().min(20).max(100), code: roomCodeSchema.optional() }),
  z.object({ t: z.literal('pronto'), on: z.boolean() }),
  z.object({
    t: z.literal('regras'),
    size: z.number().int().min(ROOM_MIN_PLAYERS).max(ROOM_MAX_PLAYERS).optional(),
    rules: spyRoomRulesSchema.partial().optional(),
  }),
  z.object({ t: z.literal('retirar'), seat: z.number().int().min(1).max(ROOM_MAX_PLAYERS) }),
  z.object({ t: z.literal('sair') }),
  /** Denúncia para a moderação. O servidor junta o que a pessoa ouviu na sala. */
  z.object({
    t: z.literal('denunciar'),
    seat: z.number().int().min(1).max(ROOM_MAX_PLAYERS),
    reason: z.enum(SPY_ABUSE_REASONS.map((r) => r.id) as [string, ...string[]]),
  }),
  /** Quem criou a sala começa a ronda, e a encerra levando todos de volta à sala de espera. */
  z.object({ t: z.literal('comecar') }),
  z.object({ t: z.literal('encerrar') }),
  /** Direção em que a pessoa quer andar. (0, 0) para. A posição é sempre do servidor. */
  ...spyActionSchemas,
  z.object({ t: z.literal('andar'), x: z.number().min(-1).max(1), y: z.number().min(-1).max(1) }),
  /** Senta um jogador de teste. Só vale para a administração e para quem entrou por um link de teste. */
  z.object({ t: z.literal('robo') }),
  /** Mede o tempo de ida e volta. */
  z.object({ t: z.literal('eco'), n: z.number().int().min(0) }),
]);
export type RoomClientMessage = z.input<typeof roomClientSchema>;

export interface RoomPlayer {
  /** Número no peito do boneco, de 1 a 10. É como as pessoas se identificam: o id da conta não sai do servidor. */
  seat: number;
  nickname: string;
  ready: boolean;
  online: boolean;
  /** Entrou por um link de teste ou é um jogador de teste. */
  test: boolean;
  look: SpyLook;
}
/** Motivos para a conexão acabar sem que o celular deva tentar de novo. */
export type RoomGone =
  | 'andamento'
  | 'saiu'
  | 'retirado'
  | 'outro_aparelho'
  | 'sala'
  | 'cheia'
  | 'tentativas'
  | 'bilhete'
  | 'lotado'
  | 'abuso';
/** Retrato da ronda, dez vezes por segundo. Só traz quem está à vista: o resto nunca sai do servidor. */
export interface SpyFrame {
  t: 'q';
  /** Número do retrato. */
  n: number;
  me: [x: number, y: number];
  /** Lugar, com 100 ou 200 a mais para quem está preso ou observando (ver `SPY_PRISONER`). */
  seen: [id: number, x: number, y: number][];
}
/** Por que a ronda ainda não pode começar. Nulo: pode. */
export function startBlock(players: RoomPlayer[], host: number): string | null {
  if (players.length < ROOM_MIN_PLAYERS)
    return `Faltam ${ROOM_MIN_PLAYERS - players.length} para o mínimo de ${ROOM_MIN_PLAYERS}`;
  const wait = players.filter((p) => p.seat !== host && (!p.ready || !p.online)).length;
  return wait ? `Falta ${wait === 1 ? '1 pessoa ficar pronta' : `${wait} pessoas ficarem prontas`}` : null;
}
export type RoomServerMessage =
  | {
      t: 'sala';
      code: string;
      you: number;
      host: number;
      size: number;
      rules: SpyRoomRules;
      phase: 'espera' | 'ronda';
      /** Pode usar as ferramentas de teste. */
      tools: boolean;
      players: RoomPlayer[];
    }
  | { t: 'eco'; n: number }
  | SpyFrame
  | SpyView
  | SpyTalk
  | { t: 'fim'; why: RoomGone; message: string }
  /** Recado só para esta pessoa, como um texto recusado pelo filtro. */
  | { t: 'aviso'; message: string; ok?: boolean }
  /** O serviço vai reiniciar. */
  | { t: 'reinicio' };

/** Uma cor por lugar. O número existe para quem não distingue cores. */
export const SEAT_COLORS = [
  '#4f8df0',
  '#e4574f',
  '#4fb477',
  '#f0a23b',
  '#a874e8',
  '#3fc1c9',
  '#ef7fb3',
  '#b9c34a',
  '#a9744f',
  '#c9d1dc',
] as const;

/** Teste do jogo (doc 39, seção 0.1): entrada por link, sem conta, só para as salas. */
export const TEST_LINK_DAYS = [1, 7, 30] as const;
export const testLinkSchema = z.object({
  label: z.string().trim().min(1).max(40),
  days: z.union(TEST_LINK_DAYS.map((d) => z.literal(d))),
});
export const testerNameSchema = z
  .string()
  .trim()
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} _-]{1,15}$/u, 'Use de 2 a 16 letras ou números');
export const testerSchema = z.object({
  token: z.string().min(20).max(100),
  /** Um por aba do navegador: várias abas são várias pessoas. */
  device: z.uuid(),
  name: testerNameSchema,
});
export type Tester = z.infer<typeof testerSchema>;

export const TEST_REPORT_KINDS = ['melhoria', 'erro'] as const;
export const testReportSchema = z.object({
  kind: z.enum(TEST_REPORT_KINDS),
  text: z.string().trim().min(3, 'Escreva um pouco mais').max(2000),
  /** O que o painel de teste mostrava no momento. A tela avisa que isto vai junto. */
  context: z.object({
    screen: z.string().max(60),
    view: z.string().max(60),
    device: z.string().max(300),
    ping: z.number().int().min(0).max(600_000).nullable(),
    /** Quadros por segundo na ronda: a média e o pior segundo. */
    fps: z.string().max(40).nullable().optional(),
    log: z.array(z.string().max(200)).max(40),
  }),
});
export type TestReport = z.infer<typeof testReportSchema>;
export type TestReportContext = TestReport['context'];

export const spyDecisionSchema = z.object({
  decision: z.enum(['procedente', 'improcedente']),
  note: z.string().trim().min(5, 'Explique a decisão').max(500),
  infractionTypeId: z.uuid().optional(),
});
export const spyCallSchema = z.object({ text: z.string().trim().min(10, 'Escreva a mensagem').max(1000) });
