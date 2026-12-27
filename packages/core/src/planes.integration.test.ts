import {
  auditLog,
  createDb,
  prepareTestDatabase,
  researchProjects,
  seedDefaults,
  settings,
  snppCycles,
  townBanners,
  townPolls,
  unlockedTechnologies,
  users,
  worldObjects,
} from '@nd/db';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  createBanner,
  createCycle,
  endBanner,
  mapTechs,
  planeFeed,
  techNews,
} from './index.js';

const url = process.env.TEST_DATABASE_URL;
const NOW = new Date('2027-03-10T15:00:00Z');
const ago = (h: number) => new Date(NOW.getTime() - h * 3_600_000);

describe.skipIf(!url)('pesquisas no mapa e aviões (integração)', () => {
  let c: ReturnType<typeof createDb>;
  let admin = '';

  const project = async (technologyId: string, status: 'ativo' | 'concluido' | 'fila') =>
    (
      await c.db
        .insert(researchProjects)
        .values({ technologyId, status, costCents: 1, ppGoal: 1, baseSeconds: 1, fundedAt: ago(90) })
        .returning()
    )[0]!.id;
  const set = (key: string, value: unknown) =>
    c.db.update(settings).set({ value }).where(eq(settings.key, key));

  beforeAll(async () => {
    c = createDb(await prepareTestDatabase(url!, 'core_planes'));
    await seedDefaults(c.db);
    await bootstrapState(c.db);
    admin = (await c.db.insert(users).values({ email: 'torre@nd.dev' }).returning())[0]!.id;
    const old = await project('irrigacao', 'concluido');
    const fresh = await project('astronomia', 'concluido');
    await project('satelites', 'ativo');
    await project('saneamento', 'fila');
    await c.db.insert(unlockedTechnologies).values([
      { technologyId: 'irrigacao', projectId: old, unlockedAt: ago(50) },
      { technologyId: 'astronomia', projectId: fresh, unlockedAt: ago(2) },
    ]);
  });
  afterAll(() => c?.pool.end());

  it('o mapa recebe as pesquisas prontas e as que ocupam vaga, sem gravar nada no mapa', async () => {
    expect((await mapTechs(c.db)).map((t) => [t.id, t.done])).toEqual([
      ['irrigacao', true],
      ['astronomia', true],
      ['satelites', false],
    ]);
    expect(await c.db.$count(worldObjects)).toBe(0);
  });

  it('avião leva só notícia do último dia; as do bairro esperam ele abrir', async () => {
    await c.db.insert(townPolls).values({ options: ['caixa', 'feira'], createdAt: ago(3), endsAt: ago(-20) });
    expect((await planeFeed(c.db, NOW)).messages).toEqual([
      {
        id: 'pesquisa:astronomia',
        text: expect.stringContaining('Pesquisa pronta') as string,
        route: '/mundo#pesquisa/astronomia',
      },
    ]);
    await set('town.open', 1);
    expect((await planeFeed(c.db, NOW)).messages.map((m) => m.route)).toEqual([
      '/mundo#pesquisa/astronomia',
      '/bairro#votacao',
    ]);
    const { id } = await createCycle(c.db, admin, { title: 'Qual pesquisa agora?' });
    await c.db
      .update(snppCycles)
      .set({ status: 'etapa1', stage1EndsAt: ago(-5) })
      .where(eq(snppCycles.id, id));
    expect((await planeFeed(c.db, NOW)).messages.map((m) => m.route)).toContain('/governo#votacao');
    await c.db.update(snppCycles).set({ status: 'cancelado' }).where(eq(snppCycles.id, id));
    await set('town.plane_minutes', 0);
    expect(await planeFeed(c.db, NOW)).toEqual({ minutes: 0, messages: [] });
    await set('town.plane_minutes', 5);
  });

  it('recado da administração: no máximo três, sai na hora marcada ou antes, e fica na auditoria', async () => {
    const make = (text: string, hours = 6) => createBanner(c.db, admin, { text, hours }, NOW);
    const tries = await Promise.allSettled(['Um só', 'Dois já', 'Três já', 'Quatro'].map((t) => make(t)));
    expect(tries.filter((t) => t.status === 'fulfilled')).toHaveLength(3);
    const feed = await planeFeed(c.db, NOW);
    expect(feed.messages.slice(0, 3).every((m) => m.id.startsWith('recado:') && m.route === null)).toBe(true);
    const [first] = await c.db.select().from(townBanners);
    expect(await endBanner(c.db, admin, first!.id, NOW)).toEqual({ ended: true });
    expect(await endBanner(c.db, admin, first!.id, NOW)).toEqual({ ended: false });
    await expect(make('Oi')).rejects.toMatchObject({ code: 'BANNER_TEXT' });
    expect((await planeFeed(c.db, ago(-7))).messages.filter((m) => m.id.startsWith('recado:'))).toHaveLength(
      0,
    );
    const log = await c.db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.actorId, admin), like(auditLog.action, 'town.banner%')));
    expect(log.map((l) => l.action).sort()).toEqual([
      ...Array<string>(3).fill('town.banner_created'),
      'town.banner_ended',
    ]);
  });

  it('aviso no celular: uma vez por pesquisa, com o lugar dela no mapa', async () => {
    const news = await techNews(c.db, ago(12), NOW);
    expect(news).toHaveLength(1);
    expect(news[0]).toMatchObject({
      key: 'pesquisa:astronomia',
      body: 'No bairro: o observatório do bairro.',
      route: '/mundo#pesquisa/astronomia',
    });
  });
});
