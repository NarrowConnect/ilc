import { z } from 'zod';
import type { CareerGameId } from './arcade/index.js';

/**
 * Ocorrências do bairro (doc 53, etapa 3): chamados curtos que a polícia e os bombeiros atendem.
 * São só do bairro: nenhum fala de um jogador, nem muda casa, empresa, produção ou saldo.
 */
export interface IncidentDef {
  id: string;
  career: 'policia' | 'bombeiro';
  /** Jogo que resolve o chamado e a história dele. */
  game: CareerGameId;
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
    career: 'policia',
    game: 'pistas',
    theme: 'ronda',
    title: 'Ronda pelas ruas',
    about: 'Um morador pediu uma visita. Ache a casa pelas pistas.',
    near: ['casa', 'sobrado', 'residencial'],
  },
  {
    id: 'bicicleta',
    career: 'policia',
    game: 'pistas',
    theme: 'bicicleta',
    title: 'Bicicleta perdida',
    about: 'Siga três pistas e devolva a bicicleta ao dono.',
    near: ['praca', 'escola', 'parque', 'coreto'],
  },
  {
    id: 'transito',
    career: 'policia',
    game: 'transito',
    theme: '',
    title: 'Trânsito parado',
    about: 'Organize o cruzamento e deixe a ambulância passar.',
    near: [],
  },
  {
    id: 'fumaca',
    career: 'bombeiro',
    game: 'fumaca',
    theme: '',
    title: 'Fumaça em uma casa',
    about: 'Mire a água nas janelas e apague tudo. A casa está vazia.',
    near: ['casa', 'sobrado', 'residencial'],
  },
  {
    id: 'gato',
    career: 'bombeiro',
    game: 'vistoria',
    theme: 'gato',
    title: 'Gato na árvore',
    about: 'Marque os galhos fracos antes de encostar a escada.',
    near: ['arvore', 'pinheiro', 'parque'],
  },
  {
    id: 'vistoria',
    career: 'bombeiro',
    game: 'vistoria',
    theme: 'empresa',
    title: 'Vistoria de segurança',
    about: 'Ache quatro riscos e oriente a equipe. Ninguém é multado.',
    near: ['fabrica', 'mercado', 'loja', 'escritorio', 'feira'],
  },
] as const satisfies readonly IncidentDef[];
export type IncidentKind = (typeof INCIDENTS)[number]['id'];
export const INCIDENT_KINDS = INCIDENTS.map((i) => i.id) as [IncidentKind, ...IncidentKind[]];
export const incidentDef = (id: string): IncidentDef | undefined => INCIDENTS.find((i) => i.id === id);
/** Código da atividade que atende o chamado no motor de atividades. */
export const incidentActivity = (kind: string) => `ocorrencia.${kind}`;

/** Obra pronta que abre os chamados de cada carreira; basta uma delas. */
export const INCIDENT_WORKS: Record<IncidentDef['career'], readonly string[]> = {
  policia: ['xerife', 'delegacia'],
  bombeiro: ['bombeiros'],
};

export const incidentRulesSchema = z
  .object({
    /** De quanto em quanto tempo cada carreira recebe um chamado novo. */
    everyMinutes: z.number().int().min(5).max(1440),
    /** Prazo de cada chamado, sorteado entre os dois. */
    minMinutes: z.number().int().min(15).max(1440),
    maxMinutes: z.number().int().min(15).max(1440),
    /** Pontos de Segurança até o fim do dia por chamado resolvido, e o teto do dia. */
    points: z.number().int().min(0).max(20),
    maxPoints: z.number().int().min(0).max(100),
    /** XP de quem resolve, dentro do teto diário de trabalho. */
    xp: z.number().int().min(0).max(500),
  })
  .refine((v) => v.minMinutes <= v.maxMinutes, 'O prazo menor não pode passar do maior');
export type IncidentRules = z.infer<typeof incidentRulesSchema>;
export const DEFAULT_INCIDENT_RULES: IncidentRules = {
  everyMinutes: 60,
  minMinutes: 80,
  maxMinutes: 300,
  points: 1,
  maxPoints: 10,
  xp: 25,
};
export const incidentPoints = (solved: number, r: IncidentRules) => Math.min(r.maxPoints, solved * r.points);
