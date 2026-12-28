import { describe, expect, it } from 'vitest';
import { MINISTRY_IDS } from './budget.js';
import {
  AREA_MINISTRY,
  autoPostOf,
  ministryTitle,
  summaryPost,
  techPost,
  WORK_MINISTRY,
  workPost,
} from './gov-posts.js';
import { RESEARCH_AREA_IDS, SEED_TECHS } from './research.js';
import { TOWN_WORK_IDS } from './town.js';

const phase = { level: 1, name: 'Vila' as const, next: { name: 'Bairro', works: 7 } };

describe('publicações automáticas do governo', () => {
  it('toda área e toda obra têm ministério', () => {
    for (const a of RESEARCH_AREA_IDS) expect(MINISTRY_IDS).toContain(AREA_MINISTRY[a]);
    for (const w of TOWN_WORK_IDS) expect(MINISTRY_IDS).toContain(WORK_MINISTRY[w]);
    for (const m of MINISTRY_IDS) expect(ministryTitle(m)).not.toBe('');
  });
  it('conta a pesquisa com o efeito, quem ajudou e o que vem depois', () => {
    const t = SEED_TECHS.find((x) => x.id === 'irrigacao')!;
    expect(techPost(t, 1, ['Agricultura de precisão'])).toBe(
      'Pesquisa concluída: Irrigação.\nFazenda: 6% a mais de produção.\n1 cidadão ajudou na análise.\nAgora pode vir: Agricultura de precisão.',
    );
    expect(techPost(t, 0, [])).toBe('Pesquisa concluída: Irrigação.\nFazenda: 6% a mais de produção.');
  });
  it('conta a obra com o índice, e o nível novo do porto', () => {
    expect(workPost('hospital', 18, { name: 'Saúde', from: 47, to: 94 }, phase, 1)).toBe(
      'Obra pronta: Hospital.\nSaúde no bairro: de 47 para 94.\n18 cidadãos ajudaram na obra. Obrigado a cada um.\nFaltam 6 obras para virar Bairro.',
    );
    expect(workPost('porto_2', 0, null, { ...phase, next: null }, 20)).toBe(
      'Porto: agora no nível II.\nDois navios no cais ao mesmo tempo.',
    );
  });
  it('cabe no limite de uma publicação', () => {
    const names = SEED_TECHS.map((t) => t.name);
    expect(summaryPost(names, names).length).toBeLessThan(500);
    for (const t of SEED_TECHS) expect(techPost(t, 9999, names).length).toBeLessThan(500);
  });
  it('liga a chave à foto e ao lugar no mapa', () => {
    expect(autoPostOf('tech:irrigacao')).toEqual({
      art: 'tech-irrigacao',
      route: '/mundo#pesquisa/irrigacao',
    });
    expect(autoPostOf('work:posto')).toEqual({ art: 'work-posto', route: '/mundo#obra/posto' });
    expect(autoPostOf('work:nada')).toBeNull();
    expect(autoPostOf('resumo')?.route).toBe('/mundo');
  });
});
