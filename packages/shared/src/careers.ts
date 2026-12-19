import { z } from 'zod';
import type { AcceleratorKind } from './accelerators.js';

/**
 * Carreiras e XP (Fase 4c, doc 21). XP mede evolução profissional: não é moeda, não se compra
 * e não se converte em Đ. Os números (XP por patente, vagas, tempo, notas, tetos) ficam em
 * `settings`; aqui só a estrutura (quais carreiras e como as patentes se chamam).
 */
export interface CareerDef {
  id: string;
  name: string;
  description: string;
  /** Acelerador que o Quiz Profissional paga (doc 12). Sem área definida: universal. */
  accelerator: AcceleratorKind;
  /** Nome de cada patente, da mais baixa à mais alta (mesmo tamanho de `careers.rank_xp`). */
  ranks: [string, string, string, string, string];
}

export const CAREERS: CareerDef[] = [
  {
    id: 'cientista',
    name: 'Cientista',
    description: 'Pesquisa, tecnologia e ciência. Quiz Profissional acelera a pesquisa.',
    accelerator: 'pesquisa',
    ranks: [
      'Assistente de pesquisa',
      'Pesquisador',
      'Pesquisador sênior',
      'Coordenador',
      'Diretor científico',
    ],
  },
  {
    id: 'engenheiro',
    name: 'Engenheiro',
    description: 'Obras, infraestrutura e cidades. Quiz Profissional acelera a construção.',
    accelerator: 'construcao',
    ranks: [
      'Auxiliar técnico',
      'Engenheiro júnior',
      'Engenheiro pleno',
      'Engenheiro sênior',
      'Engenheiro-chefe',
    ],
  },
  {
    id: 'industrial',
    name: 'Industrial',
    description: 'Fábricas, cadeias produtivas e logística. Quiz Profissional acelera a produção.',
    accelerator: 'producao',
    ranks: ['Operador', 'Técnico', 'Supervisor', 'Gerente industrial', 'Diretor industrial'],
  },
  {
    id: 'economista',
    name: 'Economista',
    description: 'Moeda, preços, orçamento e estabilidade. Quiz Profissional paga acelerador universal.',
    accelerator: 'universal',
    ranks: ['Analista', 'Economista', 'Economista sênior', 'Coordenador econômico', 'Diretor econômico'],
  },
  {
    id: 'jurista',
    name: 'Jurista',
    description: 'Constituição, leis e justiça cívica. Quiz Profissional paga acelerador universal.',
    accelerator: 'universal',
    ranks: ['Assistente jurídico', 'Advogado', 'Procurador', 'Juiz', 'Desembargador'],
  },
];
export const CAREER_IDS = CAREERS.map((c) => c.id) as [string, ...string[]];
export const careerById = (id: string) => CAREERS.find((c) => c.id === id) ?? null;

/** Códigos das atividades de cada carreira no motor de atividades. */
export const CAREER_ACTIVITY = {
  quiz: (career: string) => `carreira.quiz.${career}`,
  admissao: (career: string) => `carreira.admissao.${career}`,
  promocao: (career: string) => `carreira.promocao.${career}`,
};

export const XP_SOURCES = ['quiz', 'trabalho', 'biblioteca'] as const;
export type XpSource = (typeof XP_SOURCES)[number];
export const XP_SOURCE_LABEL: Record<XpSource, string> = {
  quiz: 'Quiz Profissional',
  trabalho: 'Trabalho',
  biblioteca: 'Biblioteca',
};

/** Patente atual (índice) para um XP, dadas as faixas mínimas. */
export function rankForXp(xp: number, rankXp: number[]): number {
  let r = 0;
  rankXp.forEach((min, i) => {
    if (xp >= min) r = i;
  });
  return r;
}

/** Regras das patentes (iguais para todas as carreiras), editáveis na Configuração. 0 vaga = ilimitado. */
export const rankRulesSchema = z
  .object({
    xp: z.array(z.number().int().min(0)).length(5),
    minDays: z.array(z.number().int().min(0)).length(5),
    vacancies: z.array(z.number().int().min(0)).length(5),
  })
  .refine((r) => r.xp[0] === 0, 'A primeira patente começa com 0 XP')
  .refine((r) => r.xp.every((v, i) => i === 0 || v > r.xp[i - 1]!), 'O XP precisa crescer a cada patente');
export type RankRules = z.infer<typeof rankRulesSchema>;
