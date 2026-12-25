import {
  accountBalances,
  createDb,
  ledgerEntries,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  completeOnboarding,
  DomainError,
  openAccount,
  payGuaranteedIncome,
  statement,
  systemAccountId,
  transfer,
  walletSummary,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const NOW = new Date('2026-12-17T15:00:00Z');
const adult = (over = 0) => `${2026 - 18 - over}-12-17`;

describe.skipIf(!baseUrl)('core (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;

  async function newUser(email?: string) {
    const [u] = await db
      .insert(users)
      .values({ email: email ?? `u${++n}@teste.dev` })
      .returning({ id: users.id });
    return u!.id;
  }
  const onboarding = (birthDate = adult(2)) => ({
    name: 'Fulano de Tal',
    nickname: 'fulano',
    bio: '',
    interests: ['economia'],
    trajectory: 'cidadao' as const,
    birthDate,
  });

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'core');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
  });
  afterAll(() => pool.end());

  it('emissão inicial acontece uma única vez', async () => {
    expect((await bootstrapState(db)).genesisCreated).toBe(true);
    expect((await bootstrapState(db)).genesisCreated).toBe(false);
    const treasury = await systemAccountId(db, 'treasury');
    // Emissão de Đ10 milhões: 80% Reserva, 15% Tesouro e 5% fundo do Mercado Nacional (doc 40, etapa 2).
    expect(await balanceOf(db, treasury)).toBe(1_500_000_00);
    expect(await balanceOf(db, await systemAccountId(db, 'bcd_reserve'))).toBe(8_000_000_00);
    expect(await balanceOf(db, await systemAccountId(db, 'npc_fund'))).toBe(500_000_00);
  });

  it('reinicia com o Tesouro acima da parte dele e com o parâmetro da emissão mudado', async () => {
    const [treasury, npc] = [await systemAccountId(db, 'treasury'), await systemAccountId(db, 'npc_fund')];
    const swap = (from: string, to: string, idempotencyKey: string) =>
      db.transaction((tx) =>
        transfer(tx, {
          from,
          to,
          amountCents: 77_00,
          reason: 'adjustment',
          description: 't',
          idempotencyKey,
        }),
      );
    const issuance = eq(settings.key, 'bcd.initial_issuance');
    await swap(npc, treasury, 'boot-up');
    await db.update(settings).set({ value: 2_000_000_000 }).where(issuance);
    expect((await bootstrapState(db)).genesisCreated).toBe(false);
    expect(await balanceOf(db, treasury)).toBe(1_500_077_00);
    await db.update(settings).set({ value: 1_000_000_000 }).where(issuance);
    await swap(treasury, npc, 'boot-down');
  });

  it('emite a cidadania: DG-000001, Đ500 e 1 terreno; repetir não duplica', async () => {
    const id = await newUser();
    const r = await completeOnboarding(db, id, onboarding(), { tz: TZ, now: NOW });
    expect(r.citizenNo).toBe('DG-000001');
    expect(r.plots).toEqual(['CNP-000001']);
    expect(await balanceOf(db, r.accountId)).toBe(500_00);
    const again = await completeOnboarding(db, id, onboarding(), { tz: TZ, now: NOW });
    expect(again.alreadyDone).toBe(true);
    expect(again.citizenNo).toBe('DG-000001');
    expect(await balanceOf(db, r.accountId)).toBe(500_00);
  });

  it('recusa menor de 18 anos e aceita quem faz 18 hoje', async () => {
    const minor = await newUser();
    const tomorrow18 = '2008-12-18';
    await expect(
      completeOnboarding(db, minor, onboarding(tomorrow18), { tz: TZ, now: NOW }),
    ).rejects.toMatchObject({
      code: 'UNDERAGE',
    });
    expect(await citizenAccountId(db, minor)).toBeNull();
    const today18 = await newUser();
    await expect(
      completeOnboarding(db, today18, onboarding('2008-12-17'), { tz: TZ, now: NOW }),
    ).resolves.toBeTruthy();
  });

  it('saldo insuficiente e chave de idempotência com dados diferentes são recusados', async () => {
    const a = await openAccount(db, { kind: 'citizen', name: 'A' });
    const b = await openAccount(db, { kind: 'citizen', name: 'B' });
    await expect(
      db.transaction((tx) =>
        transfer(tx, {
          from: a,
          to: b,
          amountCents: 1,
          reason: 'transfer',
          description: 't',
          idempotencyKey: 'k1',
        }),
      ),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
    const treasury = await systemAccountId(db, 'treasury');
    const base = { reason: 'transfer' as const, description: 't', idempotencyKey: 'k2' };
    await db.transaction((tx) => transfer(tx, { ...base, from: treasury, to: a, amountCents: 100 }));
    const dup = await db.transaction((tx) =>
      transfer(tx, { ...base, from: treasury, to: a, amountCents: 100 }),
    );
    expect(dup.created).toBe(false);
    await expect(
      db.transaction((tx) => transfer(tx, { ...base, from: treasury, to: a, amountCents: 999 })),
    ).rejects.toBeInstanceOf(DomainError);
    expect(await balanceOf(db, a)).toBe(100);
  });

  it('concorrência: 20 débitos simultâneos nunca deixam saldo negativo', async () => {
    const treasury = await systemAccountId(db, 'treasury');
    const src = await openAccount(db, { kind: 'citizen', name: 'Src' });
    const dst = await openAccount(db, { kind: 'citizen', name: 'Dst' });
    await db.transaction((tx) =>
      transfer(tx, {
        from: treasury,
        to: src,
        amountCents: 1000,
        reason: 'transfer',
        description: 'f',
        idempotencyKey: 'fund-src',
      }),
    );
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, i) =>
        db.transaction((tx) =>
          transfer(tx, {
            from: src,
            to: dst,
            amountCents: 100,
            reason: 'transfer',
            description: 'c',
            idempotencyKey: `c-${i}`,
          }),
        ),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(10);
    expect(await balanceOf(db, src)).toBe(0);
    expect(await balanceOf(db, dst)).toBe(1000);
  });

  it('renda garantida: idempotente no dia e não paga bloqueado', async () => {
    const blocked = await newUser();
    await completeOnboarding(db, blocked, onboarding(), { tz: TZ, now: NOW });
    await db.update(users).set({ status: 'blocked' }).where(eq(users.id, blocked));

    const first = await payGuaranteedIncome(db, '2026-12-18');
    expect(first.paid).toBeGreaterThan(0);
    const second = await payGuaranteedIncome(db, '2026-12-18');
    expect(second.paid).toBe(0);
    expect(second.alreadyPaid).toBe(first.paid);

    const blockedAcc = (await citizenAccountId(db, blocked))!;
    expect(await balanceOf(db, blockedAcc)).toBe(500_00);
    const r = await db.execute<{ n: string }>(
      sql`select count(*) as n from ledger_entries where reason = 'prbc_guaranteed' and credit_account_id = ${blockedAcc}`,
    );
    expect(Number(r.rows[0]!.n)).toBe(0);
  });

  it('extrato e resumo da carteira', async () => {
    const id = await newUser();
    const res = await completeOnboarding(db, id, onboarding(), { tz: TZ, now: NOW });
    const st = await statement(db, res.accountId);
    expect(st.items[0]).toMatchObject({
      direction: 'in',
      amountCents: 500_00,
      reason: 'citizen_opening',
      counterparty: 'Tesouro Nacional',
    });
    const sum = await walletSummary(db, id, TZ);
    expect(sum?.balanceCents).toBe(500_00);
    expect(sum?.plots).toHaveLength(1);
  });

  it('para e avisa quando o Tesouro não tem saldo', async () => {
    const treasury = await systemAccountId(db, 'treasury');
    const sink = await openAccount(db, { kind: 'institution', name: 'Sumidouro' });
    const bal = await balanceOf(db, treasury);
    await db.transaction((tx) =>
      transfer(tx, {
        from: treasury,
        to: sink,
        amountCents: bal,
        reason: 'transfer',
        description: 'esvazia',
        idempotencyKey: 'drain',
      }),
    );
    const r = await payGuaranteedIncome(db, '2026-12-19');
    expect(r.stoppedReason).toMatch(/Tesouro/);
  });

  it('invariantes: soma dos saldos = emissões, cache = lançamentos; ledger só inserção', async () => {
    const c = await checkLedger(db);
    expect(c).toMatchObject({ ok: true, mismatchedAccounts: [] });
    expect(c.circulatingCents).toBe(c.issuedCents);
    await expect(db.execute(sql`update ledger_entries set amount_cents = 1`)).rejects.toThrow();
    await expect(db.execute(sql`delete from ledger_entries`)).rejects.toThrow();
    await expect(
      db
        .update(accountBalances)
        .set({ balanceCents: -5 })
        .where(sql`allow_negative = false`),
    ).rejects.toThrow();
    const count = await db.select({ n: sql<number>`count(*)` }).from(ledgerEntries);
    expect(Number(count[0]!.n)).toBeGreaterThan(0);
    expect(await db.select().from(settings).where(eq(settings.key, 'auth.min_age'))).toHaveLength(1);
  });
});
