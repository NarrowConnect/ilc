import { z } from 'zod';

/**
 * Construção no terreno (CNP), Fase 5. Cada nível é uma obra com custo em Đ (pago ao
 * Tesouro) e duração real. Os níveis ficam em `settings` (`cnp.build_levels`).
 */
export const buildLevelSchema = z.object({
  level: z.number().int().min(1),
  name: z.string().min(2).max(60),
  costCents: z.number().int().min(0),
  seconds: z.number().int().min(60),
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
