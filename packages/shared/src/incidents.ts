import { z } from 'zod';
import type { ArcadeId } from './arcade/index.js';
import type { TownService } from './town.js';

/** Serviços da cidade que mandam chamados. Obra pronta abre os de cada um; basta uma delas. */
export const CALL_SERVICES = {
  policia: { name: 'Polícia', index: 'seguranca', works: ['xerife', 'delegacia'] },
  bombeiro: { name: 'Bombeiros', index: 'seguranca', works: ['bombeiros'] },
  coleta: { name: 'Coleta Nacional', index: 'esgoto', works: ['reciclagem'] },
  // Os jogos da saúde já abrem no Posto e no Hospital, então os chamados também.
  saude: { name: 'Saúde', index: 'saude', works: ['socorro', 'hospital', 'posto'] },
  onibus: { name: 'Ônibus', index: 'lazer', works: ['terminal'] },
  taxi: { name: 'Táxi', index: 'lazer', works: ['ponto_taxi'] },
} as const satisfies Record<string, { name: string; index: TownService; works: readonly string[] }>;
export type CallService = keyof typeof CALL_SERVICES;
export const CALL_SERVICE_IDS = Object.keys(CALL_SERVICES) as CallService[];

/**
 * Chamados da cidade (docs 53, etapa 3, e 57): pedidos curtos que qualquer cidadão atende jogando.
 * São só do bairro: nenhum fala de um jogador, nem muda casa, empresa ou produção.
 */
export interface IncidentDef {
  id: string;
  service: CallService;
  /** Jogo que resolve o chamado e a história dele. */
  game: ArcadeId;
  theme: string;
  title: string;
  /** O que se faz, em uma frase. */
  about: string;
  /** Prédios do mapa perto de onde pode acontecer, em ordem de preferência; sem nenhum, uma rua. */
  near: readonly string[];
}
export const INCIDENTS = [
  {
    id: 'ronda',
    service: 'policia',
    game: 'pistas',
    theme: 'ronda',
    title: 'Ronda pelas ruas',
    about: 'Um morador pediu uma visita. Ache a casa pelas pistas.',
    near: ['casa', 'sobrado', 'residencial'],
  },
  {
    id: 'bicicleta',
    service: 'policia',
    game: 'pistas',
    theme: 'bicicleta',
    title: 'Bicicleta perdida',
    about: 'Siga três pistas e devolva a bicicleta ao dono.',
    near: ['praca', 'escola', 'parque', 'coreto'],
  },
  {
    id: 'transito',
    service: 'policia',
    game: 'transito',
    theme: '',
    title: 'Trânsito parado',
    about: 'Organize o cruzamento e deixe a ambulância passar.',
    near: [],
  },
  {
    id: 'fumaca',
    service: 'bombeiro',
    game: 'fumaca',
    theme: '',
    title: 'Fumaça em uma casa',
    about: 'Mire a água nas janelas e apague tudo. A casa está vazia.',
    near: ['casa', 'sobrado', 'residencial'],
  },
  {
    id: 'gato',
    service: 'bombeiro',
    game: 'vistoria',
    theme: 'gato',
    title: 'Gato na árvore',
    about: 'Marque os galhos fracos antes de encostar a escada.',
    near: ['arvore', 'pinheiro', 'parque'],
  },
  {
    id: 'vistoria',
    service: 'bombeiro',
    game: 'vistoria',
    theme: 'empresa',
    title: 'Vistoria de segurança',
    about: 'Ache quatro riscos e oriente a equipe. Ninguém é multado.',
    near: ['fabrica', 'mercado', 'loja', 'escritorio', 'feira'],
  },
  {
    id: 'lixo',
    service: 'coleta',
    game: 'coleta',
    theme: '',
    title: 'Lixo na praça',
    about: 'Recolha os sacos do bairro antes que o combustível acabe.',
    near: ['praca', 'parque', 'coreto', 'feira'],
  },
  {
    id: 'separar',
    service: 'coleta',
    game: 'separacao',
    theme: '',
    title: 'Caminhão cheio',
    about: 'Chegou tudo misturado. Mande cada item para a lixeira da sua cor.',
    near: ['residencial', 'mercado', 'sobrado', 'casa'],
  },
  {
    id: 'plantao',
    service: 'saude',
    game: 'plantao',
    theme: '',
    title: 'Plantão lotado',
    about: 'A sala de espera encheu. Diga quem precisa ser atendido primeiro.',
    near: ['pronto_socorro', 'hospital', 'posto_saude'],
  },
  {
    id: 'queda',
    service: 'saude',
    game: 'raiox',
    theme: '',
    title: 'Queda no parque',
    about: 'Olhe os raios-X e ache o osso quebrado em cada um.',
    near: ['parque', 'quadra', 'praca', 'escola'],
  },
  {
    id: 'linha_nova',
    service: 'onibus',
    game: 'trajeto',
    theme: '',
    title: 'Linha nova no bairro',
    about: 'Moradores pediram ônibus. Desenhe a linha que passa por todos os pontos.',
    near: ['residencial', 'sobrado', 'casa'],
  },
  {
    id: 'atraso',
    service: 'onibus',
    game: 'ponto',
    theme: '',
    title: 'Ônibus atrasado',
    about: 'Leve o ônibus de ponto em ponto e pare com a porta na faixa.',
    near: ['escola', 'mercado', 'praca', 'terminal_onibus'],
  },
  {
    id: 'passageiro',
    service: 'taxi',
    game: 'indicacao',
    theme: '',
    title: 'Passageiro com pressa',
    about: 'Ouça o caminho e vire na esquina certa.',
    near: ['aeroporto', 'escritorio', 'hospital', 'ponto_taxi'],
  },
  {
    id: 'troco',
    service: 'taxi',
    game: 'troco',
    theme: '',
    title: 'Fila no Ponto de Táxi',
    about: 'Todo mundo quer pagar ao mesmo tempo. Monte o troco de cada corrida.',
    near: ['ponto_taxi', 'feira', 'mercado'],
  },
] as const satisfies readonly IncidentDef[];
export type IncidentKind = (typeof INCIDENTS)[number]['id'];
export const INCIDENT_KINDS = INCIDENTS.map((i) => i.id) as [IncidentKind, ...IncidentKind[]];
export const incidentDef = (id: string): IncidentDef | undefined => INCIDENTS.find((i) => i.id === id);
/** Código da atividade que atende o chamado no motor de atividades. */
export const incidentActivity = (kind: string) => `ocorrencia.${kind}`;

