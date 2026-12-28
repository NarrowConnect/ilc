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
import { mistura } from './mistura.js';
import { ponte } from './ponte.js';
import { linha } from './linha.js';
import { banco } from './banco.js';
import { acordo } from './acordo.js';
import { radar } from './radar.js';
import { pistas } from './pistas.js';
import { transito } from './transito.js';
import { fumaca } from './fumaca.js';
import { vistoria } from './vistoria.js';
import { coleta } from './coleta.js';
import { separacao } from './separacao.js';
import { plantao } from './plantao.js';
import { raiox } from './raiox.js';
import { trajeto } from './trajeto.js';
import { ponto } from './ponto.js';
import { indicacao } from './indicacao.js';
import { troco } from './troco.js';

export * from './base.js';
export * from './baloes.js';
export * from './baloes-phases.js';
export * from './carga.js';
export * from './corrida.js';
export * from './feira.js';
export * from './feira-phases.js';
export * from './fronteira.js';
export * from './obras.js';
export * from './dados.js';
export * from './rede.js';
export * from './bau.js';
export * from './preco.js';
export * from './contradicao.js';
export * from './campo.js';
export * from './mistura.js';
export * from './ponte.js';
export * from './linha.js';
export * from './banco.js';
export * from './acordo.js';
export * from './radar.js';
export * from './pistas.js';
export * from './transito.js';
export * from './fumaca.js';
export * from './vistoria.js';
export * from './coleta.js';
export * from './separacao.js';
export * from './plantao.js';
export * from './raiox.js';
export * from './trajeto.js';
export * from './ponto.js';
export * from './indicacao.js';
export * from './troco.js';

/** Jogos abertos a todos, na ordem de entrega: os seis do doc 41, os quatro que eram de carreira e os dos serviços da cidade (doc 57). */
export const ARCADE_GAMES = [
  fronteira,
  obras,
  feira,
  baloes,
  corrida,
  carga,
  pistas,
  transito,
  fumaca,
  vistoria,
  coleta,
  separacao,
  plantao,
  raiox,
  trajeto,
  ponto,
  indicacao,
  troco,
] as unknown as ArcadeGame[];

/** Dois jogos por carreira, liberados ao entrar nela (doc 43). Rendem XP, não Đ. */
export const CAREER_GAMES = [
  dados,
  rede,
  bau,
  preco,
  contradicao,
  campo,
  mistura,
  ponte,
  linha,
  banco,
  acordo,
  radar,
] as unknown as ArcadeGame[];
export const ALL_ARCADE = [...ARCADE_GAMES, ...CAREER_GAMES];

export type CareerGameId =
  | 'dados'
  | 'rede'
  | 'bau'
  | 'preco'
  | 'contradicao'
  | 'campo'
  | 'mistura'
  | 'ponte'
  | 'linha'
  | 'banco'
  | 'acordo'
  | 'radar';
export type ArcadeId =
  | 'fronteira'
  | 'obras'
  | 'feira'
  | 'baloes'
  | 'corrida'
  | 'carga'
  | 'pistas'
  | 'transito'
  | 'fumaca'
  | 'vistoria'
  | 'coleta'
  | 'separacao'
  | 'plantao'
  | 'raiox'
  | 'trajeto'
  | 'ponto'
  | 'indicacao'
  | 'troco'
  | CareerGameId;
export const arcadeGame = (id: string) => ALL_ARCADE.find((g) => g.id === id);
/** Folga do prazo no servidor para contagem, pausa e rede lenta. */
export const ARCADE_SLACK_SECONDS = 180;
