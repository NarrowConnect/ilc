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
  {
    id: 'militar',
    name: 'Militar',
    description:
      'Defesa da nação no Conflito. A patente abre serviços, visão do mapa e o comando de divisões. O Quiz Profissional paga acelerador universal, que nunca acelera combates.',
    accelerator: 'universal',
    ranks: ['Soldado', 'Cabo', 'Sargento', 'Capitão', 'General'],
  },
];
export const CAREER_IDS = CAREERS.map((c) => c.id) as [string, ...string[]];
export const careerById = (id: string) => CAREERS.find((c) => c.id === id) ?? null;

/**
 * Carreiras encerradas (doc 57, etapa 2): os jogos delas ficaram abertos a todos. Quem serviu guarda o
 * título e leva o XP para uma carreira civil. Ninguém entra mais nelas.
 */
export const ENDED_CAREERS = [
  {
    id: 'policia',
    name: 'Polícia',
    ranks: ['Xerife', 'Policial', 'Investigador', 'Inspetor', 'Delegado'],
  },
  {
    id: 'bombeiro',
    name: 'Bombeiros',
    ranks: ['Brigadista', 'Bombeiro', 'Socorrista', 'Chefe de equipe', 'Comandante'],
  },
] as const satisfies readonly Pick<CareerDef, 'id' | 'name' | 'ranks'>[];
export const ENDED_CAREER_IDS: readonly string[] = ENDED_CAREERS.map((c) => c.id);
/** Nome de qualquer carreira, também das encerradas, para o que ficou no histórico. */
export const careerName = (id: string): string =>
  (careerById(id) ?? ENDED_CAREERS.find((c) => c.id === id))?.name ?? id;
/** A carreira Militar tem XP próprio, do Conflito: não recebe o de outra. */
export const canReceiveXp = (id: string) => id !== 'militar' && !!careerById(id);

/** Códigos das atividades de cada carreira no motor de atividades. */
export const CAREER_ACTIVITY = {
  quiz: (career: string) => `carreira.quiz.${career}`,
  admissao: (career: string) => `carreira.admissao.${career}`,
  promocao: (career: string) => `carreira.promocao.${career}`,
};

export const XP_SOURCES = ['quiz', 'trabalho', 'biblioteca', 'projeto', 'militar', 'troca'] as const;
export type XpSource = (typeof XP_SOURCES)[number];
export const XP_SOURCE_LABEL: Record<XpSource, string> = {
  quiz: 'Quiz Profissional',
  trabalho: 'Trabalho',
  biblioteca: 'Biblioteca',
  projeto: 'Projetos nacionais',
  militar: 'Serviço militar',
  troca: 'Carreira anterior',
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
    /** Missões concluídas na patente atual exigidas para chegar a cada patente. */
    missions: z.array(z.number().int().min(0)).length(5).default([0, 2, 4, 8, 12]),
  })
  .refine((r) => r.xp[0] === 0, 'A primeira patente começa com 0 XP')
  .refine((r) => r.xp.every((v, i) => i === 0 || v > r.xp[i - 1]!), 'O XP precisa crescer a cada patente');
export type RankRules = z.infer<typeof rankRulesSchema>;

/** Salário diário por carreira e patente, em centavos. Carreira fora da tabela não recebe. */
export const salariesSchema = z
  .record(z.string(), z.array(z.number().int().min(0).max(5_000_00)).length(5))
  // Tabela gravada antes do fim de uma carreira continua valendo para as outras.
  .transform((t) => Object.fromEntries(Object.entries(t).filter(([id]) => !ENDED_CAREER_IDS.includes(id))))
  .refine((t) => Object.keys(t).every((id) => CAREERS.some((c) => c.id === id)), 'Carreira desconhecida')
  .refine(
    (t) => Object.values(t).every((v) => v.every((x, i) => i === 0 || x >= v[i - 1]!)),
    'O salário não pode cair ao subir de patente',
  );
export type Salaries = z.infer<typeof salariesSchema>;
export const salaryFor = (table: Salaries, career: string, rank: number): number =>
  table[career]?.[rank] ?? 0;

// ───────────── Biblioteca (XP por conteúdo, uma vez só) ─────────────

