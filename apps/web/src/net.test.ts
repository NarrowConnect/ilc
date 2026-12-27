import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, refreshSession } from './api';
import { loadFailed, writeStartedBy } from './net';

const reply = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
afterEach(() => vi.unstubAllGlobals());

describe('rede e interface (doc 45)', () => {
  it('o botão sabe quando o toque começou uma gravação', async () => {
    vi.stubGlobal('fetch', async () => reply(200));
    let sent: Promise<unknown> | undefined;
    const w = writeStartedBy(() => (sent = api('/x', { body: {} })));
    expect(w).toBe(sent);
    await w;
    expect(writeStartedBy(() => void api('/x'))).toBeNull();
    expect(writeStartedBy(() => {})).toBeNull();
  });

  it('leitura que falha avisa o carregamento; gravação que falha, não', async () => {
    vi.stubGlobal('fetch', async () => reply(500));
    const heard = vi.fn();
    const off = loadFailed.on(heard);
    await api('/x', { body: {} }).catch(() => {});
    expect(heard).not.toHaveBeenCalled();
    await api('/x').catch(() => {});
    expect(heard).toHaveBeenCalledTimes(1);
    off();
  });

  it('sem internet a mensagem é nossa, em português', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const e = await api('/x').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).message).toMatch(/Sem conexão/);
  });

  it('ficar sem conexão não é sair da conta', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await refreshSession()).toBe('offline');
    vi.stubGlobal('fetch', async () => reply(502));
    expect(await refreshSession()).toBe('offline');
    vi.stubGlobal('fetch', async () => reply(401));
    expect(await refreshSession()).toBe('lost');
  });
});

describe('fim da sessão', () => {
  it('servidor ocupado ou fora do ar não tira ninguém da conta', async () => {
    const { sessionEnded } = await import('./api');
    expect([401, 403].map(sessionEnded)).toEqual([true, true]);
    expect([0, 429, 500, 503].map(sessionEnded)).toEqual([false, false, false, false]);
  });
});
