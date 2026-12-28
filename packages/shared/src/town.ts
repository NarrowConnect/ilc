import { z } from 'zod';
import type { ProductId } from './companies.js';

/**
 * Bairro vivo (docs 52 e 53): seis atributos, obras coletivas e fase do bairro.
 * Regras puras: a mesma conta vale na tela, no servidor e no simulador.
 */

/** O que uma obra atende. Água e esgoto são duas contas e um atributo só. */
export const TOWN_SERVICES = ['agua', 'esgoto', 'saude', 'comida', 'educacao', 'seguranca', 'lazer'] as const;
export type TownService = (typeof TOWN_SERVICES)[number];

export const TOWN_ATTRIBUTES = [
  { id: 'agua_esgoto', name: 'Água e esgoto' },
  { id: 'saude', name: 'Saúde' },
  { id: 'comida', name: 'Comida' },
  { id: 'educacao', name: 'Educação' },
  { id: 'seguranca', name: 'Segurança' },
  { id: 'felicidade', name: 'Felicidade' },
] as const;
export type TownAttributeId = (typeof TOWN_ATTRIBUTES)[number]['id'];

/** Em que atributo cada obra aparece para o jogador. */
export const SERVICE_ATTRIBUTE: Record<TownService, TownAttributeId> = {
  agua: 'agua_esgoto',
  esgoto: 'agua_esgoto',
  saude: 'saude',
  comida: 'comida',
  educacao: 'educacao',
  seguranca: 'seguranca',
  lazer: 'felicidade',
};

export interface TownWorkDef {
  id: string;
  name: string;
  /** Prédio que a obra põe no Mundo. */
  kind: string;
  /** Sem serviço: não atende habitantes, abre algo novo (`brings`). */
  service?: TownService;
  brings?: string;
  /** Pesquisa que precisa estar pronta antes de a obra entrar em votação. */
  tech?: string;
  /** Quem passa a ser atendido, para o texto "Água para mais 30 mil". */
  serves?: string;
  /** Lugar guardado no mapa (`RESERVED_SITES`). */
  site: { x: number; y: number; rot: number };
  /** Fase do bairro (1 a 4) que libera a obra. Sem ela, a primeira. */
  phase?: number;
  /** Obra que precisa estar pronta antes; o prédio novo entra no lugar do dela. */
  replaces?: string;
  /** Nível II ou III de outra obra: o mesmo prédio, maior e no mesmo lugar. */
  upgrades?: string;
  level?: 2 | 3;
  /** Tira a rua que passa por dentro do lugar guardado. */
  paves?: boolean;
}

