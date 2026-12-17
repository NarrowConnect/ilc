import { describe, expect, it } from 'vitest';
import { apiEnv, EnvError, loadEnv, optionalEnv, wahaEnv } from './env.js';

const ok = { DATABASE_URL: 'postgres://u:p@localhost:5432/nd', JWT_SECRET: 'x'.repeat(32) };

describe('loadEnv', () => {
  it('recusa subir sem JWT_SECRET', () => {
    expect(() => loadEnv(apiEnv, { DATABASE_URL: ok.DATABASE_URL })).toThrow(EnvError);
  });
  it('recusa JWT_SECRET curto', () => {
    expect(() => loadEnv(apiEnv, { ...ok, JWT_SECRET: 'curto' })).toThrow(/32 caracteres/);
  });
  it('lê listas e flags', () => {
    const env = loadEnv(apiEnv, { ...ok, ADMIN_EMAILS: 'a@x.com, b@y.com', REQUIRE_PHONE_OTP: 'true' });
    expect(env.ADMIN_EMAILS).toEqual(['a@x.com', 'b@y.com']);
    expect(env.REQUIRE_PHONE_OTP).toBe(true);
  });
  it('integração opcional: null se ausente, erro se incompleta', () => {
    expect(optionalEnv(wahaEnv, {})).toBeNull();
    expect(() => optionalEnv(wahaEnv, { WAHA_URL: 'http://waha:3000' })).toThrow(EnvError);
  });
});
