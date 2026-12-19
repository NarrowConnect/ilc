import { z } from 'zod';

/** SRMC (doc 26): áreas de mérito e hierarquia nacional. PMC não é moeda, não se compra nem se converte. */
export const MERIT_AREA_LABEL = {
  social: 'Social',
  bravura: 'Bravura',
  cientifico: 'Científico e tecnológico',
  educacional: 'Educacional',
  profissional: 'Profissional',
  ambiental: 'Ambiental',
  desportivo: 'Desportivo',
} as const;
export type MeritArea = keyof typeof MERIT_AREA_LABEL;
export const MERIT_AREA_IDS = Object.keys(MERIT_AREA_LABEL) as [MeritArea, ...MeritArea[]];

export const MERIT_GRADES = [
  'Cidadão de Mérito',
  'Cidadão Distinto',
  'Cidadão Exemplar',
  'Benemérito da Nação',
  'Comendador da Democracia',
  'Grande Benemérito da Democracia',
] as const;

/** Seis limites de PMC, um por grau (I a VI), em ordem crescente. */
export const gradeThresholdsSchema = z
  .array(z.number().int().min(1))
  .length(6, 'Informe 6 limites, um por grau (I a VI)')
  .refine((a) => a.every((v, i) => i === 0 || v > a[i - 1]!), 'Os limites precisam ser crescentes');

/** Grau (1 a 6) para um saldo de PMC, ou 0 se ainda não chegou ao grau I. */
export function meritGrade(pmc: number, thresholds: number[]): number {
  let g = 0;
  thresholds.forEach((t, i) => {
    if (pmc >= t) g = i + 1;
  });
  return g;
}
export const certificateCode = (id: number) => `MC-${String(id).padStart(6, '0')}`;
