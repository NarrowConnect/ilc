import {
  auditLog,
  createDb,
  prepareTestDatabase,
  researchNominations,
  researchPpEvents,
  researchProjects,
  seedDefaults,
  technologies,
  users,
} from '@nd/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  checkLedger,
  createFacility,
  decideHomologation,
  distributeBudget,
  homologationQueue,
  researchTick,
  startResearch,
  updateTech,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const H = 3_600_000;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('homologação e indicações ao SRMC (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let other: string;
  const cits: string[] = [];
  let projectId: string;
  let nomIds: string[] = [];

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'homolog');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const mk = async (e: string, roles: ('admin' | 'citizen')[] = []) =>
      (await db.insert(users).values({ email: e, roles }).returning())[0]!.id;
    admin = await mk('adm-h@teste.dev', ['admin']);
    other = await mk('adm-h2@teste.dev', ['admin']);
    for (let i = 0; i < 4; i++) cits.push(await mk(`pesq${i}@teste.dev`));
    await distributeBudget(db, admin, { amountCents: 1_000_000_00, key: 'hom-dist-1' });
  });
  afterAll(() => pool.end());

  it('ao desbloquear, os maiores contribuintes de PP ativo são indicados (só pendente) e o PMC não sai', async () => {
    const [t] = await db.select().from(technologies).where(eq(technologies.regime, 'civil'));
    await updateTech(db, admin, t!.id, { prereqs: [] });
    await createFacility(db, admin, { kind: 'universidade', name: 'Universidade de Teste' });
    const T0 = new Date(Date.now() + 600 * 24 * H);
    const started = await startResearch(db, admin, t!.id, T0);
    expect(started.status).toBe('ativo');
    projectId = started.id;
    const goal = t!.ppGoal * 1000;
    const ev = (userId: string | null, ppMilli: number, source: 'ativo' | 'passivo', k: string) =>
      db.insert(researchPpEvents).values({ projectId, source, userId, ppMilli, idempotencyKey: `hom:${k}` });
    await ev(cits[0]!, Math.round(goal * 0.5), 'ativo', 'u0');
    await ev(cits[1]!, Math.round(goal * 0.3), 'ativo', 'u1');
    await ev(cits[2]!, 10_000, 'ativo', 'u2'); // 10 PP: abaixo do mínimo de 20 PP
    await ev(null, Math.round(goal * 0.2), 'passivo', 'p');
    await db
      .update(researchProjects)
      .set({ finishNotBefore: new Date(T0.getTime() - H) })
      .where(eq(researchProjects.id, projectId));
    expect(await researchTick(db, T0)).toBe(1); // desbloqueou

    const noms = await db
      .select()
      .from(researchNominations)
      .where(eq(researchNominations.projectId, projectId))
      .orderBy(researchNominations.rank);
    expect(noms.map((n) => [n.userId, n.rank, n.status])).toEqual([
      [cits[0], 1, 'pendente'],
      [cits[1], 2, 'pendente'],
    ]);
    nomIds = noms.map((n) => n.id);
    // Outro tick não duplica as indicações.
    await researchTick(db, new Date(T0.getTime() + H));
    expect(
      await db.select().from(researchNominations).where(eq(researchNominations.projectId, projectId)),
    ).toHaveLength(2);
  });

  it('a fila reúne as indicações pendentes e a decisão exige nota, outro avaliador e vai para a auditoria', async () => {
    const q = await homologationQueue(db);
    expect(q.filter((i) => i.kind === 'indicacao')).toHaveLength(2);
    expect(await codeOf(decideHomologation(db, admin, 'indicacao', nomIds[0]!, true, ''))).toBe(
      'NOTE_REQUIRED',
    );
    expect(
      await codeOf(decideHomologation(db, admin, 'indicacao', nomIds[0]!, true, 'Mérito evidente.')),
    ).toBe('BAD_CATEGORY');
    // O indicado não homologa o próprio mérito.
    expect(
      await codeOf(decideHomologation(db, cits[0]!, 'indicacao', nomIds[0]!, true, 'Mérito evidente.')),
    ).toBe('SELF_NOMINATION');
    expect(
      await decideHomologation(
        db,
        admin,
        'indicacao',
        nomIds[0]!,
        true,
        'Contribuição relevante e contínua.',
        3,
      ),
    ).toEqual({
      status: 'homologada',
    });
    expect(
      await decideHomologation(db, other, 'indicacao', nomIds[1]!, false, 'Contribuição abaixo do esperado.'),
    ).toEqual({
      status: 'rejeitada',
    });
    expect(
      await codeOf(decideHomologation(db, admin, 'indicacao', nomIds[0]!, false, 'Mudei de ideia.')),
    ).toBe('NOMINATION_DECIDED');
    expect((await homologationQueue(db)).filter((i) => i.kind === 'indicacao')).toHaveLength(0);
    const acts = (
      await db.select({ a: auditLog.action }).from(auditLog).where(eq(auditLog.entity, 'homologation'))
    ).map((r) => r.a);
    expect(acts).toEqual(
      expect.arrayContaining(['homologation.nomination_approved', 'homologation.nomination_rejected']),
    );
    // Nada de PMC nem de Đ: o ledger segue íntegro.
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
