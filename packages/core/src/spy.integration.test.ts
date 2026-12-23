import {
  auditLog,
  createDb,
  prepareTestDatabase,
  profiles,
  seedDefaults,
  setStatus,
  settings,
  spyLooks,
  spyPlayers,
  users,
} from '@nd/db';
import { SPY_LOOK, type SpyMatchRecord } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceleratorBalance,
  achievements,
  bootstrapState,
  callSpyGroup,
  createSpyAbuse,
  createSpyTicket,
  decideSpyAbuse,
  mySpyLook,
  openAccount,
  ROOMS_STATUS,
  saveSpyLook,
  settleSpyMatch,
  spyAbuseQueue,
  spyPanel,
  spyPrizeRules,
  spyStats,
  takeSpyTicket,
} from './index.js';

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
  const citizens = async (k: number) => {
    const out: string[] = [];
    while (out.length < k) out.push(await citizen());
    return out;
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

  it('mesmo grupo muitas vezes no dia deixa de contar; com gente nova, volta a valer', async () => {
    const ids = await citizens(5);
    await set('spy.same_group_daily', 2);
    const note = async (who: string[], at = MON) =>
      (await settleSpyMatch(db, match(who, at), TZ)).get(ids[0]!)!.note;
    expect([await note(ids), await note(ids), await note(ids)]).toEqual([null, null, 'repetido']);
    const fresh = await citizens(3);
    // Uma pessoa repetida em quatro não é o mesmo grupo; duas são.
    expect(await note([ids[0]!, ids[1]!, ...fresh])).toBeNull();
    expect(await note([ids[0]!, ids[1]!, ids[2]!, fresh[0]!, fresh[1]!])).toBe('repetido');
    expect(await note(ids, day(1))).toBeNull();
    await set('spy.same_group_daily', 10);
    expect((await spyStats(db, ids[0]!)).matches).toBe(4);
  });

  it('aparência: só o que foi conquistado, e o bilhete leva a escolha', async () => {
    const a = await citizen();
    await expect(saveSpyLook(db, a, { ...SPY_LOOK, uniform: 'veterano', seat: 3 })).rejects.toThrow(
      'Veterano ainda não está liberado',
    );
    await play(a, MON);
    // Quem escolheu antes da troca de formato não perde nada.
    await db.insert(spyLooks).values({ userId: a, uniform: 'recruta', accessory: 'mochila' });
    expect((await mySpyLook(db, a)).look).toEqual({ ...SPY_LOOK, back: 'mochila', seat: null });
    const mine = { ...SPY_LOOK, head: 'bone', buddy: 'cachorro' } as const;
    await saveSpyLook(db, a, { ...mine, seat: 3 });
    expect((await mySpyLook(db, a)).look).toEqual({ ...mine, seat: 3 });
    expect((await achievements(db, a)).find((m) => m.id === 'primeira_ronda')!.earned).toBe(true);
    await setStatus(db, ROOMS_STATUS, {});
    await db.update(users).set({ onboardedAt: MON }).where(eq(users.id, a));
    const { ticket } = await createSpyTicket(db, { userId: a });
    expect(await takeSpyTicket(db, ticket)).toMatchObject({
      look: mine,
      wants: 3,
      phrasesOnly: false,
    });
  });

  it('denúncia: uma por partida, decide quem não faz parte dela, e procedente deixa só frases prontas', async () => {
    const [a, b, judge] = [await citizen(), await citizen(), await citizen()];
    const report = {
      reporterId: a,
      targetId: b,
      matchId: randomUUID(),
      reason: 'ofensa',
      excerpt: [{ who: 'b', text: 'algo feio', target: true }],
    };
    await createSpyAbuse(db, report);
    await createSpyAbuse(db, report);
    const mine = (await spyAbuseQueue(db)).filter((r) => r.excerpt[0]?.text === 'algo feio');
    expect(mine).toHaveLength(1);
    const no = { decision: 'procedente' as const, note: 'Ofendeu na assembleia' };
    await expect(decideSpyAbuse(db, a, mine[0]!.id, no)).rejects.toThrow('não pode decidir');
    await decideSpyAbuse(db, judge, mine[0]!.id, no);
    await expect(decideSpyAbuse(db, judge, mine[0]!.id, no)).rejects.toThrow('não encontrada');
    await db.update(users).set({ onboardedAt: MON }).where(eq(users.id, b));
    await setStatus(db, ROOMS_STATUS, {});
    const { ticket } = await createSpyTicket(db, { userId: b });
    expect((await takeSpyTicket(db, ticket))!.phrasesOnly).toBe(true);
    const log = await db.select().from(auditLog).where(eq(auditLog.entityId, mine[0]!.id));
    expect(log).toHaveLength(1);
    for (let i = 0; i < 9; i++) await createSpyAbuse(db, { ...report, matchId: randomUUID() });
    await expect(createSpyAbuse(db, { ...report, matchId: randomUUID() })).rejects.toThrow(
      'muitas denúncias',
    );
  });

  it('convocação no grupo: uma por intervalo, e a que falhou não conta', async () => {
    const admin = await citizen();
    const sent: string[] = [];
    const ok = async (t: string) => void sent.push(t);
    await expect(callSpyGroup(db, admin, 'Vamos jogar agora', null)).rejects.toThrow('não está configurado');
    await expect(
      callSpyGroup(db, admin, 'Vamos jogar agora', () => Promise.reject(new Error('fora'))),
    ).rejects.toThrow('não confirmou');
    const two = await Promise.allSettled([
      callSpyGroup(db, admin, 'Vamos jogar agora', ok),
      callSpyGroup(db, admin, 'Vamos jogar agora', ok),
    ]);
    expect(two.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(sent).toHaveLength(1);
  });

  it('painel conta só partidas de verdade', async () => {
    const before = await spyPanel(db, MON);
    const a = await citizen();
    await settleSpyMatch(db, match([a], MON, { people: 9 }), TZ);
    await settleSpyMatch(db, match([a], MON, { people: 9, test: true, players: [] }), TZ);
    const n = (p: typeof before) => p.sizes.find((s) => s.people === 9)?.matches ?? 0;
    const after = await spyPanel(db, MON);
    expect(n(after) - n(before)).toBe(1);
    expect(after.sizes.find((s) => s.people === 9)!.minutes).toBeCloseTo(5);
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
