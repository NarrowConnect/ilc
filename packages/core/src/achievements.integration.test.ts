import {
  acceleratorEntries,
  activitySessions,
  careerMembers,
  careerSkills,
  createDb,
  feedPosts,
  militaryServices,
  prepareTestDatabase,
  profiles,
  seedDefaults,
  users,
} from '@nd/db';
import { ACHIEVEMENTS, CAREER_SKILLS } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  achievements,
  bootstrapState,
  DomainError,
  listFeed,
  militaryStats,
  publicMedals,
  publicProfile,
  removeOwnPost,
  shareMedal,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const T0 = new Date('2029-03-10T15:00:00Z');
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof DomainError ? e.code : String(e)),
  );

it('cada medalha tem id, nome e ícone próprios', () => {
  for (const k of ['id', 'name', 'icon'] as const)
    expect(new Set(ACHIEVEMENTS.map((a) => a[k])).size).toBe(ACHIEVEMENTS.length);
});

describe.skipIf(!baseUrl)('medalhas (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'medals');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  async function citizen(privacy: object = {}) {
    const [u] = await db
      .insert(users)
      .values({ email: `md${++n}@teste.dev`, roles: [] })
      .returning();
    await db.insert(profiles).values({
      userId: u!.id,
      citizenNo: `MD-${n}`,
      name: 'Pessoa Teste',
      nickname: `md${n}`,
      trajectory: 'cidadao' as never,
      privacy: privacy as never,
    });
    return u!.id;
  }
  const quiz = (userId: string, activity: string, score: number) =>
    db.insert(activitySessions).values({
      userId,
      activity,
      source: 'minigame',
      seed: 's',
      publicState: {},
      secretState: {},
      status: 'completed',
      day: '2029-03-10',
      minFinishAt: T0,
      deadlineAt: T0,
      finishedAt: T0,
      score,
    });
  const earned = async (u: string) => (await publicMedals(db, u)).map((m) => m.id).sort();

  it('contas novas não têm medalha; o histórico conta e o de outra pessoa não', async () => {
    const [a, b] = [await citizen(), await citizen()];
    expect(await earned(a)).toEqual([]);
    await quiz(a, 'quiz', 100);
    // Exame não é quiz.
    await quiz(b, 'carreira.promocao.jurista', 100);
    await db
      .insert(careerMembers)
      .values({ userId: a, career: 'jurista', rank: 1, joinedAt: T0, rankSince: T0 });
    await db
      .insert(careerSkills)
      .values(
        CAREER_SKILLS.filter((s) => s.career === 'jurista').map((s) => ({ userId: a, skill: s.id, at: T0 })),
      );
    for (let d = 1; d <= 7; d++)
      await db.insert(acceleratorEntries).values({
        userId: a,
        kind: 'universal',
        units: 1,
        reason: 'mission',
        description: 't',
        idempotencyKey: `plan:${a}:2029-03-0${d}`,
      } as never);
    expect(await earned(a)).toEqual(['especialista', 'nota_maxima', 'promovido', 'semana_cheia']);
    expect(await earned(b)).toEqual([]);
    expect((await achievements(db, a)).find((m) => m.id === 'mes_cheio')).toMatchObject({
      have: 7,
      earned: false,
    });
  });

  it('estatística militar: só serviço cumprido conta', async () => {
    const u = await citizen();
    const service = (status: 'sucesso' | 'falha', day: string) =>
      db.insert(militaryServices).values({
        userId: u,
        service: 'patrulha',
        terms: { minutes: 1, xp: 1, material: 2.5, chancePct: 100, hospitalHours: 0 },
        status,
        startedAt: T0,
        endsAt: T0,
        finishedAt: T0,
        day,
      } as never);
    await service('sucesso', '2029-03-01');
    await service('sucesso', '2029-03-01');
    await service('falha', '2029-03-02');
    expect(await militaryStats(db, u)).toMatchObject({
      services: 2,
      days: 1,
      material: 5,
      orders: 0,
      skills: 0,
    });
    expect(await earned(u)).toEqual(['primeiro']);
  });

  it('mostrar no Feed: só conquistada, uma no ar por medalha, com cartão próprio', async () => {
    const u = await citizen();
    expect(await codeOf(shareMedal(db, u, 'nota_maxima'))).toBe('MEDAL_NOT_EARNED');
    expect(await codeOf(shareMedal(db, u, 'inventada'))).toBe('MEDAL_NOT_FOUND');
    await quiz(u, 'quiz_diario', 100);
    const r = await Promise.all([
      codeOf(shareMedal(db, u, 'nota_maxima')),
      codeOf(shareMedal(db, u, 'nota_maxima')),
    ]);
    expect(r.sort()).toEqual(['MEDAL_SHARED', 'ok']);
    const item = (await listFeed(db, u, { authorId: u })).items[0]!;
    expect(item.medal).toMatchObject({ id: 'nota_maxima', name: 'Nota máxima' });
    await removeOwnPost(db, u, item.id);
    expect(await codeOf(shareMedal(db, u, 'nota_maxima'))).toBe('ok');
    expect(await db.select().from(feedPosts).where(eq(feedPosts.authorId, u))).toHaveLength(2);
  });

  it('privacidade: os outros só veem com permissão; a própria pessoa sempre vê', async () => {
    const [hidden, open] = [await citizen(), await citizen({ showMerits: true })];
    expect(await publicProfile(db, open, hidden)).toMatchObject({ showMedals: false });
    expect(await publicProfile(db, hidden, hidden)).toMatchObject({ showMedals: true, medalsPublic: false });
    expect(await publicProfile(db, hidden, open)).toMatchObject({ showMedals: true, medalsPublic: true });
  });
});
