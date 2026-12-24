import { arcade, MINIGAMES } from '@nd/shared';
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
