import { z } from 'zod';
import type { ProductId } from './companies.js';

/**
 * Porto, trem e aeroporto (doc 53, etapas 6 e 7): navios e aviões que compram dos jogadores, trem que
 * leva a carga e enfeites de fora. Regras puras: a mesma conta vale na tela, no servidor e no simulador.
 */

/** Países de fora, todos inventados. `of`: como o nome entra depois de "navio". `hull`: cor do casco do navio. */
export const COUNTRIES = [
  { id: 'valdoria', name: 'Valdória', of: 'de Valdória', hull: '#1f3a68' },
  { id: 'nordalia', name: 'Nordália', of: 'da Nordália', hull: '#8a3530' },
  { id: 'meridia', name: 'Ilhas Merídia', of: 'das Ilhas Merídia', hull: '#1f7a6b' },
  { id: 'costa_rubra', name: 'Costa Rubra', of: 'da Costa Rubra', hull: '#6b3f8a' },
] as const;
export type CountryId = (typeof COUNTRIES)[number]['id'];
export const countryById = (id: string) => COUNTRIES.find((c) => c.id === id);

export const shipRulesSchema = z
  .object({
    /** Quanto o país de fora paga acima do que o Mercado Nacional paga (%). */
    premiumPct: z.number().int().min(0).max(100),
    /** Valor de uma carga inteira, e o mínimo que sobra no limite do dia para um navio encostar (%). */
    loadCents: z.number().int().min(10_00).max(1_000_000_00),
    minLoadPct: z.number().int().min(1).max(100),
    minDays: z.number().int().min(1).max(14),
    maxDays: z.number().int().min(1).max(14),
    /** Parte da carga que cada pessoa pode embarcar (%). */
    sharePct: z.number().int().min(1).max(100),
  })
  .refine((v) => v.minDays <= v.maxDays, 'O prazo menor não pode passar do maior');
export type ShipRules = z.infer<typeof shipRulesSchema>;
export const DEFAULT_SHIP_RULES: ShipRules = {
  premiumPct: 25,
  loadCents: 1600_00,
  minLoadPct: 50,
  minDays: 1,
  maxDays: 3,
  sharePct: 25,
};

/** Navios no cais ao mesmo tempo: um por nível do porto. */
export const shipBerths = (portLevel: number) => Math.max(0, Math.min(3, portLevel));

const hours = z.number().int().min(1).max(48);
export const flightRulesSchema = z
  .object({
    /** Quanto o avião paga acima do que o Mercado Nacional paga (%). */
    premiumPct: z.number().int().min(0).max(100),
    /** Valor de um pedido, do menor ao maior. */
    minCents: z.number().int().min(5_00).max(1_000_000_00),
    maxCents: z.number().int().min(5_00).max(1_000_000_00),
    /** Prazo de cada pedido, e o prazo com o Aeroporto III. */
    minHours: hours,
    maxHours: hours,
    longMinHours: hours,
    longMaxHours: hours,
    /** Pedidos abertos ao mesmo tempo e minutos entre um e outro. */
    open: z.number().int().min(1).max(6),
    gapMinutes: z.number().int().min(5).max(720),
    /** Pedidos novos só chegam entre estas horas do dia. */
    fromHour: z.number().int().min(0).max(23),
    toHour: z.number().int().min(1).max(24),
    /** Envios de cada pessoa por dia, e com o Aeroporto II. */
    perDay: z.number().int().min(1).max(10),
    perDayCargo: z.number().int().min(1).max(10),
    /** Parte do limite do dia que os aviões podem usar; o resto fica para os navios (%). */
    dayPct: z.number().int().min(1).max(100),
  })
  .refine((v) => v.minCents <= v.maxCents, 'O pedido menor não pode passar do maior')
  .refine(
    (v) => v.minHours <= v.maxHours && v.longMinHours <= v.longMaxHours,
    'O prazo menor não pode passar do maior',
  )
  .refine((v) => v.fromHour < v.toHour, 'A hora de abrir precisa vir antes da de fechar');
export type FlightRules = z.infer<typeof flightRulesSchema>;
export const DEFAULT_FLIGHT_RULES: FlightRules = {
  premiumPct: 40,
  minCents: 60_00,
  maxCents: 160_00,
  minHours: 3,
  maxHours: 6,
  longMinHours: 6,
  longMaxHours: 12,
  open: 3,
  gapMinutes: 90,
  fromHour: 7,
  toHour: 21,
  perDay: 1,
  perDayCargo: 2,
  dayPct: 30,
};
/** Envios de avião por pessoa no dia, pelo nível do aeroporto. */
export const flightsPerDay = (level: number, r: FlightRules) => (level >= 2 ? r.perDayCargo : r.perDay);

export const trainRulesSchema = z.object({
  /** Horas do dia em que o trem sai. */
  hours: z
    .array(z.number().int().min(0).max(23))
    .min(1)
    .max(6)
    .refine((v) => v.every((h, i) => i === 0 || h > v[i - 1]!), 'As horas precisam estar em ordem'),
  /** Unidades de uma empresa em cada viagem. */
  maxQty: z.number().int().min(1).max(100_000),
});
export type TrainRules = z.infer<typeof trainRulesSchema>;
export const DEFAULT_TRAIN_RULES: TrainRules = { hours: [8, 14, 20], maxQty: 200 };

/** O que o jogador pede para o trem nunca levar. */
export const TRAIN_KEEP_OPTIONS = [0, 100, 300] as const;

