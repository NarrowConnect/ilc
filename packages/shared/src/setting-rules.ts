import { pushRulesSchema } from './push.js';
import { squadRulesSchema } from './squads.js';
import {
  categoriesSchema,
  perCategoryNumbers,
  companyLevelsSchema,
  perProductSchema,
  recipesSchema,
  staffByLevelSchema,
  wagesSchema,
} from './companies.js';
import { allocationSchema, releaseRulesSchema, splitSchema } from './budget.js';
import { trainingCostsSchema } from './staff.js';
import { expansionsSchema, machineRulesSchema, recipesChainError, specialRecipesSchema } from './stages.js';
import { rankRulesSchema, salariesSchema } from './careers.js';
import { perCategorySchema } from './civic.js';
import { copaPrizesSchema } from './copa.js';
import { gradeThresholdsSchema } from './merit.js';
import { furnitureCostsSchema } from './furniture.js';
import { orderDaysSchema } from './trade.js';
import { inflationBandsSchema } from './snee.js';
import { divisionSpecsSchema, servicesSchema, warRulesSchema } from './war/rules.js';
import { planRulesSchema } from './plan.js';
import { careerSkillRulesSchema } from './career-skills.js';
import { progressRulesSchema } from './war/skills.js';
import { buildLevelsSchema } from './construction.js';
import { incidentRulesSchema } from './incidents.js';
import { importPricesSchema, flightRulesSchema, shipRulesSchema, trainRulesSchema } from './port.js';
import { townRulesSchema, townWorksSchema } from './town.js';
import { DEFAULT_SETTINGS, type SettingDef } from './settings.js';

/**
 * Validação dos valores editados na tela de Configuração (admin). A mesma regra roda no
 * cliente (aviso imediato) e no servidor (que decide). Devolve a mensagem de erro ou null.
 */
const bySchema =
  (schema: { safeParse: (v: unknown) => { success: boolean; error?: { issues: { message: string }[] } } }) =>
  (v: unknown) => {
    const r = schema.safeParse(v);
    return r.success ? null : (r.error?.issues[0]?.message ?? 'Valor inválido');
  };
const blockedWords = (v: unknown) =>
  Array.isArray(v) && v.every((x) => typeof x === 'string' && x.trim().length >= 2 && x.length <= 40)
    ? v.length > 200
      ? 'No máximo 200 termos'
      : null
    : 'Use termos de 2 a 40 caracteres';
const isDay = (v: unknown): string | null =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
    ? null
    : 'Use uma data no formato AAAA-MM-DD';

