import type { ProductId } from '@nd/shared';
import { describe, expect, it } from 'vitest';
import { bestLoad, freeStock, hourText, tripText } from './port-rules';

const firm = (trigo: number, reserved = 0) => ({
  stock: { trigo } as Record<ProductId, number>,
  reserved: { trigo: reserved },
});

describe('tela do Porto', () => {
  it('escolhe a empresa com mais produto livre, sem contar o guardado', () => {
    const [a, b, none] = [firm(300, 280), firm(100), firm(0)];
    expect(freeStock(a, 'trigo')).toBe(20);
    expect(freeStock(firm(10, 50), 'trigo')).toBe(0);
    expect(bestLoad([a, b, none], 'trigo')).toBe(b);
    expect(bestLoad([none], 'trigo')).toBeUndefined();
    // Tudo guardado: ainda dá para embarcar, a escolha é do dono.
    expect(bestLoad([firm(50, 50)], 'trigo')?.stock.trigo).toBe(50);
  });

  it('conta a viagem em palavras', () => {
    expect(tripText({ result: 'levou', product: 'trigo', qty: 1200 })).toBe('Levou 1.200 kg de trigo');
    expect(tripText({ result: 'sem_navio', product: null, qty: 0 })).toMatch(/Nenhum navio/);
    expect(hourText(8, { hour: 14, tomorrow: false })).toBe('Sai amanhã');
    expect(hourText(20, { hour: 14, tomorrow: false })).toBe('Sai hoje');
    expect(hourText(20, { hour: 8, tomorrow: true })).toBe('Sai amanhã');
  });
});
