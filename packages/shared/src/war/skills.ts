import { z } from 'zod';
import type { ServicePay } from './rules.js';

/**
 * Árvore de habilidades militares (doc 33, seção 5). Os pontos vêm do XP militar e nunca se compram.
 * Cada habilidade tem um ícone próprio: `icon` é a chave do mapa de ícones da tela.
 */
export const SKILL_BRANCHES = [
  { id: 'logistica', name: 'Logística', description: 'Serviços mais rápidos e mais material para a nação' },
  {
    id: 'resiliencia',
    name: 'Resiliência',
    description: 'Mais chance nos serviços de risco, menos hospital',
  },
  { id: 'lideranca', name: 'Liderança', description: 'Mais XP, visão do mapa e comando' },
] as const;
export type SkillBranch = (typeof SKILL_BRANCHES)[number]['id'];

export interface SkillEffect {
  /** Percentuais somados entre habilidades. */
  timePct?: number;
  materialPct?: number;
  xpPct?: number;
  hospitalPct?: number;
  marchPct?: number;
  /** Pontos percentuais na chance do sorteio. */
  chance?: number;
  vision?: number;
  slots?: number;
}
export interface SkillDef {
  id: string;
  branch: SkillBranch;
  /** Posição no ramo (1 a 4): exige a anterior. */
  tier: 1 | 2 | 3 | 4;
  name: string;
  description: string;
  icon: string;
  effect: SkillEffect;
}
export const SKILLS: SkillDef[] = [
  {
    id: 'passo_firme',
    branch: 'logistica',
    tier: 1,
    name: 'Passo firme',
    icon: 'passos',
    description: 'Serviços 10% mais rápidos',
    effect: { timePct: 10 },
  },
  {
    id: 'mochila_cheia',
    branch: 'logistica',
    tier: 2,
    name: 'Mochila cheia',
    icon: 'mochila',
    description: '+25% de material entregue',
    effect: { materialPct: 25 },
  },
  {
    id: 'mecanica',
    branch: 'logistica',
    tier: 3,
    name: 'Mecânica de campo',
    icon: 'chave',
    description: 'Serviços mais 10% rápidos',
    effect: { timePct: 10 },
  },
  {
    id: 'comboio',
    branch: 'logistica',
    tier: 4,
    name: 'Comboio',
    icon: 'caminhao',
    description: '+50% de material entregue',
    effect: { materialPct: 50 },
  },
  {
    id: 'orientacao',
    branch: 'resiliencia',
    tier: 1,
    name: 'Orientação',
    icon: 'bussola',
    description: '+4 pontos na chance dos serviços de risco',
    effect: { chance: 4 },
  },
  {
    id: 'primeiros_socorros',
    branch: 'resiliencia',
    tier: 2,
    name: 'Primeiros socorros',
    icon: 'socorro',
    description: 'Hospital 25% mais curto',
    effect: { hospitalPct: 25 },
  },
  {
    id: 'sangue_frio',
    branch: 'resiliencia',
    tier: 3,
    name: 'Sangue-frio',
    icon: 'escudo',
    description: '+6 pontos na chance dos serviços de risco',
    effect: { chance: 6 },
  },
  {
    id: 'recuperacao',
    branch: 'resiliencia',
    tier: 4,
    name: 'Recuperação',
    icon: 'coracao',
    description: 'Hospital mais 25% curto',
    effect: { hospitalPct: 25 },
  },
  {
    id: 'exemplo',
    branch: 'lideranca',
    tier: 1,
    name: 'Dar o exemplo',
    icon: 'estrela',
    description: '+10% de XP nos serviços',
    effect: { xpPct: 10 },
  },
  {
    id: 'binoculo',
    branch: 'lideranca',
    tier: 2,
    name: 'Olhos no horizonte',
    icon: 'binoculo',
    description: 'Vê uma fronteira a mais no mapa',
    effect: { vision: 1 },
  },
  {
    id: 'marcha_forcada',
    branch: 'lideranca',
    tier: 3,
    name: 'Marcha forçada',
    icon: 'rota',
    description: 'Suas divisões marcham 10% mais rápido',
    effect: { marchPct: 10 },
  },
  {
    id: 'segundo_comando',
    branch: 'lideranca',
    tier: 4,
    name: 'Segundo comando',
    icon: 'medalha',
    description: 'Comanda uma divisão a mais (a partir de Sargento)',
    effect: { slots: 1 },
  },
];
export const SKILL_IDS = SKILLS.map((s) => s.id) as [string, ...string[]];
export const skillById = (id: string) => SKILLS.find((s) => s.id === id) ?? null;

/** Regras de evolução e engajamento, editáveis na Configuração. */
export const progressRulesSchema = z.object({
  /** XP militar para cada ponto de habilidade. */
  xpPerPoint: z.number().int().min(1),
  /** Custo em pontos por posição no ramo. */
  tierCost: z.array(z.number().int().min(1)).length(4),
  /** XP a mais por dia seguido de serviço, em %, e em quantos dias o bônus para de crescer. */
  streakPct: z.number().min(0).max(50),
  streakMaxDays: z.number().int().min(1).max(30),
  /** Operação da semana: serviços cumpridos por todos e o material que a nação recebe. */
  weeklyGoal: z.number().int().min(1),
  weeklyMaterial: z.number().min(0),
});
export type ProgressRules = z.infer<typeof progressRulesSchema>;
export const DEFAULT_PROGRESS: ProgressRules = {
  xpPerPoint: 75,
  tierCost: [1, 1, 2, 2],
  streakPct: 5,
  streakMaxDays: 5,
  weeklyGoal: 40,
  weeklyMaterial: 150,
};

