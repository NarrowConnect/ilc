import { z } from 'zod';
import { HOME_NATION, isCapital, NATIONS, neighborsOf, PROVINCES } from './map.js';
import type { WarConfig } from './rules.js';

/**
 * Temporadas do Conflito (doc 33, seção 11). A cada oito semanas o mapa recomeça com fronteiras novas e um
 * clima próprio. Patente, habilidades, medalhas e XP ficam; o que se decidiu vai para a galeria.
 */
export const SEASON_THEMES = [
  { id: 'primavera', name: 'Primavera', effect: 'Clima ameno, sem efeito no campo' },
  { id: 'estiagem', name: 'Estiagem', effect: 'Produção de material menor' },
  { id: 'tempestades', name: 'Tempestades', effect: 'Marchas mais lentas' },
  { id: 'inverno', name: 'Inverno', effect: 'Guarnições mais fortes' },
] as const;
export type SeasonTheme = (typeof SEASON_THEMES)[number]['id'];
export const seasonTheme = (id: string) => SEASON_THEMES.find((t) => t.id === id) ?? SEASON_THEMES[0];
/** O clima segue a ordem das estações. */
export const themeOf = (number: number) => SEASON_THEMES[(number - 1) % SEASON_THEMES.length]!.id;

export const seasonRulesSchema = z.object({
  weeks: z.number().int().min(1).max(52),
  /** Quanto cada clima pesa, em %. */
  droughtMaterialPct: z.number().min(0).max(50),
  stormMarchPct: z.number().min(0).max(100),
  winterGarrisonPct: z.number().min(0).max(100),
});
export type SeasonRules = z.infer<typeof seasonRulesSchema>;
export const DEFAULT_SEASON_RULES: SeasonRules = {
  weeks: 8,
  droughtMaterialPct: 10,
  stormMarchPct: 15,
  winterGarrisonPct: 20,
};

/** As regras da guerra com o clima da temporada. Tela e motor usam o mesmo resultado. */
export function withClimate(cfg: WarConfig, theme: string, r: SeasonRules): WarConfig {
  const rules = { ...cfg.rules };
  if (theme === 'estiagem') rules.materialPerIndustry *= 1 - r.droughtMaterialPct / 100;
  if (theme === 'tempestades')
    rules.marchMinutes = Math.round(rules.marchMinutes * (1 + r.stormMarchPct / 100));
  if (theme === 'inverno') rules.militia *= 1 + r.winterGarrisonPct / 100;
  return { ...cfg, rules };
}

/** Todas as províncias da nação se ligam à capital por terra própria. */
function connected(owners: Record<string, string>, nation: string): boolean {
  const own = PROVINCES.filter((p) => owners[p.id] === nation).map((p) => p.id);
  const start = NATIONS.find((n) => n.id === nation)!.capital;
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length)
    for (const q of neighborsOf(queue.pop()!))
      if (owners[q] === nation && !seen.has(q)) {
        seen.add(q);
        queue.push(q);
      }
  return own.every((p) => seen.has(p));
}

const SWAPS = 7;
/**
 * Mapa novo: algumas províncias de fronteira trocam de dona antes do começo. Ninguém fica com menos de três
 * nem perde o caminho até a capital, e cada nação termina a no máximo uma província do tamanho de origem.
 */
export function seasonOwners(rng: () => number): Record<string, string> {
  const owners = Object.fromEntries(PROVINCES.map((p) => [p.id, p.nation]));
  const size = (n: string) => Object.values(owners).filter((o) => o === n).length;
  const origin = Object.fromEntries(NATIONS.map((n) => [n.id, size(n.id)]));
  const moved = new Set<string>();
  for (let tries = 0; moved.size < SWAPS && tries < 400; tries++) {
    const p = PROVINCES[Math.floor(rng() * PROVINCES.length)]!.id;
    if (moved.has(p) || isCapital(p)) continue;
    const from = owners[p]!;
    const options = [...new Set(neighborsOf(p).map((q) => owners[q]!))].filter((o) => o !== from);
    const to = options[Math.floor(rng() * options.length)];
    if (!to || size(from) <= 3 || size(from) - 1 < origin[from]! - 1 || size(to) + 1 > origin[to]! + 1)
      continue;
    owners[p] = to;
    if (connected(owners, from)) moved.add(p);
    else owners[p] = from;
  }
  return owners;
}

/** O que a galeria guarda de uma temporada encerrada. Pessoas só pelo id: o nome sai na leitura, se puder. */
export interface SeasonSummary {
  /** Províncias de cada nação no último dia. */
  provinces: Record<string, number>;
  /** Províncias da DG no primeiro dia. */
  homeStart: number;
  battles: number;
  homeWins: number;
  divisions: { name: string; title: string | null; battles: number; wins: number }[];
  soldiers: { userId: string; services: number; xp: number }[];
}
/** Nação com mais províncias; empate vale para a DG e depois para a ordem do mapa. */
export const leaderOf = (provinces: Record<string, number>) =>
  [...NATIONS].sort(
    (a, b) =>
      (provinces[b.id] ?? 0) - (provinces[a.id] ?? 0) ||
      Number(b.id === HOME_NATION) - Number(a.id === HOME_NATION),
  )[0]!.id;
