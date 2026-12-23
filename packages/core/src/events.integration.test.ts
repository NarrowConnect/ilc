import {
  createDb,
  democracyEventCalls,
  democracyEventParticipants,
  prepareTestDatabase,
  profiles,
  pushOutbox,
  seedDefaults,
  users,
} from '@nd/db';
import { eventInvite, type EventInput } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  callEvent,
  cancelEvent,
  collectPush,
  createEvent,
  DomainError,
  eventsOverview,
  savePushDevice,
  setEventEnrollment,
  todayForYou,
  updateEvent,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const HOUR = 3_600_000;
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof DomainError ? e.code : String(e)),
  );

describe.skipIf(!baseUrl)('eventos da democracia (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  const base = Math.ceil(Date.now() / HOUR) * HOUR + 40 * 24 * HOUR;
  const at = (h: number) => new Date(base + h * HOUR);
  const input = (over: Partial<EventInput> = {}): EventInput => ({
    title: 'Plenária',
    description: '',
    location: 'Praça Central',
    category: 'civico',
    startsAt: at(100).toISOString(),
    durationMinutes: 120,
    maxParticipants: null,
    url: null,
    ...over,
  });
  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'events');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());
  async function person(phone = false) {
    const k = ++n;
    const [u] = await db
      .insert(users)
      .values({ email: `ev${k}@teste.dev`, roles: [] })
      .returning();
    await db.insert(profiles).values({
      userId: u!.id,
      citizenNo: `EV-${k}`,
      name: 'Pessoa Teste',
      nickname: `ev${k}`,
      trajectory: 'cidadao' as never,
      privacy: {},
    });
    if (phone)
      await savePushDevice(db, u!.id, { platform: 'app', token: `aparelho-eventos-${k}-0000000000` });
    return u!.id;
  }

  it('vagas valem com inscrições ao mesmo tempo; inscrição fecha no começo', async () => {
    const boss = await person();
    const people = await Promise.all(Array.from({ length: 6 }, () => person()));
    const { id } = await createEvent(db, boss, input({ maxParticipants: 2 }), at(0));
    const r = await Promise.all(people.map((p) => codeOf(setEventEnrollment(db, p, id, true, at(1)))));
    expect(r.filter((x) => x === 'ok')).toHaveLength(2);
    expect(r.filter((x) => x === 'EVENT_FULL')).toHaveLength(4);
    const winner = people[r.indexOf('ok')]!;
    expect(await setEventEnrollment(db, winner, id, true, at(1))).toEqual({ going: true, count: 2 });
    expect(await codeOf(updateEvent(db, boss, id, input({ maxParticipants: 1 }), at(1)))).toBe(
      'EVENT_CAPACITY',
    );
    expect(await setEventEnrollment(db, winner, id, false, at(1))).toEqual({ going: false, count: 1 });
    expect(await codeOf(setEventEnrollment(db, winner, id, true, at(100)))).toBe('EVENT_CLOSED');
    expect((await eventsOverview(db, winner, false, at(101))).next.find((e) => e.id === id)!.phase).toBe(
      'acontecendo',
    );
    expect((await eventsOverview(db, winner, false, at(103))).past.map((e) => e.id)).toContain(id);
    expect(await codeOf(createEvent(db, boss, input({ startsAt: at(-1).toISOString() }), at(0)))).toBe(
      'EVENT_PAST',
    );
  });

  it('convocação: uma por vez, falha não trava a próxima, encerrado não convoca', async () => {
    const boss = await person();
    const { id } = await createEvent(db, boss, input(), at(0));
    const sent: string[] = [];
    const ok = async (t: string) => void sent.push(t);
    const msg = { text: 'Venham todos à plenária', group: true };
    expect(await codeOf(callEvent(db, boss, id, msg, null, at(1)))).toBe('GROUP_OFF');
    const down = async () => {
      throw new Error('fora');
    };
    expect(await codeOf(callEvent(db, boss, id, msg, down, at(1)))).toBe('GROUP_FAILED');
    const r = await Promise.all([1, 2, 3].map(() => codeOf(callEvent(db, boss, id, msg, ok, at(1)))));
    expect(r.sort()).toEqual(['CALL_TOO_SOON', 'CALL_TOO_SOON', 'ok']);
    expect(sent).toEqual([msg.text]);
    expect(await codeOf(callEvent(db, boss, id, msg, ok, at(2)))).toBe('ok');
    expect(await codeOf(callEvent(db, boss, id, msg, ok, at(200)))).toBe('EVENT_LOCKED');
    expect(await db.$count(democracyEventCalls, eq(democracyEventCalls.eventId, id))).toBe(3);
  });

  it('avisos: novo para todos; convocação, mudança, lembrete e cancelamento só para inscritos', async () => {
    const boss = await person();
    const [ana, bia] = [await person(true), await person(true)];
    const { id } = await createEvent(db, boss, input({ title: 'Mutirão' }), at(0));
    await setEventEnrollment(db, ana, id, true, at(0.5));
    const news = async (h: number) => {
      await db.delete(pushOutbox);
      await collectPush(db, at(h));
      return (await db.select().from(pushOutbox))
        .filter((r) => r.title.includes('Mutirão'))
        .map((r) => [r.userId === ana ? 'ana' : r.userId === bia ? 'bia' : '?', r.title.split(':')[0]])
        .sort();
    };
    expect(await news(1)).toEqual([
      ['ana', 'Novo evento'],
      ['bia', 'Novo evento'],
    ]);
    await callEvent(db, boss, id, { text: 'Venham todos ao mutirão', group: false }, null, at(20));
    expect(await news(21)).toEqual([['ana', 'Convocação']]);
    await updateEvent(db, boss, id, input({ title: 'Mutirão', startsAt: at(90).toISOString() }), at(40));
    expect(await news(41)).toEqual([['ana', 'Evento mudou']]);
    expect(await news(67)).toEqual([['ana', 'Lembrete']]);
    const today = async (u: string) =>
      (await todayForYou(db, u, false, TZ, at(67))).items.filter((i) => i.kind === 'evento').length;
    expect([await today(ana), await today(bia)]).toEqual([1, 0]);
    await cancelEvent(db, boss, id, 'Chuva forte', at(85));
    expect(await news(86)).toEqual([['ana', 'Evento cancelado']]);
    expect(await today(ana)).toBe(0);
    expect(await codeOf(cancelEvent(db, boss, id, 'De novo', at(86)))).toBe('EVENT_LOCKED');
    expect(await db.$count(democracyEventParticipants, eq(democracyEventParticipants.eventId, id))).toBe(1);
  });

  it('texto do grupo tem data no fuso do jogo e o endereço do app', () => {
    const t = eventInvite(
      { ...input({ title: 'Plenária *geral*' }), startsAt: new Date('2027-01-10T22:00:00Z') },
      'https://app.exemplo/governo#eventos',
    );
    expect(t).toContain('*Plenária geral*');
    expect(t).toContain('10/01 às 19:00');
    expect(t).toContain('https://app.exemplo/governo#eventos');
    expect(t).not.toContain('\n\n\n');
  });
});
