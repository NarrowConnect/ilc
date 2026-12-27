import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, refreshSession } from './api';
import { currentUpkeep, fromProxy, noteStatus } from './maintenance';

const json = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const page = (status: number) =>
  new Response('<html></html>', { status, headers: { 'Content-Type': 'text/html' } });
const serve = (r: () => Response) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => r()),
  );

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  noteStatus({ on: false, message: '' });
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('manutenção (doc 51)', () => {
  it('separa a nossa API do que está no caminho', () => {
    expect(fromProxy(503, 'application/json; charset=utf-8')).toBe(false);
    expect(fromProxy(404, 'application/json')).toBe(false);
    expect([502, 503, 504, 404].map((s) => fromProxy(s, 'text/html'))).toEqual([true, true, true, true]);
    // Página de manutenção do próprio Easypanel, qualquer que seja o código.
    expect(fromProxy(200, 'text/html')).toBe(true);
    expect(fromProxy(204, null)).toBe(false);
    // Foto grande demais: é o nginx que recusa, mas o servidor está de pé.
    expect(fromProxy(413, 'text/html')).toBe(false);
  });

  it('503 MAINTENANCE abre a tela com o recado, e ela some quando o jogo reabre', async () => {
    serve(() => json(503, { code: 'MAINTENANCE', message: 'x', details: { message: 'Voltamos às 15h' } }));
    await api('/me').catch(() => {});
    expect(currentUpkeep()).toEqual({ kind: 'on', message: 'Voltamos às 15h' });
    // Durante o deploy a API some: a tela continua.
    serve(() => page(502));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(currentUpkeep()?.kind).toBe('on');
    serve(() => json(200, { on: false, message: '', at: null }));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(currentUpkeep()).toBeNull();
  });

  it('servidor fora do ar só fecha a tela depois de confirmar', async () => {
    serve(() => page(502));
    await api('/today').catch(() => {});
    serve(() => json(200, { on: false, message: '', at: null }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(currentUpkeep()).toBeNull();
    serve(() => page(502));
    await api('/today').catch(() => {});
    await vi.advanceTimersByTimeAsync(3000);
    expect(currentUpkeep()?.kind).toBe('down');
  });

  it('página do caminho no lugar da API não tira ninguém da conta', async () => {
    serve(() => page(200));
    expect(await refreshSession()).toBe('offline');
  });
});
