import { describe, expect, it } from 'vitest';
import { mentionCandidates, splitMentions } from './feed.js';

describe('menções', () => {
  it('lista os apelidos possíveis, do mais longo ao mais curto', () => {
    expect(mentionCandidates('oi @ana maria!')).toEqual([['ana maria!', 'ana maria', 'ana']]);
    expect(mentionCandidates('@anabela')).toEqual([['anabela']]);
    expect(mentionCandidates('escreva para ana@site.com')).toEqual([]);
    expect(mentionCandidates('@@ana @')).toEqual([]);
    expect(mentionCandidates('@ana @bia')).toEqual([['ana'], ['bia']]);
  });
  it('monta os links sem pegar pedaço de palavra', () => {
    const ana = { userId: '1', name: 'ana' };
    const am = { userId: '2', name: 'ana maria' };
    expect(splitMentions('oi @ana maria e @ana, @anabela', [ana, am])).toEqual([
      'oi ',
      am,
      ' e ',
      ana,
      ', @anabela',
    ]);
    expect(splitMentions('sem nada', [])).toEqual(['sem nada']);
  });
});
