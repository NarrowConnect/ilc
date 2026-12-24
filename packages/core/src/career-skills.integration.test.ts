import {
  careerMembers,
  createDb,
  plotBuilds,
  plots,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
  xpEvents,
} from '@nd/db';
import { CAREER_SKILLS, CAREERS, DEFAULT_CAREER_SKILLS } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  completeOnboarding,
  DomainError,
  grantXp,
  learnCareerSkill,
  marketToday,
  myBuilds,
  myCompanies,
  openCompany,
  perksOf,
  placeObject,
  setCareerStatus,
  startBuild,
  startRun,
  systemAccountId,
  tradeWithMarket,
  transfer,
  upgradeCompany,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-18T12:00:00Z');
const opts = { tz: TZ, now: T0 };
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof DomainError ? e.code : String(e)),
  );

describe('árvore civil (regras)', () => {
  it('cada carreira civil tem 6 habilidades, com nome, id e ícone próprios', () => {
    for (const c of CAREERS.filter((x) => x.id !== 'militar'))
      expect(CAREER_SKILLS.filter((s) => s.career === c.id)).toHaveLength(6);
    for (const k of ['id', 'icon', 'name'] as const)
      expect(new Set(CAREER_SKILLS.map((s) => s[k])).size).toBe(CAREER_SKILLS.length);
  });
});

