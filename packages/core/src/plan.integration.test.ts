import {
  activitySessions,
  careerMembers,
  createDb,
  feedPosts,
  militaryServices,
  plotBuilds,
  plots,
  prepareTestDatabase,
  profiles,
  seedDefaults,
  userDays,
  users,
  worldObjects,
} from '@nd/db';
import { MINIGAMES } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceleratorBalance,
  bootstrapState,
  claimDaily,
  claimJourney,
  DomainError,
  engagementReport,
  markActive,
  planForYou,
  todayForYou,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const DAY = 86_400_000;
const T0 = new Date('2029-03-10T15:00:00Z');
const at = (d: number) => new Date(T0.getTime() + d * DAY);
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof DomainError ? e.code : String(e)),
  );

describe.skipIf(!baseUrl)('plano do dia (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'plan');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  async function citizen(createdAt = T0) {
    const [u] = await db
      .insert(users)
      .values({ email: `pl${++n}@teste.dev`, roles: [] })
      .returning();
    await db.insert(profiles).values({
      userId: u!.id,
      citizenNo: `PL-${n}`,
      name: 'Pessoa Teste',
      nickname: `pl${n}`,
      trajectory: 'cidadao' as never,
      privacy: {},
      createdAt,
    });
    return u!.id;
  }
  const play = (userId: string, activity: string, score: number, when = T0, day = '2029-03-10') =>
    db.insert(activitySessions).values({
      userId,
      activity,
      source: 'minigame',
      seed: 's',
      publicState: {},
      secretState: {},
      status: 'completed',
      day,
      startedAt: when,
      minFinishAt: when,
      deadlineAt: when,
      finishedAt: when,
      score,
    });
  const post = (authorId: string, createdAt = T0) =>
    db.insert(feedPosts).values({ authorId, body: 'Olá, nação', createdAt });
  const plan = async (u: string, when = T0) =>
    planForYou(db, u, (await todayForYou(db, u, false, TZ, when)).items, TZ, when);

  it('três áreas diferentes fecham o dia; o prêmio sai uma vez só e um novo dia recomeça', async () => {
    const u = await citizen();
    expect((await plan(u)).next).toMatchObject({ title: 'Escolha o seu lote', route: '/mundo#terreno' });
    // Quem não tem carreira vê por que Trabalhar e Servir estão fechadas.
    const locked = (await plan(u)).daily.areas.filter((a) => a.locked).map((a) => a.id);
    expect(locked).toEqual(['trabalho', 'nacao']);
    await play(u, MINIGAMES.quiz_diario.code, 80);
    await play(u, MINIGAMES.quiz.code, 80); // mesma área: não conta de novo
    await play(u, MINIGAMES.memoria.code, 0); // sem pontos: não conta
    await post(u);
    expect((await plan(u)).daily).toMatchObject({ done: 2, need: 3, claimed: false });
    expect(await codeOf(claimDaily(db, u, TZ, T0))).toBe('PLAN_INCOMPLETE');

    await db.insert(militaryServices).values({
      userId: u,
      service: 'guarda',
      terms: {} as never,
      status: 'sucesso',
      startedAt: T0,
      endsAt: T0,
      finishedAt: T0,
      day: '2029-03-10',
    });
    expect((await plan(u)).next).toMatchObject({ title: 'Dia completo', label: 'Receber' });
    const both = await Promise.all([1, 2].map(() => codeOf(claimDaily(db, u, TZ, T0))));
    expect(both.sort()).toEqual(['ALREADY_CLAIMED', 'ok']);
    expect((await acceleratorBalance(db, u)).universal).toBe(1);
    expect((await plan(u)).daily.claimed).toBe(true);
    expect((await plan(u, at(1))).daily).toMatchObject({ done: 0, claimed: false });
  });

  it('o que foi removido pela moderação não conta', async () => {
    const u = await citizen();
    await post(u);
    expect((await plan(u)).daily.done).toBe(1);
    await db.update(feedPosts).set({ status: 'removido' }).where(eq(feedPosts.authorId, u));
    const p = await plan(u);
    expect(p.daily.done).toBe(0);
    expect(p.journey.steps.find((s) => s.id === 'feed')!.done).toBe(false);
  });

  it('primeiros passos: exige os 7, paga uma vez; obra e patente novas viram comemoração', async () => {
    const u = await citizen();
    const [obj] = await db
      .insert(worldObjects)
      .values({ kind: 'lote', x: 1, y: 1 } as never)
      .returning();
    const [plot] = await db
      .insert(plots)
      .values({ cnp: 'CNP-PLAN-1', ownerUserId: u, worldObjectId: obj!.id })
      .returning();
    await play(u, MINIGAMES.quiz.code, 50);
    await play(u, MINIGAMES.despacho.code, 50);
    await post(u);
    await db.insert(plotBuilds).values({
      plotId: plot!.id,
      userId: u,
      toLevel: 1,
      costCents: 1,
      baseSeconds: 10,
      status: 'concluida',
      startedAt: T0,
      finishAt: T0,
      completedAt: T0,
    });
    expect(await codeOf(claimJourney(db, u))).toBe('PLAN_INCOMPLETE');
    await db
      .insert(careerMembers)
      .values({ userId: u, career: 'militar', rank: 1, joinedAt: T0, rankSince: T0 });
    const p = await plan(u, at(1));
    expect(p.journey).toMatchObject({ complete: true, claimed: false });
    expect(p.next.title).toBe('Primeiros passos concluídos');
    expect(p.wins.map((w) => w.title)).toEqual(['Sua obra ficou pronta', 'Você agora é Cabo']);
    expect((await plan(u, at(5))).wins).toEqual([]);
    expect(await codeOf(claimJourney(db, u))).toBe('ok');
    expect(await codeOf(claimJourney(db, u))).toBe('ALREADY_CLAIMED');
    expect((await acceleratorBalance(db, u)).universal).toBe(3);
    expect((await plan(u, at(1))).next.title).toBe('Estudar');
  });

  it('medição: só conta quem se cadastrou depois do início e já teve tempo de voltar', async () => {
    await db.delete(userDays);
    const start = at(100);
    const [a, b] = [await citizen(start), await citizen(start)];
    const novo = await citizen(at(108));
    for (const [u, d] of [
      [a, 100],
      [b, 100],
      [a, 101],
      [a, 107],
      [a, 107],
      [novo, 108],
    ] as const)
      await markActive(db, u, TZ, at(d));
    const r = await engagementReport(db, TZ, at(108));
    expect(r.retention).toEqual([
      { days: 1, base: 2, back: 1 },
      { days: 7, base: 2, back: 1 },
      { days: 30, base: 0, back: 0 },
    ]);
    expect(r.active).toEqual({ day: 1, week: 2, month: 3 });
    expect(r.journey.find((j) => j.id === 'terreno')!.done).toBe(1);
  });
});
