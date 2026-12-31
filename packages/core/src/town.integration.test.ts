import {
  accounts,
  activitySessions,
  auditLog,
  careerMembers,
  companies,
  createDb,
  ledgerEntries,
  missionClaims,
  plots,
  prepareTestDatabase,
  productionRuns,
  profiles,
  seedDefaults,
  settings,
  feedPosts,
  townDays,
  townPolls,
  townPollVoters,
  townVotes,
  townWorkGifts,
  researchProjects,
  townWorks,
  unlockedTechnologies,
  users,
  worldObjects,
  xpEvents,
} from '@nd/db';
import {
  DEFAULT_TOWN_RULES,
  DEFAULT_TOWN_WORKS,
  TOWN_WORKS,
  reservedSite,
  sellTotal,
  taxOn,
} from '@nd/shared';
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  balanceOf,
  bootstrapState,
  budgetPortal,
  cancelTownWork,
  checkLedger,
  closeCompanyDays,
  companySales,
  completeOnboarding,
  contributeToProject,
  createProject,
  distributeBudget,
  gameDate,
  giveMaterial,
  giveWorkDay,
  listWorld,
  loadStarterWorld,
  mapTown,
  ministryAccountId,
  moveStock,
  openCompany,
  placeObject,
  planForYou,
  removeObject,
  startRun,
  stockOf,
  systemAccountId,
  todayForYou,
  townNews,
  townOverview,
  townProductionPct,
  townTick,
  transfer,
  voteTown,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const D = 86_400_000;
const T0 = new Date('2026-12-28T15:00:00Z');
const at = (days: number) => new Date(T0.getTime() + days * D);

