import { describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

const base = {
  version: 't',
  security: { corsOrigins: ['https://ilc.narrowconnect.com.br'], rateLimitPerMinute: 3 },
};

describe('api', () => {
  it('health ok quando o banco responde', async () => {
    const app = await buildApp({ ...base, checkDb: async () => true });
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok', db: true });
  });

  it('health 503 quando o banco falha', async () => {
    const app = await buildApp({
      ...base,
      checkDb: async () => {
        throw new Error('x');
      },
    });
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(503);
  });

  it('worker ok/parado pelo batimento', async () => {
    const ok = await buildApp({
      ...base,
      checkDb: async () => true,
      workerHeartbeat: async () => new Date(),
    });
    expect((await ok.inject({ url: '/api/health' })).json().worker).toBe('ok');
    const old = await buildApp({
      ...base,
      checkDb: async () => true,
      workerHeartbeat: async () => new Date(Date.now() - 600_000),
    });
    const res = await old.inject({ url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json().worker).toBe('parado');
  });

  it('404 no formato padrão', async () => {
    const app = await buildApp({ ...base, checkDb: async () => true });
    const res = await app.inject({ method: 'GET', url: '/api/nada' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ code: 'NOT_FOUND', message: 'Rota não encontrada' });
  });

  it('CORS recusa origem fora da lista', async () => {
    const app = await buildApp({ ...base, checkDb: async () => true });
    const ok = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'https://ilc.narrowconnect.com.br' },
    });
    expect(ok.headers['access-control-allow-origin']).toBe('https://ilc.narrowconnect.com.br');
    const bad = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'https://malicioso.com' },
    });
    expect(bad.statusCode).toBe(403);
    expect(bad.json().code).toBe('CORS_ORIGIN_DENIED');
  });

  it('rate limit devolve 429', async () => {
    const app = await buildApp({ ...base, checkDb: async () => true });
    let last = 0;
    for (let i = 0; i < 4; i++) last = (await app.inject({ method: 'GET', url: '/api/health' })).statusCode;
    expect(last).toBe(429);
  });

  it('cabeçalhos de segurança presentes', async () => {
    const app = await buildApp({ ...base, checkDb: async () => true });
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
