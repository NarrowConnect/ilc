import { civicEvents, createDb, prepareTestDatabase, seedDefaults, users } from '@nd/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  checkLedger,
  civicRehabilitate,
  civicScore,
  decideAppeal,
  decideCase,
  fileAppeal,
  myCivic,
  openCase,
  regularizeCase,
  saveInfractionType,
  submitDefense,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const DAY = 86_400_000;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
const EV = 'Registro do sistema mostra o descumprimento da norma no dia indicado.';
const WHY = 'Decisão fundamentada nos registros e na defesa apresentada.';

describe.skipIf(!baseUrl)('justiça cívica: SARC e SRR (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let a1: string; // abre os casos
  let a2: string; // decide os casos
  let a3: string; // julga recursos
  let t0 = new Date(Date.now() + 500 * DAY);
  let n = 0;
  const citizen = async () => {
    n += 1;
    const [u] = await db
      .insert(users)
      .values({ email: `cidadao${n}@teste.dev` })
      .returning();
    return { id: u!.id, email: u!.email! };
  };
  /** Avança o relógio simulado para os casos não ficarem sobrepostos. */
  const tick = (days: number) => (t0 = new Date(t0.getTime() + days * DAY));

  /** Abre, deixa o prazo de defesa vencer e decide. */
  const run = async (
    c: { id: string; email: string },
    typeId: string,
    action: 'arquivar' | 'advertir' | 'penalizar',
  ) => {
    const o = await openCase(db, a1, { userEmail: c.email, typeId, evidence: EV }, t0);
    tick(8);
    const r = await decideCase(db, a2, o.id, { action, decision: WHY }, t0);
    return { id: o.id, ...r };
  };

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'civic');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const mk = async (e: string) =>
      (
        await db
          .insert(users)
          .values({ email: e, roles: ['admin'] })
          .returning()
      )[0]!.id;
    a1 = await mk('ad1@teste.dev');
    a2 = await mk('ad2@teste.dev');
    a3 = await mk('ad3@teste.dev');
  });
  afterAll(() => pool.end());

  it('sem conduta tipificada, sem prova ou contra si mesmo não abre caso', async () => {
    const c = await citizen();
    expect(
      await codeOf(openCase(db, a1, { userEmail: c.email, typeId: 'inventada', evidence: EV }, t0)),
    ).toBe('TYPE_NOT_FOUND');
    expect(
      await codeOf(openCase(db, a1, { userEmail: c.email, typeId: 'vandalismo', evidence: 'curta' }, t0)),
    ).toBe('TEXT_REQUIRED');
    expect(
      await codeOf(openCase(db, a1, { userEmail: 'ad1@teste.dev', typeId: 'vandalismo', evidence: EV }, t0)),
    ).toBe('SELF_CASE');
    await saveInfractionType(db, a1, {
      id: 'desativada',
      name: 'Teste desativado',
      category: 1,
      active: false,
    });
    expect(
      await codeOf(openCase(db, a1, { userEmail: c.email, typeId: 'desativada', evidence: EV }, t0)),
    ).toBe('TYPE_NOT_FOUND');
  });

  it('sem sanção sem defesa: só decide depois da defesa ou do prazo; defesa fora do prazo é recusada', async () => {
    const c = await citizen();
    const o = await openCase(
      db,
      a1,
      { userEmail: c.email, typeId: 'norma_administrativa', evidence: EV },
      t0,
    );
    expect(await codeOf(decideCase(db, a2, o.id, { action: 'advertir', decision: WHY }, t0))).toBe(
      'DEFENSE_OPEN',
    );
    expect((await myCivic(db, c.id, t0)).pending).toBe(1); // notificação pendente
    await submitDefense(db, c.id, o.id, 'Não sabia da norma e já corrigi o problema.', tick(1));
    // Com defesa, já pode decidir (sem esperar o prazo). Decisão precisa de fundamento.
    expect(await codeOf(decideCase(db, a2, o.id, { action: 'advertir', decision: 'curta' }, t0))).toBe(
      'TEXT_REQUIRED',
    );
    expect((await decideCase(db, a2, o.id, { action: 'advertir', decision: WHY }, t0)).status).toBe(
      'decidido',
    );
    // Outro caso: o prazo passa e a defesa é recusada.
    const c2 = await citizen();
    const o2 = await openCase(
      db,
      a1,
      { userEmail: c2.email, typeId: 'norma_administrativa', evidence: EV },
      t0,
    );
    expect(
      await codeOf(
        submitDefense(db, c2.id, o2.id, 'Defesa tardia demais.', new Date(t0.getTime() + 9 * DAY)),
      ),
    ).toBe('DEFENSE_CLOSED');
    expect(await codeOf(submitDefense(db, c.id, o2.id, 'Defesa de outra pessoa.', t0))).toBe(
      'CASE_NOT_FOUND',
    );
  });

  it('três advertências equivalentes antes da penalidade; a categoria V dispensa; advertência não tira pontos', async () => {
    const c = await citizen();
    const w1 = await run(c, 'vandalismo', 'advertir');
    expect(w1).toMatchObject({ outcome: 'advertencia', warningNumber: 1 });
    expect((await civicScore(db, c.id)).score).toBe(100);
    expect(await codeOf(run(c, 'vandalismo', 'penalizar'))).toBe('WARNINGS_FIRST');
    // Tipos diferentes não são equivalentes: não contam.
    expect((await run(c, 'perturbacao_ilicita', 'advertir')).warningNumber).toBe(1);
    expect((await run(c, 'vandalismo', 'advertir')).warningNumber).toBe(2);
    expect((await run(c, 'vandalismo', 'advertir')).warningNumber).toBe(3);
    // A 4ª infração equivalente pode ir a processo e custa 10 pontos (categoria III).
    const p = await run(c, 'vandalismo', 'penalizar');
    expect(p).toMatchObject({ outcome: 'penalidade', points: 10 });
    expect(await civicScore(db, c.id)).toMatchObject({ score: 90, class: 'A' });
    // Categoria V: vai direto, 40 pontos, e a classe cai.
    const g = await run(c, 'sabotagem_grave', 'penalizar');
    expect(g).toMatchObject({ points: 40 });
    expect(await civicScore(db, c.id)).toMatchObject({ score: 50, class: 'C' });
  });

  it('advertência expira depois da validade e deixa de contar', async () => {
    const c = await citizen();
    await run(c, 'norma_administrativa', 'advertir'); // categoria I: 30 dias
    tick(31);
    const w = await run(c, 'norma_administrativa', 'advertir');
    expect(w.warningNumber).toBe(1); // a anterior já venceu
  });

  it('SRR: julgador diferente, efeito suspensivo, prazos e resultados do recurso', async () => {
    const c = await citizen();
    const pen = await run(c, 'sabotagem_grave', 'penalizar'); // -40 → 60
    expect((await civicScore(db, c.id)).score).toBe(60);
    // Recurso contra penalidade: tipo errado é recusado; o certo suspende o efeito.
    expect(
      await codeOf(fileAppeal(db, c.id, pen.id, { kind: 'advertencia', text: 'x'.repeat(30) }, t0)),
    ).toBe('APPEAL_KIND');
    const ap = await fileAppeal(
      db,
      c.id,
      pen.id,
      { kind: 'perda_pontos', text: 'A penalidade foi um engano, vejam o registro.' },
      t0,
    );
    expect(
      await codeOf(fileAppeal(db, c.id, pen.id, { kind: 'perda_pontos', text: 'y'.repeat(30) }, t0)),
    ).toBe('APPEAL_OPEN');
    expect(await civicScore(db, c.id)).toMatchObject({ score: 100, suspendedPoints: 40 }); // suspenso
    // Quem abriu ou decidiu não julga.
    expect(await codeOf(decideAppeal(db, a1, ap.id, { outcome: 'indeferido', decision: WHY }, t0))).toBe(
      'SAME_JUDGE',
    );
    expect(await codeOf(decideAppeal(db, a2, ap.id, { outcome: 'indeferido', decision: WHY }, t0))).toBe(
      'SAME_JUDGE',
    );
    // Parcial: pontos inválidos recusados; válidos devolvem parte.
    expect(
      await codeOf(decideAppeal(db, a3, ap.id, { outcome: 'parcial', decision: WHY, partialPoints: 40 }, t0)),
    ).toBe('PARTIAL_POINTS');
    expect(
      await decideAppeal(db, a3, ap.id, { outcome: 'parcial', decision: WHY, partialPoints: 15 }, t0),
    ).toMatchObject({
      restitutedPoints: 15,
    });
    expect((await civicScore(db, c.id)).score).toBe(75); // 100 - 40 + 15
    expect(await codeOf(decideAppeal(db, a3, ap.id, { outcome: 'indeferido', decision: WHY }, t0))).toBe(
      'APPEAL_DONE',
    );

    // Prazo: 30 dias para perda de pontos; depois só a revisão extraordinária por novas provas.
    const late = new Date(t0.getTime() + 31 * DAY);
    expect(
      await codeOf(fileAppeal(db, c.id, pen.id, { kind: 'perda_pontos', text: 'z'.repeat(30) }, late)),
    ).toBe('APPEAL_DEADLINE');
    const ex = await fileAppeal(
      db,
      c.id,
      pen.id,
      { kind: 'novas_provas', text: 'Tenho um novo registro que prova o erro.' },
      late,
    );
    // Deferimento integral: devolve o que ainda estava retirado (25) e reverte o caso.
    expect(await decideAppeal(db, a3, ex.id, { outcome: 'deferido', decision: WHY }, late)).toMatchObject({
      restitutedPoints: 25,
    });
    expect((await civicScore(db, c.id)).score).toBe(100);
    // Caso revertido não se recorre de novo.
    expect(
      await codeOf(fileAppeal(db, c.id, pen.id, { kind: 'novas_provas', text: 'w'.repeat(30) }, late)),
    ).toBe('NOT_APPEALABLE');
  });

  it('recurso indeferido encerra a suspensão; deferir advertência a reverte; reabrir devolve à defesa', async () => {
    const c = await citizen();
    const w = await run(c, 'perturbacao_ilicita', 'advertir');
    const ap = await fileAppeal(
      db,
      c.id,
      w.id,
      { kind: 'advertencia', text: 'Não houve perturbação nenhuma, só um mal-entendido.' },
      t0,
    );
    expect(
      await codeOf(decideAppeal(db, a3, ap.id, { outcome: 'parcial', decision: WHY, partialPoints: 1 }, t0)),
    ).toBe('PARTIAL_ONLY_PENALTY');
    await decideAppeal(db, a3, ap.id, { outcome: 'deferido', decision: WHY }, t0);
    // A advertência revertida não conta para as três: a próxima é a 1ª de novo.
    expect((await run(c, 'perturbacao_ilicita', 'advertir')).warningNumber).toBe(1);

    const c2 = await citizen();
    const pen = await run(c2, 'sabotagem_grave', 'penalizar');
    const ap2 = await fileAppeal(
      db,
      c2.id,
      pen.id,
      { kind: 'perda_pontos', text: 'Falta prova de que fui eu quem fez isso.' },
      t0,
    );
    await decideAppeal(db, a3, ap2.id, { outcome: 'reaberto', decision: WHY }, t0);
    let view = (await myCivic(db, c2.id, t0)).cases.find((x) => x.id === pen.id)!;
    expect(view.status).toBe('aberto'); // voltou à fase de defesa
    expect((await civicScore(db, c2.id)).score).toBe(100); // sem efeito até nova decisão
    tick(8);
    await decideCase(db, a2, pen.id, { action: 'penalizar', decision: WHY }, t0); // nova decisão, nova penalidade
    view = (await myCivic(db, c2.id, t0)).cases.find((x) => x.id === pen.id)!;
    expect(view.pointsApplied).toBe(40);
    expect((await civicScore(db, c2.id)).score).toBe(60);
  });

  it('PNR: só devolve depois de regularizar e do período limpo, sem reincidência equivalente', async () => {
    const c = await citizen();
    const pen = await run(c, 'sabotagem_grave', 'penalizar'); // 60, categoria V: 365 dias
    expect(await civicRehabilitate(db, t0)).toBe(0); // sem regularização
    expect(await codeOf(regularizeCase(db, a2, pen.id, 'curta', t0))).toBe('TEXT_REQUIRED');
    await regularizeCase(db, a2, pen.id, 'Dano reparado e confirmado pelo DRC.', t0);
    expect(await codeOf(regularizeCase(db, a2, pen.id, 'Dano reparado de novo.', t0))).toBe(
      'ALREADY_REGULARIZED',
    );
    expect(await civicRehabilitate(db, new Date(t0.getTime() + 300 * DAY))).toBe(0); // período não cumprido
    expect((await civicScore(db, c.id)).score).toBe(60);
    expect(await civicRehabilitate(db, new Date(t0.getTime() + 366 * DAY))).toBe(1);
    expect((await civicScore(db, c.id)).score).toBe(100);
    expect(await civicRehabilitate(db, new Date(t0.getTime() + 400 * DAY))).toBe(0); // idempotente

    // Reincidência equivalente depois da regularização barra a reabilitação.
    const c2 = await citizen();
    const p1 = await run(c2, 'sabotagem_grave', 'penalizar');
    await regularizeCase(db, a2, p1.id, 'Dano reparado e confirmado pelo DRC.', t0);
    tick(10);
    await run(c2, 'sabotagem_grave', 'advertir'); // nova infração equivalente decidida
    expect(await civicRehabilitate(db, new Date(t0.getTime() + 400 * DAY))).toBe(0);
  });

  it('o ILC nunca passa de 100 nem fica abaixo de 0, e os movimentos são imutáveis', async () => {
    const c = await citizen();
    await run(c, 'sabotagem_grave', 'penalizar');
    await run(c, 'sabotagem_grave', 'penalizar');
    await run(c, 'sabotagem_grave', 'penalizar');
    expect((await civicScore(db, c.id)).score).toBe(0);
    await expect(
      db.update(civicEvents).set({ points: 0 }).where(eq(civicEvents.userId, c.id)),
    ).rejects.toThrow();
    await expect(db.delete(civicEvents)).rejects.toThrow();
    expect((await checkLedger(db)).ok).toBe(true); // justiça cívica não mexe em Đ
  });
});
