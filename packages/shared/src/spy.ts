import { z } from 'zod';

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

/** O que o celular manda. Só intenções: quem decide é o servidor. */
export const roomClientSchema = z.discriminatedUnion('t', [
  /** Primeira mensagem. Sem `code`, cria uma sala. O bilhete vem aqui, e não no endereço, que pode parar em log. */
  z.object({ t: z.literal('entrar'), ticket: z.string().min(20).max(100), code: roomCodeSchema.optional() }),
  z.object({ t: z.literal('pronto'), on: z.boolean() }),
  z.object({
    t: z.literal('regras'),
    size: z.number().int().min(ROOM_MIN_PLAYERS).max(ROOM_MAX_PLAYERS),
  }),
  z.object({ t: z.literal('retirar'), seat: z.number().int().min(1).max(ROOM_MAX_PLAYERS) }),
  z.object({ t: z.literal('sair') }),
]);
export type RoomClientMessage = z.input<typeof roomClientSchema>;

export interface RoomPlayer {
  /** Número no peito do boneco, de 1 a 10. É como as pessoas se identificam: o id da conta não sai do servidor. */
  seat: number;
  nickname: string;
  ready: boolean;
  online: boolean;
}
/** Motivos para a conexão acabar sem que o celular deva tentar de novo. */
export type RoomGone =
  'saiu' | 'retirado' | 'outro_aparelho' | 'sala' | 'cheia' | 'tentativas' | 'bilhete' | 'lotado' | 'abuso';
export type RoomServerMessage =
  | { t: 'sala'; code: string; you: number; host: number; size: number; players: RoomPlayer[] }
  | { t: 'fim'; why: RoomGone; message: string }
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
