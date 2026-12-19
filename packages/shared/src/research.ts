import { z } from 'zod';
import { ACTIVITY_IDS } from './companies.js';

/**
 * Pesquisa e Desenvolvimento (SNPD), Fase 6 — doc 16 §4 e doc 20. Uma árvore nacional única, em
 * 9 áreas. Cada tecnologia é um dado (editável pelo admin) com meta de PP, custo em Đ, prazo mínimo
 * em tempo real, pré-requisitos e efeitos tipados. PP é progresso científico do projeto: nunca
 * vira Đ, XP nem PMC.
 */
export const RESEARCH_AREAS = {
  defesa: 'Defesa e Segurança',
  industria: 'Indústria e Economia',
  infraestrutura: 'Infraestrutura e Transportes',
  saude: 'Saúde e Medicina',
  educacao: 'Educação',
  agricultura: 'Agricultura e Meio Ambiente',
  energia: 'Energia',
  computacao: 'Computação e Tecnologia',
  ciencia: 'Ciência e Exploração Espacial',
} as const;
export type ResearchArea = keyof typeof RESEARCH_AREAS;
export const RESEARCH_AREA_IDS = Object.keys(RESEARCH_AREAS) as [ResearchArea, ...ResearchArea[]];

/** Regime: pesquisa militar e estratégica é reservada e não recebe aceleradores (doc 16, Q6.7). */
export const RESEARCH_REGIMES = ['civil', 'rotina', 'militar', 'estrategica'] as const;
export type ResearchRegime = (typeof RESEARCH_REGIMES)[number];

/**
 * Efeitos que o código já lê. `unlock_*` ficam reservados: são gravados e mostrados, mas as
 * regras que os usam chegam com a Fase 7 e a liberação de atividades.
 */
export const EFFECT_KINDS = {
  production_multiplier_pct: 'Produção das empresas (+%)',
  run_time_reduction_pct: 'Duração do ciclo de produção (−%)',
  market_supply_cost_pct: 'Margem do Mercado ao vender insumo (−%)',
  research_speed_pct: 'Velocidade da pesquisa (+%)',
  research_slots: 'Vagas de pesquisa (+N)',
  health_index_pts: 'Indicador nacional de saúde (+pts)',
  unlock_item: 'Libera item (reservado)',
  unlock_activity: 'Libera atividade (reservado)',
} as const;
export type EffectKind = keyof typeof EFFECT_KINDS;
export const EFFECT_KIND_IDS = Object.keys(EFFECT_KINDS) as [EffectKind, ...EffectKind[]];

/** `target`: id da atividade (`fazenda`), `*` para todas, ou vazio quando o efeito é global. */
export const effectSchema = z.object({
  kind: z.enum(EFFECT_KIND_IDS),
  target: z.string().max(40).default(''),
  value: z.number().int().min(-100).max(1000),
});
export type TechEffect = z.infer<typeof effectSchema>;

export const techSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/, 'Id inválido'),
  area: z.enum(RESEARCH_AREA_IDS),
  name: z.string().trim().min(3).max(60),
  description: z.string().trim().max(300),
  tier: z.number().int().min(1).max(10),
  ppGoal: z.number().int().min(1, 'A meta de PP precisa ser positiva'),
  costCents: z.number().int().min(0),
  baseSeconds: z.number().int().min(1, 'O prazo mínimo é de 1 segundo'),
  regime: z.enum(RESEARCH_REGIMES),
  active: z.boolean(),
  prereqs: z.array(z.string()),
  effects: z.array(effectSchema),
});
export type TechDef = z.infer<typeof techSchema>;

