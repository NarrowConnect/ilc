import { z } from 'zod';

/**
 * Orçamento público (SNOP) — doc 16, F5-10. Cada ministério tem uma conta institucional;
 * a arrecadação do Tesouro é distribuída por dotação percentual (`budget.allocation_bps`).
 */
export const MINISTRIES = [
  { id: 'defesa', name: 'Defesa' },
  { id: 'renda', name: 'Renda cidadã' },
  { id: 'salarios', name: 'Salários públicos' },
  { id: 'infraestrutura', name: 'Infraestrutura' },
  { id: 'desenvolvimento', name: 'Desenvolvimento econômico' },
  { id: 'ciencia', name: 'Ciência e tecnologia' },
  { id: 'esportes_cultura', name: 'Esportes e cultura' },
  { id: 'saude', name: 'Saúde' },
  { id: 'educacao', name: 'Educação' },
  { id: 'reserva', name: 'Reserva' },
] as const;
export type MinistryId = (typeof MINISTRIES)[number]['id'];
export const MINISTRY_IDS = MINISTRIES.map((m) => m.id) as [MinistryId, ...MinistryId[]];
export const ministryName = (id: string) => MINISTRIES.find((m) => m.id === id)?.name ?? id;

/** Dotação padrão (ilustrativa): soma 10.000 bps. Inclui saúde e educação, que faltavam no exemplo do doc 01. */
export const DEFAULT_ALLOCATION_BPS: Record<MinistryId, number> = {
  defesa: 1500,
  renda: 1500,
  salarios: 1500,
  infraestrutura: 1200,
  desenvolvimento: 800,
  ciencia: 500,
  esportes_cultura: 300,
  saude: 1000,
  educacao: 1000,
  reserva: 700,
};

export const allocationSchema = z
  .record(z.string(), z.number().int().min(0).max(10_000))
  .superRefine((v, ctx) => {
    for (const id of MINISTRY_IDS)
      if (typeof v[id] !== 'number')
        ctx.addIssue({ code: 'custom', message: `Falta a dotação de ${ministryName(id)}` });
    for (const k of Object.keys(v))
      if (!MINISTRY_IDS.includes(k as MinistryId))
        ctx.addIssue({ code: 'custom', message: `Ministério desconhecido: ${k}` });
    const sum = Object.values(v).reduce((s, n) => s + n, 0);
    if (sum !== 10_000)
      ctx.addIssue({ code: 'custom', message: `As dotações somam ${sum / 100}% e precisam somar 100%` });
  });

/**
 * Reparte `totalCents` pelas dotações. Cada ministério leva o piso da sua parte; as sobras de
 * centavos vão para a reserva, para que a soma feche exatamente no total.
 */
export function splitAllocation(totalCents: number, bps: Record<string, number>): Record<MinistryId, number> {
  const out = {} as Record<MinistryId, number>;
  let used = 0;
  for (const id of MINISTRY_IDS) {
    out[id] = Math.floor((totalCents * (bps[id] ?? 0)) / 10_000);
    used += out[id];
  }
  out.reserva += totalCents - used;
  return out;
}
