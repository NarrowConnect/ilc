import {
  checkSpyEntry,
  createSpyTicket,
  createTesterTicket,
  createTestLink,
  revokeTestLink,
  ROOMS_STATUS,
  sendTestReport,
  setTestReportDone,
  spyTestOverview,
  takeSpyTicket,
} from '@nd/core';
import { createDb, prepareTestDatabase, profiles, seedDefaults, setStatus, users } from '@nd/db';
import type { RoomServerMessage } from '@nd/shared';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { CLOSE_FINAL, CLOSE_LOGIN, createRoomsServer, ROOMS_PATH } from './server.js';

const baseUrl = process.env.TEST_DATABASE_URL;
type Sala = Extract<RoomServerMessage, { t: 'sala' }>;

/** Um celular de verdade do ponto de vista da rede: WebSocket com histórico do que recebeu. */
class Client {
  got: RoomServerMessage[] = [];
  closed: number | null = null;
  ws: WebSocket;
  constructor(port: number, hello?: unknown, autoPong = true) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}${ROOMS_PATH}`, { autoPong });
    this.ws.on('message', (d) => this.got.push(JSON.parse(String(d))));
    this.ws.on('close', (c) => (this.closed = c));
    this.ws.on('error', () => {});
    if (hello) this.ws.on('open', () => this.say(hello));
  }
  say(m: unknown) {
    this.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  }
  get room() {
    return this.got.filter((m): m is Sala => m.t === 'sala').at(-1);
  }
  get end() {
    const m = this.got.at(-1);
    return m?.t === 'fim' ? m.why : null;
  }
}
const until = (f: () => unknown) => expect.poll(f, { timeout: 3000, interval: 10 });

describe.skipIf(!baseUrl)('serviço de salas (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let server: ReturnType<typeof createRoomsServer>;
  let port: number;
  const ids: string[] = [];
  const ticket = async (n: number) => (await createSpyTicket(db, { userId: ids[n]! })).ticket;
  const enter = async (n: number, code?: string) =>
    new Client(port, { t: 'entrar', ticket: await ticket(n), code });

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'rooms')));
    await seedDefaults(db);
    for (let i = 0; i < 11; i++) {
      const [u] = await db
        .insert(users)
        .values({ email: `p${i}@teste.dev`, roles: ['citizen'], onboardedAt: new Date() })
        .returning();
      await db.insert(profiles).values({
        userId: u!.id,
        citizenNo: `DG-${i}`,
        name: `Pessoa ${i}`,
        nickname: `pessoa${i}`,
        trajectory: 'cidadao',
        privacy: {},
      } as never);
      ids.push(u!.id);
    }
    server = createRoomsServer({
      login: (t) => takeSpyTicket(db, t),
      check: () => checkSpyEntry(db),
      helloMs: 200,
      pingMs: 150,
    });
    port = await server.listen(0, '127.0.0.1');
  });
  afterAll(async () => {
    await server.close();
    await pool.end();
  });

  it('sem o serviço no ar, a API não entrega bilhete', async () => {
    await expect(createSpyTicket(db, { userId: ids[0]! })).rejects.toMatchObject({ code: 'ROOMS_OFFLINE' });
    await setStatus(db, ROOMS_STATUS, {});
    expect(await ticket(0)).toHaveLength(43);
  });

  it('10 conexões na mesma sala; uma cai, e volta ao mesmo lugar', async () => {
    const host = await enter(0);
    await until(() => host.room?.code).toBeTruthy();
    const code = host.room!.code;
    const others = [];
    for (let i = 1; i < 10; i++) others.push(await enter(i, code.toLowerCase()));
    await until(() => host.room!.players.length).toBe(10);
    const third = others[1]!;
    await until(() => third.room?.you).toBeTruthy();
    const seat = third.room!.you;
    third.ws.terminate();
    await until(() => host.room!.players.find((p) => p.seat === seat)!.online).toBe(false);
    const back = await enter(2, code);
    await until(() => back.room?.you).toBe(seat);
    await until(() => host.room!.players.every((p) => p.online)).toBe(true);
    const late = await enter(10, code);
    await until(() => late.end).toBe('cheia');
    await until(() => late.closed).toBe(CLOSE_FINAL);
    for (const c of [host, back, ...others]) c.ws.close();
  });

  it('banco de outra versão: a saúde avisa e a entrada fecha com um código próprio', async () => {
    const health = async () => (await fetch(`http://127.0.0.1:${port}/health`)).json();
    expect(await health()).toMatchObject({ status: 'ok', db: true });
    const t = await ticket(0);
    await db.execute(sql`alter table spy_looks rename to spy_looks_x`);
    try {
      expect(await health()).toMatchObject({ status: 'ok', db: false });
      const c = new Client(port, { t: 'entrar', ticket: t });
      await until(() => c.closed).toBe(CLOSE_LOGIN);
    } finally {
      await db.execute(sql`alter table spy_looks_x rename to spy_looks`);
    }
  });

  it('o bilhete vale uma vez só, por pouco tempo e só para conta ativa', async () => {
    const t = await ticket(0);
    const [a, b] = await Promise.all([takeSpyTicket(db, t), takeSpyTicket(db, t)]);
    expect([a, b].filter(Boolean)).toMatchObject([
      { userId: ids[0], nickname: 'pessoa0', test: false, tools: false },
    ]);
    expect(await takeSpyTicket(db, await ticket(0), new Date(Date.now() + 60_000))).toBeNull();
    await db.update(users).set({ status: 'blocked' }).where(eq(users.id, ids[10]!));
    expect(await takeSpyTicket(db, await ticket(10))).toBeNull();
    const c = new Client(port, { t: 'entrar', ticket: 'x'.repeat(43) });
    await until(() => c.end).toBe('bilhete');
  });

  it('link de teste: entra sem conta, com ferramentas, até ser cancelado', async () => {
    const link = await createTestLink(db, ids[0]!, 'Amigos', 7);
    const t = (n: number) => ({
      token: link.token,
      device: `00000000-0000-4000-8000-00000000000${n}`,
      name: `Teste ${n}`,
    });
    const join = async (n: number, code?: string) =>
      new Client(port, { t: 'entrar', ticket: (await createTesterTicket(db, t(n))).ticket, code });
    const a = await join(1);
    await until(() => a.room).toBeTruthy();
    expect(a.room).toMatchObject({ tools: true, players: [{ nickname: 'Teste 1', test: true }] });
    // Outra aba, com o mesmo link, é outra pessoa.
    const b = await join(2, a.room!.code);
    await until(() => b.room?.you).toBe(2);
    a.say({ t: 'eco', n: 7 });
    await until(() => a.got.some((m) => m.t === 'eco' && m.n === 7)).toBe(true);
    for (const c of [a, b]) c.ws.close();

    const report = {
      kind: 'melhoria' as const,
      text: 'Botão maior',
      context: { screen: 'Sala', view: '390x844', device: 'teste', ping: 20, log: ['entrou'] },
    };
    await sendTestReport(db, { token: link.token, name: 'Teste 1' }, report);
    await sendTestReport(db, { userId: ids[1]! }, { ...report, kind: 'erro' });
    const o = await spyTestOverview(db);
    expect(o.reports.map((r) => [r.author, r.guest, r.kind])).toEqual([
      ['pessoa1', false, 'erro'],
      ['Teste 1', true, 'melhoria'],
    ]);
    expect(JSON.stringify(o)).not.toContain(link.token);
    await setTestReportDone(db, ids[0]!, o.reports[0]!.id, true);
    expect((await spyTestOverview(db)).reports[0]!.doneAt).toBeTruthy();

    const later = new Date(Date.now() + 8 * 86_400_000);
    await expect(createTesterTicket(db, t(1), later)).rejects.toMatchObject({ code: 'TEST_LINK_INVALID' });
    await revokeTestLink(db, ids[0]!, link.id);
    const invalid = { code: 'TEST_LINK_INVALID' };
    await expect(createTesterTicket(db, t(1))).rejects.toMatchObject(invalid);
    await expect(sendTestReport(db, { token: link.token, name: 'x' }, report)).rejects.toMatchObject(invalid);
  });

  it('derruba quem não se apresenta, manda lixo, exagera ou some', async () => {
    const quiet = new Client(port);
    const junk = new Client(port, '{nada');
    const early = new Client(port, { t: 'pronto', on: true });
    const flood = await enter(3);
    await until(() => flood.room).toBeTruthy();
    for (let i = 0; i < 330; i++) flood.say({ t: 'pronto', on: true });
    await until(() => flood.end).toBe('abuso');
    // Celular que perdeu a rede sem avisar: não responde ao ping.
    const mute = new Client(port, { t: 'entrar', ticket: await ticket(4) }, false);
    await until(() => mute.room).toBeTruthy();
    for (const c of [quiet, junk, early, mute]) await until(() => c.closed).not.toBeNull();
    const bad = await enter(5, 'abc');
    await until(() => bad.end).toBe('sala');
  });
});