/** Valida a árvore: ids únicos, pré-requisitos existentes, sem ciclo, alvos de efeito conhecidos. Devolve o primeiro erro. */
export function validateTree(techs: TechDef[]): string | null {
  const byId = new Map<string, TechDef>();
  for (const t of techs) {
    if (byId.has(t.id)) return `Tecnologia repetida: ${t.id}`;
    byId.set(t.id, t);
  }
  for (const t of techs) {
    for (const p of t.prereqs) {
      if (p === t.id) return `${t.name} não pode exigir a si mesma`;
      if (!byId.has(p)) return `${t.name}: pré-requisito inexistente (${p})`;
    }
    for (const e of t.effects)
      if (
        e.target &&
        e.target !== '*' &&
        e.kind !== 'unlock_item' &&
        !(ACTIVITY_IDS as string[]).includes(e.target)
      )
        return `${t.name}: alvo de efeito desconhecido (${e.target})`;
  }
  // Ciclo: busca em profundidade com três cores.
  const color = new Map<string, 0 | 1 | 2>();
  const visit = (id: string): string | null => {
    if (color.get(id) === 2) return null;
    if (color.get(id) === 1) return `Ciclo de pré-requisitos em ${byId.get(id)!.name}`;
    color.set(id, 1);
    for (const p of byId.get(id)!.prereqs) {
      const r = visit(p);
      if (r) return r;
    }
    color.set(id, 2);
    return null;
  };
  for (const t of techs) {
    const r = visit(t.id);
    if (r) return r;
  }
  return null;
}

/** Soma o valor dos efeitos `kind` das tecnologias desbloqueadas que valem para `target` (ou globais). */
export function effectSum(unlocked: Pick<TechDef, 'effects'>[], kind: EffectKind, target = ''): number {
  let sum = 0;
  for (const t of unlocked)
    for (const e of t.effects)
      if (e.kind === kind && (e.target === '' || e.target === '*' || e.target === target)) sum += e.value;
  return sum;
}

/** Vagas de pesquisa: base + instalações ativas + efeitos. */
export function researchSlots(
  base: number,
  facilityKinds: string[],
  perKind: Record<string, number>,
  effectSlots: number,
) {
  return Math.max(0, base + facilityKinds.reduce((s, k) => s + (perKind[k] ?? 0), 0) + effectSlots);
}

/** PP por hora de todas as instalações ativas, com o bônus de velocidade (%). */
export function passivePpPerHour(facilityKinds: string[], perKind: Record<string, number>, speedPct: number) {
  const raw = facilityKinds.reduce((s, k) => s + (perKind[k] ?? 0), 0);
  return (raw * (100 + speedPct)) / 100;
}

export const FACILITY_KINDS = { universidade: 'Universidade', laboratorio: 'Laboratório' } as const;
export type FacilityKind = keyof typeof FACILITY_KINDS;

const H = 3600;
const D = 86_400;
const tech = (t: Omit<TechDef, 'active' | 'effects'> & { effects?: TechEffect[] }): TechDef => ({
  active: true,
  effects: [],
  ...t,
});

/**
 * Primeira leva (ilustrativa, doc 16 §4.5). O exemplo canônico do doc 01 §21.4 é a Medicina
 * avançada, com meta de 1.000 PP. Efeitos sem regra ainda (energia renovável, satélites,
 * comunicações seguras) são reservados.
 */
