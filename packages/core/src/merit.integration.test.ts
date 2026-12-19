import { civicEvents, createDb, meritAwards, prepareTestDatabase, seedDefaults, users } from '@nd/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  checkLedger,
  civicScore,
  decideCase,
  decideHomologation,
  homologationQueue,
  meritSummary,
  myCivic,
  nominateMerit,
  openCase,
  saveInfractionType,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const DAY = 86_400_000;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
const WHY = 'Contribuição comprovada nos registros públicos da plataforma, de forma contínua.';
const EV = 'Registro do sistema mostra a omissão da informação fiscal no período.';

describe.skipIf(!baseUrl)('SIFT (ICF) e SRMC (PMC) (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let a1: string;
  let a2: string;
  let c1: { id: string; email: string };
  let c2: { id: string; email: string };
  const t0 = new Date(Date.now() + 700 * DAY);

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'merit');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const mk = async (e: string, roles: ('admin' | 'citizen')[] = []) => {
      const [u] = await db.insert(users).values({ email: e, roles }).returning();
      return { id: u!.id, email: u!.email! };
    };
    a1 = (await mk('m-ad1@teste.dev', ['admin'])).id;
    a2 = (await mk('m-ad2@teste.dev', ['admin'])).id;
    c1 = await mk('m-c1@teste.dev');
    c2 = await mk('m-c2@teste.dev');
  });
  afterAll(() => pool.end());

  it('SIFT: o ICF é um indicador separado do ILC, com classe e sem exigir advertência prévia', async () => {
    const o = await openCase(db, a1, { userEmail: c1.email, typeId: 'fiscal_omissao', evidence: EV }, t0);
    const t1 = new Date(t0.getTime() + 8 * DAY);
    const r = await decideCase(db, a2, o.id, { action: 'penalizar', decision: WHY }, t1);
    expect(r).toMatchObject({ outcome: 'penalidade', points: 10 });
    expect(await civicScore(db, c1.id, 'sift')).toMatchObject({ score: 90, class: 'A' });
    // Independência: o ILC não mudou.
    expect(await civicScore(db, c1.id, 'sarc')).toMatchObject({ score: 100 });
    const v = await myCivic(db, c1.id, t1);
    expect(v.score).toBe(100);
    expect(v.icf.score).toBe(90);
    expect(v.cases[0]!.system).toBe('sift');
    // Já o SARC continua exigindo as 3 advertências.
    const o2 = await openCase(db, a1, { userEmail: c1.email, typeId: 'vandalismo', evidence: EV }, t1);
    expect(
      await codeOf(
        decideCase(db, a2, o2.id, { action: 'penalizar', decision: WHY }, new Date(t1.getTime() + 8 * DAY)),
      ),
    ).toBe('WARNINGS_FIRST');
    await saveInfractionType(db, a1, {
      id: 'fiscal_teste',
      name: 'Teste fiscal',
      category: 2,
      system: 'sift',
    });
  });

  it('SRMC: só indicação homologada gera PMC; categoria, grau, certificado e sigilo', async () => {
    expect(
      await codeOf(nominateMerit(db, c1.id, { area: 'social', category: 3, justification: 'curta' })),
    ).toBe('TEXT_REQUIRED');
    const n = await nominateMerit(db, c1.id, {
      nomineeEmail: c2.email,
      area: 'social',
      category: 3,
      justification: 'Organizou mutirões de assistência a novos cidadãos durante todo o mês.',
    });
    // Nada de PMC antes da homologação.
    expect((await meritSummary(db, c2.id)).pmc).toBe(0);
    const q = await homologationQueue(db);
    expect(q.filter((i) => i.kind === 'merito')).toHaveLength(1);
    // Quem indicou e quem foi indicado não homologam.
    expect(await codeOf(decideHomologation(db, c1.id, 'merito', n.id, true, 'Aprovo por mim mesmo.'))).toBe(
      'SELF_NOMINATION',
    );
    expect(await codeOf(decideHomologation(db, c2.id, 'merito', n.id, true, 'Aprovo o meu mérito.'))).toBe(
      'SELF_NOMINATION',
    );
    expect(
      await decideHomologation(db, a1, 'merito', n.id, true, 'Mérito comprovado e relevante.', 4),
    ).toEqual({
      status: 'homologada',
    });
    expect(await codeOf(decideHomologation(db, a2, 'merito', n.id, true, 'Segunda decisão.', 4))).toBe(
      'NOMINATION_DECIDED',
    );
    const m = await meritSummary(db, c2.id);
    expect(m.pmc).toBe(50); // categoria IV
    expect(m.grade).toBe(2); // Cidadão Distinto (50–99)
    expect(m.awards[0]!.certificate).toMatch(/^MC-\d{6}$/);
    expect(m.nextGrade).toEqual({ grade: 3, pmc: 100 });
    // O PMC é independente do ILC/ICF e não toca o Đ.
    expect((await civicScore(db, c2.id)).score).toBe(100);
    expect((await checkLedger(db)).ok).toBe(true);
    // Concessões são imutáveis.
    await expect(db.update(meritAwards).set({ pmc: 999 })).rejects.toThrow();
    await expect(db.delete(meritAwards)).rejects.toThrow();
    expect(civicEvents).toBeDefined();
  });

  it('limite de indicações pendentes por cidadão', async () => {
    const ok = {
      area: 'ambiental' as const,
      category: 1,
      justification: 'Plantou e cuidou de áreas verdes comunitárias.',
    };
    for (let i = 0; i < 3; i++) await nominateMerit(db, c2.id, ok);
    expect(await codeOf(nominateMerit(db, c2.id, ok))).toBe('TOO_MANY');
  });
});
