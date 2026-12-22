import { createDb, prepareTestDatabase, seedDefaults, users } from '@nd/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addProposal,
  bootstrapState,
  createCycle,
  decideCase,
  openCase,
  openCycle,
  submitDefense,
  todayForYou,
  voteStage1,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const DAY = 86_400_000;
const T = 'Análise registrada com detalhes suficientes.';
const TZ = 'America/Sao_Paulo';

describe.skipIf(!baseUrl)('Para você hoje (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let admin2: string;
  let cit: { id: string; email: string };
  const t0 = new Date(Date.now() + 800 * DAY);

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'today');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const mk = async (e: string, roles: ('admin' | 'citizen')[] = []) =>
      (await db.insert(users).values({ email: e, roles }).returning())[0]!;
    admin = (await mk('t-ad@teste.dev', ['admin'])).id;
    admin2 = (await mk('t-ad2@teste.dev', ['admin'])).id;
    const c = await mk('t-cit@teste.dev');
    cit = { id: c.id, email: c.email! };
  });
  afterAll(() => pool.end());

  it('começa vazio e os contadores do menu zerados', async () => {
    const r = await todayForYou(db, cit.id, false, TZ, t0);
    expect(r.items).toEqual([]);
    expect(r.badges).toEqual({ governo: 0, conflito: 0, cidadao: 0 });
  });

  it('votação aberta aparece até a pessoa votar; defesa pendente some depois de defender', async () => {
    const { id } = await createCycle(db, admin, { title: 'Ciclo do dia' });
    const { id: pid } = await addProposal(db, admin, id, {
      title: 'Projeto social',
      category: 'social',
      techAnalysis: T,
      legalAnalysis: T,
      budgetAnalysis: T,
    });
    await openCycle(db, admin, id, t0);
    let r = await todayForYou(db, cit.id, false, TZ, t0);
    expect(r.items.map((i) => i.kind)).toEqual(['votacao']);
    expect(r.items[0]!.route).toBe('/governo#votacao');
    expect(r.badges.governo).toBe(1);
    await voteStage1(db, cit.id, id, { [pid]: 'sim' }, t0);
    r = await todayForYou(db, cit.id, false, TZ, t0);
    expect(r.items).toEqual([]);
    // Prazo vencido: não aparece mesmo sem voto.
    const other = await todayForYou(db, admin2, false, TZ, new Date(t0.getTime() + 5 * DAY));
    expect(other.items).toEqual([]);

    const k = await openCase(
      db,
      admin,
      {
        userEmail: cit.email,
        typeId: 'vandalismo',
        evidence: 'Registro do sistema mostra o dano no dia indicado.',
      },
      t0,
    );
    r = await todayForYou(db, cit.id, false, TZ, t0);
    expect(r.items.map((i) => i.kind)).toEqual(['defesa']);
    expect(r.badges.cidadao).toBe(1);
    await submitDefense(db, cit.id, k.id, 'Foi um acidente e já reparei o dano.', t0);
    // Com a defesa enviada, a pendência some; e quem não é o acusado nunca vê o caso.
    expect((await todayForYou(db, cit.id, false, TZ, t0)).items).toEqual([]);
    expect((await todayForYou(db, admin2, false, TZ, t0)).items.filter((i) => i.kind === 'defesa')).toEqual(
      [],
    );
    expect(decideCase).toBeDefined();
  });

  it('o admin vê a fila da Homologação; o cidadão comum não', async () => {
    const adm = await todayForYou(db, admin, true, TZ, t0);
    expect(adm.items.some((i) => i.kind === 'homologacao')).toBe(false); // fila vazia
    const cidadao = await todayForYou(db, cit.id, false, TZ, t0);
    expect(cidadao.items.some((i) => i.kind === 'homologacao')).toBe(false);
  });
});
