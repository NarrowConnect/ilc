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
  pao_especial: { name: 'Pão especial', unit: 'un.' },
  moveis: { name: 'Móveis', unit: 'un.' },
  maquinas: { name: 'Máquinas', unit: 'un.' },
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
  marcenaria: { name: 'Marcenaria', sector: 'Industrial', model: 'marcenaria', jobTitle: 'Marceneiro' },
  fabrica_maquinas: {
    name: 'Fábrica de máquinas',
    sector: 'Industrial',
    model: 'fabrica_maquinas',
    jobTitle: 'Montador de máquinas',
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
/** Insumo de um ciclo: escala com o nível e com a produção da equipe. Os outros bônus não gastam insumo. */
export function runInput(recipeQty: number, multiplier: number, teamPct = 0): number {
  return Math.ceil((recipeQty * multiplier * (100 + teamPct)) / 100 - 1e-9);
}
/** Demanda diária nacional de um produto: população × consumo por mil habitantes. */
export function dailyDemand(population: number, per1000: number): number {
  return Math.floor((population / 1000) * per1000);
}
/** Preços unitários do Mercado Nacional têm três casas depois do centavo; o total é que vira centavo inteiro. */
export const roundPrice = (cents: number) => Math.round(cents * 1000) / 1000;
/** Preço a que o Mercado Nacional vende: referência + margem (bps, 100 = 1%). */
export function supplyPrice(referenceCents: number, marginBps: number): number {
  return roundPrice((referenceCents * (10_000 + marginBps)) / 10_000);
}
/** Preço a que o Mercado Nacional compra: referência − margem. */
export function buybackPrice(referenceCents: number, marginBps: number): number {
  return roundPrice((referenceCents * Math.max(0, 10_000 - marginBps)) / 10_000);
}
/** Total de uma operação com o Mercado Nacional: o centavo quebrado nunca cria dinheiro para quem negocia. */
export const sellTotal = (unitCents: number, qty: number) => Math.floor(roundPrice(unitCents * qty));
export const buyTotal = (unitCents: number, qty: number) => Math.ceil(roundPrice(unitCents * qty));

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

/** Parte das vagas ocupada pela equipe ativa, de 0 a 1. É ela que define a produção e a folha. */
export function teamShare(activeStaff: number, slots: number): number {
  return slots > 0 ? Math.min(1, Math.max(0, activeStaff) / slots) : 0;
}

/**
 * Folha de um dia (doc 46, seção 3): `pct` % do lucro novo do dia para a equipe completa, na proporção
 * das vagas ocupadas, e nunca mais que os salários de referência. Sem lucro novo não há folha: o
 * salário nunca dá prejuízo à empresa.
 */
export function marginPayroll(
  newMarginCents: number,
  referenceCents: number,
  pct: number,
  share: number,
): number {
  const due = Math.floor((Math.max(0, newMarginCents) * Math.max(0, pct) * share) / 100 + 1e-9);
  return Math.max(0, Math.min(referenceCents, due));
}

/**
 * Lucro novo do último dia: quanto a margem acumulada (vendas − IC − insumos) passou do maior valor que
 * já teve. Insumo comprado num dia e vendido em outro é descontado, e a mesma margem nunca conta duas
 * vezes, nem para quem contrata depois.
 */
export function newMargin(daily: readonly number[]): number {
  let sum = 0;
  let top = 0;
  let gain = 0;
  for (const d of daily) {
    sum += d;
    gain = Math.max(0, sum - top);
    top += gain;
  }
  return gain;
}

/** Produção a mais da equipe, em %: a equipe completa rende `teamPct`, em qualquer nível. */
export function staffBonus(activeStaff: number, slots: number, teamPct: number): number {
  return Math.max(0, teamPct) * teamShare(activeStaff, slots);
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
 * Um número por categoria (faixa de preço, margem do Mercado Nacional).
 */
export const perCategoryNumbers = (max: number) =>
  z.object({
    common: z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(0).max(max),
    essential: z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(0).max(max),
    strategic: z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(0).max(max),
  });
export type PerCategory = Record<ProductCategory, number>;

/** Menor e maior preço aceitos numa ordem, em centavos inteiros dentro da faixa. */
export function priceBand(refCents: number, bandPct: number): { min: number; max: number } {
  return {
    min: Math.max(1, Math.ceil(roundPrice((refCents * (100 - bandPct)) / 100))),
    max: Math.max(1, Math.floor(roundPrice((refCents * (100 + bandPct)) / 100))),
  };
}

/**
 * Faixa de preço aceita numa ordem: ± `bandPct` da referência vigente, conforme a categoria.
 * Devolve a mensagem de erro, ou null se o preço vale.
 */
export function priceBandError(
  category: ProductCategory,
  limitCents: number,
  refCents: number,
  bandPct: number,
): string | null {
  const { min: lo, max: hi } = priceBand(refCents, bandPct);
  if (limitCents < lo || limitCents > hi)
    return `Preço fora da faixa regulada (${CATEGORY_NAMES[category].toLowerCase()}): entre ${lo} e ${hi} centavos por unidade.`;
  return null;
}

/**
 * Nova referência do dia: média ponderada das negociações válidas, limitada a ±`maxStepPct` %
 * da anterior. Com menos negociações que `minTrades`, a anterior continua valendo.
 */
export function referencePrice(
  trades: { qty: number; totalCents: number }[],
  previousCents: number,
  opts: { minTrades: number; maxStepPct: number },
): number {
  const qty = trades.reduce((a, t) => a + t.qty, 0);
  if (qty <= 0 || trades.length < opts.minTrades) return previousCents;
  const avg = trades.reduce((a, t) => a + t.totalCents, 0) / qty;
  const step = (previousCents * opts.maxStepPct) / 100;
  return Math.max(0.001, roundPrice(Math.min(previousCents + step, Math.max(previousCents - step, avg))));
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
 * Crescimento da população virtual: composto e aplicado uma vez a cada ano virtual completo
 * (`daysPerYear` dias reais; doc 40, etapa 2). Calculado desde o dia 0, sem acumular arredondamento.
 */
export function populationAt(
  baseTotal: number,
  dayIndex: number,
  growthBpsPerYear: number,
  daysPerYear: number,
): number {
  if (dayIndex <= 0 || daysPerYear <= 0) return baseTotal;
  const yearly = 1 + growthBpsPerYear / 10_000;
  return Math.floor(baseTotal * Math.pow(yearly, Math.floor(dayIndex / daysPerYear)) + 1e-9);
}

/** Mão de obra: a parte ativa da população, e quantos postos ainda cabem nela. */
export function laborPool(total: number, activeSharePct: number): number {
  return Math.floor((total * Math.min(100, Math.max(0, activeSharePct))) / 100);
}
