import { createDb, prepareTestDatabase, profiles, seedDefaults, settings, spyPlayers, users } from '@nd/db';
import type { SpyMatchRecord } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { acceleratorBalance, bootstrapState, openAccount, settleSpyMatch, spyPrizeRules } from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
// Segunda-feira, ao meio-dia de Brasília.
const MON = new Date('2029-03-12T15:00:00Z');
const day = (n: number) => new Date(MON.getTime() + n * 86_400_000);

describe.skipIf(!baseUrl)('prêmio dos Infiltrados (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'spy');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  const citizen = async () => {
    const [u] = await db
      .insert(users)
      .values({ email: `sp${++n}@teste.dev`, roles: [] })
      .returning();
    await db.insert(profiles).values({
      userId: u!.id,
      citizenNo: `SP-${n}`,
      name: 'Pessoa Teste',
      nickname: `sp${n}`,
      trajectory: 'cidadao' as never,
      privacy: {},
    });
    await db.transaction((tx) =>
      openAccount(tx, { kind: 'citizen', name: 'Pessoa Teste', ownerUserId: u!.id }),
    );
    return u!.id;
  };
  const match = (ids: string[], endedAt: Date, more: Partial<SpyMatchRecord> = {}): SpyMatchRecord => ({
    id: randomUUID(),
    startedAt: new Date(endedAt.getTime() - 5 * 60_000),
    endedAt,
    winner: 'guarda',
    why: 'tarefas',
    people: 5,
    test: false,
    players: ids.map((userId, i) => ({
      userId,
      role: i ? 'guarda' : 'infiltrado',
      active: true,
      stayed: true,
    })),
    ...more,
  });
  const set = (key: string, value: number) => db.update(settings).set({ value }).where(eq(settings.key, key));
  const play = async (id: string, at: Date) => (await settleSpyMatch(db, match([id], at), TZ)).get(id)!;

  it('um acelerador por partida, ganhando ou perdendo, uma vez só; sem os tetos, nenhum Đ', async () => {
    const [a, b] = [await citizen(), await citizen()];
    const r = match([a, b], MON);
    const first = await settleSpyMatch(db, r, TZ);
    expect(first.get(a)).toEqual({ accelerators: 1, cents: 0, note: null });
    expect(await settleSpyMatch(db, r, TZ)).toEqual(first);
    expect((await acceleratorBalance(db, a)).universal).toBe(1);
    expect((await acceleratorBalance(db, b)).universal).toBe(1);
    expect((await db.select().from(spyPlayers).where(eq(spyPlayers.matchId, r.id))).length).toBe(2);
  });

  it('para em 10 aceleradores por dia, mesmo com partidas ao mesmo tempo, e volta no outro dia', async () => {
    const a = await citizen();
    await Promise.all(Array.from({ length: 12 }, () => play(a, MON)));
    expect((await acceleratorBalance(db, a)).universal).toBe(10);
    expect(await play(a, MON)).toEqual({ accelerators: 0, cents: 0, note: 'limite' });
    expect(await spyPrizeRules(db, a, TZ, MON)).toEqual({ units: 1, cap: 10, today: 10, cents: 0 });
    expect((await play(a, day(1))).accelerators).toBe(1);
  });

  it('sem prêmio: teste, pouca gente, partida curta, parado ou quem saiu', async () => {
    const [a, b] = [await citizen(), await citizen()];
    const note = async (more: Partial<SpyMatchRecord>) =>
      (await settleSpyMatch(db, match([a, b], MON, more), TZ)).get(a)!.note;
    expect(await note({ test: true })).toBe('teste');
    expect(await note({ people: 4 })).toBe('poucos');
    expect(await note({ startedAt: new Date(MON.getTime() - 60_000) })).toBe('curta');
    const p = { userId: a, role: 'guarda' as const, active: true, stayed: true };
    expect(await note({ players: [{ ...p, active: false }] })).toBe('parado');
    expect(await note({ players: [{ ...p, stayed: false }] })).toBe('parado');
    expect((await acceleratorBalance(db, a)).universal).toBe(0);
  });

  it('Đ só com os dois tetos, e respeita o do dia e o da semana', async () => {
    const a = await citizen();
    await set('spy.reward_daily_cap', 25_00);
    expect((await play(a, MON)).cents).toBe(0);
    await set('spy.reward_weekly_cap', 40_00);
    expect((await spyPrizeRules(db, a, TZ, MON)).cents).toBe(10_00);
    const paid = [];
    for (const at of [MON, MON, MON, MON, day(1), day(1), day(1), day(7)])
      paid.push((await play(a, at)).cents);
    expect(paid).toEqual([10_00, 10_00, 5_00, 0, 10_00, 5_00, 0, 10_00]);
  });
});
