import { play, type Sound } from './effects';
import { getPrefs } from './engine';

const AREAS: Record<string, Sound> = {
  Início: 'areaInicio',
  Mundo: 'areaMundo',
  Conflito: 'areaConflito',
  Governo: 'areaGoverno',
  Cidadão: 'areaCidadao',
};
/** Que som faz este toque; nulo é silêncio. Só olha o que a peça é, para tela nova já nascer com som. */
export function touchSound(el: Element): Sound | null {
  const b = el.closest('button, a[href], [role="tab"], [role="switch"], [role="radio"]');
  // Partidas têm os próprios sons.
  if (!b || b.closest('.arc, .match, [data-som="proprio"]')) return null;
  if (b.matches(':disabled, [aria-disabled="true"]')) return null;
  if (b.closest('.bottom-nav')) {
    const name = (b.getAttribute('aria-label') ?? '').replace(/ \(.*/, '');
    return AREAS[name] ?? 'toque';
  }
  if (b.getAttribute('role') === 'switch')
    return b.getAttribute('aria-checked') === 'true' ? 'desliga' : 'liga';
  if (['tab', 'radio'].includes(b.getAttribute('role') ?? '')) return 'aba';
  if (b.matches('.btn-primary')) return 'confirma';
  return 'toque';
}
/** Um ouvido só para o app inteiro. Rolagem não conta: o `click` só vem de toque de verdade. */
export function listenTouches() {
  const on = (e: MouseEvent) => {
    if (!getPrefs().touch || !(e.target instanceof Element)) return;
    const s = touchSound(e.target);
    if (s) play(s);
  };
  document.addEventListener('click', on, true);
  return () => document.removeEventListener('click', on, true);
}
/** Som de interface disparado por código, como abrir uma janela. */
export const softly = (s: Sound) => {
  if (getPrefs().touch) play(s);
};
