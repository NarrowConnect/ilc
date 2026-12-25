import { z } from 'zod';

/**
 * Alpha 1.0 (doc 40): o que os documentos de rebalanceamento definem, o questionário dos jogadores e o
 * checklist de validação.
 */
export const ALPHA_VERSION = 'Nação Digital — Alpha 1.0';

/** Etapa 1 do plano de preços e funcionários (doc 46): gravados uma vez por banco, como os da Alpha. */
export const PRICE_PLAN_KEYS: readonly string[] = [
  'market.reference_prices',
  'market.npc_demand_per_1000',
  'market.npc_supply_per_day',
  'payroll.margin_pct',
  'cne.team_bonus_pct',
];

/**
 * Parâmetros com valor definido nas Etapas 1 a 5. Na primeira subida desta versão, o servidor grava
 * neles o valor do catálogo e o status `aprovado`, uma vez só e com o antes e o depois na auditoria. O
 * que não está aqui fica como o administrador deixou.
 */
export const ALPHA_KEYS: readonly string[] = [
  // Etapa 1: configuração, recompensas, obras e empresas
  'citizen.initial_balance',
  'economy.daily_reward_cap',
  'prbc.guaranteed_daily',
  'prbc.complementary_daily',
  'rewards.minigame',
  'rewards.quiz_daily_per_hit',
  'rewards.quiz_daily_cap',
  'rewards.mission_professional',
  'rewards.contract',
  'limits.minigames_per_day',
  'limits.missions_paid_per_day',
  'limits.contracts_paid_per_day',
  'limits.quiz_diario_per_day',
  'cnp.build_levels',
  'cne.lot_price',
  'cne.levels',
  'cne.activities',
  'cne.team_bonus_pct',
  'payroll.margin_pct',
  // Etapa 2: mercado, população, tributos, Banco Central e orçamento
  'market.reference_prices',
  'market.product_categories',
  'market.price_bands_pct',
  'market.max_open_orders',
  'market.ref_window_trades',
  'market.ref_max_step_pct',
  'market.npc_supply_per_day',
  'market.npc_demand_per_1000',
  'market.npc_margins_bps',
  'pop.size',
  'pop.active_share_pct',
  'pop.growth_bps_per_year',
  'pop.days_per_year',
  'tax.ic_bps',
  'tax.ile_bps',
  'tax.ipi_monthly_bps',
  'tax.ir_brackets',
  'tax.period_days',
  'bcd.initial_split_bps',
  'snee.basket',
  'econ.inflation_bands_bps',
  'budget.allocation_bps',
  'budget.large_expense_cents',
  // Etapa 3: carreiras, estudo e experiência
  'careers.ranks',
  'careers.skills',
  'careers.admission_pass_pct',
  'careers.promotion_pass_pct',
  'careers.exam_questions',
  'careers.exam_retry_hours',
  'careers.exam_valid_days',
  'xp.quiz_per_hit',
  'xp.work_per_task',
  'xp.national_project',
  'xp.daily_cap_quiz',
  'xp.daily_cap_work',
  'xp.daily_cap_library',
  'xp.daily_cap_military',
  'xp.daily_cap_project',
  'library.xp_by_kind',
  'limits.career_quiz_per_day',
  'limits.quiz_constitucional_per_day',
  'copa.interval_days',
  // Etapa 4: pesquisa e aceleradores
  'research.slots_base',
  'research.facility_slots',
  'research.pp_per_hour',
  'research.pp_per_activity',
  'research.active_pp_daily_cap',
  'research.active_pp_project_daily_cap',
  'research.reward_per_activity',
  'research.reward_cap',
  'research.cancel_refund_pct',
  'research.health_base',
  'research.nominees',
  'research.nominee_min_pp',
  'limits.research_per_day',
  'accelerators.parcel_divisor',
  'accelerators.max_parcels_per_project',
  'projects.min_contributions',
  // Etapa 5: militar
  'war.rules',
  'war.divisions',
  'war.services',
  'war.progress',
  'war.manpower_pct',
];

// ───────────── questionário ─────────────

export type SurveyQuestion = {
  id: string;
  text: string;
  /** Rótulo curto para o painel da administração. */
  short: string;
} & ({ kind: 'choice'; options: readonly string[] } | { kind: 'text' } | { kind: 'score' });

