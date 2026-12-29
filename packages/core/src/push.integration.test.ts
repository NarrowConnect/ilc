import {
  createDb,
  feedNotifications,
  militaryServices,
  prepareTestDatabase,
  profiles,
  pushDevices,
  pushOutbox,
  seedDefaults,
  snppCycles,
  users,
} from '@nd/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addProposal,
  bootstrapState,
  closeDueCycles,
  collectPush,
  createCycle,
  deliverPush,
  openCycle,
  pushSettings,
  queueTestPush,
  removePushDevice,
  savePushDevice,
  setPushTopics,
  voteStage1,
  type PushMessage,
  type PushResult,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const HOUR = 3_600_000;

describe.skipIf(!baseUrl)('avisos no celular (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let ana: string;
  let bia: string;
  // Meio-dia em São Paulo, no futuro: os aparelhos nascem antes dos fatos.
  const noon = new Date(`${new Date(Date.now() + 40 * 24 * HOUR).toISOString().slice(0, 10)}T15:00:00Z`);
  const at = (h: number) => new Date(noon.getTime() + h * HOUR);

  let sent: (PushMessage & { token: string })[] = [];
  let answer: PushResult = 'ok';
  const senders = {
    app: async (d: { token: string }, m: PushMessage) => {
      sent.push({ ...m, token: d.token });
      return answer;
    },
  };
  const phone = (n: string) => ({
    platform: 'app' as const,
    token: `aparelho-de-teste-${n}`.padEnd(30, '0'),
  });
  const follow = (userId: string, actorId: string, when: Date) =>
    db.insert(feedNotifications).values({ userId, actorId, kind: 'seguidor', createdAt: when });
  const service = async (userId: string, endsAt: Date) =>
    (
      await db
        .insert(militaryServices)
        .values({
          userId,
          service: 'patrulha',
          terms: { minutes: 1, xp: 1, material: 0, successPct: 100, hospitalHours: 0 } as never,
          startedAt: new Date(endsAt.getTime() - HOUR),
          endsAt,
        })
        .returning()
    )[0]!;

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'push');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const mk = async (nick: string, roles: ('admin' | 'citizen')[]) => {
      const [u] = await db
        .insert(users)
        .values({ email: `${nick}@teste.dev`, roles })
        .returning();
      await db.insert(profiles).values({
        userId: u!.id,
        citizenNo: `DG-${nick}`,
        name: nick,
        nickname: nick,
        trajectory: 'cidadao',
        privacy: {},
      } as never);
      return u!.id;
    };
    ana = await mk('ana', ['admin', 'citizen']);
    bia = await mk('bia', ['citizen']);
  });
  afterAll(() => pool.end());
  beforeEach(async () => {
    await db.delete(pushOutbox);
    await db.delete(pushDevices);
    await db.delete(militaryServices);
    await db.delete(feedNotifications);
    await setPushTopics(db, ana, []);
    sent = [];
    answer = 'ok';
  });

  it('sem aparelho, nada entra na fila; com aparelho, sai uma vez só e sem o texto de ninguém', async () => {
    await service(ana, at(-1));
    expect(await collectPush(db, noon)).toBe(0);
    await savePushDevice(db, ana, phone('1'));
    expect(await collectPush(db, noon)).toBe(1);
    expect(await collectPush(db, noon)).toBe(0);
    expect(await deliverPush(db, senders, TZ, noon)).toMatchObject({ sent: 1, failed: 0 });
    expect(await deliverPush(db, senders, TZ, noon)).toMatchObject({ sent: 0 });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ title: 'Serviço pronto', route: '/conflito#servicos' });
  });

  it('respeita o assunto desligado, também para o que já estava na fila', async () => {
    await savePushDevice(db, ana, phone('1'));
    await service(ana, at(-1));
    await collectPush(db, noon);
    await setPushTopics(db, ana, ['servico']);
    await deliverPush(db, senders, TZ, noon);
    expect(sent).toHaveLength(0);
    await follow(ana, bia, at(-1));
    expect(await collectPush(db, noon)).toBe(1);
    expect((await pushSettings(db, ana)).off).toEqual(['servico']);
  });

  it('segura no horário de silêncio e entrega de manhã; o teste sai na hora', async () => {
    await savePushDevice(db, ana, phone('1'));
    await follow(ana, bia, at(10.5));
    await collectPush(db, at(11)); // 23h
    await queueTestPush(db, ana, at(11));
    await deliverPush(db, senders, TZ, at(11));
    expect(sent.map((m) => m.title)).toEqual(['Os avisos estão funcionando']);
    await deliverPush(db, senders, TZ, at(20.5)); // 8h30
    expect(sent.map((m) => m.title)).toEqual(['Os avisos estão funcionando', '@bia']);
  });

  it('junta muitos avisos num resumo e respeita o limite do dia', async () => {
    await savePushDevice(db, ana, phone('1'));
    const row = (i: number) => ({
      userId: ana,
      topic: 'feed',
      key: `k${i}`,
      title: `Aviso ${i}`,
      body: 'x',
      route: '/',
      at: at(-1),
    });
    await db.insert(pushOutbox).values([1, 2, 3, 4].map(row));
    await deliverPush(db, senders, TZ, noon);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.title).toBe('4 novidades na nação');
    for (let i = 10; i < 20; i++) {
      await db.insert(pushOutbox).values(row(i));
      await deliverPush(db, senders, TZ, noon);
    }
    expect(sent).toHaveLength(8);
  });

  it('aparelho que sumiu é apagado; falha tenta de novo até desistir', async () => {
    await savePushDevice(db, ana, phone('1'));
    await follow(ana, bia, at(-1));
    await collectPush(db, noon);
    answer = 'falhou';
    for (let i = 0; i < 5; i++) await deliverPush(db, senders, TZ, noon);
    expect(sent).toHaveLength(3);
    await queueTestPush(db, ana, noon);
    answer = 'sumiu';
    expect(await deliverPush(db, senders, TZ, noon)).toMatchObject({ removed: 1 });
    expect((await pushSettings(db, ana)).devices).toBe(0);
  });

  it('o aparelho é de quem entrou por último; ninguém remove o de outra pessoa', async () => {
    await savePushDevice(db, ana, phone('1'));
    await savePushDevice(db, bia, phone('1'));
    expect((await pushSettings(db, ana)).devices).toBe(0);
    await removePushDevice(db, ana, phone('1').token);
    expect((await pushSettings(db, bia)).devices).toBe(1);
  });

  it('votação aberta avisa todos os que ligaram os avisos', async () => {
    await savePushDevice(db, ana, phone('1'));
    await savePushDevice(db, bia, phone('2'));
    const text = 'Análise registrada com detalhes suficientes.';
    const { id } = await createCycle(db, ana, { title: 'Saúde primeiro' });
    await addProposal(db, ana, id, {
      title: 'Hospital do Norte',
      category: 'social',
      techAnalysis: text,
      legalAnalysis: text,
      budgetAnalysis: text,
    });
    await openCycle(db, ana, id, at(-1));
    await collectPush(db, noon);
    const rows = await db
      .select()
      .from(pushOutbox)
      .where(and(eq(pushOutbox.topic, 'votacao')));
    expect(new Set(rows.map((r) => r.userId))).toEqual(new Set([ana, bia]));

    // Último dia: só quem falta votar. No fim, o resultado vai para todos.
    const keys = async (suffix: string) =>
      (await db.select().from(pushOutbox).where(eq(pushOutbox.topic, 'votacao')))
        .filter((r) => r.key.endsWith(suffix))
        .map((r) => r.userId)
        .sort();
    const [c] = await db.select().from(snppCycles).where(eq(snppCycles.id, id));
    const late = new Date(c!.stage1EndsAt!.getTime() - 20 * 3_600_000);
    await voteStage1(db, ana, id, {}, noon);
    await collectPush(db, late);
    await collectPush(db, late);
    expect(await keys(':fim')).toEqual([bia]);
    const over = new Date(c!.stage1EndsAt!.getTime() + 60_000);
    await closeDueCycles(db, over);
    await collectPush(db, over);
    expect(await keys(':resultado')).toEqual([ana, bia].sort());
  });

  it('a conta lembra que os avisos estavam ligados até a pessoa desligar', async () => {
    const [u] = await db.insert(users).values({ email: 'lembra@teste.dev' }).returning();
    const id = u!.id;
    expect((await pushSettings(db, id)).wanted).toBe(false);
    await savePushDevice(db, id, phone('lembra-1'));
    // Ligar não mexe nos assuntos: os que nascem desligados continuam assim.
    expect(await pushSettings(db, id)).toMatchObject({ wanted: true, off: ['ocorrencias'], devices: 1 });
    // Sair da conta, ou o aparelho que sumiu ao instalar de novo: a escolha fica.
    await removePushDevice(db, id, phone('lembra-1').token, true);
    expect(await pushSettings(db, id)).toMatchObject({ wanted: true, devices: 0 });
    // Desligar em um dos dois aparelhos não esquece; no último, esquece.
    await savePushDevice(db, id, phone('lembra-1'));
    await savePushDevice(db, id, phone('lembra-2'));
    await removePushDevice(db, id, phone('lembra-1').token);
    expect((await pushSettings(db, id)).wanted).toBe(true);
    await removePushDevice(db, id, phone('lembra-2').token);
    expect((await pushSettings(db, id)).wanted).toBe(false);
  });
});
