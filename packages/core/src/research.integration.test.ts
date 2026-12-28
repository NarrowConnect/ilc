import {
  auditLog,
  createDb,
  prepareTestDatabase,
  researchPpEvents,
  seedDefaults,
  technologies,
  unlockedTechnologies,
  feedPosts,
  users,
} from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  accelerateResearch,
  balanceOf,
  bootstrapState,
  cancelResearch,
  checkLedger,
  citizenAccountId,
  completeDueRuns,
  completeOnboarding,
  createFacility,
  distributeBudget,
  grantAccelerator,
  ministryAccountId,
  myCompanies,
  openCompany,
  placeObject,
  researchOverview,
  researchTick,
  resumeResearch,
  startResearch,
  suspendResearch,
  startRun,
  systemAccountId,
  transfer,
  updateTech,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const H = 3_600_000;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('pesquisa e desenvolvimento (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  const T0 = new Date(Date.now() + 365 * 86_400_000); // relógio simulado, bem depois de qualquer created_at

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'research');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-pq@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
    await distributeBudget(db, admin, { amountCents: 1_000_000_00, key: 'pq-dist-1' });
  });
  afterAll(() => pool.end());

  it('o seed carrega a árvore e não sobrescreve o que o admin editou', async () => {
    const [m] = await db.select().from(technologies).where(eq(technologies.id, 'medicina_avancada'));
    expect(m).toMatchObject({ ppGoal: 600, baseSeconds: 48 * 3600 });
    await updateTech(db, admin, 'educacao_basica', { costCents: 123_00 });
    await seedDefaults(db);
    const [e] = await db.select().from(technologies).where(eq(technologies.id, 'educacao_basica'));
    expect(e!.costCents).toBe(123_00);
    const logs = await db.select().from(auditLog).where(eq(auditLog.action, 'research.tech_updated'));
    expect(logs).toHaveLength(1);
    expect(await codeOf(updateTech(db, admin, 'educacao_basica', { prereqs: ['medicina_avancada'] }))).toBe(
      'BAD_TREE',
    );
    expect(await codeOf(updateTech(db, admin, 'educacao_basica', { ppGoal: 0 }))).toBe('BAD_TECH');
  });

  it('sem pré-requisito não inicia; sem verba do ministério nada é cobrado', async () => {
    expect(await codeOf(startResearch(db, admin, 'mecanizacao_agricola', T0))).toBe('PREREQ_MISSING');
    expect(await codeOf(startResearch(db, admin, 'nao_existe', T0))).toBe('TECH_NOT_FOUND');
    // O ministério de C&T tem 5% de Đ1.000.000 = Đ50.000; uma tecnologia que custa mais que isso falha.
    await updateTech(db, admin, 'rede_eletrica', { costCents: 60_000_00 });
    const before = await balanceOf(db, await ministryAccountId(db, 'ciencia'));
    expect(await codeOf(startResearch(db, admin, 'rede_eletrica', T0))).toBe('RESEARCH_FUNDS');
    expect(await balanceOf(db, await ministryAccountId(db, 'ciencia'))).toBe(before);
    expect((await researchOverview(db, T0)).queue).toHaveLength(0);
    await updateTech(db, admin, 'rede_eletrica', { costCents: 800_00 });
  });

  it('cada vaga alimenta só a pesquisa dela; prazo mínimo e desbloqueio com efeito (doc 40)', async () => {
    await createFacility(db, admin, { kind: 'universidade', name: 'Universidade Nacional' }); // +1 vaga, 12 PP/h
    const h = (n: number) => new Date(T0.getTime() + n * H);
    const ov0 = await researchOverview(db, T0);
    expect(ov0.slots).toBe(2); // básica 1 + universidade 1
    expect(ov0.ppPerHour).toBe(0); // vaga vazia não produz

    const a = await startResearch(db, admin, 'educacao_basica', T0);
    const b = await startResearch(db, admin, 'rede_eletrica', T0);
    expect([a.status, b.status]).toEqual(['ativo', 'ativo']);
    expect(await codeOf(startResearch(db, admin, 'educacao_basica', T0))).toBe('PROJECT_OPEN');
    const fundsBefore = await balanceOf(db, await systemAccountId(db, 'treasury'));
    const at = async (n: number, id: string) =>
      (await researchOverview(db, h(n))).tree.find((t) => t.id === id)!;

    // 1 h: 12 PP na da universidade e 4 PP na básica. Repetir o instante não duplica.
    await researchTick(db, h(1));
    await researchTick(db, h(1));
    expect((await at(1, 'educacao_basica')).project).toMatchObject({
      ppProgress: 12,
      slotName: 'Universidade Nacional',
    });
    expect((await at(1, 'rede_eletrica')).project).toMatchObject({ ppProgress: 4, slotName: 'Vaga básica' });

    // 9 h: a meta de 100 PP encheu, mas o prazo de 12 h ainda não venceu.
    await researchTick(db, h(9));
    expect(await at(9, 'educacao_basica')).toMatchObject({ state: 'ativa', project: { ppProgress: 100 } });
    expect((await at(9, 'rede_eletrica')).project!.ppProgress).toBe(36);

    // Suspensa por 10 h: não soma PP nem tempo. Ao voltar, fica com a melhor vaga livre.
    const bid = (await at(9, 'rede_eletrica')).project!.id;
    expect(await codeOf(resumeResearch(db, admin, bid, h(9)))).toBe('PROJECT_NOT_SUSPENDED');
    await suspendResearch(db, admin, bid, h(10));
    expect(await researchTick(db, h(12))).toBe(1); // Educação básica conclui no prazo
    await researchTick(db, h(20));
    expect(await at(20, 'rede_eletrica')).toMatchObject({ state: 'suspensa', project: { ppProgress: 40 } });
    expect(await resumeResearch(db, admin, bid, h(20))).toEqual({ status: 'ativo' });
    await researchTick(db, h(21));
    const back = (await at(21, 'rede_eletrica')).project!;
    expect(back).toMatchObject({ ppProgress: 52, slotName: 'Universidade Nacional' });
    expect(new Date(back.finishNotBefore!).getTime()).toBe(h(22).getTime()); // 12 h + 10 h parada
    expect((await at(21, 'educacao_basica')).state).toBe('desbloqueada');
    expect(await db.select().from(unlockedTechnologies)).toHaveLength(1);
    const posts = await db.select().from(feedPosts);
    expect(posts).toHaveLength(1);
    expect(posts[0]!.autoKey).toMatch(/^tech:/);
    expect(posts[0]!.body).toMatch(/^Pesquisa concluída: /);

    // PP nunca vai para a carteira nem cria Đ: só o financiamento moveu dinheiro.
    expect(await balanceOf(db, await systemAccountId(db, 'treasury'))).toBe(fundsBefore);
    await expect(db.execute(sql`update research_pp_events set pp_milli = 0`)).rejects.toThrow();
    await expect(db.delete(unlockedTechnologies)).rejects.toThrow();
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('cancelar devolve o que não foi consumido; acelerador encurta o prazo', async () => {
    const now = new Date(T0.getTime() + 21 * H);
    // As 2 vagas ficam ocupadas (rede_eletrica e mecanizacao_agricola); a terceira espera.
    expect((await startResearch(db, admin, 'mecanizacao_agricola', now)).status).toBe('ativo');
    expect(await codeOf(startResearch(db, admin, 'automacao_industrial', now))).toBe('PREREQ_MISSING');
    const q = await startResearch(db, admin, 'computacao_basica', now);
    expect(q.status).toBe('fila');
    const treasury = await ministryAccountId(db, 'ciencia');
    const before = await balanceOf(db, treasury);
    await cancelResearch(db, admin, q.id, now);
    expect(await balanceOf(db, treasury)).toBe(before + 2_000_00); // na fila, volta tudo
    expect(await codeOf(cancelResearch(db, admin, q.id))).toBe('PROJECT_CLOSED');
    // Aceleradores só em pesquisa ativa e civil; sem parcelas recusa.
    const act = (await researchOverview(db, now)).tree.find((t) => t.id === 'mecanizacao_agricola')!;
    const [u] = await db.insert(users).values({ email: 'cid-pq@teste.dev' }).returning();
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Cientista',
        nickname: 'cient',
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now },
    );
    expect(await codeOf(accelerateResearch(db, u!.id, act.project!.id, 'pesquisa', 1, now))).toBe(
      'ACCELERATOR_INSUFFICIENT',
    );
    await db.transaction((tx) =>
      grantAccelerator(tx, {
        userId: u!.id,
        kind: 'pesquisa',
        units: 6,
        reason: 'adjustment',
        description: 't',
        idempotencyKey: 'pq-acc',
      }),
    );
    const r1 = await accelerateResearch(db, u!.id, act.project!.id, 'pesquisa', 3, now);
    expect(r1.reducedSeconds).toBe(Math.floor((24 * 3600 * 3) / 15));
    expect(await codeOf(accelerateResearch(db, u!.id, act.project!.id, 'pesquisa', 3, now))).toBe(
      'ACCELERATOR_PROJECT_CAP',
    );
    expect(await codeOf(accelerateResearch(db, u!.id, act.project!.id, 'producao', 1, now))).toBe(
      'ACCELERATOR_WRONG_AREA',
    );

    // Depois de 6 h de 24 h, mais 4,8 h aceleradas: 45% consumidos, volta 55% do custo.
    const later = new Date(now.getTime() + 6 * H);
    const cost = act.costCents;
    const had = await balanceOf(db, treasury);
    expect(await cancelResearch(db, admin, act.project!.id, later)).toEqual({
      refundCents: Math.floor(cost * 0.55),
    });
    expect(await balanceOf(db, treasury)).toBe(had + Math.floor(cost * 0.55));
    expect((await startResearch(db, admin, 'mecanizacao_agricola', later)).status).toBe('ativo');
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('desbloquear Mecanização agrícola aumenta a produção da fazenda no ciclo seguinte', async () => {
    const [u] = await db.insert(users).values({ email: 'fazendeiro-pq@teste.dev' }).returning();
    const T = new Date(T0.getTime() + 20 * H);
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Fazendeiro',
        nickname: 'faz',
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T },
    );
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, u!.id))!,
        amountCents: 1000_00,
        reason: 'adjustment',
        description: 't',
        idempotencyKey: 'faz-fund',
      }),
    );
    const lote = await placeObject(db, admin, { kind: 'lote', x: 10, y: 10 });
    const co = await openCompany(db, u!.id, { name: 'Fazenda Tec', activity: 'fazenda', objectId: lote.id });
    const run1 = await startRun(db, u!.id, co.id, { tz: TZ, now: T });
    await completeDueRuns(db, new Date(T.getTime() + 48 * H));
    const base = run1.outputQty;

    // Conclui Mecanização agrícola (financiada pelo ministério) e roda outro ciclo.
    const later = new Date(T.getTime() + 60 * H);
    const [proj] = await db
      .execute<{ id: string }>(
        sql`select id from research_projects where technology_id = 'mecanizacao_agricola' and status in ('fila','ativo')`,
      )
      .then((r) => r.rows);
    expect(proj).toBeTruthy();
    await db
      .insert(researchPpEvents)
      .values({ projectId: proj!.id, source: 'passivo', ppMilli: 500 * 1000, idempotencyKey: 'pq-force-pp' });
    await researchTick(db, new Date(later.getTime() + 24 * H));
    expect((await researchOverview(db, later)).tree.find((t) => t.id === 'mecanizacao_agricola')!.state).toBe(
      'desbloqueada',
    );

    const run2 = await startRun(db, u!.id, co.id, { tz: TZ, now: new Date(later.getTime() + 25 * H) });
    expect(run2.outputQty).toBeGreaterThan(base);
    expect(run2.bonusPct - run1.bonusPct).toBe(10);
    const view = (await myCompanies(db, u!.id, { tz: TZ, now: later }))[0]!;
    expect(view.id).toBe(co.id);
    expect((await checkLedger(db)).ok).toBe(true);
    expect(
      await db.select({ id: auditLog.id }).from(auditLog).where(eq(auditLog.action, 'research.unlocked')),
    ).not.toHaveLength(0);
  });
});