describe.skipIf(!baseUrl)('bairro vivo (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let ana: string;
  let bia: string;
  let caio: string;
  let firm: string;
  let n = 0;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
  const tick = (d: number) => townTick(db, { tz: TZ, now: at(d) });
  const set = (key: string, value: unknown) =>
    db.update(settings).set({ value }).where(eq(settings.key, key));
  const see = (u: string, d: number, isAdmin = false) => townOverview(db, u, TZ, isAdmin, at(d));
  const mission = (userId: string, d: number) =>
    db.insert(missionClaims).values({
      userId,
      career: 'engenheiro',
      missionId: 'engenheiro.quiz',
      day: gameDate(at(d), TZ),
      xpGranted: 20,
    });

  async function citizen(name: string, showName: boolean) {
    const [u] = await db
      .insert(users)
      .values({ email: `t${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      { name, nickname: `t${n}`, bio: '', interests: [], trajectory: 'cidadao', birthDate: '1990-01-01' },
      { tz: TZ },
    );
    await db
      .update(profiles)
      .set({ privacy: { showNameOnPlot: showName } })
      .where(eq(profiles.userId, u!.id));
    await db.insert(careerMembers).values({ userId: u!.id, career: 'engenheiro', rank: 0 });
    return u!.id;
  }

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'town');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
    ana = await citizen('Ana', true);
    bia = await citizen('Bia', false);
    caio = await citizen('Caio', true);
  });
  afterAll(async () => pool?.end());

  it('desligado, nada acontece e a produção não muda', async () => {
    await set('pop.size', 200_000);
    expect(await tick(0)).toEqual({ closed: 0, opened: 0, finished: 0, polls: 0, calls: 0 });
    expect(await db.select().from(townPolls)).toEqual([]);
    expect(await townProductionPct(db, gameDate(T0, TZ))).toBe(0);
    await set('pop.size', 100_000);
    await set('town.open', 1);
    // Ligado, mas sem o mapa novo, ainda não abre votação.
    expect((await tick(0)).polls).toBe(0);
    await loadStarterWorld(db, admin, { replace: false });
  });

  it('abre a votação com três obras e o voto fica separado da pessoa', async () => {
    expect((await tick(0)).polls).toBe(1);
    expect((await tick(0)).polls).toBe(0);
    const { poll, work, attributes, phase } = await see(ana, 0);
    expect(work).toBeNull();
    expect(phase).toMatchObject({ level: 1, name: 'Vila', done: 0 });
    expect(attributes.map((a) => a.value)).toEqual([50, 50, 50, 50, 50, 50]);
    expect(poll!.options.map((o) => [o.id, o.points])).toEqual([
      ['caixa', 15],
      ['esgoto', 15],
      ['posto', 30],
    ]);
    expect((await todayForYou(db, ana, false, TZ, at(0))).items.map((i) => i.id)).toContain(
      `bairro:${poll!.id}`,
    );
    expect(await codeOf(voteTown(db, ana, poll!.id, 'coreto', TZ, at(0)))).toBe('BAD_BALLOT');
    const twice = await Promise.all(
      [1, 2].map(() => codeOf(voteTown(db, ana, poll!.id, 'posto', TZ, at(0)))),
    );
    expect(twice.sort()).toEqual(['ALREADY_VOTED', 'ok']);
    await voteTown(db, bia, poll!.id, 'posto', TZ, at(1));
    await voteTown(db, caio, poll!.id, 'caixa', TZ, at(1));
    expect((await see(ana, 1)).poll).toMatchObject({ voted: true });
    // A cédula não tem dono nem hora, e quem votou não tem o voto.
    expect(Object.keys((await db.select().from(townVotes))[0]!).sort()).toEqual(['id', 'pollId', 'work']);
    expect(Object.keys((await db.select().from(townPollVoters))[0]!).sort()).toEqual([
      'day',
      'id',
      'pollId',
      'userId',
    ]);
    expect(await codeOf(voteTown(db, admin, poll!.id, 'caixa', TZ, at(2)))).toBe('VOTE_CLOSED');
  });

  it('a mais votada espera a verba do ministério antes de abrir', async () => {
    // Dois quizzes de cidadãos diferentes: dois ativos na semana, no piso do tamanho.
    for (const u of [ana, bia])
      await db.insert(activitySessions).values({
        userId: u,
        activity: 'quiz',
        source: 'quiz',
        seed: 's',
        publicState: {},
        secretState: {},
        status: 'completed',
        day: gameDate(at(0), TZ),
        startedAt: at(0),
        minFinishAt: at(0),
        deadlineAt: at(1),
      });
    expect(await tick(2)).toMatchObject({ closed: 1, opened: 0 });
    const [p] = await db.select().from(townPolls);
    expect(p).toMatchObject({ winner: 'posto', result: { caixa: 1, esgoto: 0, posto: 2 } });
    let { work } = await see(ana, 2);
    expect(work).toMatchObject({ status: 'verba', name: 'Posto de saúde' });
    expect(work!.budgetCents).toBeGreaterThan(0);
    await distributeBudget(db, admin, { amountCents: 1_000_000_00, key: 'teste' });
    const infra = await ministryAccountId(db, 'infraestrutura');
    const before = await balanceOf(db, infra);
    expect((await tick(2)).opened).toBe(1);
    ({ work } = await see(ana, 2));
    // 700 tábuas, 250 kg e 30 dias valem para 20 ativos; com dois, vale o piso de um quarto.
    expect(work).toMatchObject({ status: 'em_obra', needs: { tabua: 180, aco: 60, work: 8 }, stage: 1 });
    const { prices, budgetCents } = work!;
    expect(budgetCents).toBe(sellTotal(prices.tabua, 180) + sellTotal(prices.aco, 60));
    expect(await balanceOf(db, infra)).toBe(before - budgetCents);
    // O prédio já está no lugar guardado, e a árvore que havia ali saiu.
    const map = await listWorld(db);
    expect(map.find((o) => o.kind === 'posto_saude')).toMatchObject({ x: 34, y: 12 });
    expect(map.some((o) => o.x === 35 && o.y === 12)).toBe(false);
    expect((await mapTown(db, TZ)).works).toMatchObject([{ done: false, stage: 1 }]);
  });

  it('empresa entrega material, recebe da verba e nunca passa do que falta', async () => {
    const [acc] = await db.select().from(accounts).where(eq(accounts.ownerUserId, ana));
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: acc!.id,
        amountCents: 500_000,
        reason: 'adjustment',
        description: 'Saldo do teste',
        idempotencyKey: 'teste:ana',
      }),
    );
    firm = (await openCompany(db, ana, { name: 'Serra da Ana', activity: 'serraria' })).id;
    const [c] = await db.select().from(companies).where(eq(companies.id, firm));
    await db.transaction(async (tx) => {
      await moveStock(tx, { companyId: firm, product: 'tabua', qty: 400, reason: 'producao', key: 'x:t' });
      await moveStock(tx, { companyId: firm, product: 'aco', qty: 100, reason: 'producao', key: 'x:a' });
    });
    const [w] = await db.select().from(townWorks);
    const give = (user: string, product: 'tabua' | 'aco', qty: number, key: string = randomUUID()) =>
      giveMaterial(db, user, w!.id, { companyId: firm, product, qty, key }, { tz: TZ, now: at(2) });
    expect(await codeOf(give(bia, 'tabua', 10))).not.toBe('ok');
    expect(await codeOf(give(ana, 'tabua', 181))).toBe('WORK_LIMIT');
    const cash = await balanceOf(db, c!.accountId);
    const { prices } = (await see(ana, 2)).work!;
    const key = randomUUID();
    const r = await give(ana, 'tabua', 100, key);
    // O mesmo envio de novo devolve o mesmo resultado, sem entregar outra vez.
    expect(await give(ana, 'tabua', 100, key)).toEqual(r);
    const total = sellTotal(prices.tabua, 100);
    const [ic] = await db.select().from(settings).where(eq(settings.key, 'tax.ic_bps'));
    expect(r).toEqual({ qty: 100, totalCents: total, netCents: total - taxOn(total, ic!.value as number) });
    expect(await balanceOf(db, c!.accountId)).toBe(cash + r.netCents);
    expect((await stockOf(db, firm)).tabua).toBe(300);
    // Duas entregas ao mesmo tempo disputam as últimas 80.
    const race = await Promise.all([1, 2].map(() => codeOf(give(ana, 'tabua', 80))));
    expect(race.sort()).toEqual(['WORK_FULL', 'ok']);
    await give(ana, 'aco', 60);
    expect((await companySales(db, ana, firm)).sales.map((s) => s.buyer)).toEqual(['obra', 'obra', 'obra']);
    const infra = (await budgetPortal(db)).ministries.find((m) => m.id === 'infraestrutura')!;
    expect(infra.spentCents).toBe((await see(ana, 2)).work!.budgetCents);
    // A entrega entra no demonstrativo do dia, como venda.
    await closeCompanyDays(db, { tz: TZ, now: at(3) });
    const day = await db.execute<{ r: string }>(
      sql`select revenue_cents as r from company_statements where company_id = ${firm} and day = ${gameDate(at(2), TZ)}::date`,
    );
    expect(Number(day.rows[0]!.r)).toBe(infra.spentCents);
  });

  it('o dia de trabalho vale para a obra ou para o projeto, nunca para os dois', async () => {
    const [w] = await db.select().from(townWorks);
    const { id: project } = await createProject(db, admin, { title: 'Ponte nacional', goal: 50 });
    const work = (u: string, d: number) => giveWorkDay(db, u, w!.id, TZ, at(d));
    expect(await codeOf(work(ana, 2))).toBe('MISSION_REQUIRED');
    // A obra fica à vista mesmo para quem ainda não pode trabalhar nela.
    const siteOf = async (u: string) => (await todayForYou(db, u, false, TZ, at(2))).site;
    expect(await siteOf(ana)).toEqual({ name: 'Posto de saúde', done: 0, need: 8, day: 'sem_missao' });
    await mission(ana, 2);
    expect((await see(ana, 2)).today).toBe('pronto');
    expect((await todayForYou(db, ana, false, TZ, at(2))).items.map((i) => i.id)).toContain(`obra:${w!.id}`);
    expect(await siteOf(ana)).toMatchObject({ day: 'pronto' });
    // Com o dia pronto, trabalhar é a próxima ação; sem ele, nunca é.
    const nextOf = async (u: string) =>
      (await planForYou(db, u, (await todayForYou(db, u, false, TZ, at(2))).items, TZ, at(2))).next.route;
    expect(await nextOf(ana)).toBe('/bairro#obra');
    expect(await nextOf(bia)).not.toBe('/bairro#obra');
    const both = await Promise.all([
      codeOf(work(ana, 2)),
      codeOf(contributeToProject(db, ana, project, TZ, at(2))),
    ]);
    expect(both.sort()).toEqual(['ALREADY_CONTRIBUTED', 'ok']);
    expect(await siteOf(ana)).toMatchObject({ day: 'usado' });
    // Sobram dias para a obra (8 pedidos), um por pessoa e dia.
    let day = 3;
    while ((await see(ana, day)).work!.done.work < 8) {
      for (const u of [ana, bia]) {
        await mission(u, day);
        await codeOf(work(u, day));
      }
      day++;
    }
    expect(await codeOf(work(caio, day))).toBe('WORK_FULL');
    expect((await see(ana, day)).work).toMatchObject({ full: true, stage: 3 });
    expect((await todayForYou(db, caio, false, TZ, at(day))).site).toBeNull();
  });

  it('termina só depois do prazo, dá XP uma vez, põe o nome de quem deixa e devolve a sobra', async () => {
    const [w] = await db.select().from(townWorks);
    await db
      .update(townWorks)
      .set({ readyAt: at(20) })
      .where(eq(townWorks.id, w!.id));
    expect((await tick(19)).finished).toBe(0);
    expect((await tick(20)).finished).toBe(1);
    expect((await tick(20)).finished).toBe(0);
    const xp = await db.select().from(xpEvents).where(eq(xpEvents.source, 'projeto'));
    expect(xp.map((x) => [x.userId, x.xp]).sort()).toEqual(
      [
        [ana, 50],
        [bia, 50],
      ].sort(),
    );
    const o = await see(caio, 20);
    expect(o.phase.done).toBe(1);
    expect(o.attributes.find((a) => a.id === 'saude')).toMatchObject({ value: 80, band: 'alta', pct: 2 });
    expect(o.bonusPct).toBe(2);
    expect(o.finished[0]!.helpers.map((h) => h.name)).toEqual(['Ana', null]);
    // O governo conta no Feed, uma vez, sem nome de jogador (doc 57).
    const posts = await db.select().from(feedPosts).where(eq(feedPosts.autoKey, 'work:posto'));
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ ministry: 'saude', authorId: null });
    expect(posts[0]!.body).toMatch(
      /^Obra pronta: Posto de saúde\.\nSaúde no bairro: de \d+ para 80\.\n2 cidadãos ajudaram na obra/,
    );
    // O mapa e a tela do bairro contam a mesma história: a parte da obra dentro do índice.
    const { city, works } = await mapTown(db, TZ, at(20));
    const health = city!.attributes.find((x) => x.id === 'saude')!;
    expect(health.sources.reduce((sum, x) => sum + x.points, 0)).toBe(health.value);
    const part = health.sources.find((x) => x.id === 'posto')!.points;
    expect(part).toBeGreaterThan(0);
    expect(works[0]).toMatchObject({ gives: { attribute: 'Saúde', points: part }, done: true });
    expect(o.finished[0]!.gives).toEqual(works[0]!.gives);
    expect(city!.index).toBe(o.index);
    const [acc] = await db.select().from(accounts).where(eq(accounts.code, 'town:works'));
    expect(await balanceOf(db, acc!.id)).toBe(0);
    expect((await checkLedger(db)).ok).toBe(true);
    expect((await townNews(db, at(19), at(20))).map((x) => x.key)).toContain(`bairro:pronta:${w!.id}`);
    // A próxima votação já abriu, sem a obra feita.
    expect(o.poll!.options.map((x) => x.id)).toEqual(['caixa', 'esgoto', 'feira']);
  });

  it('o bônus fica gravado no ciclo ao começar; atributo baixo tira produção', async () => {
    const start = async (user: string, id: string, d: number) => {
      await db.delete(productionRuns);
      const r = await startRun(db, user, id, { tz: TZ, now: at(d) });
      return r.bonusPct;
    };
    await db.transaction((tx) =>
      moveStock(tx, { companyId: firm, product: 'madeira', qty: 5000, reason: 'compra', key: 'x:m' }),
    );
    const high = await start(ana, firm, 20);
    await set('pop.size', 220_000);
    // 220 mil habitantes: saúde fica em 36 e os outros em 23. Todos baixos: 6 × 3.
    expect(await start(ana, firm, 20)).toBe(high - 2 - 18);
    await tick(21);
    const news = await townNews(db, at(20.5), at(21));
    expect(news.find((x) => x.key.startsWith('bairro:baixo'))?.body).toContain('Saúde');
    expect(await db.$count(townDays)).toBeGreaterThan(2);
  });

  it('prédio da obra não sai do mapa pela mão do admin, volta se o modelo for recarregado e muda de lugar se o dele estiver ocupado', async () => {
    const find = async () => (await listWorld(db)).find((o) => o.kind === 'posto_saude');
    expect(await codeOf(removeObject(db, admin, (await find())!.id))).toBe('TOWN_WORK');
    expect(await codeOf(placeObject(db, admin, { kind: 'creche', x: 21, y: 2, rot: 0 }))).toBe('TOWN_WORK');
    const [one] = await db.select().from(plots).limit(1);
    expect(one).toBeTruthy();
    await db.delete(worldObjects).where(eq(worldObjects.kind, 'posto_saude'));
    await db.insert(worldObjects).values({ kind: 'fonte', x: 34, y: 12 });
    await tick(21);
    const back = (await find())!;
    expect(reservedSite(back.x, back.y)).toBeUndefined();
    expect(Math.hypot(back.x - 34, back.y - 12)).toBeLessThan(15);
  });

  it('cancelar devolve a verba e a obra volta à votação', async () => {
    const { poll } = await see(ana, 21);
    await voteTown(db, ana, poll!.id, 'feira', TZ, at(21));
    await tick(23);
    let { work } = await see(ana, 23);
    if (work!.status === 'verba') await tick(23);
    ({ work } = await see(ana, 23));
    expect(work).toMatchObject({ name: 'Feira coberta', status: 'em_obra' });
    const infra = await ministryAccountId(db, 'infraestrutura');
    const before = await balanceOf(db, infra);
    await giveMaterial(
      db,
      ana,
      work!.id,
      { companyId: firm, product: 'tabua', qty: 10, key: randomUUID() },
      { tz: TZ, now: at(23) },
    );
    const paid = sellTotal(work!.prices.tabua, 10);
    await cancelTownWork(db, admin, work!.id, at(23));
    expect(await balanceOf(db, infra)).toBe(before + work!.budgetCents - paid);
    expect((await listWorld(db)).some((o) => o.kind === 'feira')).toBe(false);
    await tick(23);
    expect((await see(ana, 23)).poll!.options.map((o) => o.id)).toContain('feira');
    expect(await db.$count(auditLog, eq(auditLog.action, 'town.work_cancelled'))).toBe(1);
    expect((await checkLedger(db)).ok).toBe(true);
    // Só inserção.
    await expect(db.delete(townWorkGifts)).rejects.toThrow();
    expect(await db.$count(ledgerEntries, eq(ledgerEntries.refId, work!.id))).toBe(4);
  });

  it('com uma obra só na lista, ela começa sem votação; sem nenhuma, o bairro descansa', async () => {
    const [p] = await db.select().from(townPolls).where(eq(townPolls.status, 'aberta'));
    await db.update(townPolls).set({ status: 'encerrada' }).where(eq(townPolls.id, p!.id));
    const [s] = await db.select().from(settings).where(eq(settings.key, 'town.works'));
    const all = s!.value as Record<string, { open: boolean }>;
    await set(
      'town.works',
      Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...v, open: k === 'coreto' }])),
    );
    await tick(24);
    expect((await see(ana, 24)).work).toMatchObject({ name: 'Praça com coreto' });
    expect(DEFAULT_TOWN_RULES.phases[0]).toBe(7);
  });

  it('com a pesquisa pronta, o porto ocupa sempre a terceira vaga da votação', async () => {
    await db.update(settings).set({ value: DEFAULT_TOWN_WORKS }).where(eq(settings.key, 'town.works'));
    await db.update(townPolls).set({ status: 'encerrada' });
    await db.update(townWorks).set({ status: 'cancelada' });
    for (const w of TOWN_WORKS.slice(0, 9))
      await db.insert(townWorks).values({ work: w.id, status: 'concluida', closedAt: at(25) });
    await tick(26);
    const before = (await see(ana, 26)).poll!;
    expect(before.options).toHaveLength(3);
    expect(before.options.every((o) => o.attribute && !o.brings)).toBe(true);
    await db.update(townPolls).set({ status: 'encerrada' });
    const technologyId = 'portos_modernos';
    const [p] = await db
      .insert(researchProjects)
      .values({
        technologyId,
        status: 'concluido',
        costCents: 1,
        ppGoal: 1,
        baseSeconds: 1,
        fundedAt: at(26),
      })
      .returning();
    await db.insert(unlockedTechnologies).values({ technologyId, projectId: p!.id });
    await tick(27);
    const options = (await see(ana, 27)).poll!.options;
    expect(options.slice(0, 2).map((o) => o.id)).toEqual(before.options.slice(0, 2).map((o) => o.id));
    expect(options[2]).toMatchObject({ id: 'porto', attribute: null, points: 0 });
    expect(options[2]!.brings).toMatch(/outros países/);
  });

  it('o aeroporto cobre o fim das ruas, e cancelar a obra devolve as ruas', async () => {
    const reset = async (done: string[], running: string) => {
      await db.update(townPolls).set({ status: 'encerrada' });
      await db.update(townWorks).set({ status: 'cancelada', worldObjectId: null });
      for (const work of done)
        await db.insert(townWorks).values({ work, status: 'concluida', closedAt: at(27) });
      await db.insert(townWorks).values({ work: running });
    };
    const kinds = async () => (await listWorld(db)).map((o) => o.kind);
    const roads = async () => (await kinds()).filter((k) => k === 'rua').length;
    const before = await roads();
    await reset([], 'aeroporto');
    await tick(28);
    const w = (await see(ana, 28)).work!;
    expect(w).toMatchObject({ name: 'Aeroporto', status: 'em_obra' });
    expect(await kinds()).toContain('aeroporto');
    expect(await roads()).toBe(before - 18);
    await cancelTownWork(db, admin, w.id, at(28));
    expect(await roads()).toBe(before);
    expect(await kinds()).not.toContain('aeroporto');

    // Nível II: o prédio fica no lugar durante a obra e cresce quando ela termina, sem mudar a fase.
    await reset(['porto'], 'porto_2');
    await tick(29);
    const map = await mapTown(db, TZ);
    const port = (await listWorld(db)).find((o) => o.kind === 'porto')!;
    expect(map.upgrading).toEqual([{ objectId: port.id, id: expect.any(String) }]);
    expect(map.works.map((x) => x.done)).toEqual([true]);
    expect(map.works[0]).toMatchObject({ work: 'porto', gives: null });
    const up = (await see(ana, 29)).work!;
    await db
      .update(townWorks)
      .set({ doneTabua: up.needs.tabua, doneAco: up.needs.aco, doneWork: up.needs.work })
      .where(eq(townWorks.id, up.id));
    await tick(29 + 24 * 10);
    const later = await see(ana, 29 + 24 * 10);
    expect(later.phase.done).toBe(1);
    expect(later.finished.map((f) => f.objectId)).toEqual([port.id, port.id]);
    expect((await listWorld(db)).find((o) => o.id === port.id)?.kind).toBe('porto_2');
    // Se o prédio sumir do mapa, volta já no nível em que estava.
    await db.delete(worldObjects).where(eq(worldObjects.id, port.id));
    await tick(30 + 24 * 10);
    const kindsNow = await kinds();
    expect(kindsNow.filter((k) => k.startsWith('porto'))).toEqual(['porto_2']);
  });
});