/** Obras já programadas. As outras do plano entram nas etapas seguintes (doc 53). */
export const TOWN_WORKS = [
  {
    id: 'caixa',
    name: 'Caixa d’água',
    kind: 'caixa_dagua',
    service: 'agua',
    serves: 'Água',
    site: { x: 31, y: 12, rot: 0 },
  },
  {
    id: 'esgoto',
    name: 'Rede de esgoto',
    kind: 'rede_esgoto',
    service: 'esgoto',
    serves: 'Esgoto',
    site: { x: 41, y: 8, rot: 0 },
  },
  {
    id: 'posto',
    name: 'Posto de saúde',
    kind: 'posto_saude',
    service: 'saude',
    serves: 'Saúde',
    site: { x: 34, y: 12, rot: 0 },
  },
  {
    id: 'feira',
    name: 'Feira coberta',
    kind: 'feira',
    service: 'comida',
    serves: 'Comida',
    site: { x: 31, y: 16, rot: 0 },
  },
  {
    id: 'creche',
    name: 'Creche',
    kind: 'creche',
    service: 'educacao',
    serves: 'Educação',
    site: { x: 21, y: 2, rot: 0 },
  },
  {
    id: 'xerife',
    name: 'Posto do xerife',
    kind: 'posto_xerife',
    service: 'seguranca',
    serves: 'Segurança',
    site: { x: 21, y: 32, rot: 0 },
  },
  {
    id: 'coreto',
    name: 'Praça com coreto',
    kind: 'coreto',
    service: 'lazer',
    serves: 'Lazer',
    site: { x: 36, y: 16, rot: 0 },
  },
  {
    id: 'delegacia',
    name: 'Delegacia',
    kind: 'delegacia',
    service: 'seguranca',
    serves: 'Segurança',
    site: { x: 21, y: 32, rot: 0 },
    phase: 2,
    replaces: 'xerife',
  },
  {
    id: 'bombeiros',
    name: 'Corpo de Bombeiros',
    kind: 'bombeiros',
    service: 'seguranca',
    serves: 'Segurança',
    site: { x: 25, y: 32, rot: 0 },
    phase: 2,
  },
  {
    id: 'tratamento',
    name: 'Tratamento de água',
    kind: 'tratamento_agua',
    service: 'agua',
    serves: 'Água',
    site: { x: 45, y: 5, rot: 0 },
    phase: 2,
  },
  {
    id: 'trataesgoto',
    name: 'Tratamento de esgoto',
    kind: 'tratamento_esgoto',
    service: 'esgoto',
    serves: 'Esgoto',
    site: { x: 45, y: 7, rot: 0 },
    phase: 2,
  },
  {
    id: 'hospital',
    name: 'Hospital',
    kind: 'hospital',
    service: 'saude',
    serves: 'Saúde',
    site: { x: 31, y: 14, rot: 0 },
    phase: 2,
  },
  {
    id: 'tecnica',
    name: 'Escola técnica',
    kind: 'escola_tecnica',
    service: 'educacao',
    serves: 'Educação',
    site: { x: 26, y: 2, rot: 0 },
    phase: 2,
  },
  {
    id: 'armazem',
    name: 'Armazém de alimentos',
    kind: 'armazem',
    service: 'comida',
    serves: 'Comida',
    site: { x: 41, y: 12, rot: 0 },
    phase: 2,
  },
  {
    id: 'estacao',
    name: 'Estação de trem',
    kind: 'estacao',
    brings: 'O trem leva a sua carga ao porto sozinho',
    site: { x: 45, y: 12, rot: 0 },
    phase: 2,
    tech: 'ferrovias_modernas',
  },
  {
    id: 'porto',
    name: 'Porto',
    kind: 'porto',
    brings: 'Vende para outros países',
    site: { x: 46, y: 21, rot: 0 },
    phase: 2,
    tech: 'portos_modernos',
  },
  {
    id: 'quartel',
    name: 'Quartel',
    kind: 'quartel',
    service: 'seguranca',
    serves: 'Segurança',
    site: { x: 32, y: 32, rot: 0 },
    phase: 3,
  },
  {
    id: 'teatro',
    name: 'Teatro',
    kind: 'teatro',
    service: 'lazer',
    serves: 'Lazer',
    site: { x: 2, y: 6, rot: 0 },
    phase: 3,
  },
  {
    id: 'estadio',
    name: 'Estádio',
    kind: 'estadio',
    service: 'lazer',
    serves: 'Lazer',
    site: { x: 2, y: 2, rot: 0 },
    phase: 3,
  },
  {
    id: 'aeroporto',
    name: 'Aeroporto',
    kind: 'aeroporto',
    brings: 'Pedidos pequenos que pagam mais e saem em poucas horas',
    site: { x: 1, y: 41, rot: 0 },
    phase: 3,
    tech: 'aviacao_civil',
    paves: true,
  },
  {
    id: 'porto_2',
    name: 'Porto II',
    kind: 'porto_2',
    brings: 'Dois navios no cais ao mesmo tempo',
    site: { x: 46, y: 21, rot: 0 },
    phase: 3,
    tech: 'terminal_conteineres',
    upgrades: 'porto',
    level: 2,
  },
  {
    id: 'aeroporto_2',
    name: 'Aeroporto II',
    kind: 'aeroporto_2',
    brings: 'Dois envios de avião por dia para cada cidadão',
    site: { x: 1, y: 41, rot: 0 },
    phase: 3,
    tech: 'carga_aerea',
    upgrades: 'aeroporto',
    level: 2,
  },
  {
    id: 'porto_3',
    name: 'Porto III',
    kind: 'porto_3',
    brings: 'Três navios no cais ao mesmo tempo',
    site: { x: 46, y: 21, rot: 0 },
    phase: 3,
    tech: 'porto_automatico',
    upgrades: 'porto',
    level: 3,
  },
  {
    id: 'aeroporto_3',
    name: 'Aeroporto III',
    kind: 'aeroporto_3',
    brings: 'Mais horas para mandar cada pedido',
    site: { x: 1, y: 41, rot: 0 },
    phase: 3,
    tech: 'aeroporto_internacional',
    upgrades: 'aeroporto',
    level: 3,
  },
  {
    id: 'reciclagem',
    name: 'Central de Reciclagem',
    kind: 'central_reciclagem',
    service: 'esgoto',
    serves: 'Coleta e esgoto',
    site: { x: 32, y: 42, rot: 0 },
    phase: 2,
  },
  {
    id: 'socorro',
    name: 'Pronto-socorro',
    kind: 'pronto_socorro',
    service: 'saude',
    serves: 'Saúde',
    site: { x: 35, y: 14, rot: 0 },
    phase: 2,
  },
  {
    id: 'terminal',
    name: 'Terminal de Ônibus',
    kind: 'terminal_onibus',
    service: 'lazer',
    serves: 'Transporte e lazer',
    site: { x: 13, y: 6, rot: 0 },
    phase: 2,
  },
  {
    id: 'ponto_taxi',
    name: 'Ponto de Táxi',
    kind: 'ponto_taxi',
    service: 'lazer',
    serves: 'Transporte e lazer',
    site: { x: 18, y: 7, rot: 0 },
    phase: 1,
  },
] as const satisfies readonly TownWorkDef[];
export type TownWorkId = (typeof TOWN_WORKS)[number]['id'];
export const TOWN_WORK_IDS = TOWN_WORKS.map((w) => w.id) as [TownWorkId, ...TownWorkId[]];
export const townWork = (id: string): TownWorkDef | undefined => TOWN_WORKS.find((w) => w.id === id);
/** Obra que precisa estar pronta antes desta. */
export const workBefore = (w: TownWorkDef): string | undefined =>
  w.upgrades ? (w.level === 3 ? `${w.upgrades}_2` : w.upgrades) : w.replaces;
