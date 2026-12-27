/** Conquistas que este aparelho ainda não comemorou. Sem registro (`null`), nada é novidade. */
export function newGoals<T extends { id: string; earned: boolean }>(
  items: readonly T[],
  seen: string | null,
): T[] {
  if (seen === null) return [];
  let known: unknown;
  try {
    known = JSON.parse(seen);
  } catch {
    return [];
  }
  return Array.isArray(known) ? items.filter((m) => m.earned && !known.includes(m.id)) : [];
}

/**
 * Alturas das barras de lucro, em % da área: o que é positivo sobe de uma linha comum, o que é negativo desce.
 * `zero` é a parte de cima da área, reservada aos positivos.
 */
export function profitBars(values: readonly number[]): { zero: number; bars: number[] } {
  const top = Math.max(0, ...values);
  const low = Math.max(0, ...values.map((v) => -v));
  const span = top + low;
  if (!span) return { zero: 100, bars: values.map(() => 0) };
  return { zero: (top / span) * 100, bars: values.map((v) => (Math.abs(v) / span) * 100) };
}

/** Valor curto para caber em cima de uma barra: 92, 1,2 mil, −35. */
export function shortMoney(cents: number): string {
  const v = Math.round(Math.abs(cents) / 100);
  const text =
    v < 1000
      ? String(v)
      : v < 1_000_000
        ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: v < 10_000 ? 1 : 0 })} mil`
        : `${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  return cents < 0 && v ? `−${text}` : text;
}
