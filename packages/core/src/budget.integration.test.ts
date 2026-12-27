import { companies, createDb, prepareTestDatabase, seedDefaults, users } from '@nd/db';
import { eq } from 'drizzle-orm';
import { MINISTRY_IDS, splitAllocation } from '@nd/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  balanceOf,
  bootstrapState,
  budgetPortal,
  checkLedger,
  citizenAccountId,
  completeOnboarding,
  decideExpense,
  distributeBudget,
  openCompany,
  pendingExpenses,
  placeObject,
  requestExpense,
  systemAccountId,
  transfer,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-18T12:00:00Z');

describe.skipIf(!baseUrl)('orçamento público (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let a1: string;
  let a2: string;
  let companyId: string;
  let companyAccount: string;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'budget');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const adm = async (email: string) =>
      (
        await db
          .insert(users)
          .values({ email, roles: ['admin'] })
          .returning()
      )[0]!.id;
    a1 = await adm('a1-orc@teste.dev');
    a2 = await adm('a2-orc@teste.dev');
    // Uma empresa para ser contratada.
    const [u] = await db.insert(users).values({ email: 'dona-orc@teste.dev' }).returning();
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Fornecedora',
        nickname: 'forn',
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, u!.id))!,
        amountCents: 1000_00,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: 'fund-orc',
      }),
    );
    const lote = await placeObject(db, a1, { kind: 'lote', x: 8, y: 28 });
    const co = await openCompany(db, u!.id, { name: 'Obras Ltda', activity: 'fazenda', objectId: lote.id });
    companyId = co.id;
    companyAccount = (await db.select().from(companies).where(eq(companies.id, co.id)))[0]!.accountId;
  });
  afterAll(() => pool.end());

  it('a dotação fecha no total, com a sobra de centavos na reserva', () => {
    const bps = Object.fromEntries(MINISTRY_IDS.map((id) => [id, id === 'reserva' ? 7000 : 333]));
    // 9 ministérios × 333 = 2997 + reserva 7000 = 9997 → não soma 10.000, mas o split sempre fecha no total.
    const parts = splitAllocation(1001, bps);
    expect(Object.values(parts).reduce((s, n) => s + n, 0)).toBe(1001);
  });

  it('distribui do Tesouro; é idempotente; sem saldo não emite', async () => {
    const treasury = await systemAccountId(db, 'treasury');
    const before = await balanceOf(db, treasury);
    const r = await distributeBudget(db, a1, { amountCents: 100_000_00, key: 'dist-0001', note: 'mês 1' });
    expect(r.created).toBe(true);
    expect(Object.values(r.parts).reduce((s, n) => s + n, 0)).toBe(100_000_00);
    expect(r.parts.defesa).toBe(15_000_00);
    expect(await balanceOf(db, treasury)).toBe(before - 100_000_00);

    const again = await distributeBudget(db, a1, { amountCents: 100_000_00, key: 'dist-0001' });
    expect(again.created).toBe(false);
    expect(await balanceOf(db, treasury)).toBe(before - 100_000_00);

    expect(await codeOf(distributeBudget(db, a1, { amountCents: before * 10, key: 'dist-0002' }))).toBe(
      'INSUFFICIENT_FUNDS',
    );
    const portal = await budgetPortal(db);
    expect(portal.allocatedCents).toBe(100_000_00);
    expect(portal.ministries.find((m) => m.id === 'saude')).toMatchObject({
      allocatedCents: 10_000_00,
      balanceCents: 10_000_00,
    });
  });

  it('despesa pequena é paga na hora; grande exige outro administrador', async () => {
    const co0 = await balanceOf(db, companyAccount);
    const small = await requestExpense(db, a1, {
      ministry: 'infraestrutura',
      supplierCompanyId: companyId,
      amountCents: 1_000_00,
      category: 'Obras',
      description: 'Reparo da praça',
    });
    expect(small.status).toBe('paga');
    expect(await balanceOf(db, companyAccount)).toBe(co0 + 1_000_00);

    const big = await requestExpense(db, a1, {
      ministry: 'infraestrutura',
      supplierCompanyId: companyId,
      amountCents: 8_000_00,
      category: 'Obras',
      description: 'Nova avenida',
    });
    expect(big.status).toBe('pendente');
    expect(await balanceOf(db, companyAccount)).toBe(co0 + 1_000_00);
    expect(await pendingExpenses(db)).toHaveLength(1);
    expect(await codeOf(decideExpense(db, a1, big.id, true))).toBe('SAME_APPROVER');
    expect((await decideExpense(db, a2, big.id, true)).status).toBe('paga');
    expect(await balanceOf(db, companyAccount)).toBe(co0 + 9_000_00);
    expect(await codeOf(decideExpense(db, a2, big.id, true))).toBe('EXPENSE_DECIDED');

    // Rejeitada não move dinheiro.
    const rej = await requestExpense(db, a1, {
      ministry: 'saude',
      supplierCompanyId: companyId,
      amountCents: 6_000_00,
      category: 'Saúde',
      description: 'Hospital',
    });
    await decideExpense(db, a2, rej.id, false);
    expect(await balanceOf(db, companyAccount)).toBe(co0 + 9_000_00);

    // Ministério sem dotação suficiente: não há emissão para cobrir.
    expect(
      await codeOf(
        requestExpense(db, a1, {
          ministry: 'esportes_cultura',
          supplierCompanyId: companyId,
          amountCents: 4_900_00,
          category: 'Esporte',
          description: 'Ginásio',
        }),
      ),
    ).toBe('MINISTRY_FUNDS'); // Đ3.000 de dotação não cobre Đ4.900
  });

  it('o Portal não expõe usuários e o ledger fecha', async () => {
    const portal = await budgetPortal(db);
    expect(JSON.stringify(portal)).not.toMatch(/requestedBy|decidedBy|email/);
    expect(portal.spentCents).toBeGreaterThan(0);
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
