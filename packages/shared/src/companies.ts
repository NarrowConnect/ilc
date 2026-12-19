import { z } from 'zod';

/**
 * Empresas (CNE), Fase 5 — doc 14. Primeira entrega: só a cadeia agrícola (decisão de 18/12/2026).
 * Produtos e atividades são estrutura (código); quantidades, durações, preços e custos ficam em
 * `settings` (`cne.*`, `market.*`) e o admin ajusta na Configuração.
 */
export const PRODUCTS = {
  trigo: { name: 'Trigo', unit: 'kg' },
  farinha: { name: 'Farinha', unit: 'kg' },
  pao: { name: 'Pão', unit: 'un.' },
  madeira: { name: 'Madeira', unit: 'kg' },
  tabua: { name: 'Tábua', unit: 'un.' },
  minerio: { name: 'Minério de ferro', unit: 'kg' },
  aco: { name: 'Aço', unit: 'kg' },
} as const;
export type ProductId = keyof typeof PRODUCTS;
export const PRODUCT_IDS = Object.keys(PRODUCTS) as ProductId[];

export const COMPANY_ACTIVITIES = {
  fazenda: { name: 'Fazenda', sector: 'Agropecuário', model: 'fazenda', jobTitle: 'Trabalhador agrícola' },
  moinho: { name: 'Moinho', sector: 'Industrial', model: 'moinho', jobTitle: 'Operador industrial' },
  padaria: { name: 'Padaria', sector: 'Comercial', model: 'padaria', jobTitle: 'Operador de padaria' },
  madeireira: { name: 'Madeireira', sector: 'Extrativista', model: 'madeireira', jobTitle: 'Lenhador' },
  serraria: { name: 'Serraria', sector: 'Industrial', model: 'serraria', jobTitle: 'Operador de serraria' },
  mineradora: { name: 'Mineradora', sector: 'Extrativista', model: 'mineradora', jobTitle: 'Mineiro' },
  siderurgica: {
    name: 'Siderúrgica',
    sector: 'Industrial',
    model: 'siderurgica',
    jobTitle: 'Operador siderúrgico',
  },
} as const;
export type ActivityId = keyof typeof COMPANY_ACTIVITIES;
export const ACTIVITY_IDS = Object.keys(COMPANY_ACTIVITIES) as ActivityId[];

const product = z.enum(PRODUCT_IDS as [ProductId, ...ProductId[]], { error: 'Produto inválido' });
const qty = z
  .number({ error: 'Quantidade inválida' })
  .int('Use números inteiros')
  .min(1, 'A quantidade mínima é 1');

/** Receita de cada atividade: insumo (ou nenhum), produto, quantidade e duração de um ciclo. */
export const recipeSchema = z.object({
  input: z.object({ product, qty }).nullable(),
  output: z.object({ product, qty }),
  seconds: z
    .number({ error: 'Duração inválida' })
    .int('Duração inválida')
    .min(60, 'A duração mínima é 1 minuto'),
});
export type Recipe = z.infer<typeof recipeSchema>;
export const recipesSchema = z
  .record(z.string(), recipeSchema)
  .refine((r) => ACTIVITY_IDS.every((a) => a in r), 'Falta a receita de alguma atividade');

/** Níveis I–V (doc 01, 12.3): custo para chegar ao nível e multiplicador da produção. */
export const companyLevelSchema = z.object({
  level: z.number().int().min(1),
  name: z.string().trim().min(2, 'O nome precisa de 2 letras ou mais'),
  costCents: z
    .number({ error: 'Custo inválido' })
    .int('Custo inválido')
    .min(0, 'O custo não pode ser negativo'),
  multiplier: z.number({ error: 'Multiplicador inválido' }).min(1, 'O multiplicador mínimo é 1'),
});
export type CompanyLevel = z.infer<typeof companyLevelSchema>;
export const companyLevelsSchema = z
  .array(companyLevelSchema)
  .min(1)
  .refine((l) => l.every((x, i) => x.level === i + 1), 'Os níveis precisam ser 1, 2, 3… em ordem');

/** Valor por produto (preço em centavos ou quantidade), usado por preços, demanda e oferta. */
export const perProductSchema = z
  .record(
    z.string(),
    z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(0, 'Sem negativos'),
  )
  .refine((r) => PRODUCT_IDS.every((p) => p in r), 'Falta algum produto');
export type PerProduct = Record<ProductId, number>;

/** Quantidade de um ciclo: receita × multiplicador do nível × (1 + bônus%). Sempre arredonda para baixo. */
export function runOutput(recipeQty: number, multiplier: number, bonusPct: number): number {
  // + 1e-9: evita que 80 × 1,2 vire 95,999… e perca uma unidade.
  return Math.floor((recipeQty * multiplier * (100 + bonusPct)) / 100 + 1e-9);
}
/** Insumo de um ciclo escala com o nível (sem o bônus de atividade). */
export function runInput(recipeQty: number, multiplier: number): number {
  return Math.ceil(recipeQty * multiplier);
}
/** Demanda diária nacional de um produto: população × consumo por mil habitantes. */
export function dailyDemand(population: number, per1000: number): number {
  return Math.floor((population / 1000) * per1000);
}
/** Preço de compra no Mercado Nacional: referência + margem (bps, 100 = 1%). */
export function supplyPrice(referenceCents: number, marginBps: number): number {
  return Math.ceil((referenceCents * (10_000 + marginBps)) / 10_000);
}

