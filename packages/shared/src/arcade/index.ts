import type { ArcadeGame } from './base.js';
import { baloes } from './baloes.js';
import { carga } from './carga.js';
import { corrida } from './corrida.js';
import { feira } from './feira.js';
import { fronteira } from './fronteira.js';
import { obras } from './obras.js';

export * from './base.js';
export * from './baloes.js';
export * from './carga.js';
export * from './corrida.js';
export * from './feira.js';
export * from './fronteira.js';
export * from './obras.js';

/** Os seis jogos do doc 41, na ordem de entrega. */
export const ARCADE_GAMES = [fronteira, obras, feira, baloes, corrida, carga] as unknown as ArcadeGame[];

export type ArcadeId = 'fronteira' | 'obras' | 'feira' | 'baloes' | 'corrida' | 'carga';
export const arcadeGame = (id: string) => ARCADE_GAMES.find((g) => g.id === id);
/** Folga do prazo no servidor para contagem, pausa e rede lenta. */
export const ARCADE_SLACK_SECONDS = 180;
