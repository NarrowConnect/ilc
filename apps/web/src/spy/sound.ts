import { play, setPrefs, usePrefs } from '../sound';

/** Atalho dos jogos para o som do app (doc 44): mesma chave geral, mesmos efeitos. */
export { play, wakeSound } from '../sound';
export const useSound = () => usePrefs().on;
export function setSound(on: boolean) {
  setPrefs({ on });
  if (on) play('feita');
}