describe.skipIf(!baseUrl)('habilidades das carreiras civis (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;
  let x = 0;

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'cskills');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    admin = (
      await db
        .insert(users)
        .values({ email: 'adm@teste.dev', roles: ['admin'] })
        .returning()
    )[0]!.id;
  });
  afterAll(() => pool.end());

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `cs${++n}@teste.dev` })
      .returning();
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Pessoa',
        nickname: `cs${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, u!.id))!,
        amountCents: 500_000,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: `cs:${n}`,
      }),
    );
    return u!.id;
  }
  /** Entra na carreira com XP; `skills` são aprendidas pela porta de verdade. */
  async function career(userId: string, id: string, xp: number, skills: string[] = []) {
    await db.insert(careerMembers).values({ userId, career: id, rank: 0, joinedAt: T0, rankSince: T0 });
    await db.insert(xpEvents).values({
      userId,
      career: id,
      source: 'projeto',
      xp,
      day: '2026-12-01',
      description: 't',
      idempotencyKey: `cs:${id}:${userId}`,
    });
    for (const s of skills) await learnCareerSkill(db, userId, `${id}.${s}`, T0);
  }
  const lot = async () =>
    (await placeObject(db, admin, { kind: 'lote', x: (x += 3), y: 1, rot: 0 } as never)).id;
  const wallet = async (u: string) => balanceOf(db, (await citizenAccountId(db, u))!);

  it('cobra ponto, ordem e carreira ativa; licença suspende o efeito sem apagar', async () => {
    const u = await citizen();
    expect(await codeOf(learnCareerSkill(db, u, 'engenheiro.ferramentas'))).toBe('CAREER_NOT_MEMBER');
    await career(u, 'engenheiro', 250);
    expect(await codeOf(learnCareerSkill(db, u, 'engenheiro.equipe'))).toBe('SKILL_LOCKED');
    const both = await Promise.all([
      codeOf(learnCareerSkill(db, u, 'engenheiro.ferramentas')),
      codeOf(learnCareerSkill(db, u, 'engenheiro.ferramentas')),
    ]);
    expect(both.sort()).toEqual(['SKILL_OWNED', 'ok']);
    await learnCareerSkill(db, u, 'engenheiro.equipe');
    expect(await codeOf(learnCareerSkill(db, u, 'engenheiro.medida'))).toBe('NO_POINTS');
    expect((await perksOf(db, u)).buildTimePct).toBe(10);
    await setCareerStatus(db, u, 'engenheiro', 'licenca');
    expect((await perksOf(db, u)).buildTimePct).toBe(0);
  });

  it('engenheiro: a obra mostra e cobra o mesmo preço e tempo reduzidos', async () => {
    const [a, b] = [await citizen(), await citizen()];
    await career(b, 'engenheiro', 300, ['medida', 'ferramentas']);
    const price = async (u: string) => {
      const p = (await db.select().from(plots).where(eq(plots.ownerUserId, u)))[0]!;
      await db
        .update(plots)
        .set({ worldObjectId: await lot() })
        .where(eq(plots.id, p.id));
      const shown = (await myBuilds(db, u, T0))[0]!.next!;
      const before = await wallet(u);
      const built = await startBuild(db, u, p.id, T0);
      expect(before - (await wallet(u))).toBe(shown.costCents);
      expect(built.baseSeconds).toBe(shown.seconds);
      expect((await db.select().from(plotBuilds).where(eq(plotBuilds.id, built.id)))[0]!.costCents).toBe(
        shown.costCents,
      );
      return shown;
    };
    const [base, cut] = [await price(a), await price(b)];
    expect(cut.costCents).toBe(Math.ceil(base.costCents * 0.97));
    expect(cut.seconds).toBe(Math.ceil(base.seconds * 0.95));
  });

  it('empresa: lote, nível, insumo, tempo e produção seguem as habilidades', async () => {
    const [a, b] = [await citizen(), await citizen()];
    await career(b, 'jurista', 100, ['escritura']);
    await career(b, 'economista', 200, ['pesquisa_preco', 'orcamento']);
    await career(b, 'industrial', 200, ['ritmo', 'inspecao']);
    const go = async (u: string) => {
      const w = await wallet(u);
      const { id } = await openCompany(db, u, {
        name: `Moinho ${u.slice(0, 4)}`,
        activity: 'moinho',
        objectId: await lot(),
      });
      const opened = w - (await wallet(u));
      const buy = await tradeWithMarket(
        db,
        u,
        { companyId: id, side: 'compra', product: 'trigo', qty: 200 } as never,
        opts,
      );
      const [co] = await myCompanies(db, u, opts);
      const run = await startRun(db, u, id, opts);
      return { id, opened, buy, co: co!, run };
    };
    const [p, q] = [await go(a), await go(b)];
    expect(q.opened).toBeLessThan(p.opened);
    const m = (await marketToday(db, opts)).find((i) => i.product === 'trigo')!;
    expect(p.buy.totalCents).toBe(m.supplyPriceCents * 200);
    expect(q.buy.totalCents).toBe(
      Math.max(m.referenceCents * 200, Math.ceil(m.supplyPriceCents * 200 * 0.98)),
    );
    expect(q.run.baseSeconds).toBe(q.co.recipe.seconds);
    expect(q.run.baseSeconds).toBeLessThan(p.run.baseSeconds);
    expect(q.run.bonusPct).toBe(p.run.bonusPct + 3);
    expect(q.co.bonusNowPct).toBe(q.run.bonusPct);
    expect(q.co.nextLevel!.costCents).toBe(Math.ceil(p.co.nextLevel!.costCents * 0.96));
    expect(await codeOf(upgradeCompany(db, b, q.id, opts))).toMatch(/ok|FUNDS|CASH/);
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('comprar com o maior desconto nunca fica mais barato que vender de volta', async () => {
    const rules = {
      ...DEFAULT_CAREER_SKILLS,
      effects: { ...DEFAULT_CAREER_SKILLS.effects, supplyPct: [20, 20, 20] },
    };
    await db.update(settings).set({ value: rules }).where(eq(settings.key, 'careers.skills'));
    const u = await citizen();
    await career(u, 'economista', 500, ['pesquisa_preco', 'negociacao', 'atacado']);
    const { id } = await openCompany(db, u, { name: 'Compra', activity: 'moinho', objectId: await lot() });
    const r = await tradeWithMarket(
      db,
      u,
      { companyId: id, side: 'compra', product: 'trigo', qty: 100 } as never,
      opts,
    );
    const m = (await marketToday(db, opts)).find((i) => i.product === 'trigo')!;
    // O desconto para na referência, que já é mais do que o Mercado paga para comprar de volta.
    expect(r.totalCents).toBe(m.referenceCents * 100);
    expect(m.priceCents).toBeLessThan(m.referenceCents);
    await db.update(settings).set({ value: DEFAULT_CAREER_SKILLS }).where(eq(settings.key, 'careers.skills'));
  });

  it('jurista estuda mais rápido em qualquer carreira, sem furar o teto do dia', async () => {
    const u = await citizen();
    await career(u, 'jurista', 200, ['leitura', 'argumento']);
    await career(u, 'cientista', 1);
    const xp = (source: 'quiz' | 'trabalho', v: number, key: string) =>
      db.transaction((tx) =>
        grantXp(tx, {
          userId: u,
          career: 'cientista',
          source,
          xp: v,
          day: '2026-12-18',
          key,
          description: 't',
        }),
      );
    expect(await xp('quiz', 20, 'a')).toBe(22);
    expect(await xp('trabalho', 10, 'b')).toBe(10);
    const cap = (await db.select().from(settings).where(eq(settings.key, 'xp.daily_cap_quiz')))[0]!
      .value as number;
    expect(await xp('quiz', 10_000, 'c')).toBe(cap - 22);
  });
});
