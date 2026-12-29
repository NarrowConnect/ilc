import { randomUUID } from 'node:crypto';
import { ActivityRegistry, bootstrapState, DomainError, registerMinigames } from '@nd/core';
import { auditLog, createDb, otpCodes, prepareTestDatabase, seedDefaults, xpEvents } from '@nd/db';
import { PRODUCT_IDS } from '@nd/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import type { GoogleVerifier } from './auth/google.js';
import type { Messenger } from './auth/messenger.js';
import { createOtpService } from './auth/otp.js';
import { createTokenService } from './auth/tokens.js';
import { ApiError } from './errors.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const SECRET = 'x'.repeat(48);

/** Mensageiro falso: guarda o último código enviado por destino. */
function fakeMessenger() {
  const inbox = new Map<string, string>();
  const sent: { channel: string; to: string }[] = [];
  const state = { whatsappDown: false };
  const group: string[] = [];
  const grab = (s: string) => s.match(/(\d{6})/)![1]!;
  const m: Messenger = {
    hasWhatsApp: true,
    hasEmail: true,
    async group(text) {
      if (state.whatsappDown) throw new Error('WAHA fora: detalhe interno');
      group.push(text);
    },
    async whatsapp(phone, text) {
      if (state.whatsappDown) throw new Error('WAHA fora');
      inbox.set(phone, grab(text));
      sent.push({ channel: 'whatsapp', to: phone });
    },
    async email(to, _s, _h, text) {
      inbox.set(to, grab(text));
      sent.push({ channel: 'email', to });
    },
  };
  return { m, inbox, sent, state, group };
}

const google: GoogleVerifier = async (t) => {
  if (t === 'token-google-valido-123456')
    return { sub: 'g-1', email: 'gente@gmail.com', picture: 'https://foto' };
  throw new ApiError(401, 'GOOGLE_TOKEN_INVALID', 'inválido');
};

/** Guarda de fotos de mentira: sem endereço público, como o servidor sem `R2_PUBLIC_URL`. */
const photos = {
  publicUrl: () => null,
  putImage: async (prefix: string) => ({
    key: `${prefix}/${randomUUID()}.webp`,
    width: 1,
    height: 1,
    url: null,
  }),
  signedGetUrl: async (key: string) => `https://fotos.teste/${key}`,
};