const STRUCTURED: Record<string, (v: unknown) => string | null> = {
  'feed.blocked_words': blockedWords,
  'budget.allocation_bps': bySchema(allocationSchema),
  'careers.ranks': bySchema(rankRulesSchema),
  'careers.salaries': bySchema(salariesSchema),
  'civic.points_by_category': bySchema(perCategorySchema),
  'civic.warning_valid_days': bySchema(perCategorySchema),
  'civic.pnr_days': bySchema(perCategorySchema),
  'copa.prizes': bySchema(copaPrizesSchema),
  'war.rules': bySchema(warRulesSchema),
  'war.divisions': bySchema(divisionSpecsSchema),
  'war.services': bySchema(servicesSchema),
  'careers.skills': bySchema(careerSkillRulesSchema),
  'plan.rules': bySchema(planRulesSchema),
  'squads.rules': bySchema(squadRulesSchema),
  'push.rules': bySchema(pushRulesSchema),
  'war.progress': bySchema(progressRulesSchema),
  'war.bot_aggression': (v) =>
    typeof v === 'number' && v >= 0 && v <= 10 ? null : 'Use um número de 0 a 10',
  'merit.grade_thresholds': bySchema(gradeThresholdsSchema),
  'snee.basket': bySchema(perProductSchema),
  'econ.inflation_bands_bps': bySchema(inflationBandsSchema),
  'cnp.build_levels': bySchema(buildLevelsSchema),
  'cne.levels': bySchema(companyLevelsSchema),
  'cne.activities': (v) =>
    bySchema(recipesSchema)(v) ?? recipesChainError(v as Parameters<typeof recipesChainError>[0]),
  'cne.expansions': bySchema(expansionsSchema),
  'cne.special_recipes': bySchema(specialRecipesSchema),
  'cne.machines': bySchema(machineRulesSchema),
  'cnp.furniture': bySchema(furnitureCostsSchema),
  'cne.expansions_open': (v) => (v === 0 || v === 1 ? null : 'Use 1 para ligar ou 0 para desligar'),
  'cne.max_staff_by_level': bySchema(staffByLevelSchema),
  'jobs.reference_wages': bySchema(wagesSchema),
  'market.product_categories': bySchema(categoriesSchema),
  'market.order_valid_days': bySchema(orderDaysSchema),
  'market.price_bands_pct': bySchema(perCategoryNumbers(100)),
  'market.npc_margins_bps': bySchema(perCategoryNumbers(10_000)),
  'bcd.initial_split_bps': bySchema(splitSchema),
  'bcd.release_rules': bySchema(releaseRulesSchema),
  'cne.staff_training_costs': bySchema(trainingCostsSchema),
  'market.prices_since': (v) =>
    typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v))
      ? null
      : 'Use data e hora no formato AAAA-MM-DDTHH:MM:SSZ',
  'tax.period_anchor': isDay,
  'survey.start_day': isDay,
  'town.attributes': bySchema(townRulesSchema),
  'town.works': bySchema(townWorksSchema),
  'town.incidents': bySchema(incidentRulesSchema),
  'town.incidents_open': (v) => (v === 0 || v === 1 ? null : 'Use 1 para ligar ou 0 para desligar'),
  'town.plane_minutes': (v) =>
    v === 0 || (Number.isInteger(v) && (v as number) >= 2 && (v as number) <= 60)
      ? null
      : 'Use de 2 a 60 minutos, ou 0 para desligar',
  'trade.open': (v) => (v === 0 || v === 1 ? null : 'Use 1 para ligar ou 0 para desligar'),
  'trade.ship': bySchema(shipRulesSchema),
  'trade.flight': bySchema(flightRulesSchema),
  'trade.train': bySchema(trainRulesSchema),
  'trade.imports': bySchema(importPricesSchema),
  'feed.auto_posts': (v) => (v === 0 || v === 1 ? null : 'Use 1 para ligar ou 0 para desligar'),
  'town.open': (v) => (v === 0 || v === 1 ? null : 'Use 1 para ligar ou 0 para desligar'),
  'survey.enabled': (v) => (v === 0 || v === 1 ? null : 'Use 1 para ligar ou 0 para desligar'),
  'market.reference_prices': bySchema(perProductSchema),
  'market.npc_demand_per_1000': bySchema(perProductSchema),
  'market.npc_supply_per_day': bySchema(perProductSchema),
  'market.citizen_daily_quota': bySchema(perProductSchema),
};

/** Mínimos que, se violados, quebram uma regra do jogo (ex.: dividir por zero). */
const MIN: Record<string, number> = {
  'accelerators.parcel_divisor': 1,
  'bankruptcy.grace_days': 1,
  'pop.days_per_year': 1,
  'market.ref_window_trades': 1,
  'tax.period_days': 1,
  'survey.every_days': 1,
  'town.vote_days': 1,
  'market.max_open_orders': 1,
  'bankruptcy.recovery_days': 1,
  'accelerators.max_parcels_per_project': 0,
  'auth.min_age': 18,
  'auth.otp_ttl_seconds': 60,
  'auth.otp_max_attempts': 1,
  'auth.otp_max_sends_per_hour': 1,
};

const defs = new Map(DEFAULT_SETTINGS.map((d) => [d.key, d]));

export function settingDef(key: string): SettingDef | undefined {
  return defs.get(key);
}

export function validateSettingValue(key: string, value: unknown, current: unknown): string | null {
  if (value === null || value === undefined) return 'Informe o valor';
  if (Array.isArray(current) !== Array.isArray(value) || typeof current !== typeof value)
    return 'O valor precisa ser do mesmo tipo do atual';
  const structured = STRUCTURED[key];
  if (structured) return structured(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'Número inválido';
    if (value < (MIN[key] ?? 0)) return `O mínimo é ${MIN[key] ?? 0}`;
    if (Number.isInteger(current) && !Number.isInteger(value)) return 'Use um número inteiro';
    if (key === 'cne.skill_speed_pct' && value > 30) return 'O máximo é 30%';
    if (key === 'payroll.margin_pct' && value > 100) return 'O máximo é 100%';
    if (key === 'pop.active_share_pct' && value > 100) return 'O máximo é 100%';
    if (key === 'market.npc_supply_floor_pct' && value > 100) return 'O máximo é 100%';
    if (key === 'market.ref_max_step_pct' && value > 100) return 'O máximo é 100%';
    if (key === 'bankruptcy.liquidation_discount_pct' && value > 100) return 'O máximo é 100%';
    if (key.startsWith('tax.') && key.endsWith('_bps') && value > 10_000) return 'O máximo é 100%';
  }
  if (typeof value === 'string' && !value.trim()) return 'O texto não pode ficar vazio';
  return null;
}