/** Nível de um prédio pelas obras prontas: 0 antes da primeira, depois I, II e III. */
export const workLevel = (base: string, done: ReadonlySet<string>): number =>
  done.has(base)
    ? 1 + TOWN_WORKS.filter((w) => 'upgrades' in w && w.upgrades === base && done.has(w.id)).length
    : 0;
/** Obra que conta para a fase do bairro: os níveis II e III melhoram um prédio que já contou. */
export const countsForPhase = (id: string) => !townWork(id)?.upgrades;

/** Material que as obras usam, na ordem da tela. */
export const TOWN_MATERIALS = ['tabua', 'aco'] as const satisfies readonly ProductId[];
export type TownMaterial = (typeof TOWN_MATERIALS)[number];

const count = z.number().int().min(0).max(10_000_000);

/** Um item por obra. `open`: liberada pelo dono para entrar em votação. */
export const townWorkSpecSchema = z.object({
  open: z.boolean(),
  tabua: count,
  aco: count,
  days: z.number().int().min(1).max(60),
  people: count,
});
export type TownWorkSpec = z.infer<typeof townWorkSpecSchema>;
export const townWorksSchema = z
  .record(z.string(), townWorkSpecSchema)
  .refine((v) => Object.keys(v).every((id) => townWork(id)), 'Obra desconhecida na lista');

