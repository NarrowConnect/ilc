import { createDb, prepareTestDatabase, profiles, seedDefaults, squadDays, squads, users } from '@nd/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceleratorBalance,
  bootstrapState,
  claimSquadReward,
  contributeDay,
  createSquad,
  DomainError,
  joinSquad,
  leaveSquad,
  removeMember,
  renameSquad,
  setSquadOpen,
  squadOverview,
  todayForYou,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
// Segunda-feira, 12/03/2029.
const at = (d: number) => new Date(Date.parse('2029-03-12T15:00:00Z') + d * 86_400_000);
const day = (d: number) => at(d).toISOString().slice(0, 10);
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof DomainError ? e.code : String(e)),
  );

describe.skipIf(!baseUrl)('esquadrões (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'squads');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `sq${++n}@teste.dev`, roles: [] })
      .returning();
    await db.insert(profiles).values({
      userId: u!.id,
      citizenNo: `SQ-${n}`,
      name: 'Pessoa Teste',
      nickname: `sq${n}`,
      trajectory: 'cidadao' as never,
      privacy: {},
    });
    return u!.id;
  }
  const many = async (k: number) => {
    const out: string[] = [];
    for (let i = 0; i < k; i++) out.push(await citizen());
    return out;
  };
  const view = (u: string, d = 0, admin = false) => squadOverview(db, u, admin, TZ, at(d));
  const give = (u: string, d: number) => db.transaction((tx) => contributeDay(tx, u, day(d)));

  it('nome válido e único; uma pessoa em um só esquadrão', async () => {
    const [a, b] = (await many(2)) as [string, string];
    expect(await codeOf(createSquad(db, a, 'x', true))).toBe('BAD_NAME');
    const r = await Promise.all([
      codeOf(createSquad(db, a, 'Falcões do Sul', true)),
      codeOf(createSquad(db, b, 'falcões do sul', true)),
    ]);
    expect(r.sort()).toEqual(['NAME_TAKEN', 'ok']);
    const owner = (await view(a)).mine ? a : b;
    expect(await codeOf(createSquad(db, owner, 'Outro nome', true))).toBe('ALREADY_IN_SQUAD');
    // O esquadrão recusado não fica para trás.
    expect(await db.$count(squads, eq(squads.name, 'Outro nome'))).toBe(0);
  });

  it('limite de pessoas vale mesmo com entradas simultâneas', async () => {
    const [lead, ...rest] = await many(13);
    const { id } = await createSquad(db, lead!, 'Lotado', true);
    const r = await Promise.all(rest.map((u) => codeOf(joinSquad(db, u, { id }))));
    expect(r.filter((x) => x === 'ok')).toHaveLength(9);
    expect(r.filter((x) => x === 'SQUAD_FULL')).toHaveLength(3);
  });

  it('fechado: fora da lista, entra só por código; retirar alguém troca o código', async () => {
    const [lead, a, b] = (await many(3)) as [string, string, string];
    const { id } = await createSquad(db, lead, 'Reservado', false);
    expect((await view(a)).open.some((s) => s.id === id)).toBe(false);
    expect(await codeOf(joinSquad(db, a, { id }))).toBe('SQUAD_NOT_FOUND');
    const code = (await view(lead)).mine!.code;
    expect(await codeOf(joinSquad(db, a, { code: code.toLowerCase() }))).toBe('ok');
    expect(await codeOf(removeMember(db, a, lead))).toBe('NOT_LEADER');
    expect(await codeOf(setSquadOpen(db, a, true))).toBe('NOT_LEADER');
    expect(await codeOf(removeMember(db, lead, b))).toBe('MEMBER_NOT_FOUND');
    await removeMember(db, lead, a);
    expect(await codeOf(joinSquad(db, a, { code }))).toBe('BAD_CODE');
  });

  it('sair passa a liderança e o último encerra, liberando o nome', async () => {
    const [lead, a, b] = (await many(3)) as [string, string, string];
    const { id } = await createSquad(db, lead, 'Passagem', true, at(0));
    await joinSquad(db, a, { id }, at(1));
    await joinSquad(db, b, { id }, at(2));
    await leaveSquad(db, lead);
    expect((await view(a)).mine!.leading).toBe(true);
    await leaveSquad(db, a);
    await leaveSquad(db, b);
    expect(await codeOf(joinSquad(db, a, { id }))).toBe('SQUAD_NOT_FOUND');
    expect(await codeOf(createSquad(db, b, 'Passagem', true))).toBe('ok');
  });

  it('meta da semana: soma do grupo, parte própria, uma vez, e prazo até a semana seguinte', async () => {
    const [a, b, c, idle] = (await many(4)) as [string, string, string, string];
    const { id } = await createSquad(db, a, 'Constantes', true);
    for (const u of [b, c, idle]) await joinSquad(db, u, { id });
    await give(idle, 0);
    await give(idle, 0); // repetido não conta duas vezes
    for (let d = 0; d < 5; d++) for (const u of [a, b]) await give(u, d);
    for (let d = 0; d < 3; d++) await give(c, d);
    expect((await view(a, 5)).mine).toMatchObject({ days: 14 });
    expect(await codeOf(claimSquadReward(db, a, TZ, at(5)))).toBe('NO_REWARD');
    await give(c, 5);
    // Quem saiu depois de contribuir continua com direito, e os dias ficam com o grupo.
    await leaveSquad(db, c);
    expect((await view(a, 6)).mine!.days).toBe(15);
    const before = await acceleratorBalance(db, a);
    const r = await Promise.all([1, 2].map(() => codeOf(claimSquadReward(db, a, TZ, at(6)))));
    expect(r.filter((x) => x === 'ok')).toHaveLength(1);
    expect(await acceleratorBalance(db, a)).not.toEqual(before);
    expect(await codeOf(claimSquadReward(db, idle, TZ, at(6)))).toBe('NO_REWARD');
    // Semana seguinte: a contagem recomeça, mas o prêmio de antes ainda espera.
    expect((await view(b, 8)).mine!.days).toBe(0);
    const today = await todayForYou(db, b, false, TZ, at(8));
    expect(today.items.find((i) => i.kind === 'esquadrao')).toMatchObject({ route: '/esquadrao' });
    expect(await codeOf(claimSquadReward(db, c, TZ, at(8)))).toBe('ok');
    expect(await codeOf(claimSquadReward(db, b, TZ, at(14)))).toBe('NO_REWARD');
    expect(await db.$count(squadDays, eq(squadDays.userId, idle))).toBe(1);
  });

  it('sem esquadrão o dia não conta; só o admin em esquadrão vê a lista; renomear', async () => {
    const [solo, lead] = (await many(2)) as [string, string];
    await give(solo, 0);
    expect(await db.$count(squadDays, eq(squadDays.userId, solo))).toBe(0);
    const { id } = await createSquad(db, lead, 'Nome ruim', true);
    expect((await view(lead)).open).toEqual([]);
    expect((await view(lead, 0, true)).open.length).toBeGreaterThan(0);
    await renameSquad(db, solo, id, 'Nome bom');
    expect((await view(lead)).mine!.name).toBe('Nome bom');
  });
});
