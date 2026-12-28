import {
  accounts,
  careerChanges,
  careerMembers,
  createDb,
  ledgerEntries,
  prepareTestDatabase,
  pushPrefs,
  seedDefaults,
  settings,
  userDays,
  users,
  xpEvents,
} from '@nd/db';
import { DEFAULT_SETTINGS, salariesSchema } from '@nd/shared';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  careerChange,
  careersOverview,
  completeOnboarding,
  endCareers,
  moveCareer,
  mySalary,
  payCareerSalaries,
  pushSettings,
  todayForYou,
  xpTotal,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-28T13:00:00Z');

describe.skipIf(!baseUrl)('fim das carreiras de polícia e bombeiros (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
  const table = DEFAULT_SETTINGS.find((s) => s.key === 'careers.salaries')!.value as Record<string, number[]>;
  const old = { ...table, policia: [50_00, 100_00, 160_00, 245_00, 350_00], bombeiro: [50_00, 1, 1, 1, 1] };

  async function citizen(
    member: Record<string, { rank: number; status?: 'ativo' | 'licenca'; xp?: number }>,
  ) {
    const [u] = await db
      .insert(users)
      .values({ email: `tc${++n}@teste.dev` })
      .returning({ id: users.id });
    const id = u!.id;
    await completeOnboarding(
      db,
      id,
      {
        name: 'Pessoa',
        nickname: `tc${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    await db.insert(userDays).values({ userId: id, day: '2026-12-28' }).onConflictDoNothing();
    for (const [career, m] of Object.entries(member)) {
      await db
        .insert(careerMembers)
        .values({ userId: id, career, rank: m.rank, status: m.status ?? 'ativo' });
      if (m.xp)
        await db.insert(xpEvents).values({
          userId: id,
          career,
          source: 'quiz',
          xp: m.xp,
          day: '2026-12-27',
          idempotencyKey: `${career}:${id}`,
        });
    }
    return id;
  }
  const paid = async (u: string, date: string) => {
    const [r] = await db
      .select({ cents: ledgerEntries.amountCents, text: ledgerEntries.description })
      .from(ledgerEntries)
      .innerJoin(accounts, eq(accounts.id, ledgerEntries.creditAccountId))
      .where(and(eq(accounts.ownerUserId, u), eq(ledgerEntries.idempotencyKey, `salario:${u}:${date}`)));
    return r ?? null;
  };
  let ana: string;
  let bia: string;
  let caio: string;
  let duda: string;

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'career_change')));
    await seedDefaults(db);
    await bootstrapState(db);
    await db.update(settings).set({ value: old }).where(eq(settings.key, 'careers.salaries'));
    ana = await citizen({ policia: { rank: 2, xp: 640 }, jurista: { rank: 0, xp: 300 } });
    bia = await citizen({ bombeiro: { rank: 0, status: 'licenca' }, policia: { rank: 1, xp: 90 } });
    caio = await citizen({ policia: { rank: 0 }, cientista: { rank: 1, xp: 50 } });
    duda = await citizen({ jurista: { rank: 0 } });
    await db.insert(pushPrefs).values({ userId: duda, off: ['feed'] });
  });
  afterAll(() => pool.end());

  it('encerra uma vez só, guarda patente e salário e limpa a tabela', async () => {
    // A tabela antiga continua legível antes da limpeza.
    expect(Object.keys(salariesSchema.parse(old))).not.toContain('policia');
    const runs = await Promise.all([endCareers(db), endCareers(db)]);
    expect(runs.filter((r) => r.applied)).toEqual([{ applied: true, people: 3 }]);
    expect((await endCareers(db)).applied).toBe(false);
    const rows = await db.select().from(careerChanges);
    expect(rows.map((r) => [r.userId, r.fromCareer, r.rank, r.keepCents]).sort()).toEqual(
      [
        [ana, 'policia', 2, 160_00],
        [bia, 'bombeiro', 0, 0],
        [bia, 'policia', 1, 100_00],
        [caio, 'policia', 0, 50_00],
      ].sort(),
    );
    const [s] = await db.select().from(settings).where(eq(settings.key, 'careers.salaries'));
    expect(s!.value).toEqual(table);
    expect((await careersOverview(db, ana, TZ, T0)).items).toHaveLength(6);
  });

  it('o aviso de chamado fica ligado só para quem servia', async () => {
    expect((await pushSettings(db, ana)).off).toEqual([]);
    expect((await pushSettings(db, duda)).off.sort()).toEqual(['feed', 'ocorrencias']);
    expect((await pushSettings(db, await citizen({}))).off).toEqual(['ocorrencias']);
  });

  it('paga o salário guardado mesmo antes da escolha, e o maior quando a outra carreira paga mais', async () => {
    await payCareerSalaries(db, '2026-12-28');
    expect(await paid(ana, '2026-12-28')).toEqual({ cents: 160_00, text: 'Salário mantido de Investigador' });
    expect(await paid(bia, '2026-12-28')).toMatchObject({ cents: 100_00 });
    expect(await paid(caio, '2026-12-28')).toEqual({ cents: 125_00, text: 'Salário de Pesquisador' });
    expect(await mySalary(db, caio)).toMatchObject({ career: 'cientista', keptCents: null });
  });

  it('leva o XP uma vez, fora dos tetos, sem prova; Militar e carreira encerrada não recebem', async () => {
    expect((await todayForYou(db, ana, false, TZ, T0)).items.map((i) => i.id)).toContain('troca-de-carreira');
    expect(await careerChange(db, ana)).toEqual({
      served: [{ career: 'policia', name: 'Polícia', rankName: 'Investigador' }],
      pending: { xp: 640, keepCents: 160_00 },
    });
    expect(await codeOf(moveCareer(db, ana, 'militar', TZ, T0))).toBe('CAREER_NOT_CIVIL');
    expect(await codeOf(moveCareer(db, ana, 'policia', TZ, T0))).toBe('CAREER_NOT_FOUND');
    expect(await codeOf(moveCareer(db, duda, 'jurista', TZ, T0))).toBe('CHANGE_DONE');
    const two = await Promise.all(
      ['jurista', 'cientista'].map((c) => codeOf(moveCareer(db, ana, c, TZ, T0))),
    );
    expect(two.sort()).toEqual(['CHANGE_DONE', 'ok']);
    const total = (await xpTotal(db, ana, 'jurista')) + (await xpTotal(db, ana, 'cientista'));
    expect(total).toBe(940);

    // Duas carreiras encerradas vão juntas; quem não estava na civil entra na primeira patente.
    expect(await moveCareer(db, bia, 'economista', TZ, T0)).toEqual({
      career: 'economista',
      xp: 90,
      joined: true,
    });
    const o = await careersOverview(db, bia, TZ, T0);
    expect(o.change).toMatchObject({ pending: null });
    expect(o.change.served.map((s) => s.rankName).sort()).toEqual(['Brigadista', 'Policial']);
    expect(o.items.find((c) => c.id === 'economista')!.member).toMatchObject({ rank: 0, xp: 90 });
    expect(o.salary).toMatchObject({ career: 'economista', keptCents: 100_00 });
  });

  it('o salário guardado acaba quando a nova patente paga mais ou quando a pessoa sai dela', async () => {
    const eco = and(eq(careerMembers.userId, bia), eq(careerMembers.career, 'economista'));
    await db.update(careerMembers).set({ rank: 1 }).where(eco);
    await payCareerSalaries(db, '2026-12-29');
    expect(await paid(bia, '2026-12-29')).toEqual({ cents: 110_00, text: 'Salário de Economista' });
    await db.update(careerMembers).set({ status: 'saiu' }).where(eco);
    await payCareerSalaries(db, '2026-12-30');
    expect(await paid(bia, '2026-12-30')).toBeNull();
  });
});
