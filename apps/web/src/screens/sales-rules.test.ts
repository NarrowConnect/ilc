import { describe, expect, it } from 'vitest';
import { mergeSales, type Sale } from './sales-rules';

const sale = (o: Partial<Sale>): Sale => ({
  id: '1',
  at: '2026-12-25T12:00:00.000Z',
  product: 'farinha',
  qty: 10,
  buyer: 'cidadao',
  unitCents: 50,
  grossCents: 500,
  taxCents: 25,
  netCents: 475,
  first: false,
  record: false,
  milestoneCents: null,
  referenceCents: null,
  inputCents: 100,
  ...o,
});

describe('recibo de uma ordem com vários compradores', () => {
  it('soma as vendas do mesmo produto e usa o preço médio', () => {
    const m = mergeSales([
      sale({ milestoneCents: 100_00 }),
      sale({ id: '2', qty: 30, unitCents: 70, grossCents: 2100, taxCents: 105, netCents: 1995, first: true }),
      sale({ id: '3', product: 'trigo', netCents: 9999 }),
      sale({ id: '4', buyer: 'mercado', netCents: 9999 }),
    ])!;
    expect(m).toMatchObject({ qty: 40, unitCents: 65, netCents: 2470, first: true, milestoneCents: 100_00 });
    expect(m.inputCents).toBe(200);
  });
  it('sem o custo de uma parte, não inventa o total', () => {
    expect(mergeSales([sale({}), sale({ id: '2', inputCents: null })])!.inputCents).toBeNull();
    expect(mergeSales([])).toBeNull();
  });
});