export const incidentRulesSchema = z
  .object({
    /** De quanto em quanto tempo cada serviço recebe um chamado novo. */
    everyMinutes: z.number().int().min(5).max(1440),
    /** Prazo de cada chamado, sorteado entre os dois. */
    minMinutes: z.number().int().min(15).max(1440),
    maxMinutes: z.number().int().min(15).max(1440),
    /** Pontos no índice do serviço, até o fim do dia, por chamado resolvido. */
    points: z.number().int().min(0).max(20),
    /** Teto do dia na Segurança e em cada um dos outros índices. */
    maxPoints: z.number().int().min(0).max(100),
    maxOther: z.number().int().min(0).max(100).default(5),
    /** Quantos chamados ficam abertos ao mesmo tempo, somando todos os serviços. */
    maxOpen: z.number().int().min(1).max(20).default(4),
  })
  .refine((v) => v.minMinutes <= v.maxMinutes, 'O prazo menor não pode passar do maior');
export type IncidentRules = z.infer<typeof incidentRulesSchema>;
export const DEFAULT_INCIDENT_RULES: IncidentRules = {
  everyMinutes: 60,
  minMinutes: 80,
  maxMinutes: 300,
  points: 1,
  maxPoints: 10,
  maxOther: 5,
  maxOpen: 4,
};
export const incidentCap = (index: TownService, r: IncidentRules) =>
  index === 'seguranca' ? r.maxPoints : r.maxOther;
export const incidentPoints = (solved: number, index: TownService, r: IncidentRules) =>
  Math.min(incidentCap(index, r), solved * r.points);
