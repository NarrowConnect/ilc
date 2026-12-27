import { describe, expect, it } from 'vitest';
import {
  buybackPrice,
  DEFAULT_IMPORT_PRICES,
  DEFAULT_SHIP_RULES,
  DEFAULT_TRAIN_RULES,
  IMPORTS,
  importPricesSchema,
  lastTrain,
  nextShip,
  nextTrain,
  sellTotal,
  shipQty,
  shipRulesSchema,
  shipShare,
  shipUnitMilli,
  trainQty,
  trainRulesSchema,
  type ProductId,
} from './index.js';
import { DEFAULT_SETTINGS } from './settings.js';

const R = DEFAULT_SHIP_RULES;
const catalog = (key: string) => DEFAULT_SETTINGS.find((s) => s.key === key)!.value;

describe('porto e trem', () => {
  it('os valores padrão passam nas próprias regras', () => {
    expect(shipRulesSchema.safeParse(R).success).toBe(true);
    expect(trainRulesSchema.safeParse(DEFAULT_TRAIN_RULES).success).toBe(true);
    expect(importPricesSchema.safeParse(DEFAULT_IMPORT_PRICES).success).toBe(true);
    expect(shipRulesSchema.safeParse({ ...R, minDays: 4 }).success).toBe(false);
    expect(trainRulesSchema.safeParse({ hours: [14, 8], maxQty: 200 }).success).toBe(false);
    expect(new Set(IMPORTS.map((i) => i.id)).size).toBe(IMPORTS.length);
  });

  it('a carga cabe no valor do navio e se divide por quatro', () => {
    for (const cents of [48, 68, 109, 138, 248, 1050]) {
      const unit = shipUnitMilli(cents, R);
      expect(unit).toBe(Math.round(cents * 1250));
      const qty = shipQty(R.loadCents, unit);
      expect(sellTotal(unit / 1000, qty)).toBeLessThanOrEqual(R.loadCents);
      expect(sellTotal(unit / 1000, qty)).toBeGreaterThan(R.loadCents * 0.75);
      expect(shipShare(qty, R) * 4).toBe(qty);
    }
  });

  it('comprar do Mercado Nacional para embarcar nunca dá lucro', () => {
    const margins = catalog('market.npc_margins_bps') as Record<string, number>;
    const ic = catalog('tax.ic_bps') as number;
    for (const m of Object.values(margins)) {
      const out = shipUnitMilli(buybackPrice(1000, m), R) / 1000;
      expect(out * (1 - ic / 10_000)).toBeLessThan(1000 * (1 + m / 10_000));
    }
  });

  it('a fila de navios é repetível e troca de produto', () => {
    const list: ProductId[] = ['pao', 'aco', 'tabua'];
    let last: ProductId | null = null;
    const seen = new Set<string>();
    for (let i = 1; i <= 60; i++) {
      const s = nextShip(i, list, last, R);
      expect(nextShip(i, list, last, R)).toEqual(s);
      expect(s.product).not.toBe(last);
      expect(s.days).toBeGreaterThanOrEqual(R.minDays);
      expect(s.days).toBeLessThanOrEqual(R.maxDays);
      seen.add(s.product).add(s.country).add(String(s.days));
      last = s.product;
    }
    expect(seen.size).toBe(3 + 4 + 3);
    expect(nextShip(9, ['pao'], 'pao', R).product).toBe('pao');
  });

  it('o trem respeita o guardado, o mínimo e o espaço', () => {
    const base = { stock: 500, reserved: 0, keep: 0, left: 1000, max: 200 };
    expect(trainQty(base)).toBe(200);
    expect(trainQty({ ...base, reserved: 250, keep: 100 })).toBe(150);
    expect(trainQty({ ...base, left: 30 })).toBe(30);
    expect(trainQty({ ...base, reserved: 500, keep: 100 })).toBe(0);
    expect(lastTrain(7, DEFAULT_TRAIN_RULES)).toBeNull();
    expect(lastTrain(14, DEFAULT_TRAIN_RULES)).toBe(14);
    expect(nextTrain(14, DEFAULT_TRAIN_RULES)).toEqual({ hour: 20, tomorrow: false });
    expect(nextTrain(22, DEFAULT_TRAIN_RULES)).toEqual({ hour: 8, tomorrow: true });
  });
});