export const DEFAULT_TOWN_WORKS: Record<TownWorkId, TownWorkSpec> = {
  caixa: { open: true, tabua: 600, aco: 300, days: 3, people: 30_000 },
  esgoto: { open: true, tabua: 300, aco: 500, days: 3, people: 30_000 },
  posto: { open: true, tabua: 700, aco: 250, days: 3, people: 30_000 },
  feira: { open: true, tabua: 800, aco: 100, days: 3, people: 30_000 },
  creche: { open: true, tabua: 700, aco: 200, days: 3, people: 30_000 },
  xerife: { open: true, tabua: 400, aco: 150, days: 2, people: 30_000 },
  coreto: { open: true, tabua: 500, aco: 100, days: 2, people: 30_000 },
  delegacia: { open: true, tabua: 900, aco: 600, days: 4, people: 25_000 },
  bombeiros: { open: true, tabua: 900, aco: 700, days: 4, people: 25_000 },
  tratamento: { open: true, tabua: 900, aco: 700, days: 6, people: 50_000 },
  trataesgoto: { open: true, tabua: 900, aco: 800, days: 5, people: 50_000 },
  hospital: { open: true, tabua: 1200, aco: 900, days: 7, people: 50_000 },
  tecnica: { open: true, tabua: 1200, aco: 600, days: 5, people: 50_000 },
  armazem: { open: true, tabua: 1500, aco: 500, days: 5, people: 50_000 },
  estacao: { open: true, tabua: 1500, aco: 1800, days: 8, people: 0 },
  porto: { open: true, tabua: 2000, aco: 2000, days: 10, people: 0 },
  quartel: { open: true, tabua: 1500, aco: 1200, days: 5, people: 10_000 },
  teatro: { open: true, tabua: 900, aco: 400, days: 5, people: 30_000 },
  estadio: { open: true, tabua: 1500, aco: 1500, days: 8, people: 50_000 },
  aeroporto: { open: true, tabua: 2500, aco: 3000, days: 14, people: 0 },
  porto_2: { open: true, tabua: 2000, aco: 2000, days: 10, people: 0 },
  aeroporto_2: { open: true, tabua: 2500, aco: 3000, days: 14, people: 0 },
  porto_3: { open: true, tabua: 2000, aco: 2000, days: 10, people: 0 },
  aeroporto_3: { open: true, tabua: 2500, aco: 3000, days: 14, people: 0 },
  reciclagem: { open: true, tabua: 900, aco: 700, days: 4, people: 25_000 },
  socorro: { open: true, tabua: 900, aco: 600, days: 4, people: 25_000 },
  terminal: { open: true, tabua: 900, aco: 900, days: 5, people: 25_000 },
  ponto_taxi: { open: true, tabua: 400, aco: 200, days: 2, people: 15_000 },
};

const points = z.number().int().min(0).max(100);
export const townRulesSchema = z
  .object({
    /** Habitantes já atendidos em cada conta quando o bairro abre. */
    startServed: count,
    /** Atributo neste valor ou acima soma produção; abaixo de `low`, tira. */
    high: points,
    low: points,
    highPct: points,
    lowPct: points,
    /** Limites da soma dos seis. */
    maxBonusPct: points,
    maxPenaltyPct: points,
    /** Quantos quizzes terminados no dia valem 1 ponto de Educação, e o teto do dia. */
    quizzesPerPoint: z.number().int().min(1).max(10_000),
    maxDayPoints: points,
    /** Pontos acima de `low` em que o jogador já é avisado. */
    warnMargin: points,
    /** Os números de `town.works` valem para esta quantidade de jogadores ativos na semana. */
    baseActives: z.number().int().min(1).max(100_000),
    minScale: z.number().min(0.05).max(1),
    maxScale: z.number().min(1).max(100),
    /** Dias de trabalho pedidos por dia de prazo da obra, com `baseActives` jogadores. */
    workPerDay: z.number().int().min(1).max(1000),
    /** XP de carreira de quem ajudou, uma vez por obra, e a partir de quantas unidades de material conta. */
    helpXp: z.number().int().min(0).max(1000),
    minHelpQty: z.number().int().min(1).max(10_000),
    /** Obras prontas para virar Bairro, Cidade e Metrópole. */
    phases: z.tuple([z.number().int().min(1), z.number().int().min(1), z.number().int().min(1)]),
  })
  .refine((v) => v.low < v.high, 'A faixa baixa precisa terminar antes da alta')
  .refine((v) => v.phases[0] < v.phases[1] && v.phases[1] < v.phases[2], 'As fases precisam crescer');
export type TownRules = z.infer<typeof townRulesSchema>;

