import type { PushSupport } from './push';

/**
 * O que fazer ao abrir o app. A escolha fica na conta (`wanted`), porque instalar de novo ou limpar os dados
 * apaga o que estava no aparelho.
 */
export function resumeStep(s: {
  support: PushSupport;
  /** O aparelho ainda lembra que estava ligado. */
  here: boolean;
  /** Desligado aqui pela própria pessoa. */
  off: boolean;
  wanted: boolean;
  granted: boolean;
}): 'registrar' | 'lembrar' | 'nada' {
  if (s.support !== 'ok' || (!s.here && (s.off || !s.wanted))) return 'nada';
  return s.granted ? 'registrar' : 'lembrar';
}
