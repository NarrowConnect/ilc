import { createContext, useContext, useEffect, useRef } from 'react';

/** O que todo mini jogo recebe da casca: tempo, pausa e o fim. */
export interface Shell {
  /** Verdadeiro só durante o jogo: falso na contagem, na pausa e no fim. */
  live: boolean;
  /** Milissegundos jogados, sem contar pausa. Leia dentro do laço da cena. */
  clock: () => number;
  /** Encerra e envia. Só a primeira chamada vale. */
  finish: (moves: unknown[]) => void;
  /** O aparelho não abriu a cena 3D. */
  fail: () => void;
  /** Para o relógio enquanto a pessoa lê uma explicação do próprio jogo. */
  hold: (on: boolean) => void;
  /** Tela girada (jogo deitado com o celular em pé). */
  turned: boolean;
}
export const ShellContext = createContext<Shell | null>(null);
export const useShell = () => useContext(ShellContext)!;
export interface GameProps<P> {
  board: P;
  level: number;
}

export interface Stage {
  resize(): void;
  dispose(): void;
}
/**
 * Monta a cena dentro do elemento e a desmonta na saída. A cena recebe `shell()`, sempre com o estado
 * de agora, para o laço dela não depender de a tela ser desenhada de novo.
 */
export function useStage<T extends Stage>(make: (host: HTMLDivElement, shell: () => Shell) => T) {
  const shell = useShell();
  const host = useRef<HTMLDivElement>(null);
  const now = useRef(shell);
  now.current = shell;
  const first = useRef(make);
  const game = useRef<T | null>(null);
  useEffect(() => {
    const el = host.current!;
    try {
      game.current = first.current(el, () => now.current);
      if (import.meta.env.DEV) Object.assign(window, { arcadeGame: game.current });
    } catch (e) {
      console.error(e);
      now.current.fail();
      return;
    }
    const watch = new ResizeObserver(() => game.current?.resize());
    watch.observe(el);
    return () => {
      watch.disconnect();
      game.current?.dispose();
      game.current = null;
    };
  }, []);
  return [host, game] as const;
}