export const DEFAULT_TOWN_RULES: TownRules = {
  startServed: 50_000,
  high: 70,
  low: 40,
  highPct: 2,
  lowPct: 3,
  maxBonusPct: 12,
  maxPenaltyPct: 18,
  quizzesPerPoint: 10,
  maxDayPoints: 10,
  warnMargin: 3,
  baseActives: 20,
  minScale: 0.25,
  maxScale: 10,
  workPerDay: 10,
  helpXp: 50,
  minHelpQty: 20,
  phases: [7, 16, 20],
};

export type TownBand = 'alta' | 'normal' | 'baixa';
export interface TownAttribute {
  id: TownAttributeId;
  name: string;
  /** De 0 a 100, inteiro: a faixa vale pelo número que aparece na tela. */
  value: number;
  band: TownBand;
  /** Quanto este atributo soma ou tira da produção das empresas (%). */
  pct: number;
  /** Ainda normal, mas a poucos pontos de cair. */
  nearLow: boolean;
}

export interface TownInput {
  population: number;
  /** Habitantes a mais atendidos pelas obras prontas, por conta. */
  served: Partial<Record<TownService, number>>;
  /** Pontos da pesquisa (saúde) e do dia. */
  points?: Partial<Record<TownService, number>>;
}

/** Pontos de Educação que os quizzes de hoje já valem. */
export const quizPoints = (quizzes: number, r: TownRules) =>
  Math.min(r.maxDayPoints, Math.floor(quizzes / r.quizzesPerPoint));

/** Os seis atributos de um momento. Mais gente sem obra nova faz o número cair. */
export function townAttributes(input: TownInput, r: TownRules): TownAttribute[] {
  const pop = Math.max(1, input.population);
  const of = (s: TownService) =>
    Math.min(100, ((r.startServed + (input.served[s] ?? 0)) / pop) * 100 + (input.points?.[s] ?? 0));
  const basic = {
    agua_esgoto: (of('agua') + of('esgoto')) / 2,
    saude: of('saude'),
    comida: of('comida'),
    educacao: of('educacao'),
    seguranca: of('seguranca'),
  };
  const mean = Object.values(basic).reduce((a, b) => a + b, 0) / 5;
  const values: Record<TownAttributeId, number> = { ...basic, felicidade: (mean + of('lazer')) / 2 };
  return TOWN_ATTRIBUTES.map(({ id, name }) => {
    const value = Math.round(values[id]);
    const band: TownBand = value >= r.high ? 'alta' : value < r.low ? 'baixa' : 'normal';
    return {
      id,
      name,
      value,
      band,
      pct: band === 'alta' ? r.highPct : band === 'baixa' ? -r.lowPct : 0,
      nearLow: band === 'normal' && value < r.low + r.warnMargin,
    };
  });
}

/** O número geral da cidade: a média dos seis índices. */
export const townIndex = (attributes: readonly Pick<TownAttribute, 'value'>[]): number =>
  Math.round(attributes.reduce((a, x) => a + x.value, 0) / Math.max(1, attributes.length));

export interface TownSource {
  /** Obra que soma; as outras partes usam `base`, `outros` e `extra`. */
  id: string;
  name: string;
  points: number;
}
/** Nome do que soma além das obras, em cada conta. */
const EXTRA: Partial<Record<TownService, string>> = {
  esgoto: 'Chamados de hoje',
  lazer: 'Chamados de hoje',
  saude: 'Pesquisas e chamados de hoje',
  educacao: 'Quizzes de hoje',
  seguranca: 'Chamados de hoje',
};
/**
 * De onde vem cada índice, com a mesma conta de `townAttributes`. As partes somam exatamente o número da tela,
 * e o que passa de 100 numa conta não aparece, porque não está somando.
 */