/** Enfeites de fora. Cada um é comprado uma vez e enfeita um terreno. */
export const IMPORTS = [
  {
    id: 'cerejeira',
    name: 'Cerejeira',
    country: 'meridia',
    about: 'Uma árvore cor-de-rosa que nunca perde as flores.',
  },
  {
    id: 'gnomo',
    name: 'Gnomo de jardim',
    country: 'nordalia',
    about: 'Toma conta do terreno, faça sol ou chuva.',
  },
  { id: 'lanterna', name: 'Lanterna de pedra', country: 'meridia', about: 'Uma luz calma para a noite.' },
  {
    id: 'catavento',
    name: 'Cata-vento gigante',
    country: 'costa_rubra',
    about: 'Gira sem parar com a brisa do porto.',
  },
  { id: 'fonte', name: 'Fonte de mármore', country: 'valdoria', about: 'Água correndo na frente de casa.' },
  { id: 'totem', name: 'Totem colorido', country: 'costa_rubra', about: 'Três bichos, um em cima do outro.' },
  {
    id: 'relogio',
    name: 'Relógio de rua',
    country: 'valdoria',
    about: 'Igual aos da avenida principal de Valdória.',
  },
  {
    id: 'estatua',
    name: 'Estátua dourada',
    country: 'nordalia',
    about: 'Para quem quer ser visto do outro lado do bairro.',
  },
] as const satisfies readonly { id: string; name: string; country: CountryId; about: string }[];
export type ImportId = (typeof IMPORTS)[number]['id'];
export const IMPORT_IDS = IMPORTS.map((i) => i.id) as [ImportId, ...ImportId[]];
export const importById = (id: string) => IMPORTS.find((i) => i.id === id);

const price = z.number().int().min(1_00).max(1_000_000_00);
export const importPricesSchema = z.object(
  Object.fromEntries(IMPORT_IDS.map((i) => [i, price])) as Record<ImportId, typeof price>,
);
export const DEFAULT_IMPORT_PRICES: Record<ImportId, number> = {
  gnomo: 150_00,
  cerejeira: 250_00,
  lanterna: 300_00,
  catavento: 450_00,
  totem: 600_00,
  fonte: 900_00,
  relogio: 1200_00,
  estatua: 2500_00,
};

/** Preço por unidade no porto, em milésimos de centavo, a partir do que o Mercado Nacional paga. */
export const shipUnitMilli = (marketUnitCents: number, r: { premiumPct: number }) =>
  Math.round(marketUnitCents * 10 * (100 + r.premiumPct));

/** Tamanho da carga que cabe no valor, em número redondo que se divide pelas partes. */
export function shipQty(cents: number, unitMilli: number): number {
  const raw = Math.floor((cents * 1000) / unitMilli);
  const step = raw >= 400 ? 100 : raw >= 80 ? 20 : 4;
  return Math.floor(raw / step) * step;
}

/** O máximo que uma pessoa embarca num navio. */
export const shipShare = (qty: number, r: ShipRules) => Math.max(1, Math.floor((qty * r.sharePct) / 100));

/** Número espalhado e repetível a partir da ordem do navio: a fila anunciada não muda sozinha. */
const scatter = (n: number) => {
  let h = Math.imul(n + 0x9e37, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/** País, produto e prazo do navio de número `seq`. Não repete o produto do anterior, se houver outro. */
export function nextShip(seq: number, products: readonly ProductId[], last: ProductId | null, r: ShipRules) {
  const pool = products.length > 1 ? products.filter((p) => p !== last) : products;
  return {
    country: COUNTRIES[scatter(seq * 3) % COUNTRIES.length]!.id as CountryId,
    product: pool[scatter(seq * 3 + 1) % pool.length]!,
    days: r.minDays + (scatter(seq * 3 + 2) % (r.maxDays - r.minDays + 1)),
  };
}

/** País, produto, valor e prazo em horas do pedido de número `seq`. */
export function nextFlight(
  seq: number,
  products: readonly ProductId[],
  last: ProductId | null,
  level: number,
  r: FlightRules,
) {
  const pool = products.length > 1 ? products.filter((p) => p !== last) : products;
  // Outra sequência: o avião não repete o país e o produto do navio de mesmo número.
  const n = 100_000 + seq * 4;
  const [min, max] = level >= 3 ? [r.longMinHours, r.longMaxHours] : [r.minHours, r.maxHours];
  return {
    country: COUNTRIES[scatter(n) % COUNTRIES.length]!.id as CountryId,
    product: pool[scatter(n + 1) % pool.length]!,
    hours: min + (scatter(n + 2) % (max - min + 1)),
    cents: r.minCents + (scatter(n + 3) % (r.maxCents - r.minCents + 1)),
  };
}

/** Quanto o trem leva: nunca o que está guardado para a próxima etapa nem o mínimo pedido pelo dono. */
export const trainQty = (i: { stock: number; reserved: number; keep: number; left: number; max: number }) =>
  Math.max(0, Math.min(i.stock - i.reserved - i.keep, i.left, i.max));

/** Hora do trem que já saiu hoje, dada a hora do relógio; null antes do primeiro. */
export const lastTrain = (hour: number, r: TrainRules): number | null =>
  r.hours.filter((h) => h <= hour).at(-1) ?? null;
/** Próxima saída. `tomorrow` quando todas de hoje já foram. */
export function nextTrain(hour: number, r: TrainRules): { hour: number; tomorrow: boolean } {
  const h = r.hours.find((x) => x > hour);
  return h === undefined ? { hour: r.hours[0]!, tomorrow: true } : { hour: h, tomorrow: false };
}

export const TRAIN_RESULTS = ['levou', 'sem_navio', 'sem_estoque', 'cheio'] as const;
export type TrainResult = (typeof TRAIN_RESULTS)[number];
