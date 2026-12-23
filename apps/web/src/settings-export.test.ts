import { DEFAULT_SETTINGS } from '@nd/shared';
import { describe, expect, it } from 'vitest';
import { exportSettings } from './settings-export';

const rows = DEFAULT_SETTINGS.map((d) => ({
  key: d.key,
  value: d.value,
  description: d.description,
  status: d.status,
  updatedBy: 'id-de-quem-mudou',
}));

describe('exportar configurações', () => {
  it('leva todos os valores e separa só o que mudou, sem dado de pessoa', () => {
    const changed = rows.map((r) =>
      r.key === 'citizen.initial_balance'
        ? { ...r, value: 700_00 }
        : r.key === 'push.rules'
          ? { ...r, value: Object.fromEntries(Object.entries(r.value as object).reverse()) }
          : r,
    );
    const out = exportSettings(changed);
    expect(Object.keys(out.valores)).toHaveLength(rows.length);
    expect(out.mudaram).toEqual([
      expect.objectContaining({ chave: 'citizen.initial_balance', padrao: 500_00, valor: 700_00 }),
    ]);
    expect(JSON.stringify(out)).not.toContain('id-de-quem-mudou');
  });
});
