/**
 * Democratas (Đ) — moeda exclusivamente virtual. Código DMC, 100 centavos.
 * Todo valor monetário trafega e é guardado como CENTAVOS INTEIROS (nunca float).
 */
export const CURRENCY_CODE = 'DMC';
export const CURRENCY_SYMBOL = 'Đ';
export const CENTS_PER_UNIT = 100;

export type Cents = number;

export function toCents(democratas: number): Cents {
  const cents = Math.round(democratas * CENTS_PER_UNIT);
  assertCents(cents);
  return cents;
}

export function assertCents(value: number): asserts value is Cents {
  if (!Number.isSafeInteger(value)) throw new RangeError(`Valor em centavos inválido: ${value}`);
}

/** Formata centavos como "Đ 1.284,00". */
export function formatDemocratas(cents: Cents, opts: { sign?: boolean } = {}): string {
  assertCents(cents);
  const abs = Math.abs(cents);
  const units = Math.floor(abs / CENTS_PER_UNIT).toLocaleString('pt-BR');
  const frac = String(abs % CENTS_PER_UNIT).padStart(2, '0');
  const sign = cents < 0 ? '− ' : opts.sign && cents > 0 ? '+ ' : '';
  return `${sign}${CURRENCY_SYMBOL} ${units},${frac}`;
}
