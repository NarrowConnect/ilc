import {
  careerMembers,
  careerQuestions,
  companies,
  createDb,
  ledgerEntries,
  plots,
  prepareTestDatabase,
  productionRuns,
  pushOutbox,
  seedDefaults,
  settings,
  townIncidents,
  townWorks,
  users,
  worldObjects,
  xpEvents,
} from '@nd/db';
import { arcade, DEFAULT_TOWN_RULES, incidentActivity, incidentDef } from '@nd/shared';
import { and, eq, ne, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActivityRegistry,
  bootstrapState,
  claimMission,
  collectPush,
  completeOnboarding,
  deliverPush,
  finishSession,
  importCareerContent,
  incidentsOverview,
  incidentTick,
  loadStarterWorld,
  mapTown,
  missionsToday,
  registerMinigames,
  savePushDevice,
  startSession,
  todayForYou,
  townOverview,
  townTick,
  type ArcadePublic,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-28T13:00:00Z');
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const registry = registerMinigames(new ActivityRegistry());

describe.skipIf(!baseUrl)('ocorrências do bairro (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let ana: string;
  let bia: string;
  let caio: string;
  let n = 0;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
  const set = (key: string, value: unknown) =>
    db.update(settings).set({ value }).where(eq(settings.key, key));
  const tick = (m: number) => db.transaction((tx) => incidentTick(tx, at(m), () => 0));
  const see = (u: string, m: number) => incidentsOverview(db, u, TZ, at(m));
  const work = (id: string) =>
    db.insert(townWorks).values({ work: id, status: 'concluida', people: 25_000, closedAt: T0 });

  async function citizen(career?: string) {
    const [u] = await db
      .insert(users)
      .values({ email: `oc${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Pessoa',
        nickname: `oc${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: at(-60 * 24 * 9) },
    );
    if (career) await db.insert(careerMembers).values({ userId: u!.id, career, rank: 0 });
    return u!.id;
  }
  const start = (u: string, kind: string, m: number) =>
    startSession(db, registry, u, incidentActivity(kind), { tz: TZ, now: at(m) });
  /** Toques certos (ou nenhum) para o jogo do chamado. */
  const moves = (kind: string, pub: ArcadePublic, good: boolean) => {
    if (!good) return [];
    if (incidentDef(kind)!.game === 'pistas') {
      const b = pub.board as arcade.PistasPublic;
      return b.cases.map((c) => [arcade.pistasAnswer(b, c)]);
    }
    return (pub.board as arcade.VistoriaPublic).items.flatMap((i, k) => (i.risk ? [k] : []));
  };
  async function attend(u: string, kind: string, m: number, good = true) {
    const s = await start(u, kind, m);
    return finishSession(
      db,
      registry,
      u,
      s.sessionId,
      { moves: moves(kind, s.public as ArcadePublic, good) },
      { now: at(m + 1) },
    );
  }

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'incidents')));
    await seedDefaults(db);
    await bootstrapState(db);
    admin = await citizen();
    ana = await citizen('policia');
    bia = await citizen('policia');
    caio = await citizen('bombeiro');
    await loadStarterWorld(db, admin);
  });
  afterAll(() => pool.end());

  it('só chama com o bairro aberto e o prédio pronto', async () => {
    expect(await tick(0)).toEqual({ opened: 0, expired: 0 });
    await set('town.open', 1);
    expect(await tick(0)).toEqual({ opened: 0, expired: 0 });
    await work('xerife');
    expect(await tick(0)).toEqual({ opened: 1, expired: 0 });
    await work('bombeiros');
    expect(await tick(1)).toEqual({ opened: 1, expired: 0 });
    const o = await see(ana, 1);
    expect(o.items.map((i) => [i.kind, i.mine])).toEqual([
      ['ronda', true],
      ['fumaca', false],
    ]);
    expect(o.items[0]!.place).toBeTruthy();
    expect((await mapTown(db, TZ)).incidents.teams).toEqual({ policia: true, bombeiro: true });
  });

  it('um chamado por hora em cada carreira, sem repetir o tipo aberto', async () => {
    expect((await tick(30)).opened).toBe(0);
    expect((await tick(60)).opened).toBe(1);
    expect((await see(ana, 60)).items.filter((i) => i.career === 'policia').map((i) => i.kind)).toEqual([
      'ronda',
      'bicicleta',
    ]);
  });

  it('só quem é da carreira atende; errar deixa o chamado aberto', async () => {
    expect(await codeOf(start(caio, 'ronda', 61))).toBe('CAREER_NOT_MEMBER');
    expect(await codeOf(start(admin, 'ronda', 61))).toBe('CAREER_NOT_MEMBER');
    expect(await codeOf(start(ana, 'transito', 61))).toBe('INCIDENT_CLOSED');
    await attend(ana, 'ronda', 61, false);
    expect((await see(ana, 63)).today).toMatchObject({ solved: 0, points: 0 });
    expect((await see(ana, 63)).items.some((i) => i.kind === 'ronda')).toBe(true);
  });

  it('resolver dá XP, missão e Segurança, e não muda casa, empresa, produção nem saldo', async () => {
    const world = async () =>
      JSON.stringify([
        await db.select().from(plots).orderBy(plots.id),
        await db.select().from(companies).orderBy(companies.id),
        await db.select().from(productionRuns).orderBy(productionRuns.id),
        // A renda complementar do dia vem de qualquer atividade: o atendimento em si não paga nada.
        await db
          .select()
          .from(ledgerEntries)
          .where(ne(ledgerEntries.reason, 'prbc_complementary'))
          .orderBy(ledgerEntries.id),
        await db.select().from(worldObjects).orderBy(worldObjects.id),
        await db.select().from(users).where(eq(users.id, bia)),
      ]);
    const before = await world();
    const safety = async () =>
      (await townOverview(db, ana, TZ, false, at(70))).attributes.find((a) => a.id === 'seguranca')!.value;
    const was = await safety();
    expect((await todayForYou(db, ana, false, TZ, at(64))).items.map((i) => i.kind)).toContain('ocorrencia');

    // Bia já atendia quando a Ana resolveu: ganha o XP, mas o ponto é um só.
    const late = await start(bia, 'ronda', 64);
    const r = await attend(ana, 'ronda', 64);
    expect(r).toMatchObject({ score: 100 });
    await finishSession(
      db,
      registry,
      bia,
      late.sessionId,
      { moves: moves('ronda', late.public as ArcadePublic, true) },
      { now: at(66) },
    );
    expect(await world()).toBe(before);
    expect(await safety()).toBe(Math.min(100, was + 1));
    const o = await see(ana, 70);
    expect(o.today).toMatchObject({ solved: 1, points: 1, maxPoints: 10 });
    expect(o.solved).toMatchObject([{ kind: 'ronda', mine: true }]);
    expect((await see(bia, 70)).solved).toMatchObject([{ mine: false }]);
    const xp = await db.select().from(xpEvents).where(eq(xpEvents.source, 'trabalho'));
    expect(xp.map((x) => [x.userId, x.career, x.xp]).sort()).toEqual(
      [
        [ana, 'policia', 25],
        [bia, 'policia', 25],
      ].sort(),
    );
    expect(await codeOf(start(ana, 'ronda', 71))).toBe('INCIDENT_CLOSED');
    expect((await todayForYou(db, ana, false, TZ, at(71))).items.map((i) => i.kind)).not.toContain(
      'ocorrencia',
    );

    const m = (await missionsToday(db, ana, 'policia', TZ, at(71))).items.find(
      (i) => i.id === 'policia.ocorrencia',
    );
    expect(m).toMatchObject({ ready: true, claimed: false });
    expect(await claimMission(db, ana, 'policia.ocorrencia', TZ, at(71))).toMatchObject({
      missionId: 'policia.ocorrencia',
    });
  });

  it('chamado vencido some sem custo', async () => {
    const before = (await see(ana, 71)).today;
    // Prazo de 80 minutos: vencem os dois que restavam; a hora seguinte traz outros.
    expect((await tick(60 * 5)).expired).toBe(2);
    expect((await see(ana, 60 * 5)).today).toEqual(before);
    expect(await db.$count(townIncidents, eq(townIncidents.status, 'vencida'))).toBe(2);
  });

  it('a Segurança do dia para no teto', async () => {
    await db.insert(townIncidents).values(
      Array.from({ length: 14 }, () => ({
        kind: 'gato',
        career: 'bombeiro',
        x: 1,
        y: 1,
        place: 'Praça',
        status: 'resolvida' as const,
        endsAt: at(300),
        solvedBy: caio,
        solvedAt: at(90),
        solvedDay: '2026-12-28',
      })),
    );
    expect((await see(caio, 300)).today).toMatchObject({ solved: 15, points: 10 });
    // No dia seguinte, volta a zero.
    expect((await see(caio, 60 * 24 + 10)).today).toMatchObject({ solved: 0, points: 0 });
  });

  it('avisa só quem é da carreira, e o aviso de chamado fechado não sai', async () => {
    for (const [u, k] of [
      [admin, 'a'],
      [bia, 'b'],
      [caio, 'c'],
    ] as const)
      await savePushDevice(db, u, { platform: 'app', token: k.repeat(40) });
    await db.execute(sql`update push_devices set created_at = ${at(0).toISOString()}`);
    const m = 60 * 26;
    await tick(m);
    await collectPush(db, at(m + 1));
    const rows = await db.select().from(pushOutbox).where(eq(pushOutbox.topic, 'ocorrencias'));
    expect(rows.map((r) => r.userId).sort()).toEqual([bia, caio].sort());
    const mine = (await see(bia, m + 1)).items.find((i) => i.career === 'policia')!;
    await attend(ana, mine.kind, m + 1);
    const sent: string[] = [];
    await deliverPush(
      db,
      { app: (_, msg) => (sent.push(msg.title), Promise.resolve('ok' as const)) },
      TZ,
      at(m + 3),
    );
    const other = await db.query.pushOutbox.findMany({ where: eq(pushOutbox.topic, 'ocorrencias') });
    expect(other.find((r) => r.userId === bia)!.status).toBe('descartado');
    expect(other.find((r) => r.userId === caio)!.status).not.toBe('descartado');
    expect(sent).toHaveLength(1);
  });

  it('delegacia e bombeiros só entram depois da primeira fase; a delegacia ocupa o lugar do posto', async () => {
    await db.delete(townWorks);
    await set('town.attributes', { ...DEFAULT_TOWN_RULES, phases: [2, 16, 20] });
    const specs = (await db.select().from(settings).where(eq(settings.key, 'town.works')))[0]!
      .value as Record<string, { open: boolean; tabua: number; aco: number }>;
    // Sem material, a verba é zero e a obra abre na hora.
    await set(
      'town.works',
      Object.fromEntries(
        Object.entries(specs).map(([k, v]) => [
          k,
          { ...v, tabua: 0, aco: 0, open: ['xerife', 'delegacia', 'bombeiros'].includes(k) },
        ]),
      ),
    );
    const run = (m: number) => townTick(db, { tz: TZ, now: at(m) });
    const day = 60 * 24;
    await run(day * 3);
    // Só o posto está liberado nesta fase.
    expect((await db.select().from(townWorks)).map((w) => w.work)).toEqual(['xerife']);
    await run(day * 3 + 5);
    const [post] = await db.select().from(townWorks);
    expect(post).toMatchObject({ status: 'em_obra' });
    await db.update(townWorks).set({ doneWork: post!.needWork, readyAt: at(day * 3) });
    await db.insert(townWorks).values({ work: 'caixa', status: 'concluida', closedAt: T0, people: 1 });
    await run(day * 4);
    expect(
      (await townOverview(db, ana, TZ, false, at(day * 4))).poll!.options.map((o) => o.id).sort(),
    ).toEqual(['bombeiros', 'delegacia']);
    await db.execute(
      sql`insert into town_votes (poll_id, work) select id, 'delegacia' from town_polls where status = 'aberta'`,
    );
    await run(day * 7);
    await run(day * 7 + 5);
    const kinds = async () => (await db.select({ k: worldObjects.kind }).from(worldObjects)).map((o) => o.k);
    expect(await kinds()).toContain('delegacia');
    expect(await kinds()).not.toContain('posto_xerife');
    const [d] = await db.select().from(townWorks).where(eq(townWorks.work, 'delegacia'));
    const [o] = await db.select().from(worldObjects).where(eq(worldObjects.id, d!.worldObjectId!));
    expect(o).toMatchObject({ kind: 'delegacia', x: 21, y: 32 });
    // O posto não volta para o mapa, mas o que ele atende continua valendo.
    const [x] = await db
      .select()
      .from(townWorks)
      .where(and(eq(townWorks.work, 'xerife')));
    expect(x).toMatchObject({ status: 'concluida', worldObjectId: null });
  });

  it('importa perguntas do arquivo do dono sem duplicar e recusa o arquivo com erro', async () => {
    const q = (i: number) => ({
      career: 'policia',
      question: `Pergunta de teste ${i}?`,
      options: ['a', 'b', 'c', 'd'],
      correct: 0,
      explanation: '',
    });
    const lib = {
      career: 'bombeiro',
      kind: 'leitura' as const,
      title: 'Texto de teste',
      body: 'Um texto com mais de vinte letras.',
      question: 'O que é isto?',
      options: ['a', 'b', 'c', 'd'],
      correct: 0,
      explanation: '',
    };
    const all = { questions: [q(1), q(2), q(2)], library: [lib] };
    expect(await importCareerContent(db, admin, all)).toEqual({ questions: 2, library: 1, repeated: 1 });
    expect(await importCareerContent(db, admin, all)).toEqual({ questions: 0, library: 0, repeated: 4 });
    const bad = importCareerContent(db, admin, {
      questions: [q(3), { ...q(4), options: ['a'] }],
      library: [],
    });
    await expect(bad).rejects.toThrow('Pergunta 2:');
    expect(await db.$count(careerQuestions, eq(careerQuestions.career, 'policia'))).toBe(2);
  });
});
