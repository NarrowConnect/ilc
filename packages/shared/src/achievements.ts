import { MEDALS } from './war/skills.js';

/**
 * Medalhas do cidadão (doc 34, etapa 5): as militares e as da vida civil numa lista só.
 * São reconhecimento puro: calculadas do histórico, não pagam nada nem dão vantagem.
 */
export const ACHIEVEMENT_AREAS = [
  { id: 'cidadania', name: 'Cidadania' },
  { id: 'saber', name: 'Saber' },
  { id: 'producao', name: 'Construção e empresas' },
  { id: 'arquivo', name: 'Infiltrados' },
  { id: 'militar', name: 'Militar' },
] as const;
export type AchievementArea = (typeof ACHIEVEMENT_AREAS)[number]['id'];

const CIVIL = [
  ['bem_vindo', 'cidadania', 'Bem-vindo à nação', 'bandeira', 'journey', 1, 'Conclua os primeiros passos'],
  ['semana_cheia', 'cidadania', 'Semana cheia', 'sol', 'planDays', 7, 'Feche o plano do dia em 7 dias'],
  ['mes_cheio', 'cidadania', 'Mês cheio', 'brilho', 'planDays', 30, 'Feche o plano do dia em 30 dias'],
  [
    'maos_a_obra',
    'cidadania',
    'Mãos à obra',
    'maos',
    'projects',
    5,
    'Contribua 5 vezes com projetos nacionais',
  ],
  [
    'equipe',
    'cidadania',
    'Espírito de equipe',
    'equipe',
    'squadWeeks',
    4,
    'Cumpra a meta do esquadrão em 4 semanas',
  ],
  ['estudante', 'saber', 'Estudante', 'capelo', 'quizzes', 10, 'Acerte pelo menos 60% em 10 quizzes'],
  ['nota_maxima', 'saber', 'Nota máxima', 'cem', 'perfect', 1, 'Acerte tudo num quiz'],
  [
    'mente_cientifica',
    'saber',
    'Mente científica',
    'atomo',
    'research',
    100,
    'Leve 100 pontos de pesquisa a projetos',
  ],
  ['promovido', 'saber', 'Primeira promoção', 'subida', 'rank', 1, 'Suba uma patente em qualquer carreira'],
  ['topo', 'saber', 'Topo da carreira', 'montanha', 'rank', 4, 'Chegue à patente mais alta de uma carreira'],
  [
    'especialista',
    'saber',
    'Especialista',
    'arvore',
    'careerSkills',
    6,
    'Complete a árvore de uma carreira civil',
  ],
  [
    'podio',
    'saber',
    'Pódio da Copa',
    'trofeu',
    'podium',
    1,
    'Fique entre os três primeiros na Copa de Inteligência',
  ],
  ['casa_propria', 'producao', 'Casa própria', 'casa', 'builds', 1, 'Conclua a primeira obra do seu terreno'],
  ['construtor', 'producao', 'Construtor', 'martelo', 'builds', 3, 'Conclua 3 obras'],
  ['empreendedor', 'producao', 'Empreendedor', 'loja', 'companies', 1, 'Abra uma empresa'],
  ['produtor', 'producao', 'Produtor', 'fabrica', 'runs', 25, 'Conclua 25 ciclos de produção'],
  ['primeira_ronda', 'arquivo', 'Primeira ronda', 'lanterna', 'spyMatches', 1, 'Termine uma partida'],
  ['guarda_noturno', 'arquivo', 'Guarda noturno', 'lua', 'spyMatches', 25, 'Termine 25 partidas'],
  ['olho_vivo', 'arquivo', 'Olho vivo', 'olho', 'spyGuardWins', 10, 'Vença 10 vezes como guarda'],
  ['agente_duplo', 'arquivo', 'Agente duplo', 'mascara', 'spyWins', 5, 'Vença 5 vezes como infiltrado'],
] as const;

export type AchievementMetric = (typeof CIVIL)[number][4] | (typeof MEDALS)[number]['metric'];
export interface Achievement {
  id: string;
  area: AchievementArea;
  name: string;
  icon: string;
  metric: AchievementMetric;
  goal: number;
  description: string;
}
export const ACHIEVEMENTS: Achievement[] = [
  ...CIVIL.map(([id, area, name, icon, metric, goal, description]) => ({
    id,
    area,
    name,
    icon,
    metric,
    goal,
    description,
  })),
  ...MEDALS.map((m) => ({ ...m, area: 'militar' as const })),
];
export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id) as [string, ...string[]];
export const achievementById = (id: string) => ACHIEVEMENTS.find((a) => a.id === id) ?? null;

export type AchievementStats = Record<AchievementMetric, number>;
export const achievementsOf = (s: AchievementStats) =>
  ACHIEVEMENTS.map((a) => ({
    ...a,
    have: Math.min(Math.floor(s[a.metric]), a.goal),
    earned: s[a.metric] >= a.goal,
  }));
export type AchievementView = ReturnType<typeof achievementsOf>[number];
