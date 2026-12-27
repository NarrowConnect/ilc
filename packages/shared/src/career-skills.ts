import { z } from 'zod';

/**
 * Habilidades das carreiras civis (doc 34, etapa 4). Mesma ideia da árvore militar: os pontos vêm do
 * XP da própria carreira e nunca se compram. Aqui fica a estrutura; quanto cada habilidade vale mora
 * em `settings` (`careers.skills`), porque mexe em preço e tempo.
 */
export const CAREER_EFFECTS = {
  analysisPct: (v: number) => `Sua Análise de Dados rende +${v}% de pontos de pesquisa`,
  ppCapPct: (v: number) => `Seu limite diário de pontos de pesquisa sobe ${v}%`,
  buildTimePct: (v: number) => `Suas obras ficam ${v}% mais rápidas`,
  buildCostPct: (v: number) => `Suas obras custam ${v}% menos`,
  runTimePct: (v: number) => `A produção das suas empresas fica ${v}% mais rápida`,
  runBonusPct: (v: number) => `Suas empresas produzem +${v}% por ciclo`,
  supplyPct: (v: number) => `Insumos do Mercado Nacional custam ${v}% menos`,
  upgradePct: (v: number) => `Subir suas empresas de nível custa ${v}% menos`,
  lotPct: (v: number) => `Lotes para as suas empresas custam ${v}% menos`,
  studyXpPct: (v: number) => `+${v}% de XP no Quiz Profissional e na Biblioteca, em qualquer carreira`,
  callXpPct: (v: number) => `+${v}% de XP nas ocorrências do bairro`,
  gameXpPct: (v: number) => `+${v}% de XP nos jogos das suas carreiras`,
} as const;
export type CareerEffect = keyof typeof CAREER_EFFECTS;
export const CAREER_EFFECT_IDS = Object.keys(CAREER_EFFECTS) as CareerEffect[];

interface Branch {
  id: string;
  career: string;
  name: string;
  effect: CareerEffect;
  /** Nome e ícone de cada degrau, em ordem. */
  steps: [[string, string, string], [string, string, string], [string, string, string]];
}
export const CAREER_BRANCHES: Branch[] = [
  {
    id: 'laboratorio',
    career: 'cientista',
    name: 'Laboratório',
    effect: 'analysisPct',
    steps: [
      ['olhar', 'Olhar atento', 'microscopio'],
      ['metodo', 'Método', 'frasco'],
      ['descoberta', 'Descoberta', 'atomo'],
    ],
  },
  {
    id: 'dedicacao',
    career: 'cientista',
    name: 'Dedicação',
    effect: 'ppCapPct',
    steps: [
      ['caderno', 'Caderno de campo', 'caderno'],
      ['plantao', 'Plantão', 'lampada'],
      ['foguete', 'Grande salto', 'foguete'],
    ],
  },
  {
    id: 'canteiro',
    career: 'engenheiro',
    name: 'Canteiro',
    effect: 'buildTimePct',
    steps: [
      ['ferramentas', 'Boas ferramentas', 'martelo'],
      ['equipe', 'Equipe afinada', 'capacete'],
      ['guindaste', 'Obra industrial', 'guindaste'],
    ],
  },
  {
    id: 'projeto',
    career: 'engenheiro',
    name: 'Projeto',
    effect: 'buildCostPct',
    steps: [
      ['medida', 'Medida certa', 'regua'],
      ['planta', 'Planta enxuta', 'compasso'],
      ['modulo', 'Peças prontas', 'tijolos'],
    ],
  },
  {
    id: 'linha',
    career: 'industrial',
    name: 'Linha',
    effect: 'runTimePct',
    steps: [
      ['ritmo', 'Ritmo', 'relogio'],
      ['engrenagem', 'Engrenagem', 'engrenagem'],
      ['robo', 'Automação', 'robo'],
    ],
  },
  {
    id: 'qualidade',
    career: 'industrial',
    name: 'Qualidade',
    effect: 'runBonusPct',
    steps: [
      ['inspecao', 'Inspeção', 'lista'],
      ['padrao', 'Padrão', 'selo'],
      ['excelencia', 'Excelência', 'fabrica'],
    ],
  },
  {
    id: 'compras',
    career: 'economista',
    name: 'Compras',
    effect: 'supplyPct',
    steps: [
      ['pesquisa_preco', 'Pesquisa de preço', 'etiqueta'],
      ['negociacao', 'Negociação', 'aperto'],
      ['atacado', 'Atacado', 'carrinho'],
    ],
  },
  {
    id: 'gestao',
    career: 'economista',
    name: 'Gestão',
    effect: 'upgradePct',
    steps: [
      ['orcamento', 'Orçamento', 'calculadora'],
      ['investimento', 'Investimento', 'grafico'],
      ['expansao', 'Expansão', 'predio'],
    ],
  },
  {
    id: 'registro',
    career: 'jurista',
    name: 'Registro',
    effect: 'lotPct',
    steps: [
      ['escritura', 'Escritura', 'documento'],
      ['contrato', 'Contrato', 'caneta'],
      ['cartorio', 'Cartório', 'carimbo'],
    ],
  },
  {
    id: 'doutrina',
    career: 'jurista',
    name: 'Doutrina',
    effect: 'studyXpPct',
    steps: [
      ['leitura', 'Leitura', 'livro'],
      ['argumento', 'Argumento', 'balanca'],
      ['jurisprudencia', 'Jurisprudência', 'biblioteca'],
    ],
  },
  {
    id: 'patrulha',
    career: 'policia',
    name: 'Patrulha',
    effect: 'callXpPct',
    steps: [
      ['ronda', 'Ronda', 'lanterna'],
      ['radio', 'Rádio', 'radio'],
      ['viatura', 'Viatura', 'viatura'],
    ],
  },
  {
    id: 'investigacao',
    career: 'policia',
    name: 'Investigação',
    effect: 'studyXpPct',
    steps: [
      ['pista', 'Pista', 'lupa'],
      ['pericia', 'Perícia', 'digital'],
      ['caso', 'Caso resolvido', 'distintivo'],
    ],
  },
  {
    id: 'prontidao',
    career: 'bombeiro',
    name: 'Prontidão',
    effect: 'callXpPct',
    steps: [
      ['sirene', 'Sirene', 'sirene'],
      ['mangueira', 'Mangueira', 'gota'],
      ['caminhao', 'Caminhão', 'caminhao'],
    ],
  },
  {
    id: 'treino',
    career: 'bombeiro',
    name: 'Treino',
    effect: 'gameXpPct',
    steps: [
      ['fisico', 'Preparo', 'halter'],
      ['resgate', 'Resgate', 'boia'],
      ['heroi', 'Socorro', 'curativo'],
    ],
  },
];

