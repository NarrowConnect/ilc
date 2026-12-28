import { SEED_TECHS } from './research.js';
import { describe, expect, it } from 'vitest';
import { effectText, techAbout } from './research-text.js';

describe('textos da pesquisa', () => {
  it('nenhuma tecnologia mostra nota interna ao jogador', () => {
    for (const t of SEED_TECHS) {
      const shown = `${techAbout(t.description)} ${effectText(t.effects, t.id)}`;
      expect(shown, t.id).not.toMatch(/reservad|abstrat|Fase \d/i);
      expect(techAbout(t.description), t.id).toMatch(/\S.*\.$/);
    }
  });
  it('a pesquisa que abre uma obra diz qual', () => {
    expect(effectText([], 'carga_aerea')).toBe('Libera a obra Aeroporto II no bairro');
    expect(effectText([], 'rede_eletrica')).toBe('Abre novidades numa próxima fase do jogo');
  });
  it('diz o efeito em frase', () => {
    expect(effectText([{ kind: 'research_speed_pct', value: 3 }])).toBe('Pesquisas 3% mais rápidas');
    expect(effectText([{ kind: 'unlock_item', value: 1 }])).toBe('Abre novidades numa próxima fase do jogo');
  });
});
