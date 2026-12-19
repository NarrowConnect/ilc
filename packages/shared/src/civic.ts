import { z } from 'zod';

/**
 * Justiça cívica: SARC (advertências e responsabilidade) e SRR (recursos e reabilitação). Doc 24.
 * O ILC vai de 0 a 100 e começa em 100. É um indicador administrativo, não valor pessoal.
 */
export const CIVIC_CATEGORIES = [
  { id: 1, label: 'I · Leve' },
  { id: 2, label: 'II · Moderada' },
  { id: 3, label: 'III · Grave' },
  { id: 4, label: 'IV · Muito grave' },
  { id: 5, label: 'V · Gravíssima' },
] as const;
export const categoryLabel = (c: number) => CIVIC_CATEGORIES.find((x) => x.id === c)?.label ?? String(c);

export type IlcClass = 'A' | 'B' | 'C' | 'D' | 'E';
/** Escala geral de conformidade (doc 01 §2.3). */
export function ilcClass(score: number): IlcClass {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 50) return 'C';
  if (score >= 25) return 'D';
  return 'E';
}
export const ILC_CLASS_LABEL: Record<IlcClass, string> = {
  A: 'Excelência',
  B: 'Regularidade',
  C: 'Atenção',
  D: 'Irregularidade',
  E: 'Situação crítica',
};

/** Cinco valores, um por categoria (I a V). */
export const perCategorySchema = z
  .array(z.number().int().min(0, 'Use valores a partir de 0'))
  .length(5, 'Informe 5 valores, um por categoria (I a V)');

export const CASE_STATUS = ['aberto', 'defendido', 'decidido', 'revertido', 'arquivado'] as const;
export type CaseStatus = (typeof CASE_STATUS)[number];
export const APPEAL_KINDS = ['advertencia', 'perda_pontos', 'novas_provas'] as const;
export type AppealKind = (typeof APPEAL_KINDS)[number];
export const APPEAL_OUTCOMES = ['deferido', 'parcial', 'indeferido', 'reaberto'] as const;
export type AppealOutcome = (typeof APPEAL_OUTCOMES)[number];

/** Catálogo inicial de infrações (admin edita em Justiça → Catálogo). Só condutas dentro do jogo. */
export const SEED_INFRACTIONS: {
  id: string;
  name: string;
  description: string;
  category: number;
  system: 'sarc' | 'sift';
}[] = [
  {
    id: 'norma_administrativa',
    name: 'Descumprimento de norma administrativa',
    description: 'Descumprir uma norma administrativa simples da plataforma.',
    category: 1,
    system: 'sarc',
  },
  {
    id: 'descarte_irregular',
    name: 'Descarte irregular virtual',
    description: 'Descartar de forma irregular itens ou resíduos no universo simulado.',
    category: 2,
    system: 'sarc',
  },
  {
    id: 'perturbacao_ilicita',
    name: 'Perturbação ilícita',
    description: 'Perturbar de forma ilícita outros participantes dentro da simulação.',
    category: 2,
    system: 'sarc',
  },
  {
    id: 'vandalismo',
    name: 'Vandalismo ao patrimônio virtual',
    description: 'Danificar o patrimônio virtual público ou de outros participantes.',
    category: 3,
    system: 'sarc',
  },
  {
    id: 'dano_intencional',
    name: 'Dano intencional grave',
    description: 'Dano intencional grave ou agressão representada na simulação.',
    category: 4,
    system: 'sarc',
  },
  {
    id: 'sabotagem_grave',
    name: 'Sabotagem, corrupção ou crime grave',
    description: 'Sabotagem grave, corrupção ou crimes graves no universo fictício.',
    category: 5,
    system: 'sarc',
  },
  {
    id: 'fiscal_atraso',
    name: 'Atraso administrativo ou erro formal não corrigido',
    description: 'Atraso administrativo ou erro formal fiscal que não foi corrigido no prazo.',
    category: 1,
    system: 'sift',
  },
  {
    id: 'fiscal_declaratoria',
    name: 'Descumprimento de obrigação declaratória',
    description: 'Não cumprir uma obrigação declaratória fiscal no universo simulado.',
    category: 2,
    system: 'sift',
  },
  {
    id: 'fiscal_omissao',
    name: 'Omissão relevante de informação fiscal',
    description: 'Omitir informação fiscal relevante nos registros virtuais.',
    category: 3,
    system: 'sift',
  },
  {
    id: 'fiscal_sonegacao',
    name: 'Sonegação virtual intencional comprovada',
    description: 'Sonegação de tributo virtual, de forma intencional e comprovada.',
    category: 4,
    system: 'sift',
  },
  {
    id: 'fiscal_fraude',
    name: 'Fraude organizada, corrupção ou desvio de recursos públicos virtuais',
    description: 'Fraude organizada, corrupção ou desvio de recursos públicos virtuais.',
    category: 5,
    system: 'sift',
  },
];

export const CIVIC_SYSTEMS = ['sarc', 'sift'] as const;
export type CivicSystem = (typeof CIVIC_SYSTEMS)[number];

/** Tratamento por classe do ICF (doc 01 §3.2). */
export const ICF_TREATMENT: Record<IlcClass, string> = {
  A: 'Certificado de excelência fiscal e procedimentos simplificados',
  B: 'Procedimentos regulares',
  C: 'Orientação e oportunidade de regularização',
  D: 'Auditoria direcionada a indícios concretos',
  E: 'Análise especializada e eventual responsabilização fundamentada',
};