/** Imposto sobre um valor, em pontos-base (500 = 5%). Arredonda para baixo, a favor do contribuinte. */
export function taxOn(amountCents: number, bps: number): number {
  if (amountCents <= 0 || bps <= 0) return 0;
  return Math.floor((amountCents * bps) / 10_000);
}

/** Números de um dia da empresa, base do demonstrativo e do ILE. */
export interface DayFigures {
  /** Vendas brutas. */
  revenueCents: number;
  /** IC retido nas vendas. */
  salesTaxCents: number;
  /** Insumos comprados. */
  inputsCents: number;
  /** Salários pagos aos funcionários (doc 16, F5-1). */
  salariesCents: number;
}

/** Resultado do dia antes do ILE: vendas − IC − insumos − salários. Investimento (nível) não entra. */
export function dayResult(f: DayFigures): number {
  return f.revenueCents - f.salesTaxCents - f.inputsCents - f.salariesCents;
}

/** Vagas por nível da empresa (índice 0 = nível I). */
export const staffByLevelSchema = z
  .array(z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(0, 'Sem negativos'))
  .min(1, 'Informe ao menos um nível');

/** Salário diário de um funcionário por atividade, em centavos. */
export const wagesSchema = z
  .record(
    z.string(),
    z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(0, 'Sem negativos'),
  )
  .refine((r) => ACTIVITY_IDS.every((a) => a in r), 'Falta o salário de alguma atividade');

/** Vagas do nível (o último valor vale para níveis além da lista). */
export function maxStaff(byLevel: number[], level: number): number {
  return byLevel[Math.min(level, byLevel.length) - 1] ?? 0;
}

/** Bônus de produção dos funcionários ativos (soma simples, em %). */
export function staffBonus(activeStaff: number, bonusPctEach: number): number {
  return Math.max(0, activeStaff) * Math.max(0, bonusPctEach);
}

/** ILE devido no dia: só há imposto quando há lucro. */
export function dayIle(f: DayFigures, ileBps: number): number {
  return taxOn(Math.max(0, dayResult(f)), ileBps);
}

export const companyNameSchema = z
  .string()
  .trim()
  .min(3, 'O nome precisa de 3 letras ou mais')
  .max(40, 'Nome longo demais');

/** Categoria do produto no Mercado entre jogadores (doc 01 §15): decide a regulação do preço. */
export const PRODUCT_CATEGORIES = ['strategic', 'essential', 'common'] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export const CATEGORY_NAMES: Record<ProductCategory, string> = {
  strategic: 'Estratégico',
  essential: 'Essencial',
  common: 'Comum',
};
export const categoriesSchema = z
  .record(z.string(), z.enum(PRODUCT_CATEGORIES, { error: 'Categoria inválida' }))
  .refine((r) => PRODUCT_IDS.every((p) => p in r), 'Falta a categoria de algum produto');

/**
 * Faixa de preço aceita numa ordem: estratégico e essencial só aceitam ± `bandPct` da referência;
 * comum é livre. Devolve a mensagem de erro, ou null se o preço vale.
 */
export function priceBandError(
  category: ProductCategory,
  limitCents: number,
  refCents: number,
  bandPct: number,
): string | null {
  if (category === 'common') return null;
  const lo = Math.ceil((refCents * (100 - bandPct)) / 100);
  const hi = Math.floor((refCents * (100 + bandPct)) / 100);
  if (limitCents < lo || limitCents > hi)
    return `Preço fora da faixa regulada (${CATEGORY_NAMES[category].toLowerCase()}): entre ${lo} e ${hi} centavos por unidade.`;
  return null;
}

/** Preço de referência: média ponderada pelo volume das últimas negociações; sem negócio, a semente. */
export function referencePrice(trades: { qty: number; totalCents: number }[], seedCents: number): number {
  const qty = trades.reduce((a, t) => a + t.qty, 0);
  if (qty <= 0) return seedCents;
  return Math.max(1, Math.round(trades.reduce((a, t) => a + t.totalCents, 0) / qty));
}

/**
 * Oferta diária do Mercado Nacional, que recua quando os jogadores produzem (doc 16, F5-5):
 * `base − produção × decay/1000`, nunca abaixo de `floorPct` % da base.
 */
export function npcSupply(
  baseSupply: number,
  playerProduction: number,
  decayPer1000: number,
  floorPct: number,
): number {
  const decay = Math.floor((Math.max(0, playerProduction) * Math.max(0, decayPer1000)) / 1000);
  const floor = Math.floor((baseSupply * Math.min(100, Math.max(0, floorPct))) / 100);
  return Math.max(floor, baseSupply - decay);
}

/**
 * Crescimento da população virtual (doc 16, F5-6): composto por dia de jogo. `daysPerYear` dias
 * reais valem um ano simulado. Calculado desde o dia 0 (sem acumular arredondamento).
 */
export function populationAt(
  baseTotal: number,
  dayIndex: number,
  growthBpsPerYear: number,
  daysPerYear: number,
): number {
  if (dayIndex <= 0 || daysPerYear <= 0) return baseTotal;
  const yearly = 1 + growthBpsPerYear / 10_000;
  return Math.floor(baseTotal * Math.pow(yearly, dayIndex / daysPerYear) + 1e-9);
}

/** Mão de obra: a parte ativa da população, e quantos postos ainda cabem nela. */
export function laborPool(total: number, activeSharePct: number): number {
  return Math.floor((total * Math.min(100, Math.max(0, activeSharePct))) / 100);
}
