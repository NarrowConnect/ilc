import { settingDef } from '@nd/shared';

interface Row {
  key: string;
  value: unknown;
  description: string;
  status: string;
}
/** Compara sem depender da ordem das chaves, que o banco pode trocar. */
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x,
  ) ?? 'null';

/** Arquivo com todos os valores e, à parte, os que mudaram em relação ao padrão do código. */
export function exportSettings(rows: Row[], now = new Date()) {
  return {
    tipo: 'nacao-digital/configuracoes' as const,
    exportadoEm: now.toISOString(),
    mudaram: rows
      .filter((r) => canon(settingDef(r.key)?.value) !== canon(r.value))
      .map((r) => ({
        chave: r.key,
        descricao: r.description,
        padrao: settingDef(r.key)?.value ?? null,
        valor: r.value,
      })),
    valores: Object.fromEntries(rows.map((r) => [r.key, { valor: r.value, status: r.status }])),
  };
}