describe.skipIf(!baseUrl)('API v1 (integração)', () => {
  let app: FastifyInstance;
  let pool: { end(): Promise<void> };
  let db: ReturnType<typeof createDb>['db'];
  const mail = fakeMessenger();

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'api');
    const c = createDb(url);
    pool = c.pool;
    db = c.db;
    await seedDefaults(c.db);
    await bootstrapState(c.db);
    app = await buildApp({
      version: 't',
      checkDb: async () => true,
      security: { corsOrigins: [], rateLimitPerMinute: 1000 },
      domain: {
        db: c.db,
        tokens: createTokenService(SECRET),
        otp: createOtpService(c.db, mail.m, SECRET, () => {}),
        messenger: mail.m,
        google,
        googleClientId: 'client-id',
        adminEmails: ['chefe@nd.dev', 'conteudo@nd.dev', 'agenda@nd.dev', 'provas@nd.dev'],
        tz: 'America/Sao_Paulo',
        secureCookies: false,
        r2: photos as never,
        authRateLimitPerMinute: 1000,
        activities: registerMinigames(new ActivityRegistry()).register<
          { question: string },
          { answer: string }
        >({
          code: 'teste.capital',
          title: 'Capital',
          source: 'quiz',
          minSeconds: 0,
          maxSeconds: 60,
          start: () => ({
            public: { question: 'Capital do Brasil?' },
            secret: { answer: 'GABARITO-brasilia' },
          }),
          grade: (secret, sub) => {
            if (typeof sub !== 'string') throw new DomainError('INVALID_SUBMISSION', 'Resposta inválida');
            return { score: `GABARITO-${sub}` === secret.answer ? 100 : 0 };
          },
        }),
      },
    });
    // Para o teste do limite por destino.
    void otpCodes;
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  const post = (url: string, payload: unknown, token?: string, headers: Record<string, string> = {}) =>
    app.inject({
      method: 'POST',
      url,
      payload: payload as object,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    });
  const get = (url: string, token?: string) =>
    app.inject({ method: 'GET', url, headers: token ? { authorization: `Bearer ${token}` } : {} });

  async function loginEmail(email: string) {
    const r = await post('/api/v1/auth/otp/request', { identifier: email });
    expect(r.statusCode).toBe(200);
    const v = await post('/api/v1/auth/otp/verify', {
      identifier: email,
      code: mail.inbox.get(email.toLowerCase()),
    });
    expect(v.statusCode).toBe(200);
    const cookie = v.cookies.find((c) => c.name === 'nd_rt')!;
    return { token: v.json().accessToken as string, refresh: cookie.value, body: v.json() };
  }
  const citizen = {
    name: 'Maria Cidadã',
    nickname: 'maria',
    bio: 'Olá',
    interests: ['economia'],
    trajectory: 'empresario',
    birthDate: '1990-05-10',
    acceptTerms: true,
  };

  it('config pública', async () => {
    const r = await get('/api/v1/config');
    expect(r.json()).toMatchObject({ minAge: 18, googleClientId: 'client-id', phoneOptional: true });
  });

  it('OTP por e-mail: o código nunca aparece na resposta e o cookie é httpOnly', async () => {
    const r = await post('/api/v1/auth/otp/request', { identifier: 'Maria@Exemplo.com' });
    expect(r.json()).toMatchObject({ sent: true, channel: 'email' });
    const code = mail.inbox.get('maria@exemplo.com')!;
    expect(r.body).not.toContain(code);
    const v = await post('/api/v1/auth/otp/verify', { identifier: 'maria@exemplo.com', code });
    expect(v.statusCode).toBe(200);
    expect(v.body).not.toContain(code);
    expect(v.json().onboarded).toBe(false);
    const ck = v.cookies.find((c) => c.name === 'nd_rt')!;
    expect(ck.httpOnly).toBe(true);
    expect(ck.sameSite).toBe('Strict');
    // código de uso único
    const again = await post('/api/v1/auth/otp/verify', { identifier: 'maria@exemplo.com', code });
    expect(again.json().code).toBe('OTP_INVALID');
  });

  it('5 tentativas erradas bloqueiam o código', async () => {
    await post('/api/v1/auth/otp/request', { identifier: 'tentativas@x.dev' });
    const good = mail.inbox.get('tentativas@x.dev')!;
    const bad = good === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const r = await post('/api/v1/auth/otp/verify', { identifier: 'tentativas@x.dev', code: bad });
      expect(r.json().code).toBe('OTP_INVALID');
    }
    const locked = await post('/api/v1/auth/otp/verify', { identifier: 'tentativas@x.dev', code: good });
    expect(locked.json().code).toBe('OTP_LOCKED');
  });

  it('no máximo 3 envios por hora por destino', async () => {
    for (let i = 0; i < 3; i++)
      expect((await post('/api/v1/auth/otp/request', { identifier: 'limite@x.dev' })).statusCode).toBe(200);
    const r = await post('/api/v1/auth/otp/request', { identifier: 'limite@x.dev' });
    expect(r.statusCode).toBe(429);
    expect(r.json().code).toBe('OTP_RATE_LIMITED');
  });

  it('cidadania: recusa menor de 18; emite DG, Đ500 e terreno; carteira e extrato', async () => {
    const { token } = await loginEmail('cidada@x.dev');
    expect((await get('/api/v1/wallet', token)).json().code).toBe('ONBOARDING_REQUIRED');
    const minor = await post('/api/v1/me/onboarding', { ...citizen, birthDate: '2010-01-01' }, token);
    expect(minor.statusCode).toBe(403);
    expect(minor.json().code).toBe('UNDERAGE');
    const ok = await post('/api/v1/me/onboarding', citizen, token);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().citizenNo).toMatch(/^DG-\d{6}$/);
    const me = (await get('/api/v1/me', token)).json();
    expect(me.profile).toMatchObject({
      trajectory: 'empresario',
      nationality: 'Democraciana',
      privacy: { showBalance: false },
    });
    expect(me.indicators).toMatchObject({
      ilc: { score: 100, cls: 'A' },
      icf: { score: 100 },
      pmc: 0,
      xp: 0,
    });
    // O XP da aba Cidadão é o de verdade, somando as carreiras.
    for (const career of ['cientista', 'jurista'])
      await db.insert(xpEvents).values({
        userId: me.user.id,
        career,
        source: 'quiz',
        xp: 15,
        day: '2026-01-01',
        idempotencyKey: `teste:${career}`,
      });
    expect((await get('/api/v1/me', token)).json().indicators.xp).toBe(30);
    const w = (await get('/api/v1/wallet', token)).json();
    expect(w.balanceCents).toBe(500_00);
    expect(w.plots).toHaveLength(1);
    const st = (await get('/api/v1/wallet/statement', token)).json();
    expect(st.items[0]).toMatchObject({ reason: 'citizen_opening', direction: 'in', amountCents: 500_00 });
  });

  it('foto do perfil: cada troca muda o endereço, para o aparelho não mostrar a anterior', async () => {
    const { token } = await loginEmail('cidada@x.dev');
    const send = async () => {
      const b = 'limite-de-teste';
      const r = await app.inject({
        method: 'POST',
        url: '/api/v1/me/avatar',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': `multipart/form-data; boundary=${b}`,
        },
        payload: `--${b}\r\nContent-Disposition: form-data; name="file"; filename="f.png"\r\nContent-Type: image/png\r\n\r\nx\r\n--${b}--\r\n`,
      });
      expect(r.statusCode).toBe(200);
      const me = (await get('/api/v1/me', token)).json();
      expect(me.profile.avatarUrl).toBe(r.json().avatarUrl);
      return r.json().avatarUrl as string;
    };
    const first = await send();
    const second = await send();
    expect(second).not.toBe(first);
    const img = await get(second);
    expect(img.statusCode).toBe(302);
    expect(img.headers.location).toContain(new URL(second, 'https://x').searchParams.get('v'));
  });

  it('apelido duplicado é recusado', async () => {
    const { token } = await loginEmail('outra@x.dev');
    const r = await post('/api/v1/me/onboarding', { ...citizen, nickname: 'MARIA' }, token);
    expect(r.json().code).toBe('NICKNAME_TAKEN');
  });

  it('telefone opcional: verificado pelo WhatsApp e, depois, códigos de login vão por lá (com volta ao e-mail)', async () => {
    const { token } = await loginEmail('fone@x.dev');
    const r = await post('/api/v1/me/phone', { phone: '(11) 98888-7777' }, token);
    expect(r.json()).toMatchObject({ channel: 'whatsapp' });
    const v = await post(
      '/api/v1/me/phone/verify',
      { phone: '11988887777', code: mail.inbox.get('5511988887777') },
      token,
    );
    expect(v.json()).toEqual({ phone: '5511988887777' });

    const viaWa = await post('/api/v1/auth/otp/request', { identifier: 'fone@x.dev' });
    expect(viaWa.json().channel).toBe('whatsapp');
    const byPhone = await post('/api/v1/auth/otp/verify', {
      identifier: 'fone@x.dev',
      code: mail.inbox.get('5511988887777'),
    });
    expect(byPhone.statusCode).toBe(200);

    mail.state.whatsappDown = true;
    const fallback = await post('/api/v1/auth/otp/request', { identifier: 'fone@x.dev' });
    expect(fallback.json().channel).toBe('email');
    mail.state.whatsappDown = false;

    const phoneLogin = await post('/api/v1/auth/otp/request', { identifier: '+55 11 98888-7777' });
    expect(phoneLogin.json().channel).toBe('whatsapp');
    const pl = await post('/api/v1/auth/otp/verify', {
      identifier: '11988887777',
      code: mail.inbox.get('5511988887777'),
    });
    expect(pl.statusCode).toBe(200);
  });

  it('entra pelo celular escrito com zero, com 00 55 ou sem o nono dígito, e nos dois passos', async () => {
    const { token } = await loginEmail('nono@x.dev');
    await post('/api/v1/me/phone', { phone: '21 98765-4321' }, token);
    await post(
      '/api/v1/me/phone/verify',
      { phone: '21 98765-4321', code: mail.inbox.get('5521987654321') },
      token,
    );
    const typed = ['021 98765-4321', '0055 21 98765-4321', '(21) 8765-4321'];
    for (const identifier of typed) {
      await db.delete(otpCodes);
      mail.inbox.delete('5521987654321');
      const r = await post('/api/v1/auth/otp/request', { identifier });
      expect(r.json(), identifier).toMatchObject({ sent: true, channel: 'whatsapp' });
      const code = mail.inbox.get('5521987654321');
      expect(code, identifier).toBeTruthy();
      const v = await post('/api/v1/auth/otp/verify', { identifier, code });
      expect(v.statusCode, identifier).toBe(200);
      const me = await get('/api/v1/me', v.json().accessToken);
      expect(me.json().user.email).toBe('nono@x.dev');
    }
  });

  it('número confirmado sem o nono dígito: quem escreve com o 9 recebe o código e entra', async () => {
    const { token } = await loginEmail('antigo@x.dev');
    await post('/api/v1/me/phone', { phone: '31 8765-1234' }, token);
    await post(
      '/api/v1/me/phone/verify',
      { phone: '31 8765-1234', code: mail.inbox.get('553187651234') },
      token,
    );
    mail.inbox.delete('553187651234');
    const identifier = '5531987651234';
    await post('/api/v1/auth/otp/request', { identifier });
    const code = mail.inbox.get('553187651234');
    expect(code).toBeTruthy();
    const v = await post('/api/v1/auth/otp/verify', { identifier, code });
    expect(v.statusCode).toBe(200);
    expect((await get('/api/v1/me', v.json().accessToken)).json().user.email).toBe('antigo@x.dev');

    // Com e sem o 9 é o mesmo celular: os envios por hora contam juntos.
    await post('/api/v1/auth/otp/request', { identifier: '553187651234' });
    await post('/api/v1/auth/otp/request', { identifier });
    const again = await post('/api/v1/auth/otp/request', { identifier: '553187651234' });
    expect(again.json().code).toBe('OTP_RATE_LIMITED');
  });

  it('número sem conta: responde igual e não envia', async () => {
    const before = mail.sent.length;
    const r = await post('/api/v1/auth/otp/request', { identifier: '11 97777-0000' });
    expect(r.json()).toMatchObject({ sent: true, channel: 'whatsapp' });
    expect(mail.sent.length).toBe(before);
  });

  it('refresh: rotação e reuso derrubam a família', async () => {
    const s = await loginEmail('rot@x.dev');
    const h = { 'x-nd-client': 'web' };
    const noHeader = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { nd_rt: s.refresh },
    });
    expect(noHeader.json().code).toBe('CLIENT_HEADER_REQUIRED');
    const r1 = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { nd_rt: s.refresh },
      headers: h,
    });
    expect(r1.statusCode).toBe(200);
    const next = r1.cookies.find((c) => c.name === 'nd_rt')!.value;
    const reuse = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { nd_rt: s.refresh },
      headers: h,
    });
    expect(reuse.json().code).toBe('REFRESH_REUSED');
    const dead = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { nd_rt: next },
      headers: h,
    });
    expect(dead.statusCode).toBe(401);
  });

  it('ícone do iPhone: entra com sessão própria e não derruba o Safari', async () => {
    const s = await loginEmail('icone@x.dev');
    const call = (url: string, cookies: Record<string, string>, client = 'web', auth = false) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/auth/${url}`,
        cookies,
        headers: { 'x-nd-client': client, ...(auth ? { authorization: `Bearer ${s.token}` } : {}) },
      });
    const cookie = (r: Awaited<ReturnType<typeof call>>, name: string) =>
      r.cookies.find((c) => c.name === name)?.value;
    expect((await call('handoff', {})).statusCode).toBe(401);
    const icon = cookie(await call('handoff', { nd_rt: s.refresh }, 'web', true), 'nd_icone')!;
    // O iPhone copia os dois cookies. O ícone troca o dele; o Safari segue com o seu.
    const both = { nd_rt: s.refresh, nd_icone: icon };
    const app1 = await call('refresh', both, 'icone');
    expect(app1.statusCode).toBe(200);
    expect(cookie(app1, 'nd_icone')).toBe('');
    const safari = await call('refresh', both);
    expect(safari.statusCode).toBe(200);
    const app2 = await call('refresh', { nd_rt: cookie(app1, 'nd_rt')! }, 'icone');
    expect(app2.statusCode).toBe(200);
    // Sair do Safari não tira do ícone, e um passe já usado não abre outra sessão.
    await call('logout', { nd_rt: cookie(safari, 'nd_rt')!, nd_icone: icon });
    expect((await call('refresh', { nd_rt: cookie(app2, 'nd_rt')! }, 'icone')).statusCode).toBe(200);
    // Passe que ninguém usou acaba quando a pessoa sai.
    const s2 = await loginEmail('icone@x.dev');
    const spare = cookie(
      await app.inject({
        method: 'POST',
        url: '/api/v1/auth/handoff',
        headers: { 'x-nd-client': 'web', authorization: `Bearer ${s2.token}` },
      }),
      'nd_icone',
    )!;
    await call('logout', { nd_rt: s2.refresh, nd_icone: spare });
    expect((await call('refresh', { nd_icone: spare }, 'icone')).statusCode).toBe(401);
  });

  it('Google: cria/vincula conta e recusa token inválido', async () => {
    const ok = await post('/api/v1/auth/google', { idToken: 'token-google-valido-123456' });
    expect(ok.statusCode).toBe(200);
    const bad = await post('/api/v1/auth/google', { idToken: 'token-google-invalido-xxxx' });
    expect(bad.json().code).toBe('GOOGLE_TOKEN_INVALID');
    const again = await loginEmail('gente@gmail.com');
    const me = (await get('/api/v1/me', again.token)).json();
    expect(me.avatarHint).toBe('https://foto');
  });

  it('admin via ADMIN_EMAILS; bloqueio derruba a sessão na hora; emissão exige chave', async () => {
    const admin = await loginEmail('chefe@nd.dev');
    const meAdmin = (await get('/api/v1/me', admin.token)).json();
    expect(meAdmin.user.roles).toContain('admin');

    const victim = await loginEmail('alvo@x.dev');
    const vid = (await get('/api/v1/me', victim.token)).json().user.id;
    expect((await get('/api/v1/admin/ledger/check', victim.token)).statusCode).toBe(403);

    const b = await post(`/api/v1/admin/users/${vid}/block`, { reason: 'teste de bloqueio' }, admin.token);
    expect(b.statusCode).toBe(200);
    const after = await get('/api/v1/me', victim.token);
    expect(after.statusCode).toBe(403);
    expect(after.json().code).toBe('ACCOUNT_BLOCKED');
    const rf = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { nd_rt: victim.refresh },
      headers: { 'x-nd-client': 'web' },
    });
    expect(rf.statusCode).toBe(401);
    const relog = await post('/api/v1/auth/otp/request', { identifier: 'alvo@x.dev' });
    const relogV = await post('/api/v1/auth/otp/verify', {
      identifier: 'alvo@x.dev',
      code: mail.inbox.get('alvo@x.dev'),
    });
    expect(relog.statusCode).toBe(200);
    expect(relogV.json().code).toBe('ACCOUNT_BLOCKED');

    const noKey = await post(
      '/api/v1/admin/issuance',
      { amountCents: 100, justification: 'Reforço de caixa do Tesouro' },
      admin.token,
    );
    expect(noKey.json().code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    const iss = await post(
      '/api/v1/admin/issuance',
      { amountCents: 100, justification: 'Reforço de caixa do Tesouro' },
      admin.token,
      { 'idempotency-key': 'ato-0002' },
    );
    expect(iss.json().created).toBe(true);
    const dup = await post(
      '/api/v1/admin/issuance',
      { amountCents: 100, justification: 'Reforço de caixa do Tesouro' },
      admin.token,
      { 'idempotency-key': 'ato-0002' },
    );
    expect(dup.json().created).toBe(false);
    const chk = (await get('/api/v1/admin/ledger/check', admin.token)).json();
    expect(chk.ok).toBe(true);
    expect(chk.circulatingCents).toBe(chk.issuedCents);

    const st = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/settings/prbc.guaranteed_daily',
      payload: { value: 15_00, reason: 'ajuste de teste' },
      headers: { authorization: `Bearer ${admin.token}` },
    });
    expect(st.statusCode).toBe(200);
    const cfg = (await get('/api/v1/config')).json();
    expect(cfg.guaranteedDailyCents).toBe(15_00);

    // Valores inválidos são recusados pelo servidor, com mensagem em português.
    const patch = (key: string, value: unknown) =>
      app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/settings/${key}`,
        payload: { value, reason: 'teste de validação' },
        headers: { authorization: `Bearer ${admin.token}` },
      });
    expect((await patch('accelerators.parcel_divisor', 0)).json().code).toBe('SETTING_INVALID');
    expect((await patch('rewards.quiz_daily_cap', -1)).json().code).toBe('SETTING_INVALID');
    expect((await patch('rewards.quiz_daily_cap', '50')).json().code).toBe('SETTING_INVALID');
    const badLevels = await patch('cnp.build_levels', [
      { level: 2, name: 'Casa', costCents: 1, seconds: 3600 },
    ]);
    expect(badLevels.statusCode).toBe(400);
    expect(
      (
        await patch('cnp.build_levels', [
          { level: 1, name: 'Casa simples', costCents: 300_00, seconds: 3 * 3600 },
        ])
      ).statusCode,
    ).toBe(200);
  });

  it('atividades: gabarito fica no servidor, o valor vem da Configuração, partida só fecha uma vez', async () => {
    const u = await loginEmail('jogadora@x.dev');
    expect((await post('/api/v1/activities/teste.capital/sessions', {}, u.token)).statusCode).toBe(403);
    expect(
      (await post('/api/v1/me/onboarding', { ...citizen, nickname: 'jogadora' }, u.token)).statusCode,
    ).toBe(200);

    const list = (await get('/api/v1/activities', u.token)).json();
    expect(list.items).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'teste.capital', baseRewardCents: 30_00 })]),
    );

    const s = await post('/api/v1/activities/teste.capital/sessions', {}, u.token);
    expect(s.statusCode).toBe(200);
    expect(s.body).not.toContain('GABARITO');
    const id = s.json().sessionId as string;

    const bad = await post(`/api/v1/sessions/${id}/finish`, { submission: 42 }, u.token);
    expect(bad.json().code).toBe('INVALID_SUBMISSION');
    const f = await post(
      `/api/v1/sessions/${id}/finish`,
      { submission: 'brasilia', rewardCents: 999_999_00, score: 100, amountCents: 1 },
      u.token,
    );
    expect(f.statusCode).toBe(200);
    expect(f.json().reward).toMatchObject({ grantedCents: 30_00, complementaryCents: 10_00 });
    const again = await post(`/api/v1/sessions/${id}/finish`, { submission: 'brasilia' }, u.token);
    expect(again.statusCode).toBe(409);
    expect(again.json().code).toBe('SESSION_CLOSED');

    expect((await get('/api/v1/rewards/today', u.token)).json()).toMatchObject({
      earnedCents: 30_00,
      capCents: 300_00,
      complementaryPaid: true,
      weekActiveDays: 1,
    });
    expect((await post('/api/v1/activities/nao.existe/sessions', {}, u.token)).statusCode).toBe(404);
    expect((await get('/api/v1/admin/economy', u.token)).statusCode).toBe(403);

    const admin = await loginEmail('chefe@nd.dev');
    const eco = (await get('/api/v1/admin/economy?days=7', admin.token)).json();
    expect(eco.days[0].rewardsBySource.quiz).toMatchObject({ granted: 30_00, count: 1 });
    expect(eco.issuedCents).toBeGreaterThanOrEqual(10_000_000_00);
  });

  it('mini jogos: catálogo, banco pelo admin e partida do despacho pela API', async () => {
    const u = await loginEmail('despachante@x.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'despachante' }, u.token);
    const admin = await loginEmail('conteudo@nd.dev');
    const req = (method: 'PATCH', url: string, payload: unknown, token: string) =>
      app.inject({ method, url, payload: payload as object, headers: { authorization: `Bearer ${token}` } });

    const before = (await get('/api/v1/minigames', u.token)).json().items as { id: string; ready: boolean }[];
    expect(before.map((m) => [m.id, m.ready])).toEqual([
      ['quiz_diario', false],
      ['quiz', false],
      ['despacho', false],
      ['memoria', true],
      ...[
        'fronteira',
        'obras',
        'feira',
        'baloes',
        'corrida',
        'carga',
        'pistas',
        'transito',
        'fumaca',
        'vistoria',
        'coleta',
        'separacao',
        'plantao',
        'raiox',
        'trajeto',
        'ponto',
        'indicacao',
        'troco',
      ].map((id) => [id, true]),
      ...[
        'dados',
        'rede',
        'bau',
        'preco',
        'contradicao',
        'campo',
        'mistura',
        'ponte',
        'linha',
        'banco',
        'acordo',
        'radar',
      ].map((id) => [id, true]),
    ]);
    expect((await post('/api/v1/admin/minigames/bank', {}, u.token)).statusCode).toBe(403);
    expect((await post('/api/v1/admin/minigames/bank', {}, admin.token)).json().added).toBeGreaterThan(50);
    const games = (await get('/api/v1/minigames', u.token)).json().items as {
      id: string;
      ready: boolean;
      building: string;
      baseRewardCents: number;
    }[];
    expect(games.find((g) => g.id === 'despacho')).toMatchObject({
      ready: true,
      building: 'ministerio',
      baseRewardCents: 20_00,
    });
    expect(games.find((g) => g.id === 'quiz_diario')).toMatchObject({
      ready: true,
      rewardKind: 'democratas_por_acerto',
      perHitCents: 10_00,
      paidLeft: 1,
    });
    expect(games.find((g) => g.id === 'quiz')).toMatchObject({ rewardKind: 'aceleradores', paidLeft: 1 });

    // Obras e aceleradores: o cidadão vê os níveis e o inventário; o servidor cobra e calcula.
    const builds = (await get('/api/v1/builds', u.token)).json();
    expect(builds.levels[0]).toMatchObject({ level: 1, name: 'Casa simples' });
    expect(builds.plots[0]).toMatchObject({ level: 0, placed: false });
    expect(builds.accelerators.universal).toBe(0);
    const notPlaced = await post('/api/v1/builds', { plotId: builds.plots[0].plotId }, u.token);
    expect(notPlaced.json().code).toBe('PLOT_NOT_PLACED');
    expect((await get('/api/v1/accelerators', u.token)).json().history).toEqual([]);

    // Empresas (doc 14): configuração e Mercado do dia vêm do servidor; sem saldo, nada é aberto.
    const cos = (await get('/api/v1/companies', u.token)).json();
    expect(cos.companies).toEqual([]);
    expect(cos.config).toMatchObject({ lotPriceCents: 100_00, maxPerCitizen: 1, icBps: 500, ileBps: 1000 });
    expect(cos.market.map((m: { product: string }) => m.product)).toEqual(PRODUCT_IDS);
    expect((await post('/api/v1/companies', { name: 'X', activity: 'fazenda' }, u.token)).json().code).toBe(
      'BAD_NAME',
    );
    expect((await post('/api/v1/companies', { name: 'Fazenda', activity: 'mina' }, u.token)).statusCode).toBe(
      400,
    );

    const s = await post('/api/v1/activities/minigame.despacho/sessions', {}, u.token);
    expect(s.statusCode).toBe(200);
    expect(s.body).not.toMatch(/explanation|"decision"/);
    expect(s.json().public.cases).toHaveLength(5);

    const bad = await post(
      '/api/v1/admin/minigames/items',
      { game: 'despacho', payload: { title: 'x' } },
      admin.token,
    );
    expect(bad.json().code).toBe('INVALID_ITEM');
    const items = (await get('/api/v1/admin/minigames/items?game=quiz', admin.token)).json().items as {
      id: string;
    }[];
    const off = await req(
      'PATCH',
      `/api/v1/admin/minigames/items/${items[0]!.id}`,
      { active: false },
      admin.token,
    );
    expect(off.json().active).toBe(false);
  });

  it('mundo: cidadão vê, só admin modela; regras e auditoria valem', async () => {
    const admin = await loginEmail('chefe@nd.dev');
    if (!(await get('/api/v1/me', admin.token)).json().onboarded)
      await post('/api/v1/me/onboarding', { ...citizen, nickname: 'chefe' }, admin.token);
    const u = await loginEmail('jogadora@x.dev');
    const patch = (url: string, payload: unknown, token: string) =>
      app.inject({
        method: 'PATCH',
        url,
        payload: payload as object,
        headers: { authorization: `Bearer ${token}` },
      });
    const del = (url: string, token: string) =>
      app.inject({ method: 'DELETE', url, headers: { authorization: `Bearer ${token}` } });

    expect((await get('/api/v1/world', u.token)).json()).toMatchObject({ size: 50, objects: [] });
    expect(
      (await post('/api/v1/admin/world/objects', { kind: 'casa', x: 1, y: 1 }, u.token)).statusCode,
    ).toBe(403);

    const placed = await post(
      '/api/v1/admin/world/objects',
      { kind: 'escola', x: 0, y: 0, label: 'Escola Central' },
      admin.token,
    );
    expect(placed.statusCode).toBe(200);
    const id = placed.json().id as string;
    expect(
      (await post('/api/v1/admin/world/objects', { kind: 'casa', x: 2, y: 1 }, admin.token)).json().code,
    ).toBe('OVERLAP');
    expect(
      (await post('/api/v1/admin/world/objects', { kind: 'casa', x: 50, y: 1 }, admin.token)).statusCode,
    ).toBe(400);
    expect(
      (await post('/api/v1/admin/world/objects', { kind: 'ovni', x: 5, y: 5 }, admin.token)).statusCode,
    ).toBe(400);

    // Girar a escola: passa a ocupar 2×3.
    expect((await patch(`/api/v1/admin/world/objects/${id}`, { rot: 1 }, admin.token)).json()).toMatchObject({
      rot: 1,
    });
    expect(
      (await post('/api/v1/admin/world/objects', { kind: 'casa', x: 2, y: 0 }, admin.token)).statusCode,
    ).toBe(200);
    expect((await patch(`/api/v1/admin/world/objects/${id}`, { rot: 0 }, admin.token)).json().code).toBe(
      'OVERLAP',
    );
    expect((await del(`/api/v1/admin/world/objects/${id}`, u.token)).statusCode).toBe(403);
    expect((await del(`/api/v1/admin/world/objects/${id}`, admin.token)).statusCode).toBe(200);

    // Modelo inicial: recusa com o mapa ocupado, a não ser que confirme.
    expect((await post('/api/v1/admin/world/template', {}, admin.token)).json().code).toBe('WORLD_NOT_EMPTY');
    const t = await post('/api/v1/admin/world/template', { replace: true }, admin.token);
    expect(t.json().added).toBeGreaterThan(200);
    const world = (await get('/api/v1/world', u.token)).json();
    expect(world.objects).toHaveLength(t.json().added);
    expect(world.objects.filter((o: { kind: string }) => o.kind === 'palacio')).toHaveLength(1);

    // Terreno do cidadão: nasce sem lugar, ele escolhe um lote livre; o admin não substitui mais o bairro.
    expect(world.myPlots).toEqual([expect.objectContaining({ objectId: null })]);
    expect(world.waitingPlots).toBeNull();
    expect((await get('/api/v1/world', admin.token)).json().waitingPlots).toBeGreaterThanOrEqual(1);
    const claim = await post('/api/v1/world/plots/claim', {}, u.token);
    expect(claim.statusCode).toBe(200);
    const after = (await get('/api/v1/world', u.token)).json();
    expect(after.myPlots[0].objectId).toBe(claim.json().objectId);
    expect(after.plots).toEqual([expect.objectContaining({ objectId: claim.json().objectId, mine: true })]);
    expect((await post('/api/v1/world/plots/claim', {}, u.token)).json().code).toBe('PLOT_ALREADY_PLACED');
    expect((await del(`/api/v1/admin/world/objects/${claim.json().objectId}`, admin.token)).json().code).toBe(
      'LOT_OWNED',
    );
    expect((await post('/api/v1/admin/world/template', { replace: true }, admin.token)).json().code).toBe(
      'WORLD_HAS_OWNERS',
    );

    // Mudar de lugar: uma vez grátis. A troca do mapa é só do admin, e aqui o bairro novo já foi carregado.
    const lot = after.objects.find(
      (o: { id: string; kind: string }) => o.kind === 'lote' && o.id !== claim.json().objectId,
    );
    const move = () =>
      post('/api/v1/world/plots/move', { cnp: after.myPlots[0].cnp, objectId: lot.id }, u.token);
    expect((await move()).json()).toEqual({ objectId: lot.id });
    expect((await move()).json().code).toBe('NO_MOVES');
    expect((await get('/api/v1/admin/world/growth', u.token)).statusCode).toBe(403);
    expect((await post('/api/v1/admin/world/growth', {}, u.token)).statusCode).toBe(403);
    expect((await get('/api/v1/admin/world/growth', admin.token)).json().code).toBe('WORLD_ALREADY_GROWN');
  });

  it('eventos: só a administração cria, convoca e vê nomes; o cidadão se inscreve', async () => {
    const admin = await loginEmail('agenda@nd.dev');
    const u = await loginEmail('evento@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'evento_um' }, u.token);
    const body = {
      title: 'Plenária aberta',
      category: 'civico',
      startsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      durationMinutes: 60,
      maxParticipants: 5,
      url: null,
    };
    expect((await post('/api/v1/admin/events', body, u.token)).statusCode).toBe(403);
    expect(
      (await post('/api/v1/admin/events', { ...body, url: 'javascript:alert(1)' }, admin.token)).statusCode,
    ).toBe(400);
    const { id } = (await post('/api/v1/admin/events', body, admin.token)).json();
    const join = await app.inject({
      method: 'PUT',
      url: `/api/v1/events/${id}/enrollment`,
      headers: { authorization: `Bearer ${u.token}` },
      payload: { going: true },
    });
    expect(join.json()).toEqual({ going: true, count: 1 });
    const seen = (await get('/api/v1/events', u.token)).json();
    expect(seen.next[0]).toMatchObject({ id, mine: true, count: 1 });
    expect(seen).not.toHaveProperty('group');
    expect((await get(`/api/v1/admin/events/${id}/people`, u.token)).statusCode).toBe(403);
    const call = { text: 'Venham à plenária de sábado', group: true };
    expect((await post(`/api/v1/admin/events/${id}/call`, call, u.token)).statusCode).toBe(403);
    mail.state.whatsappDown = true;
    const down = await post(`/api/v1/admin/events/${id}/call`, call, admin.token);
    mail.state.whatsappDown = false;
    expect(down.statusCode).toBe(502);
    expect(down.body).not.toContain('detalhe interno');
    expect((await post(`/api/v1/admin/events/${id}/call`, call, admin.token)).json()).toEqual({
      people: 1,
      group: true,
    });
    expect(mail.group).toEqual([call.text]);
  });

  it('teste do jogo dos espiões: o link só alcança as salas e só a administração o cria', async () => {
    const u = await loginEmail('evento@nd.dev');
    const admin = await loginEmail('agenda@nd.dev');
    const body = { label: 'Amigos', days: 7 };
    expect((await post('/api/v1/admin/spy-tests/links', body, u.token)).statusCode).toBe(403);
    expect((await get('/api/v1/admin/spy-tests')).statusCode).toBe(401);
    expect(
      (await post('/api/v1/admin/spy-tests/links', { ...body, days: 999 }, admin.token)).statusCode,
    ).toBe(400);
    const { token } = (await post('/api/v1/admin/spy-tests/links', body, admin.token)).json();
    expect((await post('/api/v1/spy/teste', { token })).json()).toEqual({ label: 'Amigos', online: false });
    expect((await post('/api/v1/spy/teste', { token: 'x'.repeat(32) })).statusCode).toBe(404);
    // Não é uma sessão: nada do app se abre com ele.
    expect((await get('/api/v1/me', token)).statusCode).toBe(401);
    expect((await get('/api/v1/spy', token)).statusCode).toBe(401);
  });

  it('Infiltrados: aparência é do próprio cidadão; painel, denúncias e convocação só da administração', async () => {
    const u = await loginEmail('evento@nd.dev');
    const admin = await loginEmail('agenda@nd.dev');
    expect((await get('/api/v1/spy/look')).statusCode).toBe(401);
    const r = await get('/api/v1/spy/look', u.token);
    expect(r.statusCode).toBe(200);
    expect(r.json().look).toMatchObject({ uniform: 'recruta', paint: 'padrao', head: 'nenhum', seat: null });
    for (const path of ['/api/v1/admin/spy', '/api/v1/admin/spy/reports']) {
      expect((await get(path, u.token)).statusCode).toBe(403);
      expect((await get(path, admin.token)).statusCode).toBe(200);
    }
    const call = { text: 'Vai começar uma partida' };
    expect((await post('/api/v1/admin/spy/call', call, u.token)).statusCode).toBe(403);
    const id = '00000000-0000-4000-8000-000000000000';
    const no = { decision: 'procedente', note: 'Sem motivo' };
    expect((await post(`/api/v1/admin/spy/reports/${id}/decide`, no, u.token)).statusCode).toBe(403);
    expect((await post(`/api/v1/admin/spy/reports/${id}/decide`, no, admin.token)).statusCode).toBe(404);
  });

  it('bairro: o cidadão vê, vota e ajuda só com o bairro aberto; cancelar obra é da administração', async () => {
    const u = await loginEmail('vizinho@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'vizinho_um' }, u.token);
    const admin = await loginEmail('conteudo@nd.dev');
    expect((await get('/api/v1/town')).statusCode).toBe(401);
    const seen = await get('/api/v1/town', u.token);
    expect(seen.statusCode).toBe(200);
    expect(seen.json()).toMatchObject({ open: false, bonusPct: 0, poll: null, admin: null });
    expect((await get('/api/v1/town', admin.token)).json().admin).not.toBeNull();
    // Os botões de administrar gravam parâmetros: sem motivo o servidor recusa.
    const set = (key: string, payload: object) =>
      app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/settings/${key}`,
        payload,
        headers: { authorization: `Bearer ${admin.token}` },
      });
    expect((await set('town.open', { value: 1 })).json().code).toBe('VALIDATION_ERROR');
    for (const [value, reason] of [
      [1, 'Tela do bairro: Bairro aberto'],
      [0, 'Tela do bairro: Bairro pausado'],
    ] as const) {
      expect((await set('town.open', { value, reason })).statusCode).toBe(200);
      expect((await get('/api/v1/town', u.token)).json().open).toBe(value === 1);
    }
    const id = '00000000-0000-4000-8000-000000000000';
    const gift = { companyId: id, product: 'tabua', qty: 10, key: id };
    expect((await post(`/api/v1/town/polls/${id}/vote`, { work: 'caixa' }, u.token)).statusCode).toBe(404);
    expect((await post(`/api/v1/town/polls/${id}/vote`, { work: 'castelo' }, u.token)).statusCode).toBe(400);
    expect((await post(`/api/v1/town/works/${id}/material`, gift, u.token)).statusCode).toBe(404);
    for (const bad of [{ qty: -1 }, { qty: 1.5 }, { product: 'pao' }])
      expect((await post(`/api/v1/town/works/${id}/material`, { ...gift, ...bad }, u.token)).statusCode).toBe(
        400,
      );
    expect((await post(`/api/v1/town/works/${id}/work`, {}, u.token)).statusCode).toBe(404);
    expect((await post(`/api/v1/admin/town/works/${id}/cancel`, {}, u.token)).statusCode).toBe(403);
    expect((await post(`/api/v1/admin/town/works/${id}/cancel`, {}, admin.token)).statusCode).toBe(404);
  });

  it('aeroporto: o cidadão vê; sem o prédio ninguém manda; o valor nunca vem do aparelho', async () => {
    const u = await loginEmail('piloto@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'piloto_um' }, u.token);
    expect((await get('/api/v1/airport')).statusCode).toBe(401);
    const seen = (await get('/api/v1/airport', u.token)).json();
    expect(seen).toMatchObject({ open: false, airport: null, level: 0, flights: [], waiting: null });
    const id = '00000000-0000-4000-8000-000000000000';
    const send = `/api/v1/airport/flights/${id}/send`;
    expect((await post(send, { companyId: id, key: id })).statusCode).toBe(401);
    expect((await post(send, { companyId: id, key: id }, u.token)).statusCode).toBe(404);
    expect((await post(send, { companyId: id, key: 'x' }, u.token)).statusCode).toBe(400);
  });

  it('porto: o cidadão vê tudo; fechado, ninguém embarca nem compra; o valor nunca vem do aparelho', async () => {
    const u = await loginEmail('marujo@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'marujo_um' }, u.token);
    expect((await get('/api/v1/port')).statusCode).toBe(401);
    const seen = (await get('/api/v1/port', u.token)).json();
    expect(seen).toMatchObject({ open: false, port: null, station: null, ships: [], waiting: null });
    expect(seen.imports).toHaveLength(8);
    expect((await get('/api/v1/world', u.token)).json().port).toMatchObject({ open: false, ships: [] });
    const id = '00000000-0000-4000-8000-000000000000';
    const box = { companyId: id, qty: 10, key: id };
    expect((await post(`/api/v1/port/ships/${id}/load`, box, u.token)).statusCode).toBe(404);
    for (const bad of [{ qty: 0 }, { qty: 1.5 }, { key: 'x' }])
      expect((await post(`/api/v1/port/ships/${id}/load`, { ...box, ...bad }, u.token)).statusCode).toBe(400);
    const plan = { companyId: id, hours: [8], keepQty: 100 };
    expect((await post('/api/v1/port/train', plan, u.token)).statusCode).toBeGreaterThanOrEqual(404);
    expect((await post('/api/v1/port/train', { ...plan, keepQty: 7 }, u.token)).statusCode).toBe(400);
    const buy = await post('/api/v1/port/imports/gnomo/buy', { priceCents: 1 }, u.token);
    expect(buy.json()).toMatchObject({ code: 'PORT_CLOSED' });
    expect((await post('/api/v1/port/imports/dragao/buy', {}, u.token)).statusCode).toBe(400);
  });

  it('enfeites de móveis: abrem sem o porto, e só com empresa e enfeite de verdade', async () => {
    const u = await loginEmail('moveis@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'moveis_um' }, u.token);
    expect((await get('/api/v1/ornaments')).statusCode).toBe(401);
    const seen = (await get('/api/v1/ornaments', u.token)).json();
    expect(seen).toMatchObject({ mine: [], companies: [], plots: [] });
    expect(seen.furniture).toHaveLength(4);
    // Nada aberto pela administração: as novidades não anunciam o bairro nem o porto.
    expect((await get('/api/v1/today', u.token)).json().open).toEqual([]);
    const companyId = crypto.randomUUID();
    expect((await post('/api/v1/ornaments/banco/make', { companyId }, u.token)).statusCode).toBe(404);
    expect((await post('/api/v1/ornaments/gnomo/make', { companyId }, u.token)).statusCode).toBe(400);
    expect((await post('/api/v1/ornaments/banco/place', { plotId: null }, u.token)).statusCode).toBe(404);
    expect((await post('/api/v1/ornaments/trono/place', { plotId: null }, u.token)).statusCode).toBe(400);
  });

  it('ocorrências: cidadão vê a lista; importar perguntas é só da administração e não repete', async () => {
    const u = await loginEmail('ronda@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'ronda_um' }, u.token);
    const admin = await loginEmail('provas@nd.dev');
    expect((await get('/api/v1/town/incidents')).statusCode).toBe(401);
    expect((await get('/api/v1/town/incidents', u.token)).json()).toMatchObject({ open: false, items: [] });
    const q = {
      career: 'jurista',
      question: 'Pergunta de teste?',
      options: ['a', 'b', 'c', 'd'],
      explanation: 'Explicação do teste.',
    };
    const file = { questions: [q] };
    expect((await post('/api/v1/admin/careers/import', file, u.token)).statusCode).toBe(403);
    expect((await post('/api/v1/admin/careers/import', {}, admin.token)).statusCode).toBe(400);
    expect(
      (await post('/api/v1/admin/careers/import', { questions: [{ ...q, career: 'pirata' }] }, admin.token))
        .statusCode,
    ).toBe(400);
    const first = await post('/api/v1/admin/careers/import', file, admin.token);
    expect(first.json()).toMatchObject({ questions: 1, library: 0 });
    const again = await post('/api/v1/admin/careers/import', file, admin.token);
    expect(again.json()).toMatchObject({ questions: 0, library: 0 });
  });

  it('aviões: recado só da administração, com limite, e aparece no Mundo de todos', async () => {
    const u = await loginEmail('piloto@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'piloto_um' }, u.token);
    const admin = await loginEmail('provas@nd.dev');
    const url = '/api/v1/admin/town/banners';
    expect((await post(url, { text: 'Oi, nação', hours: 6 }, u.token)).statusCode).toBe(403);
    expect((await post(url, { text: 'a'.repeat(41), hours: 6 }, admin.token)).json().code).toBe(
      'BANNER_TEXT',
    );
    expect((await post(url, { text: 'Oi, nação', hours: 0 }, admin.token)).statusCode).toBe(400);
    const made = await post(url, { text: '  Oi,   nação ', hours: 6 }, admin.token);
    expect(made.json()).toMatchObject({ text: 'Oi, nação' });
    const seen = (await get('/api/v1/world', u.token)).json();
    expect(seen.techs).toEqual([]);
    expect(seen.planes).toMatchObject({ minutes: 5, messages: [{ text: 'Oi, nação', route: null }] });
    expect((await post(`${url}/${made.json().id}/end`, {}, admin.token)).json()).toEqual({ ended: true });
    expect((await get('/api/v1/world', u.token)).json().planes.messages).toEqual([]);
  });

  it('empresa que cresce: só o dono amplia, e etapa ou destino fora da lista não passam', async () => {
    const u = await loginEmail('moleira@nd.dev');
    await post('/api/v1/me/onboarding', { ...citizen, nickname: 'moleira_um' }, u.token);
    const url = `/api/v1/companies/${crypto.randomUUID()}`;
    expect((await post(`${url}/stages`, { activity: 'moinho' }, u.token)).statusCode).toBe(404);
    expect((await post(`${url}/keep`, { activity: 'fazenda', keepPct: 50 }, u.token)).statusCode).toBe(404);
    expect((await post(`${url}/runs`, { activity: 'moinho' }, u.token)).statusCode).toBe(404);
    expect((await get(`${url}/worth?activity=moinho`, u.token)).statusCode).toBe(404);
    expect((await post(`${url}/stages`, { activity: 'mina' }, u.token)).statusCode).toBe(400);
    expect((await post(`${url}/keep`, { activity: 'fazenda', keepPct: 30 }, u.token)).statusCode).toBe(400);
    expect((await post(`${url}/recipe`, { activity: 'padaria', special: true }, u.token)).statusCode).toBe(
      404,
    );
    expect((await post(`${url}/recipe`, { activity: 'padaria' }, u.token)).statusCode).toBe(400);
    expect((await post(`${url}/machines`, {}, u.token)).statusCode).toBe(404);
    expect((await post(`${url}/machines`, {})).statusCode).toBe(401);
    expect((await post(`${url}/stages`, { activity: 'moinho' })).statusCode).toBe(401);
  });

  it('manutenção: fecha para os jogadores, a administração entra, e fica na auditoria', async () => {
    const u = await loginEmail('parado@nd.dev');
    const admin = await loginEmail('conteudo@nd.dev');
    const put = (payload: object, token: string) =>
      app.inject({
        method: 'PUT',
        url: '/api/v1/admin/maintenance',
        payload,
        headers: { authorization: `Bearer ${token}` },
      });
    expect((await put({ on: true, message: '' }, u.token)).statusCode).toBe(403);
    expect((await put({ on: true, message: 'Voltamos às 15h' }, admin.token)).statusCode).toBe(200);
    try {
      const closed = await get('/api/v1/me', u.token);
      expect(closed.statusCode).toBe(503);
      expect(closed.json()).toMatchObject({ code: 'MAINTENANCE', details: { message: 'Voltamos às 15h' } });
      expect((await get('/api/v1/me')).statusCode).toBe(503);
      expect((await get('/api/v1/me', admin.token)).statusCode).toBe(200);
      // Token vencido ou inválido: 401, para o app renovar a sessão do admin.
      expect((await get('/api/v1/me', 'invalido')).statusCode).toBe(401);
      // Aberto para todos: saber que está fechado, a configuração pública e entrar na conta.
      expect((await get('/api/v1/maintenance')).json()).toMatchObject({
        on: true,
        message: 'Voltamos às 15h',
      });
      expect((await get('/api/v1/config')).statusCode).toBe(200);
      expect((await post('/api/v1/auth/otp/request', { identifier: 'xx1' })).statusCode).toBe(400);
      expect((await get('/api/health')).statusCode).toBe(200);
    } finally {
      expect((await put({ on: false, message: '' }, admin.token)).statusCode).toBe(200);
    }
    expect((await get('/api/v1/me', u.token)).statusCode).toBe(200);
    const log = await db.select().from(auditLog).where(eq(auditLog.action, 'maintenance.updated'));
    expect(log.map((l) => (l.newData as { on: boolean }).on)).toEqual([true, false]);
  });

  it('sem token: 401 no formato padrão', async () => {
    const r = await get('/api/v1/me');
    expect(r.statusCode).toBe(401);
    expect(r.json()).toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});
