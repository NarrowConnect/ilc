import {
  activitySessions,
  careerMembers,
  createDb,
  militaryServices,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
  warState,
} from '@nd/db';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SERVICES,
  DEFAULT_WAR_RULES,
  CONVOY_ACTIVITY,
  MESSAGE_ACTIVITY,
  ROUTE_ACTIVITY,
  SERVICES,
  TOUCH_ACTIVITY,
  type WarState,
} from '@nd/shared';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActivityRegistry,
  answerRound,
  bootstrapState,
  careersOverview,
  completeOnboarding,
  finishService,
  finishSession,
  grantXp,
  learnSkill,
  missionsToday,
  registerMinigames,
  startService,
  startSession,
  todayForYou,
  walletSummary,
  warOrder,
  warOverview,
  warTick,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const MIN = 60_000;
const H = 60 * MIN;
const T0 = new Date(Date.now() + 900 * 24 * H);
const at = (ms: number) => new Date(T0.getTime() + ms);
const registry = registerMinigames(new ActivityRegistry());
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('Conflito e carreira militar (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;

  async function citizen(rank: number | null) {
    const [u] = await db
      .insert(users)
      .values({ email: `war${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Militar',
        nickname: `war${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    if (rank !== null)
      await db
        .insert(careerMembers)
        .values({ userId: u!.id, career: 'militar', rank, joinedAt: T0, rankSince: T0 });
    return u!.id;
  }
  const chance = (pct: number) =>
    db
      .update(settings)
      .set({ value: { ...DEFAULT_SERVICES, patrulha: { ...DEFAULT_SERVICES.patrulha!, chancePct: pct } } })
      .where(eq(settings.key, 'war.services'));
  const state = async () => (await db.select().from(warState))[0]!;
  const patch = async (fn: (s: WarState) => void) => {
    const { state: s } = await state();
    fn(s);
    await db.update(warState).set({ state: s });
  };

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'war');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    await db.update(settings).set({ value: 0 }).where(eq(settings.key, 'war.bot_aggression'));
    await warTick(db, T0);
  });
  afterAll(() => pool.end());

  it('a carreira militar nasce com perguntas, mesmo em banco que já tinha as outras', async () => {
    await db.execute(sql`delete from career_questions where career = 'militar'`);
    await seedDefaults(db);
    await seedDefaults(db);
    const c = (await careersOverview(db, await citizen(null), TZ, T0)).items.find((x) => x.id === 'militar')!;
    expect(c.questions).toBe(15);
  });

  it('serviço suave: patente, tempo, XP uma vez, material para a nação e missão', async () => {
    const civil = await citizen(null);
    const u = await citizen(0);
    expect(await codeOf(startService(db, civil, 'mantimentos', TZ, T0))).toBe('NOT_SOLDIER');
    expect(await codeOf(startService(db, u, 'patrulha', TZ, T0))).toBe('RANK_TOO_LOW');
    const both = await Promise.all([1, 2].map(() => codeOf(startService(db, u, 'mantimentos', TZ, T0))));
    expect(both.sort()).toEqual(['SERVICE_OPEN', 'ok']);
    expect(await codeOf(finishService(db, u, TZ, at(MIN)))).toBe('SERVICE_RUNNING');
    const done = at(20 * MIN);
    expect((await todayForYou(db, u, false, TZ, done)).badges.conflito).toBe(1);
    const before = (await state()).state.nations.dg!.material;
    const cash = (await walletSummary(db, u, TZ, done)).balanceCents;
    const r = await Promise.all([1, 2].map(() => codeOf(finishService(db, u, TZ, done))));
    expect(r.sort()).toEqual(['NO_SERVICE', 'ok']);
    expect((await state()).state.nations.dg!.material).toBeCloseTo(before + 4);
    expect((await walletSummary(db, u, TZ, done)).balanceCents).toBe(cash);
    const ms = await missionsToday(db, u, 'militar', TZ, done);
    expect(ms.items.find((i) => i.id === 'militar.servico')!.ready).toBe(true);
    const c = (await careersOverview(db, u, TZ, done)).items.find((x) => x.id === 'militar')!;
    expect(c.member!.xp).toBe(10);
  });

  it('serviço de risco: sorteio, desafio de rota e hospital sem perder XP', async () => {
    const u = await citizen(1);
    const end = at(30 * MIN);
    await chance(0);
    await startService(db, u, 'patrulha', TZ, T0);
    expect((await finishService(db, u, TZ, end)).result).toBe('falha');
    expect(await codeOf(startService(db, u, 'mantimentos', TZ, at(31 * MIN)))).toBe('IN_HOSPITAL');
    expect((await warOverview(db, u, false, TZ, at(31 * MIN))).services.hospitalUntil).toBeTruthy();

    await chance(100);
    const play = async (start: Date, hits: number) => {
      await startService(db, u, 'patrulha', TZ, start);
      const t = new Date(start.getTime() + 30 * MIN);
      expect((await finishService(db, u, TZ, t)).result).toBe('rota');
      const s = await startSession(db, registry, u, ROUTE_ACTIVITY, { tz: TZ, now: t });
      expect(JSON.stringify(s.public)).not.toContain('best');
      expect(await codeOf(startSession(db, registry, u, ROUTE_ACTIVITY, { tz: TZ, now: t }))).toBe(
        'NO_ROUTE',
      );
      const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
      const best = (row!.secretState as { best: number[] }).best;
      const answers = best.map((b, i) => (i < hits ? b : (b + 1) % 3));
      return finishSession(
        db,
        registry,
        u,
        s.sessionId,
        { answers },
        { now: new Date(t.getTime() + 30_000) },
      );
    };
    const xp = async (t: Date) =>
      (await careersOverview(db, u, TZ, t)).items.find((x) => x.id === 'militar')!.member!.xp;
    expect((await play(at(4 * H), 3)).passed).toBe(true);
    expect(await xp(at(5 * H))).toBe(30);
    expect((await play(at(6 * H), 2)).passed).toBe(false);
    expect(await xp(at(7 * H))).toBe(30);
    expect(await codeOf(startService(db, u, 'mantimentos', TZ, at(7 * H)))).toBe('IN_HOSPITAL');

    // Abandonar o desafio conta como falha.
    await startService(db, u, 'patrulha', TZ, at(10 * H));
    await finishService(db, u, TZ, at(11 * H));
    await startSession(db, registry, u, ROUTE_ACTIVITY, { tz: TZ, now: at(11 * H) });
    await warTick(db, at(11 * H + 5 * MIN));
    const rows = await db.select().from(militaryServices).where(eq(militaryServices.userId, u));
    expect(rows.map((r) => r.status).sort()).toEqual(['falha', 'falha', 'falha', 'sucesso']);
  });

  it('banco com a tabela antiga: os serviços novos entram com o padrão e o que o admin mudou fica', async () => {
    const six = ['mantimentos', 'manutencao', 'guarda', 'patrulha', 'trincheira', 'resgate'];
    const old = Object.fromEntries(six.map((id) => [id, { ...DEFAULT_SERVICES[id]!, xp: 7 }]));
    await db.update(settings).set({ value: old }).where(eq(settings.key, 'war.services'));
    const general = await citizen(4);
    const items = async () => (await warOverview(db, general, false, TZ, T0)).services.items;
    const check = async () => {
      const list = await items();
      expect(list).toHaveLength(20);
      expect(list.every((i) => !i.locked)).toBe(true);
      expect(list.find((i) => i.id === 'guarda')!.xp).toBe(7);
      expect(list.find((i) => i.id === 'cozinha')!.xp).toBe(21);
    };
    await check();
    await seedDefaults(db);
    const [row] = await db.select().from(settings).where(eq(settings.key, 'war.services'));
    expect(Object.keys(row!.value as object)).toHaveLength(20);
    await check();
  });

  it('ajuda na cena: uma vez por serviço, soma XP ao acertar e não tira nada ao errar', async () => {
    await chance(100);
    const t = at(300 * H);
    const help = async (hit: boolean) => {
      const u = await citizen(0);
      expect(await codeOf(startSession(db, registry, u, TOUCH_ACTIVITY, { tz: TZ, now: t }))).toBe(
        'NO_TOUCH',
      );
      await startService(db, u, 'mantimentos', TZ, t);
      const s = await startSession(db, registry, u, TOUCH_ACTIVITY, { tz: TZ, now: t });
      expect(await codeOf(startSession(db, registry, u, TOUCH_ACTIVITY, { tz: TZ, now: t }))).toBe(
        'NO_TOUCH',
      );
      const targets = (s.public as { targets: number[] }).targets;
      const answers = targets.map((x) => (hit ? x : 0));
      await finishSession(db, registry, u, s.sessionId, { answers }, { now: new Date(t.getTime() + 9000) });
      const r = await finishService(db, u, TZ, new Date(t.getTime() + 20 * MIN));
      return 'xp' in r ? r.xp : null;
    };
    expect(await help(true)).toBe(11);
    expect(await help(false)).toBe(10);
  });

  it('cada serviço de risco abre só o próprio desafio, conferido no servidor', async () => {
    const sure = Object.fromEntries(
      SERVICES.map((s) => [s.id, { ...DEFAULT_SERVICES[s.id]!, chancePct: 100 }]),
    );
    await db.update(settings).set({ value: sure }).where(eq(settings.key, 'war.services'));
    for (const [service, code] of [
      ['reconhecimento', MESSAGE_ACTIVITY],
      ['ajuda', CONVOY_ACTIVITY],
    ] as const) {
      const u = await citizen(4);
      const t = at(320 * H);
      await startService(db, u, service, TZ, t);
      const end = new Date(t.getTime() + 60 * MIN);
      expect((await finishService(db, u, TZ, end)).result).toBe('rota');
      expect(await codeOf(startSession(db, registry, u, ROUTE_ACTIVITY, { tz: TZ, now: end }))).toBe(
        'NO_ROUTE',
      );
      const s = await startSession(db, registry, u, code, { tz: TZ, now: end });
      expect(JSON.stringify(s.public)).not.toContain('best');
      const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
      const best = (row!.secretState as { best: number[] }).best;
      expect(await answerRound(db, registry, u, s.sessionId, 1, best[1]!, { now: end })).toMatchObject({
        right: true,
        correct: best[1],
      });
      expect(await codeOf(answerRound(db, registry, u, s.sessionId, 2, 60_000, { now: end }))).toBe(
        'BAD_SUBMISSION',
      );
      const answers = best.map((b, i) => (i === 0 ? null : b));
      const r = await finishSession(
        db,
        registry,
        u,
        s.sessionId,
        { answers },
        { now: new Date(end.getTime() + 60_000) },
      );
      expect(r).toMatchObject({ passed: true, score: 75 });
      const [run] = await db.select().from(militaryServices).where(eq(militaryServices.userId, u));
      expect(run).toMatchObject({ status: 'sucesso', xpGranted: DEFAULT_SERVICES[service]!.xp });
    }
    await chance(100);
  });

  it('comando e visão crescem com a patente; o que está fora do alcance não sai do servidor', async () => {
    const t = at(20 * H);
    const [civil, soldado, sargento, general] = [
      await citizen(null),
      await citizen(0),
      await citizen(2),
      await citizen(4),
    ];
    const seen = async (u: string) =>
      (await warOverview(db, u, false, TZ, t)).provinces.filter((p) => p.details).length;
    const [a, b, c, d] = [await seen(civil), await seen(soldado), await seen(sargento), await seen(general)];
    expect(a).toBe(b);
    expect(c).toBeGreaterThan(b);
    expect(d).toBe(27);
    const view = await warOverview(db, soldado, false, TZ, t);
    const visible = new Set(view.provinces.filter((p) => p.details).map((p) => p.id));
    for (const x of view.divisions) expect(visible.has(x.at) || visible.has(x.to ?? '')).toBe(true);
    expect(JSON.stringify(view)).not.toContain('"seed"');

    const mine = (await state()).state.divisions.filter((x) => x.nation === 'dg' && x.status === 'pronta');
    const foe = (await state()).state.divisions.find((x) => x.nation !== 'dg')!;
    const take = (u: string, division: string) =>
      codeOf(warOrder(db, u, false, { action: 'assumir', division }, t));
    expect(await take(soldado, mine[0]!.id)).toBe('RANK_TOO_LOW');
    expect(await take(general, foe.id)).toBe('DIVISION_NOT_FOUND');
    expect(await take(sargento, mine[0]!.id)).toBe('ok');
    expect(await take(sargento, mine[1]!.id)).toBe('COMMAND_FULL');
    expect(await take(general, mine[0]!.id)).toBe('DIVISION_TAKEN');
    expect(
      await codeOf(warOrder(db, general, false, { action: 'marchar', division: mine[0]!.id, to: 'A' }, t)),
    ).toBe('NOT_COMMANDER');
    expect(await codeOf(warOrder(db, sargento, false, { action: 'fortificar', province: 'C' }, t))).toBe(
      'RANK_TOO_LOW',
    );
    expect(await codeOf(warOrder(db, general, false, { action: 'guerra', nation: 'valoria' }, t))).toBe(
      'HIGH_COMMAND_ONLY',
    );
  });

  it('guerra: Alto Comando declara, o sargento marcha, os ciclos atrasados resolvem e o relatório fica', async () => {
    const t = at(40 * H);
    await warTick(db, t);
    const general = await citizen(4);
    await warOrder(db, general, true, { action: 'guerra', nation: 'valoria' }, t);
    const open = at(65 * H);
    await warTick(db, open);
    await patch((s) => {
      s.divisions = s.divisions.filter((d) => d.nation !== 'valoria');
      for (const d of s.divisions.filter((x) => x.nation === 'dg' && x.status !== 'treinando').slice(0, 3))
        Object.assign(d, {
          at: 'C',
          status: 'pronta',
          to: null,
          arriveAt: null,
          commander: general,
          org: 100,
          integrity: 100,
          orderedAt: open.getTime(),
        });
    });
    const ids = (await state()).state.divisions.filter((d) => d.commander === general).map((d) => d.id);
    for (const division of ids)
      expect(await codeOf(warOrder(db, general, false, { action: 'marchar', division, to: 'N' }, open))).toBe(
        'ok',
      );
    const cycle = (await state()).state.cycle;
    // Dois jobs juntos não resolvem o mesmo ciclo duas vezes.
    const end = new Date(open.getTime() + 20 * H);
    const r = await Promise.all([warTick(db, end), warTick(db, end)]);
    expect(r.map((x) => x.cycles).sort((x, y) => x - y)).toEqual([
      0,
      (20 * 60) / DEFAULT_WAR_RULES.cycleMinutes,
    ]);
    expect((await state()).state.cycle).toBe(cycle + 40);
    const o = await warOverview(db, general, false, TZ, end);
    expect(o.provinces.find((p) => p.id === 'N')!.owner).toBe('dg');
    expect(o.reports.find((b) => b.province === 'N')).toMatchObject({ winner: 'ataque', attacker: 'dg' });
    expect(o.events.some((e) => e.text.includes('tomou'))).toBe(true);
    await expect(db.execute(sql`delete from war_events`)).rejects.toThrow();
  });

  it('habilidades: ponto do XP, ordem do ramo, uma compra por vez e efeito no próximo serviço', async () => {
    await chance(100);
    const t = at(200 * H);
    const u = await citizen(2);
    const civil = await citizen(null);
    expect(await codeOf(learnSkill(db, civil, 'passo_firme', t))).toBe('NOT_SOLDIER');
    expect(await codeOf(learnSkill(db, u, 'passo_firme', t))).toBe('NO_POINTS');
    // O XP de projeto também respeita o teto do dia: 6 dias para juntar 460.
    for (let d = 1; d <= 6; d++)
      await db.transaction((tx) =>
        grantXp(tx, {
          userId: u,
          career: 'militar',
          source: 'projeto',
          xp: d < 6 ? 80 : 60,
          day: `2029-01-0${d}`,
          key: `t:${u}:${d}`,
          description: 't',
        }),
      );
    expect(await codeOf(learnSkill(db, u, 'mochila_cheia', t))).toBe('SKILL_LOCKED');
    // 6 pontos: o ramo Liderança inteiro custa 1+1+2+2. Dois cliques juntos contam uma vez.
    const twice = await Promise.all([1, 2].map(() => codeOf(learnSkill(db, u, 'exemplo', t))));
    expect(twice.sort()).toEqual(['SKILL_OWNED', 'ok']);
    const before = await warOverview(db, u, false, TZ, t);
    expect(before.progress.points).toEqual({ total: 6, spent: 1, free: 5 });
    for (const k of ['binoculo', 'marcha_forcada', 'segundo_comando']) await learnSkill(db, u, k, t);
    expect(await codeOf(learnSkill(db, u, 'passo_firme', t))).toBe('NO_POINTS');
    const after = await warOverview(db, u, false, TZ, t);
    expect(after.me).toMatchObject({ commandSlots: 2, vision: before.me.vision + 1, marchPct: 10 });
    expect(after.services.items.find((s) => s.id === 'mantimentos')!.xp).toBe(11);
  });

  it('sequência dá bônus de XP e a operação da semana paga à nação uma vez só', async () => {
    const [a, b] = [await citizen(0), await citizen(0)];
    const start = at(24 * 30 * H);
    const serve = async (u: string, t: Date) => {
      await startService(db, u, 'mantimentos', TZ, t);
      return finishService(db, u, TZ, new Date(t.getTime() + 21 * MIN));
    };
    const r = [];
    for (let d = 0; d < 3; d++) r.push(await serve(a, new Date(start.getTime() + d * 24 * H)));
    expect(r.map((x) => ('xp' in x ? x.xp : 0))).toEqual([10, 11, 11]);
    const v = await warOverview(db, a, false, TZ, new Date(start.getTime() + 49 * H));
    expect(v.progress).toMatchObject({ streak: 3, servedToday: true });
    expect(v.progress.medals.find((m) => m.id === 'primeiro')!.earned).toBe(true);

    const later = at(24 * 60 * H);
    await db
      .update(settings)
      .set({ value: { ...DEFAULT_PROGRESS, weeklyGoal: 2, weeklyMaterial: 100 } })
      .where(eq(settings.key, 'war.progress'));
    const m0 = (await state()).state.nations.dg!.material;
    await Promise.all([serve(a, later), serve(b, later)]);
    await serve(a, new Date(later.getTime() + H));
    expect((await state()).state.nations.dg!.material).toBeCloseTo(m0 + 3 * 4 + 100);
  });
});
