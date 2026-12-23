import { z } from 'zod';

/**
 * Aparência do soldado (doc 39, seção 4): vale nos Infiltrados e no Conflito. É só aparência: não muda visão,
 * passo, prêmio nem combate, e nada aqui se compra. Parte é livre; o resto se ganha usando o aplicativo todo.
 */
export interface SpyStats {
  /** Partidas que valeram, vitórias, e vitórias como infiltrado. */
  matches: number;
  wins: number;
  spyWins: number;
  /** Carreiras em que a pessoa está. */
  careers: number;
  /** Serviços militares cumpridos, dias com o plano completo, quizzes com 60% ou mais, obras concluídas. */
  services: number;
  planDays: number;
  quizzes: number;
  builds: number;
}
export interface LookItem<T extends string = string> {
  id: T;
  name: string;
  need: { of: keyof SpyStats; n: number; text: string } | null;
}
const ASK: Record<keyof SpyStats, (n: number) => string> = {
  matches: (n) => `Termine ${n} partidas dos Infiltrados`,
  wins: (n) => `Vença ${n} partidas dos Infiltrados`,
  spyWins: (n) => `Vença ${n} vezes como infiltrado`,
  careers: () => 'Entre numa carreira',
  services: (n) => `Cumpra ${n} serviços militares`,
  planDays: (n) => `Complete o plano do dia ${n} vezes`,
  quizzes: (n) => `Passe em ${n} quizzes`,
  builds: (n) => (n === 1 ? 'Conclua uma obra' : `Conclua ${n} obras`),
};
const free = <T extends string>(id: T, name: string): LookItem<T> => ({ id, name, need: null });
const won = <T extends string>(id: T, name: string, of: keyof SpyStats, n: number): LookItem<T> => ({
  id,
  name,
  need: { of, n, text: ASK[of](n) },
});

export const SPY_UNIFORMS = [
  free('recruta', 'Recruta'),
  won('veterano', 'Veterano', 'matches', 5),
  won('comandante', 'Comandante', 'matches', 25),
];
/** Cor da armadura. A boina e as faixas seguem sempre a cor do número, para ninguém ser confundido. */
export const SPY_PAINTS = [
  free('padrao', 'Cor do número'),
  free('areia', 'Areia'),
  free('floresta', 'Floresta'),
  free('gelo', 'Gelo'),
  free('grafite', 'Grafite'),
  free('terra', 'Terra'),
  won('cobre', 'Cobre', 'services', 5),
  won('esmeralda', 'Esmeralda', 'quizzes', 10),
  won('noite', 'Noite', 'spyWins', 1),
  won('rubi', 'Rubi', 'matches', 15),
  won('prata', 'Prata', 'planDays', 7),
  won('ouro', 'Ouro', 'planDays', 30),
];
export const SPY_HEADS = [
  free('nenhum', 'Nada'),
  free('bone', 'Boné'),
  free('gorro', 'Gorro'),
  free('capacete', 'Capacete de obra'),
  won('capelo', 'Capelo', 'careers', 1),
  won('cartola', 'Cartola', 'builds', 3),
  won('chapeu', 'Chapéu', 'spyWins', 3),
  won('quepe', 'Quepe', 'services', 10),
  won('fones', 'Fones', 'matches', 20),
  won('louros', 'Louros', 'wins', 30),
];
export const SPY_FACES = [
  free('nenhum', 'Nada'),
  free('oculos', 'Óculos'),
  free('bigode', 'Bigode'),
  free('lenco', 'Lenço'),
  won('festa', 'Óculos de festa', 'spyWins', 2),
  won('monoculo', 'Monóculo', 'quizzes', 5),
  won('visor', 'Visor de vigia', 'services', 3),
];
export const SPY_BACKS = [
  free('nenhum', 'Nada'),
  free('mochila', 'Mochila'),
  free('mapas', 'Tubo de mapas'),
  won('radio', 'Rádio', 'services', 7),
  won('capa', 'Capa', 'matches', 10),
  won('bandeira', 'Bandeira', 'wins', 10),
  won('asas', 'Asas', 'planDays', 14),
  won('jato', 'Mochila a jato', 'wins', 50),
];
export const SPY_BUDDIES = [
  free('nenhum', 'Ninguém'),
  free('passarinho', 'Passarinho'),
  free('cachorro', 'Cachorro'),
  won('capivara', 'Capivara', 'builds', 1),
  won('gato', 'Gato', 'planDays', 3),
  won('coruja', 'Coruja', 'quizzes', 20),
  won('raposa', 'Raposa', 'spyWins', 10),
  won('drone', 'Drone', 'services', 15),
];
export type SpyUniform = (typeof SPY_UNIFORMS)[number]['id'];
export type SpyPaint = (typeof SPY_PAINTS)[number]['id'];

