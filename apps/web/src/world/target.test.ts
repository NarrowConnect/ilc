import { describe, expect, it } from 'vitest';
import { readTarget } from './target';

describe('atalhos do Mundo', () => {
  it('lê o lugar, a empresa e a aba', () => {
    expect(readTarget('#terreno')).toEqual({ to: 'terreno' });
    expect(readTarget('#produzir')).toEqual({ to: 'produzir' });
    expect(readTarget('#empresa')).toEqual({ to: 'empresa' });
    expect(readTarget('#empresa/abc/equipe')).toEqual({ to: 'empresa', companyId: 'abc', tab: 'equipe' });
  });
  it('lê a pesquisa', () => {
    expect(readTarget('#pesquisa/irrigacao')).toEqual({ to: 'pesquisa', tech: 'irrigacao' });
    expect(readTarget('#pesquisa')).toBeNull();
    expect(readTarget('#obra/posto')).toEqual({ to: 'obra', work: 'posto' });
    expect(readTarget('#obra')).toBeNull();
  });
  it('ignora o que não conhece', () => {
    expect(readTarget('')).toBeNull();
    expect(readTarget('#outro')).toBeNull();
    expect(readTarget('#empresa/abc/cofre')?.tab).toBeUndefined();
  });
});
