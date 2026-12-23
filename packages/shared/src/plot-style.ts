import type { AchievementMetric } from './achievements.js';

/**
 * Aparência do terreno (doc 13, seção 10). Só enfeite: não muda preço, imposto nem produção, e nada aqui
 * se compra. O básico é livre; o resto se libera jogando, e o servidor confere na hora de salvar.
 */
export type StyleSlot = 'house' | 'fence' | 'garden' | 'ornament';
export type StyleUnlock =
  | { by: 'livre' }
  /** Nível da casa no terreno. */
  | { by: 'nivel'; level: number }
  /** Medida das medalhas (`achievements.ts`). */
  | { by: 'feito'; metric: AchievementMetric; goal: number }
  /** Ganho no prêmio da semana do check-in e guardado para sempre. */
  | { by: 'semana' };
export interface StyleItem {
  id: string;
  name: string;
  unlock: StyleUnlock;
  /** Como liberar, em palavras. */
  how: string;
  /** Só nas cores de casa: parede e telhado. */
  colors?: [string, string];
}
const free: Pick<StyleItem, 'unlock' | 'how'> = { unlock: { by: 'livre' }, how: 'Livre' };
const level = (n: number) => ({ unlock: { by: 'nivel' as const, level: n }, how: `Casa de nível ${n}` });
const feat = (metric: AchievementMetric, goal: number, how: string) => ({
  unlock: { by: 'feito' as const, metric, goal },
  how,
});

/** Enfeites exclusivos do prêmio da semana, um por semana. */
export const WEEKLY_ORNAMENTS = [
  { id: 'catavento', name: 'Cata-vento' },
  { id: 'coruja', name: 'Coruja de pedra' },
  { id: 'balanco', name: 'Balanço' },
  { id: 'chafariz', name: 'Chafariz' },
  { id: 'espantalho', name: 'Espantalho' },
  { id: 'lampiao', name: 'Lampião' },
  { id: 'foguete', name: 'Foguete' },
  { id: 'sino', name: 'Sino' },
] as const;

export const PLOT_STYLES: Record<StyleSlot, StyleItem[]> = {
  house: [
    { id: 'original', name: 'Original', ...free },
    { id: 'areia', name: 'Areia', colors: ['#f0dfb8', '#a5673f'], ...free },
    { id: 'ceu', name: 'Céu', colors: ['#cfe3f2', '#3f63ad'], ...free },
    { id: 'menta', name: 'Menta', colors: ['#cfe8d5', '#2f8a72'], ...free },
    { id: 'terracota', name: 'Terracota', colors: ['#d98d6a', '#7a3b2c'], ...level(2) },
    { id: 'branca', name: 'Branca', colors: ['#fbfaf6', '#4a5568'], ...level(3) },
    {
      id: 'coral',
      name: 'Coral',
      colors: ['#f2a08e', '#8f3d4f'],
      ...feat('planDays', 7, 'Feche o plano do dia em 7 dias'),
    },
    {
      id: 'lilas',
      name: 'Lilás',
      colors: ['#d9c8ef', '#5d4794'],
      ...feat('quizzes', 10, 'Acerte pelo menos 60% em 10 quizzes'),
    },
  ],
  fence: [
    { id: 'nenhuma', name: 'Sem cerca', ...free },
    { id: 'madeira', name: 'Madeira', ...free },
    { id: 'branca', name: 'Branca', ...free },
    { id: 'sebe', name: 'Cerca viva', ...level(2) },
    { id: 'pedra', name: 'Muro de pedra', ...feat('builds', 2, 'Conclua 2 obras') },
    { id: 'ferro', name: 'Ferro', ...level(3) },
  ],
  garden: [
    { id: 'gramado', name: 'Gramado', ...free },
    { id: 'flores', name: 'Flores', ...free },
    { id: 'horta', name: 'Horta', ...feat('runs', 3, 'Conclua 3 ciclos de produção') },
    { id: 'pomar', name: 'Pomar', ...feat('planDays', 3, 'Feche o plano do dia em 3 dias') },
    { id: 'laguinho', name: 'Laguinho', ...feat('projects', 3, 'Contribua 3 vezes com projetos nacionais') },
    { id: 'pedras', name: 'Jardim de pedras', ...feat('perfect', 1, 'Acerte tudo num quiz') },
  ],
  ornament: [
    { id: 'nenhum', name: 'Sem enfeite', ...free },
    { id: 'banco', name: 'Banco', ...free },
    { id: 'correio', name: 'Caixa de correio', ...free },
    { id: 'bandeira', name: 'Bandeira', ...feat('journey', 1, 'Conclua os primeiros passos') },
    { id: 'canhao', name: 'Canhão antigo', ...feat('services', 10, 'Cumpra 10 serviços militares') },
    {
      id: 'telescopio',
      name: 'Telescópio',
      ...feat('research', 50, 'Leve 50 pontos de pesquisa a projetos'),
    },
    ...WEEKLY_ORNAMENTS.map((o) => ({
      ...o,
      unlock: { by: 'semana' as const },
      how: 'Prêmio da semana do check-in',
    })),
  ],
};
export const STYLE_SLOTS = Object.keys(PLOT_STYLES) as [StyleSlot, ...StyleSlot[]];
export const STYLE_SLOT_NAME: Record<StyleSlot, string> = {
  house: 'Casa',
  fence: 'Cerca',
  garden: 'Jardim',
  ornament: 'Enfeite',
};
export type PlotStyle = Record<StyleSlot, string>;
export const DEFAULT_PLOT_STYLE: PlotStyle = {
  house: 'original',
  fence: 'nenhuma',
  garden: 'gramado',
  ornament: 'nenhum',
};
export const styleItem = (slot: StyleSlot, id: string) => PLOT_STYLES[slot].find((i) => i.id === id) ?? null;

export function styleUnlocked(
  item: StyleItem,
  has: { level: number; stats: Partial<Record<AchievementMetric, number>>; items: string[] },
): boolean {
  const u = item.unlock;
  if (u.by === 'livre') return true;
  if (u.by === 'nivel') return has.level >= u.level;
  if (u.by === 'feito') return (has.stats[u.metric] ?? 0) >= u.goal;
  return has.items.includes(item.id);
}