/** As partes da aparência, na ordem das abas da tela. */
export const LOOK_PARTS = {
  uniform: { name: 'Uniforme', items: SPY_UNIFORMS },
  paint: { name: 'Pintura', items: SPY_PAINTS },
  head: { name: 'Cabeça', items: SPY_HEADS },
  face: { name: 'Rosto', items: SPY_FACES },
  back: { name: 'Costas', items: SPY_BACKS },
  buddy: { name: 'Companhia', items: SPY_BUDDIES },
} as const;
export type LookPart = keyof typeof LOOK_PARTS;
export const LOOK_PART_IDS = Object.keys(LOOK_PARTS) as LookPart[];
export type SpyLook = { [K in LookPart]: (typeof LOOK_PARTS)[K]['items'][number]['id'] };

export const SPY_LOOK: SpyLook = {
  uniform: 'recruta',
  paint: 'padrao',
  head: 'nenhum',
  face: 'nenhum',
  back: 'nenhum',
  buddy: 'nenhum',
};
const ids = <T extends string>(l: readonly { id: T }[]) => l.map((x) => x.id) as [T, ...T[]];
export const spyLookSchema = z.object({
  uniform: z.enum(ids(SPY_UNIFORMS)),
  paint: z.enum(ids(SPY_PAINTS)),
  head: z.enum(ids(SPY_HEADS)),
  face: z.enum(ids(SPY_FACES)),
  back: z.enum(ids(SPY_BACKS)),
  buddy: z.enum(ids(SPY_BUDDIES)),
  /** Número e cor que a pessoa prefere, se estiverem livres na sala. */
  seat: z.number().int().min(1).max(10).nullable(),
});
export type SpyLookChoice = z.infer<typeof spyLookSchema>;

/**
 * Completa uma aparência guardada ou recebida de outra versão: o que falta ou não existe vira o padrão.
 * Antes havia um acessório só (`accessory`), que hoje é item da cabeça ou das costas.
 */
export function wholeLook(raw: unknown): SpyLook {
  const r = (raw ?? {}) as Record<string, unknown>;
  const pick = (k: LookPart) => {
    const items: readonly LookItem[] = LOOK_PARTS[k].items;
    const wanted = r[k] ?? r.accessory;
    return items.find((i) => i.id === wanted)?.id ?? SPY_LOOK[k];
  };
  return Object.fromEntries(LOOK_PART_IDS.map((k) => [k, pick(k)])) as SpyLook;
}

export const lookItem = (part: LookPart, id: string) =>
  (LOOK_PARTS[part].items as readonly LookItem[]).find((i) => i.id === id)!;
export const lookOpen = (item: Pick<LookItem, 'need'>, s: SpyStats) =>
  !item.need || s[item.need.of] >= item.need.n;
/** O que falta para usar uma escolha, ou nulo quando está liberada. */
export function lookProblem(l: SpyLook, s: SpyStats): string | null {
  const locked = LOOK_PART_IDS.map((k) => lookItem(k, l[k])).find((i) => !lookOpen(i, s));
  return locked ? `${locked.name} ainda não está liberado. ${locked.need!.text}` : null;
}
/** Sorteia uma aparência só com o que está liberado. */
export const randomLook = (s: SpyStats, rng: () => number): SpyLook =>
  Object.fromEntries(
    LOOK_PART_IDS.map((k) => {
      const open = (LOOK_PARTS[k].items as readonly LookItem[]).filter((i) => lookOpen(i, s));
      return [k, open[Math.floor(rng() * open.length)]!.id];
    }),
  ) as SpyLook;
