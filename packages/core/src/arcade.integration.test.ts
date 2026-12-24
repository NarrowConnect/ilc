import { activitySessions, createDb, prepareTestDatabase, seedDefaults, settings, users } from '@nd/db';
import { arcade } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActivityRegistry,
  arcadeCode,
  arcadeLevel,
  bootstrapState,
  completeOnboarding,
  finishSession,
  registerMinigames,
  startSession,
  type ArcadePublic,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-24T15:00:00Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const ids = arcade.ARCADE_GAMES.map((g) => g.id);
const registry = registerMinigames(new ActivityRegistry());

describe.skipIf(!baseUrl)('novos mini jogos no motor (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `arc${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Jogadora',
        nickname: `arc${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  /** Joga o Posto de Fronteira com `right` decisões certas. */
  async function border(u: string, s0: number, right = 7) {
    const s = await startSession(db, registry, u, arcadeCode('fronteira'), { tz: TZ, now: at(s0) });
    const { board } = s.public as { board: arcade.FronteiraPublic };
    const moves = board.travelers.map((t, i) => {
      const ok = arcade.fronteiraCheck(t, board.today) ? 0 : 1;
      return i < right ? ok : 1 - ok;
    });
    return finishSession(db, registry, u, s.sessionId, { moves }, { now: at(s0 + 40) });
  }

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'arcade')));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  it('todos começam no nível 1, sem mandar o gabarito ao aparelho', async () => {
    const u = await citizen();
    for (const id of ids) {
      const s = await startSession(db, registry, u, arcadeCode(id), { tz: TZ, now: T0 });
      const pub = s.public as ArcadePublic;
      expect(pub.level).toBe(1);
      expect(Object.keys(pub).sort()).toEqual(['board', 'level']);
      expect(JSON.stringify(pub)).not.toContain('broken');
    }
  });

  it('nota alta abre o nível seguinte; nota mínima não', async () => {
    const u = await citizen();
    expect((await border(u, 0, 5)).passed).toBe(true);
    expect(await arcadeLevel(db, u, 'fronteira')).toBe(1);
    expect((await border(u, 100)).score).toBe(100);
    expect(await arcadeLevel(db, u, 'fronteira')).toBe(2);
    expect(await arcadeLevel(db, u, 'obras')).toBe(1);
    for (const t of [200, 300, 400]) await border(u, t);
    expect(await arcadeLevel(db, u, 'fronteira')).toBe(3);
  });

  it('divide as cinco partidas pagas do dia com os mini jogos atuais; depois é treino', async () => {
    const u = await citizen();
    for (let i = 0; i < 5; i++) expect((await border(u, i * 100)).reward.grantedCents).toBe(20_00);
    const sixth = await border(u, 600);
    expect(sixth.practice).toBe(true);
    expect(sixth.reward.requestedCents).toBe(0);
  });

  it('recusa partida mais curta do que os próprios toques levariam', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, arcadeCode('obras'), { tz: TZ, now: T0 });
    // Um andar que balançou 30 segundos não pode chegar em 10.
    const send = finishSession(db, registry, u, s.sessionId, { moves: [1800] }, { now: at(10) });
    expect(await codeOf(send)).toBe('TOO_FAST');
    const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
    expect(row!.status).toBe('rejected');
  });

  it('desligado na Configuração, só a administração joga', async () => {
    const u = await citizen();
    const go = () => codeOf(startSession(db, registry, u, arcadeCode('obras'), { tz: TZ, now: T0 }));
    await db.update(settings).set({ value: 0 }).where(eq(settings.key, 'arcade.open'));
    expect(await go()).toBe('GAME_CLOSED');
    await db
      .update(users)
      .set({ roles: ['citizen', 'admin'] })
      .where(eq(users.id, u));
    expect(await go()).toBe('ok');
    await db.update(settings).set({ value: 1 }).where(eq(settings.key, 'arcade.open'));
  });

  it('formato estranho é resposta inválida, e não erro do servidor', async () => {
    const u = await citizen();
    for (const id of ids)
      for (const bad of [null, {}, { moves: 'x' }, { score: 100 }, { moves: [{ a: 1 }] }]) {
        const s = await startSession(db, registry, u, arcadeCode(id), { tz: TZ, now: T0 });
        expect(await codeOf(finishSession(db, registry, u, s.sessionId, bad, { now: at(30) })), id).toBe(
          'BAD_SUBMISSION',
        );
      }
  });
});
