import { z } from 'zod';
import { PRODUCT_IDS } from './companies.js';

/**
 * Construção no terreno (CNP), Fase 5. Cada nível é uma obra com custo em Đ (pago ao
 * Tesouro) e duração real. Os níveis ficam em `settings` (`cnp.build_levels`).
 */
/** Materiais de uma obra: produto → quantidade, tirados do estoque das empresas do dono (F5-8). */
export const materialsSchema = z
  .record(
    z.string(),
    z.number({ error: 'Quantidade inválida' }).int('Use números inteiros').min(1, 'A quantidade mínima é 1'),
  )
  .refine((m) => Object.keys(m).every((k) => (PRODUCT_IDS as string[]).includes(k)), 'Produto desconhecido');

export const buildLevelSchema = z.object({
  level: z.number().int().min(1),
  name: z.string().trim().min(2, 'O nome precisa de 2 letras ou mais').max(60, 'Nome longo demais'),
  costCents: z
    .number({ error: 'Custo inválido' })
    .int('Custo inválido')
    .min(0, 'O custo não pode ser negativo'),
  seconds: z
    .number({ error: 'Duração inválida' })
    .int('Duração inválida')
    .min(60, 'A duração mínima é 1 minuto'),
  /** Vazio = só Đ (retrocompatível com níveis antigos). */
  materials: materialsSchema.default({}),
});
export type BuildLevel = z.infer<typeof buildLevelSchema>;

export const buildLevelsSchema = z
  .array(buildLevelSchema)
  .min(1)
  .refine((l) => l.every((x, i) => x.level === i + 1), 'Os níveis precisam ser 1, 2, 3… em ordem');

/** Texto curto de duração: "6 h", "1 d 2 h", "45 min". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return h ? `${d} d ${h} h` : `${d} d`;
  if (h) return m ? `${h} h ${m} min` : `${h} h`;
  if (m) return `${m} min`;
  return `${s} s`;
}
