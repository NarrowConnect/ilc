import { z } from 'zod';
import { recipeSchema, type ActivityId, type ProductId, type Recipe } from './companies.js';

/**
 * Empresa que cresce (doc 53, etapa 5): o dono amplia a própria empresa pela cadeia, para a frente ou para
 * trás. Cada etapa produz no seu ritmo, com o mesmo depósito, caixa, nível e equipe.
 */
export const CHAINS: readonly (readonly ActivityId[])[] = [
  ['fazenda', 'moinho', 'padaria'],
  ['madeireira', 'serraria', 'marcenaria'],
  ['mineradora', 'siderurgica', 'fabrica_maquinas'],
];

/** O que cada atividade faz. A receita em `cne.activities` muda quantidade e tempo, nunca o produto. */
export const MAKES: Record<ActivityId, ProductId> = {
  fazenda: 'trigo',
  moinho: 'farinha',
  padaria: 'pao',
  madeireira: 'madeira',
  serraria: 'tabua',
  mineradora: 'minerio',
  siderurgica: 'aco',
  marcenaria: 'moveis',
  fabrica_maquinas: 'maquinas',
};

/** Segunda receita de uma etapa (doc 53, etapa 8): o dono escolhe qual ela faz. Só na última da cadeia. */
export const SPECIALS: Partial<Record<ActivityId, ProductId>> = { padaria: 'pao_especial' };
/** O que a etapa faz agora. */
export const madeBy = (s: { activity: ActivityId; special?: boolean }): ProductId =>
  (s.special && SPECIALS[s.activity]) || MAKES[s.activity];

const chainOf = (a: ActivityId) => CHAINS.find((c) => c.includes(a))!;
const beside = (a: ActivityId, step: 1 | -1): ActivityId | null => {
  const chain = chainOf(a);
  return chain[chain.indexOf(a) + step] ?? null;
};
/** Etapa que usa o que esta faz. */
export const nextStage = (a: ActivityId) => beside(a, 1);
/** Etapa que faz o insumo desta. */
export const previousStage = (a: ActivityId) => beside(a, -1);
/** Quem faz um produto. */
export const makerOf = (p: ProductId) =>
  (Object.keys(MAKES) as ActivityId[]).find((a) => MAKES[a] === p || SPECIALS[a] === p) ?? null;

/** Etapas na ordem da cadeia, do insumo ao produto final. */
export const inChainOrder = <T extends { activity: ActivityId }>(stages: readonly T[]): T[] => {
  const place = (a: ActivityId) => chainOf(a).indexOf(a);
  return [...stages].sort((a, b) => place(a.activity) - place(b.activity));
};

/** Etapas que a empresa pode construir agora: só as vizinhas das que ela já tem. */
export function growthOptions(owned: readonly ActivityId[]): ActivityId[] {
  const near = owned.flatMap((a) => [previousStage(a), nextStage(a)]);
  return [...new Set(near)].filter((a): a is ActivityId => a !== null && !owned.includes(a));
}

/** Preço e obra de cada ampliação: a primeira linha vale para a segunda etapa da empresa. */
export const expansionsSchema = z
  .array(
    z.object({
      costCents: z.number({ error: 'Preço inválido' }).int('Preço inválido').min(0, 'Sem negativos'),
      seconds: z
        .number({ error: 'Tempo inválido' })
        .int('Tempo inválido')
        .min(60, 'A obra leva ao menos 1 minuto'),
    }),
  )
  .min(1, 'Informe ao menos uma ampliação');
export type Expansion = z.infer<typeof expansionsSchema>[number];
/** Ampliação seguinte de quem já tem `stages` etapas. */
export const expansionFor = (list: readonly Expansion[], stages: number): Expansion =>
  list[Math.min(Math.max(1, stages), list.length) - 1]!;

/** Parte do que a etapa faz que fica guardada para a etapa seguinte. */
export const KEEP_OPTIONS = [100, 50, 0] as const;
export const keepSchema = z.union([z.literal(100), z.literal(50), z.literal(0)], {
  error: 'Destino inválido',
});
export type KeepPct = z.infer<typeof keepSchema>;

/** Receita coerente com a cadeia: cada atividade faz o seu produto e usa o da etapa anterior. */
export function recipesChainError(recipes: Partial<Record<string, Recipe>>): string | null {
  for (const a of Object.keys(MAKES) as ActivityId[]) {
    const r = recipes[a];
    if (!r) continue;
    if (r.output.product !== MAKES[a]) return `O produto de "${a}" precisa ser "${MAKES[a]}"`;
    const from = previousStage(a);
    const needs = from ? MAKES[from] : null;
    if ((r.input?.product ?? null) !== needs)
      return needs ? `O insumo de "${a}" precisa ser "${needs}"` : `"${a}" não usa insumo`;
  }
  return null;
}

/** Uma receita especial por etapa que tem uma. Usa o mesmo insumo da receita comum. */
export const specialRecipesSchema = z.record(z.string(), recipeSchema).superRefine((v, ctx) => {
  for (const [a, product] of Object.entries(SPECIALS) as [ActivityId, ProductId][]) {
    const r = v[a];
    const from = previousStage(a);
    if (!r) ctx.addIssue({ code: 'custom', message: `Falta a receita especial de "${a}"` });
    else if (r.output.product !== product)
      ctx.addIssue({ code: 'custom', message: `A receita especial de "${a}" precisa fazer "${product}"` });
    else if ((r.input?.product ?? null) !== (from ? MAKES[from] : null))
      ctx.addIssue({
        code: 'custom',
        message: `A receita especial de "${a}" precisa usar "${from ? MAKES[from] : 'nenhum insumo'}"`,
      });
  }
});
export type SpecialRecipes = Partial<Record<ActivityId, Recipe>>;

/** Máquinas instaladas: gastam as do depósito e encurtam os ciclos de todas as etapas por alguns dias. */
export const machineRulesSchema = z.object({
  /** Máquinas por etapa pronta, numa empresa de nível I. Sobe junto com a produção do nível. */
  qty: z.number().int().min(1).max(10_000),
  /** Quanto o ciclo encurta (%). */
  speedPct: z.number().int().min(1).max(50),
  days: z.number().int().min(1).max(60),
});
export type MachineRules = z.infer<typeof machineRulesSchema>;
export const machinesNeeded = (r: MachineRules, multiplier: number, stages: number) =>
  Math.ceil(r.qty * multiplier * Math.max(1, stages));

/** Quanto do produto de `to` sai de `qty` do produto de `from`, pela receita base. */
export function chainYield(
  recipes: Record<ActivityId, Recipe>,
  from: ActivityId,
  to: ActivityId,
  qty: number,
): number {
  let have = qty;
  for (let a: ActivityId | null = from; a && a !== to;) {
    a = nextStage(a);
    const r: Recipe | null = a ? recipes[a] : null;
    if (!r?.input) return 0;
    have = (have * r.output.qty) / r.input.qty;
  }
  return Math.floor(have + 1e-9);
}