export const SEED_TECHS: TechDef[] = [
  tech({
    id: 'educacao_basica',
    area: 'educacao',
    name: 'Educação básica',
    description: 'Alfabetização e formação técnica em todo o país.',
    tier: 1,
    ppGoal: 300,
    costCents: 500_00,
    baseSeconds: 4 * H,
    regime: 'rotina',
    prereqs: [],
    effects: [{ kind: 'research_speed_pct', target: '', value: 5 }],
  }),
  tech({
    id: 'rede_eletrica',
    area: 'energia',
    name: 'Rede elétrica',
    description: 'Eletrificação das cidades e das fábricas.',
    tier: 1,
    ppGoal: 400,
    costCents: 800_00,
    baseSeconds: 6 * H,
    regime: 'rotina',
    prereqs: [],
  }),
  tech({
    id: 'universidades_avancadas',
    area: 'educacao',
    name: 'Universidades avançadas',
    description: 'Mais vagas e mais ritmo nos centros de pesquisa.',
    tier: 2,
    ppGoal: 800,
    costCents: 2_000_00,
    baseSeconds: 1 * D,
    regime: 'rotina',
    prereqs: ['educacao_basica'],
    effects: [
      { kind: 'research_slots', target: '', value: 1 },
      { kind: 'research_speed_pct', target: '', value: 10 },
    ],
  }),
  tech({
    id: 'mecanizacao_agricola',
    area: 'agricultura',
    name: 'Mecanização agrícola',
    description: 'Máquinas no campo: mais trigo por ciclo.',
    tier: 2,
    ppGoal: 500,
    costCents: 1_500_00,
    baseSeconds: 12 * H,
    regime: 'civil',
    prereqs: ['educacao_basica'],
    effects: [{ kind: 'production_multiplier_pct', target: 'fazenda', value: 10 }],
  }),
  tech({
    id: 'automacao_industrial',
    area: 'industria',
    name: 'Automação industrial',
    description: 'Linhas automatizadas no moinho e na padaria.',
    tier: 2,
    ppGoal: 750,
    costCents: 2_500_00,
    baseSeconds: 1 * D,
    regime: 'civil',
    prereqs: ['educacao_basica', 'rede_eletrica'],
    effects: [
      { kind: 'production_multiplier_pct', target: 'moinho', value: 8 },
      { kind: 'production_multiplier_pct', target: 'padaria', value: 8 },
    ],
  }),
  tech({
    id: 'ferrovias_modernas',
    area: 'infraestrutura',
    name: 'Ferrovias modernas',
    description: 'Logística mais barata: o Mercado cobra menos margem nos insumos.',
    tier: 2,
    ppGoal: 900,
    costCents: 3_000_00,
    baseSeconds: 2 * D,
    regime: 'civil',
    prereqs: ['rede_eletrica'],
    effects: [{ kind: 'market_supply_cost_pct', target: '*', value: 15 }],
  }),
  tech({
    id: 'medicina_avancada',
    area: 'saude',
    name: 'Medicina avançada',
    description: 'Hospitais e vacinas: sobe o indicador nacional de saúde.',
    tier: 3,
    ppGoal: 1000,
    costCents: 4_000_00,
    baseSeconds: 3 * D,
    regime: 'civil',
    prereqs: ['universidades_avancadas'],
    effects: [{ kind: 'health_index_pts', target: '', value: 10 }],
  }),
  tech({
    id: 'energia_renovavel',
    area: 'energia',
    name: 'Energia renovável',
    description: 'Fontes limpas para a indústria (efeito reservado).',
    tier: 2,
    ppGoal: 1100,
    costCents: 3_500_00,
    baseSeconds: 3 * D,
    regime: 'civil',
    prereqs: ['rede_eletrica'],
  }),
  tech({
    id: 'computacao_basica',
    area: 'computacao',
    name: 'Computação básica',
    description: 'Base do setor tecnológico (efeito reservado).',
    tier: 2,
    ppGoal: 600,
    costCents: 2_000_00,
    baseSeconds: 12 * H,
    regime: 'civil',
    prereqs: ['educacao_basica'],
  }),
  tech({
    id: 'satelites',
    area: 'ciencia',
    name: 'Satélites',
    description: 'Observação do território (efeito reservado para a Fase 7).',
    tier: 3,
    ppGoal: 2500,
    costCents: 8_000_00,
    baseSeconds: 5 * D,
    regime: 'estrategica',
    prereqs: ['computacao_basica', 'energia_renovavel'],
  }),
  tech({
    id: 'comunicacoes_seguras',
    area: 'defesa',
    name: 'Comunicações seguras',
    description: 'Comunicações protegidas das forças de defesa (reservada).',
    tier: 2,
    ppGoal: 1200,
    costCents: 5_000_00,
    baseSeconds: 2 * D,
    regime: 'militar',
    prereqs: ['computacao_basica'],
    effects: [{ kind: 'unlock_item', target: 'comunicacoes_seguras', value: 1 }],
  }),
  tech({
    id: 'formacao_tecnica',
    area: 'educacao',
    name: 'Formação técnica',
    description: 'Cursos técnicos ligados às empresas.',
    tier: 2,
    ppGoal: 1200,
    costCents: 1500_00,
    baseSeconds: 1 * D,
    regime: 'rotina',
    prereqs: ['educacao_basica'],
    effects: [{ kind: 'research_speed_pct', target: '', value: 5 }],
  }),
  tech({
    id: 'pos_graduacao',
    area: 'educacao',
    name: 'Pós-graduação',
    description: 'Mestrados e doutorados: mais pesquisadores e mais ritmo.',
    tier: 3,
    ppGoal: 3500,
    costCents: 6000_00,
    baseSeconds: 4 * D,
    regime: 'rotina',
    prereqs: ['universidades_avancadas', 'formacao_tecnica'],
    effects: [
      { kind: 'research_slots', target: '', value: 1 },
      { kind: 'research_speed_pct', target: '', value: 10 },
    ],
  }),
  tech({
    id: 'irrigacao',
    area: 'agricultura',
    name: 'Irrigação',
    description: 'Água no campo o ano todo: colheitas mais fartas.',
    tier: 2,
    ppGoal: 900,
    costCents: 1800_00,
    baseSeconds: 1 * D,
    regime: 'civil',
    prereqs: ['mecanizacao_agricola'],
    effects: [{ kind: 'production_multiplier_pct', target: 'fazenda', value: 6 }],
  }),
  tech({
    id: 'agricultura_precisao',
    area: 'agricultura',
    name: 'Agricultura de precisão',
    description: 'Sensores e dados guiam o plantio.',
    tier: 3,
    ppGoal: 3000,
    costCents: 5500_00,
    baseSeconds: 4 * D,
    regime: 'civil',
    prereqs: ['irrigacao', 'computacao_basica'],
    effects: [{ kind: 'production_multiplier_pct', target: 'fazenda', value: 12 }],
  }),
  tech({
    id: 'manejo_florestal',
    area: 'agricultura',
    name: 'Manejo florestal',
    description: 'Colheita de madeira sem esgotar a floresta.',
    tier: 2,
    ppGoal: 800,
    costCents: 1500_00,
    baseSeconds: 1 * D,
    regime: 'civil',
    prereqs: ['educacao_basica'],
    effects: [
      { kind: 'production_multiplier_pct', target: 'madeireira', value: 8 },
      { kind: 'production_multiplier_pct', target: 'serraria', value: 6 },
    ],
  }),
  tech({
    id: 'logistica_industrial',
    area: 'industria',
    name: 'Logística industrial',
    description: 'Fluxo de peças e insumos dentro da fábrica.',
    tier: 2,
    ppGoal: 1100,
    costCents: 2200_00,
    baseSeconds: 1 * D,
    regime: 'civil',
    prereqs: ['automacao_industrial'],
    effects: [{ kind: 'run_time_reduction_pct', target: '*', value: 8 }],
  }),
  tech({
    id: 'metalurgia_avancada',
    area: 'industria',
    name: 'Metalurgia avançada',
    description: 'Ligas e fornos melhores para mina e siderúrgica.',
    tier: 2,
    ppGoal: 1300,
    costCents: 2600_00,
    baseSeconds: 2 * D,
    regime: 'civil',
    prereqs: ['automacao_industrial'],
    effects: [
      { kind: 'production_multiplier_pct', target: 'siderurgica', value: 10 },
      { kind: 'production_multiplier_pct', target: 'mineradora', value: 8 },
    ],
  }),
  tech({
    id: 'industria_integrada',
    area: 'industria',
    name: 'Indústria integrada',
    description: 'Fábricas conectadas por dados, da serra ao aço.',
    tier: 3,
    ppGoal: 4000,
    costCents: 8000_00,
    baseSeconds: 5 * D,
    regime: 'civil',
    prereqs: ['logistica_industrial', 'computacao_basica'],
    effects: [
      { kind: 'production_multiplier_pct', target: 'siderurgica', value: 8 },
      { kind: 'production_multiplier_pct', target: 'serraria', value: 8 },
    ],
  }),
  tech({
    id: 'rodovias_modernas',
    area: 'infraestrutura',
    name: 'Rodovias modernas',
    description: 'Estradas melhores aproximam o campo do Mercado.',
    tier: 1,
    ppGoal: 500,
    costCents: 1000_00,
    baseSeconds: 8 * H,
    regime: 'civil',
    prereqs: [],
    effects: [{ kind: 'market_supply_cost_pct', target: '*', value: 5 }],
  }),
  tech({
    id: 'portos_modernos',
    area: 'infraestrutura',
    name: 'Portos modernos',
    description: 'Escoamento mais barato para o Mercado Nacional.',
    tier: 3,
    ppGoal: 3500,
    costCents: 6500_00,
    baseSeconds: 4 * D,
    regime: 'civil',
    prereqs: ['ferrovias_modernas'],
    effects: [{ kind: 'market_supply_cost_pct', target: '*', value: 10 }],
  }),
  tech({
    id: 'cidades_inteligentes',
    area: 'infraestrutura',
    name: 'Cidades inteligentes',
    description: 'Trânsito e serviços coordenados por dados.',
    tier: 3,
    ppGoal: 4500,
    costCents: 9000_00,
    baseSeconds: 5 * D,
    regime: 'civil',
    prereqs: ['ferrovias_modernas', 'computacao_basica'],
    effects: [{ kind: 'run_time_reduction_pct', target: '*', value: 7 }],
  }),
  tech({
    id: 'saneamento',
    area: 'saude',
    name: 'Saneamento básico',
    description: 'Água tratada e esgoto: a base da saúde pública.',
    tier: 1,
    ppGoal: 450,
    costCents: 900_00,
    baseSeconds: 8 * H,
    regime: 'civil',
    prereqs: ['educacao_basica'],
    effects: [{ kind: 'health_index_pts', target: '', value: 6 }],
  }),
  tech({
    id: 'vacinacao_em_massa',
    area: 'saude',
    name: 'Vacinação em massa',
    description: 'Campanhas nacionais de imunização.',
    tier: 2,
    ppGoal: 1400,
    costCents: 3000_00,
    baseSeconds: 2 * D,
    regime: 'civil',
    prereqs: ['saneamento'],
    effects: [{ kind: 'health_index_pts', target: '', value: 8 }],
  }),
  tech({
    id: 'biotecnologia',
    area: 'saude',
    name: 'Biotecnologia',
    description: 'Terapias e diagnósticos de nova geração.',
    tier: 3,
    ppGoal: 4000,
    costCents: 8500_00,
    baseSeconds: 5 * D,
    regime: 'civil',
    prereqs: ['medicina_avancada'],
    effects: [{ kind: 'health_index_pts', target: '', value: 10 }],
  }),
  tech({
    id: 'hidreletrica',
    area: 'energia',
    name: 'Hidrelétricas',
    description: 'Mais energia firme para as fábricas.',
    tier: 2,
    ppGoal: 1000,
    costCents: 2400_00,
    baseSeconds: 1 * D,
    regime: 'civil',
    prereqs: ['rede_eletrica'],
    effects: [{ kind: 'production_multiplier_pct', target: '*', value: 4 }],
  }),
  tech({
    id: 'rede_inteligente',
    area: 'energia',
    name: 'Rede elétrica inteligente',
    description: 'Distribuição que reduz perdas e esperas.',
    tier: 3,
    ppGoal: 3200,
    costCents: 7000_00,
    baseSeconds: 4 * D,
    regime: 'civil',
    prereqs: ['energia_renovavel', 'computacao_basica'],
    effects: [{ kind: 'run_time_reduction_pct', target: '*', value: 8 }],
  }),
  tech({
    id: 'redes_de_dados',
    area: 'computacao',
    name: 'Redes de dados',
    description: 'Conexão rápida em todo o país.',
    tier: 2,
    ppGoal: 1200,
    costCents: 2500_00,
    baseSeconds: 1 * D,
    regime: 'civil',
    prereqs: ['computacao_basica'],
    effects: [{ kind: 'research_speed_pct', target: '', value: 5 }],
  }),
  tech({
    id: 'inteligencia_artificial',
    area: 'computacao',
    name: 'Inteligência artificial',
    description: 'Modelos que ajudam a pesquisar e a produzir.',
    tier: 3,
    ppGoal: 5000,
    costCents: 10000_00,
    baseSeconds: 6 * D,
    regime: 'civil',
    prereqs: ['redes_de_dados', 'universidades_avancadas'],
    effects: [
      { kind: 'research_speed_pct', target: '', value: 10 },
      { kind: 'production_multiplier_pct', target: '*', value: 5 },
    ],
  }),
  tech({
    id: 'criptografia',
    area: 'computacao',
    name: 'Criptografia',
    description: 'Proteção de dados do cidadão e do Estado (reservada).',
    tier: 2,
    ppGoal: 1300,
    costCents: 2800_00,
    baseSeconds: 2 * D,
    regime: 'rotina',
    prereqs: ['computacao_basica'],
    effects: [{ kind: 'unlock_item', target: 'criptografia', value: 1 }],
  }),
  tech({
    id: 'doutrina_defesa',
    area: 'defesa',
    name: 'Doutrina de defesa',
    description: 'Princípios, organização e cadeia de comando (abstrata).',
    tier: 1,
    ppGoal: 800,
    costCents: 2000_00,
    baseSeconds: 12 * H,
    regime: 'militar',
    prereqs: ['educacao_basica'],
    effects: [{ kind: 'unlock_item', target: 'doutrina_defesa', value: 1 }],
  }),
  tech({
    id: 'ciberdefesa',
    area: 'defesa',
    name: 'Ciberdefesa',
    description: 'Proteção das redes do Estado (abstrata, reservada).',
    tier: 2,
    ppGoal: 1800,
    costCents: 4500_00,
    baseSeconds: 3 * D,
    regime: 'militar',
    prereqs: ['comunicacoes_seguras'],
    effects: [{ kind: 'unlock_item', target: 'ciberdefesa', value: 1 }],
  }),
  tech({
    id: 'logistica_militar',
    area: 'defesa',
    name: 'Logística de defesa',
    description: 'Abastecimento e transporte das forças (abstrata).',
    tier: 2,
    ppGoal: 1600,
    costCents: 4000_00,
    baseSeconds: 2 * D,
    regime: 'militar',
    prereqs: ['doutrina_defesa', 'ferrovias_modernas'],
    effects: [{ kind: 'unlock_item', target: 'logistica_defesa', value: 1 }],
  }),
  tech({
    id: 'inteligencia_estrategica',
    area: 'defesa',
    name: 'Inteligência estratégica',
    description: 'Análise de cenários nacionais (reservada).',
    tier: 3,
    ppGoal: 4500,
    costCents: 12000_00,
    baseSeconds: 6 * D,
    regime: 'estrategica',
    prereqs: ['ciberdefesa', 'satelites'],
    effects: [{ kind: 'unlock_item', target: 'inteligencia_estrategica', value: 1 }],
  }),
  tech({
    id: 'astronomia',
    area: 'ciencia',
    name: 'Astronomia',
    description: 'Observatórios e catálogos do céu.',
    tier: 1,
    ppGoal: 700,
    costCents: 1200_00,
    baseSeconds: 12 * H,
    regime: 'civil',
    prereqs: ['educacao_basica'],
    effects: [{ kind: 'research_speed_pct', target: '', value: 3 }],
  }),
  tech({
    id: 'lancadores_orbitais',
    area: 'ciencia',
    name: 'Lançadores orbitais',
    description: 'Acesso nacional ao espaço (reservada).',
    tier: 3,
    ppGoal: 5000,
    costCents: 12000_00,
    baseSeconds: 7 * D,
    regime: 'estrategica',
    prereqs: ['satelites'],
    effects: [{ kind: 'unlock_item', target: 'lancadores_orbitais', value: 1 }],
  }),
  tech({
    id: 'estacao_orbital',
    area: 'ciencia',
    name: 'Estação orbital',
    description: 'Pesquisa em microgravidade (reservada).',
    tier: 3,
    ppGoal: 6000,
    costCents: 15000_00,
    baseSeconds: 7 * D,
    regime: 'estrategica',
    prereqs: ['lancadores_orbitais', 'pos_graduacao'],
    effects: [{ kind: 'unlock_item', target: 'estacao_orbital', value: 1 }],
  }),
];