export const SURVEY_ID = 'alpha-1.0';
export const SURVEY = {
  title: 'Questionário de avaliação dos jogadores',
  intro:
    'O objetivo deste questionário é identificar os pontos positivos e as dificuldades encontradas durante os testes da Nação Digital. Pedimos que respondam com sinceridade, pois suas opiniões serão fundamentais para o desenvolvimento do jogo.',
  outro:
    'Agradecemos sua participação. Cada avaliação contribuirá diretamente para o aprimoramento da Nação Digital e a construção de uma experiência mais equilibrada e divertida para todos os cidadãos.',
  questions: [
    {
      id: 'diversao',
      short: 'Diversão',
      text: 'Você se divertiu durante o período de testes?',
      kind: 'choice',
      options: ['Sim', 'Parcialmente', 'Não'],
    },
    {
      id: 'velocidade',
      short: 'Velocidade de progressão',
      text: 'Como você avalia a velocidade de progressão no jogo?',
      kind: 'choice',
      options: ['Muito rápida', 'Rápida', 'Equilibrada', 'Lenta', 'Muito lenta'],
    },
    {
      id: 'interesse',
      short: 'O que mais interessou',
      text: 'Qual atividade ou funcionalidade mais despertou seu interesse? Por quê?',
      kind: 'text',
    },
    {
      id: 'cansativo',
      short: 'Cansativo ou confuso',
      text: 'Qual mecânica você considerou cansativa, confusa, frustrante ou desnecessária?',
      kind: 'text',
    },
    {
      id: 'continuaria',
      short: 'Continuaria jogando',
      text: 'Você continuaria jogando a Nação Digital após o período de testes?',
      kind: 'choice',
      options: ['Sim', 'Talvez', 'Não'],
    },
    {
      id: 'problemas',
      short: 'Erros e problemas',
      text: 'Você encontrou algum erro ou problema durante os testes? Se sim, descreva-o.',
      kind: 'text',
    },
    {
      id: 'melhorias',
      short: 'Sugestões',
      text: 'Quais melhorias ou alterações você gostaria de sugerir?',
      kind: 'text',
    },
    {
      id: 'nota',
      short: 'Nota geral',
      text: 'De 0 a 10, qual nota você daria à sua experiência geral na Nação Digital?',
      kind: 'score',
    },
  ] as const satisfies readonly SurveyQuestion[],
} as const;

export const SURVEY_TEXT_MAX = 1000;
export type SurveyAnswers = Record<string, string | number>;

/** Escolhas e nota são obrigatórias; os textos podem ficar em branco. */
export const surveyAnswersSchema: z.ZodType<SurveyAnswers> = z.strictObject(
  Object.fromEntries(
    SURVEY.questions.map((q) => [
      q.id,
      q.kind === 'choice'
        ? z.enum(q.options as unknown as [string, ...string[]], { error: `Responda: ${q.text}` })
        : q.kind === 'score'
          ? z.number({ error: 'Dê uma nota de 0 a 10' }).int().min(0).max(10)
          : z.string().trim().max(SURVEY_TEXT_MAX, `Até ${SURVEY_TEXT_MAX} caracteres`).default(''),
    ]),
  ),
) as never;

/**
 * Hora de convidar? `usageDays` são os dias em que a pessoa abriu o app; `lastAnswered`, quantos eram
 * quando ela respondeu pela última vez.
 */
export const surveyDue = (usageDays: number, lastAnswered: number, every: number) =>
  usageDays - lastAnswered >= Math.max(1, every);

// ───────────── checklist ─────────────

export const ALPHA_CHECKLIST = [
  { id: 'teto_recompensas', text: 'Teto diário de recompensas respeitado' },
  {
    id: 'cadeias_produtivas',
    text: 'Cadeias produtivas funcionando sem prejuízos inevitáveis provocados pela configuração',
  },
  { id: 'transacoes', text: 'Transações sem duplicação de dinheiro ou produtos' },
  { id: 'npcs', text: 'NPCs complementando o mercado sem substituir indevidamente os jogadores' },
  { id: 'xp_promocoes', text: 'XP e promoções respeitando seus requisitos' },
  { id: 'pesquisas', text: 'Pesquisas respeitando os limites de PP e tempo' },
  { id: 'aceleradores', text: 'Aceleradores limitados a cinco parcelas por projeto' },
  { id: 'recrutamento', text: 'Recrutamento integrado à mão de obra disponível' },
  { id: 'combates', text: 'Combates e tréguas virtuais funcionando corretamente' },
  { id: 'progressao', text: 'Progressão acessível ao cidadão comum' },
  { id: 'sem_penalidades', text: 'Ausência de penalidades por inatividade ou opiniões pessoais' },
  { id: 'dados_preservados', text: 'Dados e progresso preservados após desconexão' },
] as const;
/** Linha das informações gerais da avaliação (responsável, data, versão e observações). */
export const ALPHA_GENERAL = 'geral';

export const alphaCheckSchema = z.object({
  done: z.boolean().default(false),
  responsible: z.string().trim().max(80).default(''),
  checkedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
    .nullable()
    .default(null),
  version: z.string().trim().max(60).default(''),
  notes: z.string().trim().max(4000).default(''),
});
export type AlphaCheck = z.infer<typeof alphaCheckSchema>;
