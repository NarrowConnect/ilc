import {
  auditLog,
  createDb,
  prepareTestDatabase,
  researchPpEvents,
  seedDefaults,
  settings,
  technologies,
  unlockedTechnologies,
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
  startResearch,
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
    // Ritmo de teste: 60 e 40 PP/h (o padrão da Configuração é menor, calibrado na simulação).
    await db
      .update(settings)
      .set({ value: { universidade: 60, laboratorio: 40 } })
      .where(eq(settings.key, 'research.pp_per_hour'));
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
    expect(m).toMatchObject({ ppGoal: 1000 });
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

  it('fila com 1 vaga, PP passivo proporcional ao tempo, prazo mínimo e desbloqueio com efeito', async () => {
    await createFacility(db, admin, { kind: 'universidade', name: 'Universidade Nacional' }); // +1 vaga, 60 PP/h
    const ov0 = await researchOverview(db, T0);
    expect(ov0.slots).toBe(2); // base 1 + universidade 1

    // Educação básica (300 PP, 4 h) e rede elétrica (400 PP, 6 h) correm juntas;
    const a = await startResearch(db, admin, 'educacao_basica', T0);
    const b = await startResearch(db, admin, 'rede_eletrica', T0);
    expect([a.status, b.status]).toEqual(['ativo', 'ativo']);
    expect(await codeOf(startResearch(db, admin, 'educacao_basica', T0))).toBe('PROJECT_OPEN');
    const fundsBefore = await balanceOf(db, await systemAccountId(db, 'treasury'));

    // Tick de 1 h: 60 PP/h divididos por 2 projetos = 30 PP cada.
    await researchTick(db, new Date(T0.getTime() + 1 * H));
    let ov = await researchOverview(db, new Date(T0.getTime() + 1 * H));
    expect(ov.tree.find((t) => t.id === 'educacao_basica')!.project!.ppProgress).toBe(30);
    // Repetir o mesmo instante não duplica.
    await researchTick(db, new Date(T0.getTime() + 1 * H));
    ov = await researchOverview(db, new Date(T0.getTime() + 1 * H));
    expect(ov.tree.find((t) => t.id === 'educacao_basica')!.project!.ppProgress).toBe(30);

    // Passam 5 h sem ninguém conectado: um único tick soma as 5 h (mas o prazo de 4 h já passou).
    // O PP passa a ser dividido por 2 só enquanto os dois correm: aqui 30 PP/h cada → +150 → 180 < 300.
    await researchTick(db, new Date(T0.getTime() + 6 * H));
    ov = await researchOverview(db, new Date(T0.getTime() + 6 * H));
    expect(ov.tree.find((t) => t.id === 'educacao_basica')!.project!.ppProgress).toBe(180);
    expect(ov.tree.find((t) => t.id === 'educacao_basica')!.state).toBe('ativa');

    // Mais 4 h: 120 PP, completa 300 e o prazo já venceu: desbloqueia sozinha.
    expect(await researchTick(db, new Date(T0.getTime() + 10 * H))).toBeGreaterThanOrEqual(1);
    ov = await researchOverview(db, new Date(T0.getTime() + 10 * H));
    expect(ov.tree.find((t) => t.id === 'educacao_basica')!.state).toBe('desbloqueada');
    expect(await db.select().from(unlockedTechnologies)).not.toHaveLength(0);

    // PP nunca vai para a carteira nem cria Đ: só o financiamento moveu dinheiro.
    expect(await balanceOf(db, await systemAccountId(db, 'treasury'))).toBe(fundsBefore);
    await expect(db.execute(sql`update research_pp_events set pp_milli = 0`)).rejects.toThrow();
    await expect(db.delete(unlockedTechnologies)).rejects.toThrow();
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('fila promove quando abre vaga; cancelar na fila devolve o custo; acelerador encurta o prazo', async () => {
    const now = new Date(T0.getTime() + 10 * H);
    // Hoje há 2 vagas (base + universidade); rede_eletrica ainda corre. Enche a segunda vaga e deixa uma na fila.
    const pend = await researchOverview(db, now);
    const free = pend.slots - pend.slotsUsed;
    const first = await startResearch(db, admin, 'mecanizacao_agricola', now); // educacao_basica desbloqueada
    expect(first.status).toBe(free > 0 ? 'ativo' : 'fila');
    const queuedTech = free > 0 ? 'automacao_industrial' : 'computacao_basica';
    if (queuedTech === 'automacao_industrial') {
      // exige rede_eletrica ainda não pronta
      expect(await codeOf(startResearch(db, admin, queuedTech, now))).toBe('PREREQ_MISSING');
    }
    const q = await startResearch(db, admin, 'computacao_basica', now);
    expect(q.status).toBe('fila');
    const treasury = await ministryAccountId(db, 'ciencia');
    const before = await balanceOf(db, treasury);
    await cancelResearch(db, admin, q.id);
    expect(await balanceOf(db, treasury)).toBe(before + 2_000_00);
    expect(await codeOf(cancelResearch(db, admin, q.id))).toBe('PROJECT_NOT_QUEUED');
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
    expect(r1.reducedSeconds).toBe(Math.floor((12 * 3600 * 3) / 15));
    expect(await codeOf(accelerateResearch(db, u!.id, act.project!.id, 'pesquisa', 3, now))).toBe(
      'ACCELERATOR_PROJECT_CAP',
    );
    expect(await codeOf(accelerateResearch(db, u!.id, act.project!.id, 'producao', 1, now))).toBe(
      'ACCELERATOR_WRONG_AREA',
    );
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
