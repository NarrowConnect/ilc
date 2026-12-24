/**
 * Períodos fiscais (doc 40, etapa 2): blocos de `days` dias reais contados de uma data de início.
 * ILE, IPI e IR fecham no fim do bloco, sem relação com o calendário virtual.
 */
export interface TaxPeriod {
  /** Primeiro dia do período (AAAA-MM-DD). É também o identificador dele. */
  start: string;
  /** Último dia do período, inclusive. */
  end: string;
  /** Negativo antes da data de início: esses períodos nunca são cobrados. */
  index: number;
}

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const ms = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function taxPeriodAt(index: number, anchor: string, days: number): TaxPeriod {
  const start = ms(anchor) + index * days * DAY;
  return { start: iso(start), end: iso(start + (days - 1) * DAY), index };
}

export function taxPeriodOf(day: string, anchor: string, days: number): TaxPeriod {
  return taxPeriodAt(Math.floor((ms(day) - ms(anchor)) / (days * DAY)), anchor, days);
}
