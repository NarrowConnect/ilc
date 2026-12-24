import type { ArcadeGame } from './base.js';
import { baloes } from './baloes.js';
import { carga } from './carga.js';
import { corrida } from './corrida.js';
import { feira } from './feira.js';
import { fronteira } from './fronteira.js';
import { obras } from './obras.js';
import { dados } from './dados.js';
import { rede } from './rede.js';
import { bau } from './bau.js';
import { preco } from './preco.js';
import { contradicao } from './contradicao.js';
import { campo } from './campo.js';

export * from './base.js';
export * from './baloes.js';
export * from './carga.js';
export * from './corrida.js';
export * from './feira.js';
export * from './fronteira.js';
export * from './obras.js';
export * from './dados.js';
export * from './rede.js';
export * from './bau.js';
export * from './preco.js';
export * from './contradicao.js';
export * from './campo.js';

/** Os seis jogos do doc 41, na ordem de entrega. */
export const ARCADE_GAMES = [fronteira, obras, feira, baloes, corrida, carga] as unknown as ArcadeGame[];

/** Um jogo por carreira, liberado ao entrar nela (doc 43). Rendem XP, não Đ. */
export const CAREER_GAMES = [dados, rede, bau, preco, contradicao, campo] as unknown as ArcadeGame[];
export const ALL_ARCADE = [...ARCADE_GAMES, ...CAREER_GAMES];

export type CareerGameId = 'dados' | 'rede' | 'bau' | 'preco' | 'contradicao' | 'campo';
export type ArcadeId = 'fronteira' | 'obras' | 'feira' | 'baloes' | 'corrida' | 'carga' | CareerGameId;
export const arcadeGame = (id: string) => ALL_ARCADE.find((g) => g.id === id);
/** Folga do prazo no servidor para contagem, pausa e rede lenta. */
export const ARCADE_SLACK_SECONDS = 180;
