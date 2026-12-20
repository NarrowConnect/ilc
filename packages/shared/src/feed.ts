/** Proporções de mídia do Feed (doc 28). A imagem nunca é cortada: ela é encaixada (contain) na moldura. */
export const FEED_ASPECTS = ['1:1', '4:3', '16:9'] as const;
export type FeedAspect = (typeof FEED_ASPECTS)[number];
/** Stories usam sempre 16:9. */
export const STORY_ASPECT: FeedAspect = '16:9';

/** Proporção mais próxima de uma imagem (largura/altura), para sugerir a moldura. */
export function nearestAspect(width: number, height: number): FeedAspect {
  if (!width || !height) return '1:1';
  const r = width / height;
  const opts: [FeedAspect, number][] = [
    ['1:1', 1],
    ['4:3', 4 / 3],
    ['16:9', 16 / 9],
  ];
  // Compara em escala logarítmica: 1:2 e 2:1 ficam equidistantes de 1:1.
  return opts.reduce((best, o) =>
    Math.abs(Math.log(r / o[1])) < Math.abs(Math.log(r / best[1])) ? o : best,
  )[0];
}
