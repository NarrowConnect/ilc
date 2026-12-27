import { createDb, plots, prepareTestDatabase, propertyTaxStatements, seedDefaults, users } from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  closePropertyTaxPeriods,
  completeOnboarding,
  ipiDue,
  myPropertyTax,
  openCompany,
  placeObject,
  systemAccountId,
  transfer,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-18T12:00:00Z');
/** Os terrenos nascem com a data real do banco; fechamos os períodos bem depois. */
const LATER = new Date(Date.now() + 75 * 86_400_000);

describe.skipIf(!baseUrl)('IPI por período de 30 dias (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `ipi${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Proprietária',
        nickname: `ipi${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  const move = async (userId: string, cents: number, toCitizen: boolean, key: string) =>
    db.transaction(async (tx) => {
      const c = (await citizenAccountId(tx, userId))!;
      const t = await systemAccountId(tx, 'treasury');
      return transfer(tx, {
        from: toCitizen ? t : c,
        to: toCitizen ? c : t,
        amountCents: cents,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: key,
      });
    });

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'ipi');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-ipi@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(() => pool.end());

  it('a conta do imposto: 0,5% do valor, arredondado para baixo', () => {
    expect(ipiDue(6_000_00, 50)).toBe(30_00);
    expect(ipiDue(199, 50)).toBe(0);
  });

  it('primeira residência isenta; lote de empresa paga; idempotente', async () => {
    const u = await citizen();
    await move(u, 2000_00, true, 'ipi-f1');
    const lote = await placeObject(db, admin, { kind: 'lote', x: 2, y: 22 });
    await openCompany(db, u, { name: 'Fazenda IPI', activity: 'fazenda', objectId: lote.id });

    // A casa inicial (primeira residência) não gera imposto, nem em nível alto.
    await db.update(plots).set({ level: 3 }).where(eq(plots.ownerUserId, u));
    const view = await myPropertyTax(db, u, TZ);
    expect(view.properties.find((p) => p.purpose === 'residencial')).toMatchObject({
      exempt: true,
      dueCents: 0,
    });
    const emp = view.properties.find((p) => p.purpose === 'empresa')!;
    expect(emp.baseCents).toBe(100_00); // lote Đ100, empresa no nível I
    expect(emp.dueCents).toBe(50); // 0,5% de Đ100

    const before = await balanceOf(db, (await citizenAccountId(db, u))!);
    const written = await closePropertyTaxPeriods(db, { tz: TZ, now: LATER });
    expect(written).toBeGreaterThan(0);
    const rows = await db.select().from(propertyTaxStatements).where(eq(propertyTaxStatements.userId, u));
    expect(rows.every((r) => r.purpose === 'empresa' && r.dueCents === 50 && r.paidCents === 50)).toBe(true);
    expect(await balanceOf(db, (await citizenAccountId(db, u))!)).toBe(before - 50 * rows.length);
    expect(await closePropertyTaxPeriods(db, { tz: TZ, now: LATER })).toBe(0);

    await expect(db.execute(sql`update property_tax_statements set paid_cents = 0`)).rejects.toThrow();
    await expect(db.delete(propertyTaxStatements)).rejects.toThrow();
  });

  it('segundo imóvel residencial paga; sem saldo cobra o que houver, registra pendência e não confisca', async () => {
    const u = await citizen();
    // Segundo terreno residencial, casa grande: base Đ6.000 (500 + 1.500 + 4.000) → IPI de Đ30 por período.
    const [second] = await db
      .insert(plots)
      .values({ cnp: `CNP-IPI-${u.slice(0, 6)}`, ownerUserId: u, status: 'construido', level: 3 })
      .returning();
    const first = await db.select().from(plots).where(eq(plots.ownerUserId, u));
    expect(first).toHaveLength(2);
    const view = await myPropertyTax(db, u, TZ);
    expect(view.properties.filter((p) => p.exempt)).toHaveLength(1);
    expect(view.properties.find((p) => p.plotId === second!.id)).toMatchObject({
      exempt: false,
      baseCents: 6000_00,
      dueCents: 30_00,
    });

    // Deixa só Đ10 na carteira: o IPI de Đ30 é pago em parte, nunca negativa.
    const bal = await balanceOf(db, (await citizenAccountId(db, u))!);
    await move(u, bal - 10_00, false, 'ipi-drain');
    await closePropertyTaxPeriods(db, { tz: TZ, now: LATER });
    const rows = await db
      .select()
      .from(propertyTaxStatements)
      .where(eq(propertyTaxStatements.plotId, second!.id));
    expect(rows.length).toBeGreaterThan(0);
    const sorted = rows.sort((a, b) => a.month.localeCompare(b.month));
    expect(sorted[0]).toMatchObject({ dueCents: 30_00, paidCents: 10_00 });
    expect(sorted.slice(1).every((r) => r.paidCents === 0 && r.dueCents === 30_00)).toBe(true);
    expect(await balanceOf(db, (await citizenAccountId(db, u))!)).toBe(0);
    // O imóvel continua do dono.
    expect((await db.select().from(plots).where(eq(plots.id, second!.id)))[0]!.ownerUserId).toBe(u);
    const after = await myPropertyTax(db, u, TZ);
    expect(after.statements[0]!.pendingCents).toBeGreaterThan(0);
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
