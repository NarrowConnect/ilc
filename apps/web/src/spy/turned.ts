import { useEffect, useState } from 'react';

/**
 * A partida é sempre deitada (doc 39, seção 2). Com a tela em pé, ela é desenhada girada 90° e a pessoa
 * vira o celular: funciona no APK, no iPhone e com o giro do aparelho bloqueado.
 */
export interface Turned {
  on: boolean;
  /** Medidas da tela, em pé ou não. */
  w: number;
  h: number;
}
const read = (): Turned => ({ on: innerHeight > innerWidth, w: innerWidth, h: innerHeight });

export function useTurned(): Turned {
  const [t, setT] = useState(read);
  useEffect(() => {
    const on = () => {
      // O teclado encolhe a tela, mas não vira o celular.
      if (!document.activeElement?.matches('input, textarea')) setT(read());
    };
    window.addEventListener('resize', on);
    window.addEventListener('focusout', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('focusout', on);
    };
  }, []);
  return t;
}

/** Arrasto do dedo na tela para o arrasto no jogo. */
export const toLocal = (on: boolean, dx: number, dy: number) => (on ? { x: dy, y: -dx } : { x: dx, y: dy });
