import { getPrefs } from './engine';

/** Tremor curto, onde o aparelho permite (o iPhone não permite pelo navegador). */
export const buzz = (ms: number | number[]) => {
  if (getPrefs().vibrate) navigator.vibrate?.(ms);
};
export const canBuzz = () => typeof navigator !== 'undefined' && 'vibrate' in navigator;
