import type { MouseEvent, PointerEvent } from 'react';

/**
 * Ação que vale no instante em que o dedo encosta. O `click` do celular chega tarde e não vem para o
 * segundo dedo: quem anda com um polegar não conseguiria agir com o outro. Teclado e leitor de tela
 * continuam agindo pelo `click`; o que sobra do próprio toque é ignorado, para nada agir duas vezes.
 */
let used = false;
let down = 0;
let upAt = 0;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    () => {
      used = false;
      down++;
    },
    true,
  );
  const up = () => {
    down = Math.max(0, down - 1);
    upAt = performance.now();
  };
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);
}

/** Uso: `<button {...tap(agir)}>`. */
export function tap(act: () => void) {
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button || e.currentTarget.disabled) return;
      used = true;
      buzz(10);
      act();
    },
    onClick: (e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (used && (down > 0 || performance.now() - upAt < 500)) return;
      act();
    },
  };
}

/** Tremor curto, onde o aparelho permite. */
export const buzz = (ms: number) => void navigator.vibrate?.(ms);