export const LIBRARY_KINDS = {
  leitura: 'Leitura curta',
  artigo: 'Artigo',
  exercicio: 'Exercício',
  material: 'Material completo',
  modulo: 'Módulo',
} as const;
export type LibraryKind = keyof typeof LIBRARY_KINDS;
export const LIBRARY_KIND_IDS = Object.keys(LIBRARY_KINDS) as [LibraryKind, ...LibraryKind[]];

// ───────────── Missões profissionais (diárias) ─────────────

/** O que o servidor confere no banco para dar a missão como cumprida no dia. */
export type MissionMetric =
  'career_quiz' | 'builds_done' | 'runs_done' | 'market_trades' | 'military_services' | { activity: string };

export interface MissionDef {
  id: string;
  career: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  /** Tela em que a missão se cumpre. Sem rota: o Quiz Profissional, na própria tela de Carreiras. */
  route?: string;
  /** A atividade já paga Đ por conta própria: a missão rende só XP, sem pagar duas vezes. */
  paidElsewhere?: boolean;
}

export const MISSIONS: MissionDef[] = [
  ...CAREERS.map((c): MissionDef => ({
    id: `${c.id}.quiz`,
    career: c.id,
    title: 'Estudar com o Quiz Profissional',
    description: 'Conclua uma partida recompensada do Quiz Profissional da sua carreira hoje.',
    metric: 'career_quiz',
    target: 1,
  })),
  {
    id: 'cientista.analise',
    career: 'cientista',
    title: 'Analisar dados de pesquisa',
    description: 'Conclua uma Análise de Dados paga hoje, em Governo, na aba Ciência.',
    route: '/governo#ciencia',
    paidElsewhere: true,
    metric: { activity: 'pesquisa.analise' },
    target: 1,
  },
  {
    id: 'engenheiro.obra',
    career: 'engenheiro',
    title: 'Concluir uma obra',
    description: 'Termine uma obra no seu terreno hoje.',
    route: '/mundo#terreno',
    metric: 'builds_done',
    target: 1,
  },
  {
    id: 'industrial.ciclo',
    career: 'industrial',
    title: 'Concluir um ciclo de produção',
    description: 'Termine um ciclo de produção em uma das suas empresas hoje.',
    route: '/mundo#empresa',
    metric: 'runs_done',
    target: 1,
  },
  {
    id: 'economista.mercado',
    career: 'economista',
    title: 'Negociar no mercado',
    description: 'Compre ou venda hoje com uma das suas empresas, no Mercado Nacional ou com outro jogador.',
    route: '/mundo#empresa',
    metric: 'market_trades',
    target: 1,
  },
  {
    id: 'jurista.constituicao',
    career: 'jurista',
    title: 'Revisar a Constituição',
    description: 'Jogue o Quiz Constitucional na Escola hoje.',
    route: '/jogos',
    metric: { activity: 'minigame.quiz' },
    target: 1,
  },
  {
    id: 'militar.servico',
    career: 'militar',
    title: 'Cumprir um serviço militar',
    description: 'Conclua com sucesso um serviço no Conflito hoje.',
    route: '/conflito#servicos',
    metric: 'military_services',
    target: 1,
  },
];

/** Tempo mínimo de leitura de um conteúdo: palavras ÷ ritmo × fator do tipo, com um piso. */
export function readingSeconds(
  text: string,
  wordsPerMinute: number,
  factorPct: number,
  floorSeconds: number,
) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return Math.max(
    floorSeconds,
    Math.ceil((words / Math.max(1, wordsPerMinute)) * 60 * (Math.max(0, factorPct) / 100)),
  );
}

/**
 * Tempo que falta para a promoção: dias e horas; no último dia, horas e minutos.
 * Arredonda o minuto para cima: só mostra "agora" quando o servidor já aceita.
 */
export function rankTimeLeft(ms: number): string {
  if (ms <= 0) return 'agora';
  const min = Math.ceil(ms / 60_000);
  const h = Math.floor(min / 60);
  if (h < 24) return h ? (min % 60 ? `${h} h ${min % 60} min` : `${h} h`) : `${min} min`;
  const d = Math.floor(h / 24);
  const days = `${d} dia${d === 1 ? '' : 's'}`;
  return h % 24 ? `${days} e ${h % 24} h` : days;
}
