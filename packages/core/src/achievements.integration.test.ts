import {
  acceleratorEntries,
  activitySessions,
  careerMembers,
  careerSkills,
  companies,
  companyStaff,
  createDb,
  npcMarketTrades,
  plots,
  productionRuns,
  stockEntries,
  feedPosts,
  militaryServices,
  prepareTestDatabase,
  profiles,
  seedDefaults,
  users,
} from '@nd/db';
import { ACHIEVEMENTS, CAREER_SKILLS, MINIGAMES } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  achievements,
  bootstrapState,
  DomainError,
  listFeed,
  militaryStats,
  openAccount,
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
    await quiz(a, MINIGAMES.quiz.code, 100);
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

  it('medalhas da empresa: um a menos não vale, a meta exata vale, e falir ou dispensar não tira (doc 47)', async () => {
    const [u, other] = [await citizen(), await citizen()];
    const company = async (owner: string, k: string) => {
      const [plot] = await db
        .insert(plots)
        .values({ cnp: `CNP-M${k}`, ownerUserId: owner, status: 'construido', purpose: 'empresa' })
        .returning();
      const accountId = await db.transaction((tx) =>
        openAccount(tx, { kind: 'business', name: `M${k}`, ownerUserId: owner }),
      );
      const [c] = await db
        .insert(companies)
        .values({
          cne: `CNE-M${k}`,
          ownerUserId: owner,
          name: `Empresa ${k}`,
          activity: 'fazenda',
          accountId,
          plotId: plot!.id,
        })
        .returning();
      return c!.id;
    };
    const [a, b] = [await company(u, '1'), await company(u, '2')];
    let k = 0;
    const made = (companyId: string, qty: number, reason: 'producao' | 'compra' = 'producao') =>
      db.insert(stockEntries).values({ companyId, product: 'trigo', qty, reason, idempotencyKey: `m${++k}` });
    const sold = (companyId: string, totalCents: number, side: 'venda' | 'compra' = 'venda') =>
      db.insert(npcMarketTrades).values({
        day: '2029-03-10',
        companyId,
        product: 'trigo',
        side,
        qty: 1,
        unitPriceCents: 1,
        totalCents,
      });
    const cycles = (companyId: string, n: number) =>
      db.insert(productionRuns).values(
        Array.from({ length: n }, () => ({
          companyId,
          activity: 'fazenda' as const,
          outputProduct: 'trigo' as const,
          outputQty: 1,
          baseSeconds: 1,
          status: 'concluida' as const,
          startedAt: T0,
          finishAt: T0,
          completedAt: T0,
        })),
      );
    const crew = (companyId: string, n: number, status: 'ativo' | 'dispensado' = 'ativo') =>
      db.insert(companyStaff).values({
        companyId,
        title: 't',
        dailyWageCents: 1,
        hiredDay: '2029-03-01',
        status,
        skills: Array.from({ length: n }, () => 'producao' as const),
      });
    const goal = async (id: string) => (await achievements(db, u)).find((x) => x.id === id)!;
    expect(await earned(u)).toEqual(['empreendedor']);

    // Um a menos em tudo, somando as duas empresas; compra não é produção nem venda.
    await made(a, 6_000);
    await made(b, 3_999);
    await made(b, 500, 'compra');
    await sold(a, 9_999_99);
    await sold(a, 500_00, 'compra');
    await cycles(a, 60);
    await cycles(b, 39);
    await crew(a, 2);
    await company(other, '3').then((id) => made(id, 10_000));
    expect(await goal('dez_mil')).toMatchObject({ have: 9_999, earned: false });
    expect(await goal('vendas_10k')).toMatchObject({ have: 999_999, earned: false });
    expect(await goal('forno_aceso')).toMatchObject({ have: 99, earned: false });
    expect(await goal('primeiro_mestre')).toMatchObject({ have: 2, earned: false });
    expect(await goal('pequena_empresa')).toMatchObject({ have: 1, earned: false });

    // A meta exata, com uma empresa encerrada e um Mestre dispensado.
    await made(b, 1);
    await sold(b, 1);
    await cycles(b, 1);
    await crew(a, 3, 'dispensado');
    await db.update(companies).set({ level: 2, status: 'encerrada' }).where(eq(companies.id, b));
    const now = await earned(u);
    for (const id of ['dez_mil', 'vendas_10k', 'forno_aceso', 'primeiro_mestre', 'pequena_empresa'])
      expect(now).toContain(id);
    expect(now).not.toContain('grande_empresa');
    expect(await goal('equipe_mestre')).toMatchObject({ have: 1, earned: false });
    await crew(b, 3);
    await db.update(companies).set({ level: 4 }).where(eq(companies.id, b));
    expect(await earned(u)).toEqual(expect.arrayContaining(['equipe_mestre', 'grande_empresa']));
    expect([await codeOf(shareMedal(db, u, 'dez_mil')), await codeOf(shareMedal(db, u, 'dez_mil'))]).toEqual([
      'ok',
      'MEDAL_SHARED',
    ]);
  });

  it('mostrar no Feed: só conquistada, uma no ar por medalha, com cartão próprio', async () => {
    const u = await citizen();
    expect(await codeOf(shareMedal(db, u, 'nota_maxima'))).toBe('MEDAL_NOT_EARNED');
    expect(await codeOf(shareMedal(db, u, 'inventada'))).toBe('MEDAL_NOT_FOUND');
    await quiz(u, MINIGAMES.quiz_diario.code, 100);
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
