import { describe, expect, it } from 'vitest';
import { isNewcomer, NEWS, openNews, unseenNews } from './changelog';

describe('novidades', () => {
  const all = ['mapa', 'bairro', 'comercio'];

  it('o que ainda está fechado não é anunciado, e vira novidade quando abre', () => {
    const first = openNews([]).map((n) => n.id);
    expect(first).toContain('empresa-cresce');
    expect(first).not.toContain('porto');
    expect(unseenNews([], first)).toEqual([]);
    expect(unseenNews(['comercio'], first).map((n) => n.id)).toEqual(['porto']);
    expect(
      unseenNews(
        all,
        NEWS.map((n) => n.id),
      ),
    ).toEqual([]);
  });

  it('conta criada há menos de uma hora não recebe a lista, a não ser que já a tenha visto', () => {
    const now = Date.parse('2026-12-28T12:00:00Z');
    expect(isNewcomer('2026-12-28T11:30:00Z', null, now)).toBe(true);
    expect(isNewcomer('2026-12-28T10:00:00Z', null, now)).toBe(false);
    expect(isNewcomer('2026-12-28T11:30:00Z', ['porto'], now)).toBe(false);
  });

  it('cada linha é curta e tem nome próprio', () => {
    expect(new Set(NEWS.map((n) => n.id)).size).toBe(NEWS.length);
    for (const n of NEWS) {
      expect(n.title.length, n.id).toBeLessThanOrEqual(32);
      expect(n.text.length, n.id).toBeLessThanOrEqual(90);
      expect(n.route).toMatch(/^\//);
    }
  });
});