export function townSources(
  input: { population: number; works: { work: string; people: number }[]; points?: TownInput['points'] },
  r: TownRules,
): Record<TownAttributeId, TownSource[]> {
  const pop = Math.max(1, input.population);
  const parts = (s: TownService, weight: number): TownSource[] => {
    const list = [
      { id: 'base', name: 'O que já existia', raw: (r.startServed / pop) * 100 },
      ...input.works.flatMap((w) => {
        const def = townWork(w.work);
        return def?.service === s ? [{ id: def.id, name: def.name, raw: (w.people / pop) * 100 }] : [];
      }),
      { id: 'extra', name: EXTRA[s] ?? 'Outros', raw: input.points?.[s] ?? 0 },
    ];
    let sum = 0;
    return list.map(({ id, name, raw }) => {
      const before = Math.min(100, sum);
      sum += raw;
      return { id, name, points: (Math.min(100, sum) - before) * weight };
    });
  };
  const basic = {
    agua_esgoto: [...parts('agua', 0.5), ...parts('esgoto', 0.5)],
    saude: parts('saude', 1),
    comida: parts('comida', 1),
    educacao: parts('educacao', 1),
    seguranca: parts('seguranca', 1),
  };
  const mean = Object.values(basic).reduce((a, l) => a + l.reduce((b, x) => b + x.points, 0), 0) / 5;
  const all: Record<TownAttributeId, TownSource[]> = {
    ...basic,
    felicidade: [{ id: 'outros', name: 'Os outros cinco índices', points: mean / 2 }, ...parts('lazer', 0.5)],
  };
  /** Junta as partes repetidas (água e esgoto têm duas bases) e arredonda pelo acumulado, para a soma fechar. */
  const tidy = (list: TownSource[]) => {
    const merged = new Map<string, TownSource>();
    for (const s of list) {
      const had = merged.get(s.id);
      if (had) had.points += s.points;
      else merged.set(s.id, { ...s });
    }
    let sum = 0;
    return [...merged.values()].map((s) => {
      const before = Math.round(sum);
      sum += s.points;
      return { ...s, points: Math.round(sum) - before };
    });
  };
  return Object.fromEntries(TOWN_ATTRIBUTES.map(({ id }) => [id, tidy(all[id])])) as Record<
    TownAttributeId,
    TownSource[]
  >;
}

/** Soma dos seis na produção de todas as empresas, dentro dos limites. */
export function townBonusPct(attributes: readonly TownAttribute[], r: TownRules): number {
  const sum = attributes.reduce((a, x) => a + x.pct, 0);
  return Math.max(-r.maxPenaltyPct, Math.min(r.maxBonusPct, sum));
}

export const TOWN_PHASES = ['Vila', 'Bairro', 'Cidade', 'Metrópole'] as const;
export interface TownPhase {
  level: number;
  name: (typeof TOWN_PHASES)[number];
  /** Próxima fase e quantas obras prontas ela pede; null na última. */
  next: { name: string; works: number } | null;
}
/** A fase sai das obras prontas. Obra pronta não se desfaz, então a fase nunca volta. */
export function townPhase(done: number, r: TownRules): TownPhase {
  const i = r.phases.filter((n) => done >= n).length;
  return {
    level: i + 1,
    name: TOWN_PHASES[i]!,
    next: i < 3 ? { name: TOWN_PHASES[i + 1]!, works: r.phases[i]! } : null,
  };
}

export interface TownNeeds {
  tabua: number;
  aco: number;
  /** Dias de trabalho somados de todos. */
  work: number;
}
/** O que uma obra pede para o tamanho do bairro agora. Fica fixo quando ela abre. */
export function townNeeds(spec: TownWorkSpec, actives: number, r: TownRules): TownNeeds {
  const k = Math.max(r.minScale, Math.min(r.maxScale, actives / r.baseActives));
  const mat = (n: number) => (n ? Math.max(10, Math.round((n * k) / 10) * 10) : 0);
  return {
    tabua: mat(spec.tabua),
    aco: mat(spec.aco),
    work: Math.max(1, Math.round(spec.days * r.workPerDay * k)),
  };
}

/** Quanto do que a obra pede já chegou, de 0 a 1: cada pedido pesa igual. */
export function townProgress(done: TownNeeds, needs: TownNeeds): number {
  const parts = (['tabua', 'aco', 'work'] as const).filter((k) => needs[k] > 0);
  return parts.length ? parts.reduce((a, k) => a + Math.min(1, done[k] / needs[k]), 0) / parts.length : 1;
}
/** Desenho do canteiro: 1 fundação, 2 estrutura, 3 acabamento. */
export const townSiteStage = (progress: number): 1 | 2 | 3 => (progress < 0.34 ? 1 : progress < 0.8 ? 2 : 3);
