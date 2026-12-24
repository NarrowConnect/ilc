import { describe, expect, it } from 'vitest';
import { mayReload, RELOAD_GAP_MS } from './fresh';

describe('recarregar na troca de versão', () => {
  it('uma vez por minuto, para nunca entrar em laço', () => {
    const t = 1_800_000_000_000;
    expect(mayReload(0, t)).toBe(true);
    expect(mayReload(t, t + 1)).toBe(false);
    expect(mayReload(t, t + RELOAD_GAP_MS - 1)).toBe(false);
    expect(mayReload(t, t + RELOAD_GAP_MS)).toBe(true);
  });
  it('relógio do aparelho que voltou no tempo não trava a recarga', () => {
    expect(mayReload(2_000, 1_000)).toBe(true);
  });
});
