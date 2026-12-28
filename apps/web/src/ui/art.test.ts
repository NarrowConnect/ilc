import { arcade, MINIGAMES, SEED_TECHS, TOWN_WORKS } from '@nd/shared';
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';

it('todo jogo tem a própria miniatura', () => {
  const ids = [
    ...Object.keys(MINIGAMES),
    ...arcade.ARCADE_GAMES.map((g) => g.id),
    ...arcade.CAREER_GAMES.map((g) => g.id),
    'infiltrados',
    'copa',
  ];
  for (const id of ids) expect(existsSync(new URL(`../art/mini/${id}.webp`, import.meta.url)), id).toBe(true);
});

it('toda obra e toda pesquisa têm a foto da publicação do governo', () => {
  const ids = ['resumo', ...TOWN_WORKS.map((w) => `work-${w.id}`), ...SEED_TECHS.map((t) => `tech-${t.id}`)];
  for (const id of ids)
    expect(existsSync(new URL(`../art/posts/${id}.webp`, import.meta.url)), id).toBe(true);
});