export const skillPoints = (xp: number, owned: string[], r: ProgressRules) => {
  const total = Math.floor(xp / r.xpPerPoint);
  const spent = owned.reduce((a, id) => a + (r.tierCost[(skillById(id)?.tier ?? 1) - 1] ?? 0), 0);
  // Se o admin encarecer a árvore, ninguém fica com saldo negativo nem perde o que já aprendeu.
  return { total, spent, free: Math.max(0, total - spent) };
};
export type SkillProblem = 'SKILL_OWNED' | 'SKILL_LOCKED' | 'NO_POINTS';
export const SKILL_MESSAGES: Record<SkillProblem, string> = {
  SKILL_OWNED: 'Você já tem esta habilidade',
  SKILL_LOCKED: 'Aprenda antes a habilidade anterior deste ramo',
  NO_POINTS: 'Faltam pontos de habilidade. Eles vêm do XP militar',
};
export function skillProblem(id: string, owned: string[], xp: number, r: ProgressRules): SkillProblem | null {
  const s = skillById(id)!;
  if (owned.includes(id)) return 'SKILL_OWNED';
  if (s.tier > 1 && !owned.includes(SKILLS.find((x) => x.branch === s.branch && x.tier === s.tier - 1)!.id))
    return 'SKILL_LOCKED';
  return skillPoints(xp, owned, r).free < r.tierCost[s.tier - 1]! ? 'NO_POINTS' : null;
}

export function skillEffects(owned: string[]): Required<SkillEffect> {
  const e = {
    timePct: 0,
    materialPct: 0,
    xpPct: 0,
    hospitalPct: 0,
    marchPct: 0,
    chance: 0,
    vision: 0,
    slots: 0,
  };
  for (const id of owned)
    for (const [k, v] of Object.entries(skillById(id)?.effect ?? {})) e[k as keyof SkillEffect] += v;
  return e;
}

/** Condições do serviço para esta pessoa: habilidades e sequência já aplicadas. */
export function serviceTerms(
  base: ServicePay,
  risk: boolean,
  owned: string[],
  streak: number,
  r: ProgressRules,
): ServicePay {
  const e = skillEffects(owned);
  const bonus = e.xpPct + r.streakPct * Math.min(streak, r.streakMaxDays);
  return {
    minutes: Math.max(1, Math.round(base.minutes * (1 - e.timePct / 100))),
    xp: Math.round(base.xp * (1 + bonus / 100)),
    material: Math.round(base.material * (1 + e.materialPct / 100) * 10) / 10,
    chancePct: risk ? Math.max(base.chancePct, Math.min(95, base.chancePct + e.chance)) : base.chancePct,
    hospitalHours: Math.round(base.hospitalHours * (1 - e.hospitalPct / 100) * 100) / 100,
  };
}

/** Dias seguidos com serviço cumprido, até hoje. O dia de hoje ainda em aberto não quebra a sequência. */
export function streakOf(days: string[], today: string): number {
  const set = new Set(days);
  const back = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  let d = set.has(today) ? today : back(today);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = back(d);
  }
  return n;
}

// ───────────── Medalhas ─────────────

/** Reconhecimento puro: calculadas do histórico, não pagam nada nem dão vantagem. */
export const MEDALS = [
  {
    id: 'primeiro',
    name: 'Primeiro serviço',
    icon: 'fita',
    metric: 'services',
    goal: 1,
    description: 'Cumpra um serviço militar',
  },
  {
    id: 'dedicacao',
    name: 'Dedicação',
    icon: 'calendario',
    metric: 'services',
    goal: 25,
    description: 'Cumpra 25 serviços',
  },
  {
    id: 'veterano',
    name: 'Cem serviços',
    icon: 'coroa',
    metric: 'services',
    goal: 100,
    description: 'Cumpra 100 serviços',
  },
  {
    id: 'coragem',
    name: 'Coragem',
    icon: 'chama',
    metric: 'risky',
    goal: 5,
    description: 'Vença 5 serviços de risco',
  },
  {
    id: 'bravura',
    name: 'Bravura',
    icon: 'raio',
    metric: 'risky',
    goal: 30,
    description: 'Vença 30 serviços de risco',
  },
  {
    id: 'constancia',
    name: 'Constância',
    icon: 'alvo',
    metric: 'days',
    goal: 7,
    description: 'Sirva em 7 dias diferentes',
  },
  {
    id: 'abastecedor',
    name: 'Abastecedor',
    icon: 'caixa',
    metric: 'material',
    goal: 500,
    description: 'Entregue 500 de material à nação',
  },
  {
    id: 'comandante',
    name: 'Primeira ordem',
    icon: 'megafone',
    metric: 'orders',
    goal: 1,
    description: 'Dê uma ordem de marcha a uma divisão',
  },
  {
    id: 'estudioso',
    name: 'Formação completa',
    icon: 'livro',
    metric: 'skills',
    goal: 12,
    description: 'Aprenda as 12 habilidades',
  },
] as const;
export type MedalMetric = (typeof MEDALS)[number]['metric'];
export type MedalStats = Record<MedalMetric, number>;
export const medalsOf = (s: MedalStats) =>
  MEDALS.map((m) => ({ ...m, have: Math.min(s[m.metric], m.goal), earned: s[m.metric] >= m.goal }));