export interface CareerSkill {
  id: string;
  career: string;
  branch: string;
  tier: 1 | 2 | 3;
  name: string;
  icon: string;
  effect: CareerEffect;
}
export const CAREER_SKILLS: CareerSkill[] = CAREER_BRANCHES.flatMap((b) =>
  b.steps.map(([id, name, icon], i) => ({
    id: `${b.career}.${id}`,
    career: b.career,
    branch: b.id,
    tier: (i + 1) as 1 | 2 | 3,
    name,
    icon,
    effect: b.effect,
  })),
);
export const CAREER_SKILL_IDS = CAREER_SKILLS.map((s) => s.id) as [string, ...string[]];
export const careerSkillById = (id: string) => CAREER_SKILLS.find((s) => s.id === id) ?? null;

const pct = z.number().min(0).max(20);
export const careerSkillRulesSchema = z.object({
  /** XP da carreira para cada ponto de habilidade. */
  xpPerPoint: z.number().int().min(1),
  /** Custo em pontos por degrau. */
  tierCost: z.array(z.number().int().min(1)).length(3),
  /** Quanto cada degrau soma ao efeito, em %. */
  effects: z.record(z.enum(CAREER_EFFECT_IDS as [CareerEffect, ...CareerEffect[]]), z.array(pct).length(3)),
});
export type CareerSkillRules = z.infer<typeof careerSkillRulesSchema>;
export const DEFAULT_CAREER_SKILLS: CareerSkillRules = {
  xpPerPoint: 100,
  tierCost: [1, 1, 2],
  effects: {
    analysisPct: [10, 10, 20],
    ppCapPct: [10, 10, 20],
    buildTimePct: [5, 5, 10],
    buildCostPct: [3, 3, 4],
    runTimePct: [3, 3, 4],
    runBonusPct: [3, 3, 4],
    supplyPct: [2, 2, 3],
    upgradePct: [4, 4, 7],
    lotPct: [5, 5, 10],
    studyXpPct: [5, 5, 10],
    callXpPct: [5, 5, 10],
    gameXpPct: [5, 5, 10],
  },
};

export const careerSkillText = (s: CareerSkill, r: CareerSkillRules) =>
  CAREER_EFFECTS[s.effect](r.effects[s.effect][s.tier - 1]!);

/** Pontos de uma carreira. Encarecer a árvore não tira o que já foi aprendido. */
export function careerSkillPoints(xp: number, owned: string[], career: string, r: CareerSkillRules) {
  const total = Math.floor(xp / r.xpPerPoint);
  const spent = owned.reduce((a, id) => {
    const s = careerSkillById(id);
    return s?.career === career ? a + r.tierCost[s.tier - 1]! : a;
  }, 0);
  return { total, spent, free: Math.max(0, total - spent) };
}

export type CareerSkillProblem = 'SKILL_OWNED' | 'SKILL_LOCKED' | 'NO_POINTS';
export const CAREER_SKILL_MESSAGES: Record<CareerSkillProblem, string> = {
  SKILL_OWNED: 'Você já tem esta habilidade',
  SKILL_LOCKED: 'Aprenda antes a habilidade anterior deste ramo',
  NO_POINTS: 'Faltam pontos de habilidade. Eles vêm do XP desta carreira',
};
export function careerSkillProblem(
  id: string,
  owned: string[],
  xp: number,
  r: CareerSkillRules,
): CareerSkillProblem | null {
  const s = careerSkillById(id)!;
  if (owned.includes(id)) return 'SKILL_OWNED';
  const prev = CAREER_SKILLS.find(
    (x) => x.career === s.career && x.branch === s.branch && x.tier === s.tier - 1,
  );
  if (prev && !owned.includes(prev.id)) return 'SKILL_LOCKED';
  return careerSkillPoints(xp, owned, s.career, r).free < r.tierCost[s.tier - 1]! ? 'NO_POINTS' : null;
}

export type CareerPerks = Record<CareerEffect, number>;
/** Soma dos efeitos das habilidades dadas, em %. */
export function careerPerks(owned: string[], r: CareerSkillRules): CareerPerks {
  const out = Object.fromEntries(CAREER_EFFECT_IDS.map((k) => [k, 0])) as CareerPerks;
  for (const id of owned) {
    const s = careerSkillById(id);
    if (s) out[s.effect] += r.effects[s.effect][s.tier - 1]!;
  }
  return out;
}
/** Preço ou tempo com desconto, sempre inteiro e nunca abaixo de 1 quando havia algo a pagar. */
export const withCut = (value: number, cutPct: number) =>
  value <= 0 ? value : Math.max(1, Math.ceil((value * (100 - cutPct)) / 100));
