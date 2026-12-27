import {
  auditLog,
  createDb,
  prepareTestDatabase,
  seedDefaults,
  settings,
  snppBallots,
  snppParticipation,
  snppProposals,
  technologies,
  users,
} from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addProposal,
  bootstrapState,
  cancelCycle,
  checkLedger,
  closeDueCycles,
  closeStageNow,
  createCycle,
  distributeBudget,
  executeQueue,
  openCycle,
  openResearchVote,
  openVotes,
  removeProposal,
  setAnalysis,
  snppOverview,
  startResearch,
  updateTech,
  voteStage1,
  voteStage2,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const DAY = 86_400_000;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
const TEXT = 'Análise registrada com detalhes suficientes.';

describe.skipIf(!baseUrl)('SNPP, participação popular (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  const voters: string[] = [];
  const T0 = new Date(Date.now() + 400 * DAY);
  // Três pesquisas civis independentes (sem pré-requisito) para as propostas.
  let techs: string[] = [];

  const mkCycle = async (ids: (string | null)[], opts: { open?: boolean } = {}) => {
    const { id } = await createCycle(db, admin, { title: `Ciclo ${Math.random()}` });
    const proposals: string[] = [];
    for (const [i, t] of ids.entries()) {
      const { id: pid } = await addProposal(db, admin, id, {
        title: `Projeto ${t ?? 'geral'} ${i}`,
        category: t ? 'pesquisa' : 'social',
        technologyId: t,
        techAnalysis: TEXT,
        legalAnalysis: TEXT,
        budgetAnalysis: TEXT,
      });
      proposals.push(pid);
    }
    if (opts.open !== false) await openCycle(db, admin, id, T0);
    return { id, proposals };
  };

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'snpp');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [a] = await db
      .insert(users)
      .values({ email: 'admin-snpp@teste.dev', roles: ['admin'] })
      .returning();
    admin = a!.id;
    for (let i = 0; i < 5; i++) {
      const [u] = await db
        .insert(users)
        .values({ email: `eleitor${i}@teste.dev` })
        .returning();
      voters.push(u!.id);
    }
    await distributeBudget(db, admin, { amountCents: 1_000_000_00, key: 'snpp-dist-1' });
    const civis = await db.select().from(technologies).where(eq(technologies.regime, 'civil'));
    // Quatro pesquisas civis sem pré-requisito, para a fila poder iniciá-las.
    techs = civis.slice(0, 4).map((t) => t.id);
    for (const id of techs) await updateTech(db, admin, id, { prereqs: [] });
    expect(techs.length).toBeGreaterThanOrEqual(4);
  });
  afterAll(() => pool.end());

  it('matéria reservada, pesquisa não civil e ciclo sem análise não vão a voto', async () => {
    const { id } = await createCycle(db, admin, { title: 'Reservas' });
    expect(await codeOf(addProposal(db, admin, id, { title: 'Armar o país', category: 'defesa' }))).toBe(
      'RESERVED_MATTER',
    );
    expect(await codeOf(addProposal(db, admin, id, { title: 'Sucessão', category: 'sucessao' }))).toBe(
      'RESERVED_MATTER',
    );
    const [mil] = await db.select().from(technologies).where(eq(technologies.regime, 'militar'));
    expect(
      await codeOf(
        addProposal(db, admin, id, {
          title: 'Pesquisa militar',
          category: 'pesquisa',
          technologyId: mil!.id,
        }),
      ),
    ).toBe('RESERVED_MATTER');
    expect(await codeOf(openCycle(db, admin, id, T0))).toBe('CYCLE_EMPTY');
    const { id: pid } = await addProposal(db, admin, id, {
      title: 'Sem análise',
      category: 'social',
      technologyId: null,
    });
    expect(await codeOf(openCycle(db, admin, id, T0))).toBe('ANALYSIS_MISSING');
    await setAnalysis(db, admin, pid, { techAnalysis: TEXT, legalAnalysis: TEXT, budgetAnalysis: TEXT });
    await openCycle(db, admin, id, T0);
    expect(await codeOf(removeProposal(db, admin, pid))).toBe('CYCLE_LOCKED');
    await cancelCycle(db, admin, id, T0);
  });

  it('etapa 1: maioria simples dos válidos, branco não conta, empate rejeita, 1 voto por cidadão', async () => {
    const c = await mkCycle(techs.slice(0, 3));
    const [a, b, d] = c.proposals as [string, string, string];
    // a: 3 sim, 1 não, 1 branco → aprovada; b: 2 sim, 2 não → empate, rejeita; d: 1 sim, 3 não → rejeita.
    const ballots: Record<string, 'sim' | 'nao' | 'branco'>[] = [
      { [a]: 'sim', [b]: 'sim', [d]: 'sim' },
      { [a]: 'sim', [b]: 'sim', [d]: 'nao' },
      { [a]: 'sim', [b]: 'nao', [d]: 'nao' },
      { [a]: 'nao', [b]: 'nao', [d]: 'nao' },
      { [a]: 'branco' }, // b e d em branco por omissão
    ];
    for (const [i, bl] of ballots.entries()) await voteStage1(db, voters[i]!, c.id, bl, T0);
    expect(await codeOf(voteStage1(db, voters[0]!, c.id, { [a]: 'nao' }, T0))).toBe('ALREADY_VOTED');
    expect(
      await codeOf(voteStage1(db, voters[0]!, c.id, { [a]: 'sim' }, new Date(T0.getTime() + 4 * DAY))),
    ).toBe('VOTE_CLOSED');

    // Antes de fechar, os totais não aparecem (só a participação).
    const during = await snppOverview(db, voters[0]!, false);
    const cyc = during.cycles.find((x) => x.id === c.id)!;
    expect(cyc.turnout1).toBe(5);
    expect(cyc.votedStage1).toBe(true);
    expect(cyc.proposals.every((p) => p.result === null)).toBe(true);

    expect(await closeDueCycles(db, new Date(T0.getTime() + 2 * DAY))).toBe(0); // prazo não venceu
    expect(await closeDueCycles(db, new Date(T0.getTime() + 4 * DAY))).toBe(1);
    const rows = await db.select().from(snppProposals).where(eq(snppProposals.cycleId, c.id));
    const by = (id: string) => rows.find((r) => r.id === id)!;
    expect(by(a)).toMatchObject({ status: 'aprovado', votesYes: 3, votesNo: 1, votesBlank: 1 });
    expect(by(b)).toMatchObject({ status: 'rejeitado', votesYes: 2, votesNo: 2, votesBlank: 1 });
    expect(by(d)).toMatchObject({ status: 'rejeitado', votesYes: 1, votesNo: 3 });
    // Só uma aprovada: nada a ordenar, ciclo encerrado e ela é a 1ª da fila.
    expect(by(a).priorityRank).toBe(1);
    const after = (await snppOverview(db, voters[0]!, false)).cycles.find((x) => x.id === c.id)!;
    expect(after.status).toBe('encerrado');
    expect(after.proposals.find((p) => p.id === a)!.result).toMatchObject({ yes: 3, no: 1, yesPct: 75 });
    // Fechar de novo não muda nada (idempotente).
    expect(await closeDueCycles(db, new Date(T0.getTime() + 9 * DAY))).toBe(0);
  });

  it('etapa 2: ordem por pontos, fila de execução e Đ intacto; voto não gera recompensa', async () => {
    const c = await mkCycle(techs.slice(0, 3));
    const [a, b, d] = c.proposals as [string, string, string];
    for (const [i, v] of voters.entries())
      await voteStage1(db, v, c.id, { [a]: 'sim', [b]: 'sim', [d]: i < 2 ? 'sim' : 'nao' }, T0);
    const t1 = new Date(T0.getTime() + 4 * DAY);
    expect(await closeDueCycles(db, t1)).toBe(1);
    let cyc = (await snppOverview(db, voters[0]!, false)).cycles.find((x) => x.id === c.id)!;
    expect(cyc.status).toBe('etapa2'); // a e b aprovadas, d rejeitada (2 sim, 3 não)
    expect(cyc.proposals.find((p) => p.id === d)!.status).toBe('rejeitado');

    // A ordem tem de cobrir exatamente as aprovadas.
    expect(await codeOf(voteStage2(db, voters[0]!, c.id, [a], t1))).toBe('BAD_BALLOT');
    expect(await codeOf(voteStage2(db, voters[0]!, c.id, [a, d], t1))).toBe('BAD_BALLOT');
    expect(await codeOf(voteStage2(db, voters[0]!, c.id, [a, a], t1))).toBe('BAD_BALLOT');
    // Etapa 1 já fechou: não dá para votar nela de novo.
    expect(await codeOf(voteStage1(db, voters[0]!, c.id, { [a]: 'sim' }, t1))).toBe('VOTE_CLOSED');

    // b recebe 3 primeiras posições, a recebe 2.
    const orders = [
      [b, a],
      [b, a],
      [b, a],
      [a, b],
      [a, b],
    ];
    for (const [i, o] of orders.entries()) await voteStage2(db, voters[i]!, c.id, o, t1);
    expect(await codeOf(voteStage2(db, voters[0]!, c.id, [a, b], t1))).toBe('ALREADY_VOTED');
    expect(await closeDueCycles(db, new Date(t1.getTime() + 3 * DAY))).toBe(1);

    cyc = (await snppOverview(db, voters[0]!, false)).cycles.find((x) => x.id === c.id)!;
    expect(cyc.status).toBe('encerrado');
    expect(cyc.queue.map((q) => q.id)).toEqual([b, a]);
    expect(cyc.proposals.find((p) => p.id === b)!.priority).toMatchObject({
      rank: 1,
      points: 8,
      sharePct: 53.3,
    });
    expect(cyc.proposals.find((p) => p.id === a)!.priority).toMatchObject({ rank: 2, points: 7 });

    // Execução: as pesquisas entram na fila do Ministério de C&T na ordem da prioridade.
    const run = await executeQueue(db, admin, c.id, t1);
    expect(run).toEqual({ started: 2, stoppedBy: null });
    const ps = await db.select().from(snppProposals).where(eq(snppProposals.cycleId, c.id));
    expect(ps.filter((p) => p.status === 'executado')).toHaveLength(2);
    expect(await executeQueue(db, admin, c.id, t1)).toEqual({ started: 0, stoppedBy: null });
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('sigilo: cédulas sem user_id nem horário, tabelas imutáveis, auditoria da apuração', async () => {
    const cols = await db.execute(
      sql`select column_name from information_schema.columns where table_name = 'snpp_ballots'`,
    );
    const names = (cols.rows as { column_name: string }[]).map((r) => r.column_name);
    expect(names).not.toContain('user_id');
    expect(names).not.toContain('created_at');
    const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(snppBallots);
    expect(n).toBeGreaterThan(0);
    await expect(db.update(snppBallots).set({ choice: 'sim' })).rejects.toThrow();
    await expect(db.delete(snppParticipation)).rejects.toThrow();
    const acts = (
      await db.select({ a: auditLog.action }).from(auditLog).where(eq(auditLog.entity, 'snpp'))
    ).map((r) => r.a);
    expect(acts).toEqual(
      expect.arrayContaining(['snpp.cycle_opened', 'snpp.stage1_closed', 'snpp.cycle_closed']),
    );
  });

  it('o admin encerra a etapa antes do prazo; rascunho só o admin vê', async () => {
    const c = await mkCycle([null, null]);
    await voteStage1(db, voters[0]!, c.id, { [c.proposals[0]!]: 'sim', [c.proposals[1]!]: 'nao' }, T0);
    expect((await closeStageNow(db, admin, c.id, T0)).status).toBe('encerrado');
    const draft = await mkCycle([null], { open: false });
    const pub = (await snppOverview(db, voters[0]!, false)).cycles.map((x) => x.id);
    expect(pub).not.toContain(draft.id);
    const adm = (await snppOverview(db, admin, true)).cycles.map((x) => x.id);
    expect(adm).toContain(draft.id);
  });

  it('trava opcional: pesquisa civil só começa depois de aprovada no SNPP', async () => {
    await db.update(settings).set({ value: 1 }).where(eq(settings.key, 'snpp.require_vote_civil'));
    const tech = techs[3]!;
    expect(await codeOf(startResearch(db, admin, tech, T0))).toBe('NEEDS_VOTE');
    const c = await mkCycle([tech]);
    await voteStage1(db, voters[0]!, c.id, { [c.proposals[0]!]: 'sim' }, T0);
    await closeStageNow(db, admin, c.id, T0);
    expect((await executeQueue(db, admin, c.id, T0)).started).toBe(1);
    await db.update(settings).set({ value: 0 }).where(eq(settings.key, 'snpp.require_vote_civil'));
  });

  it('pesquisas a voto num passo só: abre tudo ou nada, uma por vez, e conta só a participação', async () => {
    const T = new Date(T0.getTime() + 60 * DAY);
    for (const v of await openVotes(db, T0)) await cancelCycle(db, admin, v.id, T0);
    const civil = (await db.select().from(technologies).where(eq(technologies.regime, 'civil'))).filter(
      (t) => !techs.includes(t.id),
    );
    const [a, b, blocked] = civil.map((t) => t.id) as [string, string, string];
    for (const id of [a, b]) await updateTech(db, admin, id, { prereqs: [] });
    await updateTech(db, admin, blocked, { prereqs: [a] });
    const vote = (techIds: string[]) => openResearchVote(db, admin, { techIds }, T);
    const before = await db.$count(snppProposals);

    expect(await codeOf(vote([a, a]))).toBe('CYCLE_EMPTY');
    expect(await codeOf(vote([a, blocked]))).toBe('PREREQ_MISSING');
    expect(await db.$count(snppProposals)).toBe(before); // nada pela metade

    const tries = await Promise.all([codeOf(vote([a, b])), codeOf(vote([a, b]))]);
    expect(tries.sort()).toEqual(['VOTE_RUNNING', 'ok']);
    const [open] = await openVotes(db, T);
    expect(open).toMatchObject({ stage: 1, options: 2, research: true });
    expect(open!.voters.size).toBe(0);
    const cyc = (await snppOverview(db, voters[0]!, false)).cycles.find((c) => c.id === open!.id)!;
    expect(cyc.proposals.map((p) => p.technologyId).sort()).toEqual([a, b].sort());
    expect(cyc.proposals.every((p) => p.budgetAnalysis.length > 10 && p.result === null)).toBe(true);
    await voteStage1(db, voters[0]!, open!.id, {}, T);
    expect((await openVotes(db, T))[0]!.voters.has(voters[0]!)).toBe(true);
    expect(await openVotes(db, new Date(T.getTime() + 30 * DAY))).toEqual([]);
  });
});
