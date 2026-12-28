/** Fotos das publicações automáticas do governo (doc 57). Geradas por `scripts/prototipos/posts.mjs`. */
const PHOTOS = import.meta.glob<string>('../art/posts/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const postArt = (id: string): string | null => PHOTOS[`../art/posts/${id}.webp`] ?? null;
