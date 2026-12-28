import { auditLog, copaEditions, copaEntries, minigameItems, profiles, users, type Db } from '@nd/db';
import {
  COPA_ACTIVITY,
  COPA_MAX_SECONDS,
  COPA_MIX,
  COPA_ROUNDS,
  COPA_SECONDS_PER_ROUND,
  copaPrizesSchema,
  copaTitle,
  QUIZ_READ_SECONDS,
  rankCopa,
  type QuizItem,
} from '@nd/shared';
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { FINISH_GRACE_MS, type ActivityDefinition, type Rng } from './activities.js';
import { DomainError } from './errors.js';
import { citizenAccountId, systemAccountId, transfer, type Tx } from './ledger.js';
import { grantAward } from './merit.js';
import { getNumber, getSettings } from './settings.js';

/**
 * Copa Nacional de Inteligência (Fase 4c, doc 31).
 * - Uma prova por cidadão e edição. A participação é gravada quando a prova começa: abandonar não
 *   dá direito a sortear outras perguntas.
 * - Cada resposta mostra na hora se acertou (decisão do dono, 28/12/2026). A prova comentada inteira
 *   só abre depois que a edição fecha.
 * - Quem sai no meio, depois da primeira resposta, entrega o que respondeu.
 * - O empate se decide pelo tempo medido no servidor, sem a leitura das correções.
 * - Prêmio (Đ do Tesouro e PMC) só sai com a homologação de um admin que não seja premiado.
 */

type Conn = Db | Tx;
const DAY = 86_400_000;

const audit = (tx: Conn, actorId: string | null, action: string, id: string, newData: unknown) =>
  tx.insert(auditLog).values({
    actorId,
    actorKind: actorId ? 'user' : 'system',
    action,
    entity: 'copa',
    entityId: id,
    oldData: null,
    newData,
  });

const shuffle = <T>(rng: Rng, list: readonly T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

/** Perguntas ativas por dificuldade. Item sem dificuldade (ou "fácil") entra como média. */
async function bank(db: Conn) {
  const rows = await db
    .select({ payload: minigameItems.payload })
    .from(minigameItems)
    .where(and(eq(minigameItems.game, 'copa'), eq(minigameItems.active, true)))
    .orderBy(asc(minigameItems.id));
  const items = rows.map((r) => r.payload as QuizItem);
  const hard = items.filter((i) => i.difficulty === 'dificil');
  const mid = items.filter((i) => i.difficulty !== 'dificil');
  return { hard, mid, ready: hard.length >= COPA_MIX.dificil && mid.length >= COPA_MIX.media };
}

// ───────────── Prova ─────────────

interface CopaPublic {
  secondsPerRound: number;
  rounds: { question: string; options: string[] }[];
}
interface CopaSecret {
  rounds: { question: string; options: string[]; correct: number; explanation: string }[];
}

export const copaActivity: ActivityDefinition<CopaPublic, CopaSecret> = {
  code: COPA_ACTIVITY,
  title: 'Copa Nacional de Inteligência',
  source: 'quiz',
  passScore: 0,
  instantFeedback: true,
  minSeconds: 20,
  maxSeconds: COPA_MAX_SECONDS,
  async start(rng, { db, userId, now }) {
    const b = await bank(db);
    if (!b.ready) throw new DomainError('MINIGAME_NO_CONTENT', 'A Copa está sem perguntas suficientes', 409);
    const [ed] = await db.select().from(copaEditions).where(eq(copaEditions.status, 'aberta'));
    if (!ed || now >= ed.endsAt)
      throw new DomainError('COPA_CLOSED', 'Não há edição da Copa aberta agora', 409);
    const [u] = await db.select({ roles: users.roles }).from(users).where(eq(users.id, userId));
    const r = await db
      .insert(copaEntries)
      .values({ editionId: ed.id, userId, startedAt: now, eligible: !u?.roles.includes('admin') })
      .onConflictDoNothing()
      .returning({ id: copaEntries.id });
    if (r.length === 0)
      throw new DomainError('COPA_ALREADY', 'Você já fez a prova desta edição da Copa', 409);
    const drawn = shuffle(rng, [
      ...shuffle(rng, b.mid).slice(0, COPA_MIX.media),
      ...shuffle(rng, b.hard).slice(0, COPA_MIX.dificil),
    ]);
    const secret = drawn.map((q) => {
      const order = shuffle(rng, [0, 1, 2, 3]);
      return {
        question: q.question,
        options: order.map((i) => q.options[i]!),
        correct: order.indexOf(q.correct),
        explanation: q.explanation,
      };
    });
    return {
      public: {
        secondsPerRound: COPA_SECONDS_PER_ROUND,
        rounds: secret.map(({ question, options }) => ({ question, options })),
      },
      secret: { rounds: secret },
    };
  },
  grade(secret, submission) {
    const list = (submission as { answers?: unknown } | null)?.answers;
    if (
      !Array.isArray(list) ||
      list.length !== secret.rounds.length ||
      !list.every((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 3))
    )
      throw new DomainError('BAD_SUBMISSION', 'Resposta inválida', 400);
    const review = secret.rounds.map((r, i) => ({ ...r, chosen: list[i] as number | null }));
    const hits = review.filter((r) => r.chosen === r.correct).length;
    // `review` fica no servidor até a edição fechar; `feedback` iria para o cliente agora.
    return { score: Math.round((hits / review.length) * 100), hits, review };
  },
  rewardCents: () => 0,
  async onFinish(tx, { userId, now, graded, playedMs }) {
    const [e] = await tx
      .select({ id: copaEntries.id })
      .from(copaEntries)
      .innerJoin(copaEditions, eq(copaEditions.id, copaEntries.editionId))
      .where(and(eq(copaEntries.userId, userId), eq(copaEditions.status, 'aberta')))
      .for('update', { of: copaEntries });
    if (!e) throw new DomainError('COPA_CLOSED', 'Esta edição da Copa já foi encerrada', 409);
    await tx
      .update(copaEntries)
      .set({
        finishedAt: now,
        hits: graded.hits ?? 0,
        durationMs: playedMs,
        review: graded.review,
      })
      .where(eq(copaEntries.id, e.id));
  },
};

// ───────────── Edições ─────────────

async function open(tx: Tx, actorId: string | null, now: Date) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('copa:edition'))`);
  const [cur] = await tx
    .select({ id: copaEditions.id })
    .from(copaEditions)
    .where(eq(copaEditions.status, 'aberta'));
  if (cur) throw new DomainError('COPA_OPEN', 'Já existe uma edição aberta', 409);
  if (!(await bank(tx)).ready)
    throw new DomainError(
      'MINIGAME_NO_CONTENT',
      `A Copa precisa de pelo menos ${COPA_MIX.media} perguntas médias e ${COPA_MIX.dificil} difíceis ativas. Carregue o banco inicial em Conteúdo dos mini jogos`,
      409,
    );
  const [last] = await tx
    .select({ n: sql<number>`coalesce(max(${copaEditions.number}), 0)::int` })
    .from(copaEditions);
  const s = await getSettings(tx, ['copa.prizes']);
  const [ed] = await tx
    .insert(copaEditions)
    .values({
      number: (last?.n ?? 0) + 1,
      status: 'aberta',
      startsAt: now,
      endsAt: new Date(now.getTime() + (await getNumber(tx, 'copa.window_days')) * DAY),
      prizes: copaPrizesSchema.parse(s['copa.prizes']),
      minHitsPct: await getNumber(tx, 'copa.min_hits_pct'),
      openedBy: actorId,
    })
    .returning();
  await audit(tx, actorId, 'copa.opened', ed!.id, {
    number: ed!.number,
    endsAt: ed!.endsAt,
    prizes: ed!.prizes,
  });
  return { id: ed!.id, number: ed!.number };
}

export const openCopa = (db: Db, actorId: string, now = new Date()) =>
  db.transaction((tx) => open(tx, actorId, now));

/** Classifica quem terminou e separa os premiados. Sem premiado, a edição encerra direto. */
async function settle(tx: Tx, id: string, now: Date): Promise<boolean> {
  const [ed] = await tx.select().from(copaEditions).where(eq(copaEditions.id, id)).for('update');
  // Quem começou no último minuto ainda tem o tempo da prova e o de ler as correções.
  const due =
    ed && ed.endsAt.getTime() + (COPA_MAX_SECONDS + COPA_ROUNDS * QUIZ_READ_SECONDS) * 1000 + FINISH_GRACE_MS;
  if (!ed || ed.status !== 'aberta' || now.getTime() <= due!) return false;
  const rows = await tx
    .select()
    .from(copaEntries)
    .where(
      and(eq(copaEntries.editionId, id), eq(copaEntries.eligible, true), isNotNull(copaEntries.finishedAt)),
    );
  const ranked = rankCopa(
    rows.map((r) => ({ id: r.id, hits: r.hits!, durationMs: r.durationMs!, finishedAt: r.finishedAt! })),
  );
  const min = Math.ceil((COPA_ROUNDS * ed.minHitsPct) / 100);
  let winners = 0;
  for (const [i, r] of ranked.entries()) {
    const prize = r.hits >= min ? ed.prizes[i] : undefined;
    if (prize) winners++;
    await tx
      .update(copaEntries)
      .set({ rank: i + 1, prizeCents: prize?.cents ?? 0, prizePmc: prize?.pmc ?? 0 })
      .where(eq(copaEntries.id, r.id));
  }
  await tx
    .update(copaEditions)
    .set({ status: winners ? 'apuracao' : 'encerrada', closedAt: now })
    .where(eq(copaEditions.id, id));
  await audit(tx, null, 'copa.closed', id, { participants: ranked.length, winners });
  return true;
}

/** Job: apura a edição vencida e abre a próxima quando o intervalo passou. Pode ser repetido. */
export async function copaTick(db: Db, now = new Date()): Promise<{ closed: boolean; opened: boolean }> {
  const [cur] = await db
    .select({ id: copaEditions.id })
    .from(copaEditions)
    .where(eq(copaEditions.status, 'aberta'));
  const closed = cur ? await db.transaction((tx) => settle(tx, cur.id, now)) : false;
  if (cur && !closed) return { closed, opened: false };
  const interval = await getNumber(db, 'copa.interval_days');
  const [last] = await db
    .select({ startsAt: copaEditions.startsAt })
    .from(copaEditions)
    .orderBy(desc(copaEditions.number))
    .limit(1);
  // A primeira edição é sempre aberta por um admin.
  if (!last || interval <= 0 || now.getTime() < last.startsAt.getTime() + interval * DAY)
    return { closed, opened: false };
  try {
    await db.transaction((tx) => open(tx, null, now));
    return { closed, opened: true };
  } catch (e) {
    // Falta de perguntas (ou outro processo já abriu): tenta de novo na próxima rodada.
    if (e instanceof DomainError) return { closed, opened: false };
    throw e;
  }
}

/** Edições apuradas esperando a homologação do resultado. */
export async function pendingCopas(db: Db) {
  const eds = await db.select().from(copaEditions).where(eq(copaEditions.status, 'apuracao'));
  const out = [];
  for (const ed of eds) {
    const winners = await db
      .select({
        rank: copaEntries.rank,
        hits: copaEntries.hits,
        durationMs: copaEntries.durationMs,
        cents: copaEntries.prizeCents,
        pmc: copaEntries.prizePmc,
        email: users.email,
      })
      .from(copaEntries)
      .innerJoin(users, eq(users.id, copaEntries.userId))
      .where(
        and(
          eq(copaEntries.editionId, ed.id),
          sql`(${copaEntries.prizeCents} > 0 or ${copaEntries.prizePmc} > 0)`,
        ),
      )
      .orderBy(asc(copaEntries.rank));
    out.push({ id: ed.id, number: ed.number, closedAt: ed.closedAt!, winners });
  }
  return out;
}

/** Homologa (paga e concede o PMC) ou anula o resultado de uma edição. */
export async function decideCopa(
  db: Db,
  actorId: string,
  id: string,
  approve: boolean,
  note: string,
  now = new Date(),
) {
  const why = note.trim();
  if (why.length < 5) throw new DomainError('NOTE_REQUIRED', 'Escreva o motivo da decisão', 422);
  return db.transaction(async (tx) => {
    const [ed] = await tx.select().from(copaEditions).where(eq(copaEditions.id, id)).for('update');
    if (!ed) throw new DomainError('COPA_NOT_FOUND', 'Edição da Copa não encontrada', 404);
    if (ed.status !== 'apuracao')
      throw new DomainError('COPA_DECIDED', 'O resultado desta edição não está aguardando decisão', 409);
    const winners = await tx
      .select()
      .from(copaEntries)
      .where(
        and(
          eq(copaEntries.editionId, id),
          sql`(${copaEntries.prizeCents} > 0 or ${copaEntries.prizePmc} > 0)`,
        ),
      )
      .orderBy(asc(copaEntries.rank));
    if (winners.some((w) => w.userId === actorId))
      throw new DomainError('SELF_NOMINATION', 'Quem foi premiado não homologa o resultado', 403);
    const status = approve ? 'encerrada' : 'anulada';
    if (approve) {
      const treasury = await systemAccountId(tx, 'treasury');
      for (const w of winners) {
        const title = copaTitle(w.rank!, ed.number);
        const account = await citizenAccountId(tx, w.userId);
        if (!account) throw new DomainError('ACCOUNT_NOT_FOUND', 'Conta cidadã ausente', 404);
        if (w.prizeCents > 0)
          await transfer(tx, {
            from: treasury,
            to: account,
            amountCents: w.prizeCents,
            reason: 'copa_prize',
            description: title,
            idempotencyKey: `copa:${id}:${w.userId}`,
            refType: 'copa_edition',
            refId: id,
          });
        if (w.prizePmc > 0)
          await grantAward(tx, {
            userId: w.userId,
            area: 'educacional',
            category: Math.max(1, 6 - w.rank!),
            pmc: w.prizePmc,
            title,
            sourceKey: `copa:${id}:${w.userId}`,
            grantedBy: actorId,
          });
      }
    }
    await tx
      .update(copaEditions)
      .set({ status, decidedBy: actorId, decidedAt: now, note: why })
      .where(eq(copaEditions.id, id));
    await audit(tx, actorId, approve ? 'copa.homologated' : 'copa.annulled', id, {
      status,
      note: why,
      winners: winners.map((w) => ({ userId: w.userId, rank: w.rank, cents: w.prizeCents, pmc: w.prizePmc })),
    });
    return { status };
  });
}

// ───────────── Leitura ─────────────

/** A edição aberta em que a pessoa ainda não jogou (para o "Para você hoje"). */
export async function openCopaFor(db: Db, userId: string, now = new Date()) {
  const [ed] = await db.select().from(copaEditions).where(eq(copaEditions.status, 'aberta'));
  if (!ed || now >= ed.endsAt) return null;
  const [mine] = await db
    .select({ id: copaEntries.id })
    .from(copaEntries)
    .where(and(eq(copaEntries.editionId, ed.id), eq(copaEntries.userId, userId)));
  return mine ? null : { id: ed.id, number: ed.number, endsAt: ed.endsAt };
}

export async function copaOverview(db: Db, userId: string, now = new Date()) {
  const eds = await db.select().from(copaEditions).orderBy(desc(copaEditions.number)).limit(20);
  const s = await getSettings(db, ['copa.prizes']);
  const interval = await getNumber(db, 'copa.interval_days');
  const ids = eds.map((e) => e.id);
  const mine = ids.length
    ? await db
        .select()
        .from(copaEntries)
        .where(and(eq(copaEntries.userId, userId), inArray(copaEntries.editionId, ids)))
    : [];
  const counts = ids.length
    ? await db
        .select({ id: copaEntries.editionId, n: sql<number>`count(*)::int` })
        .from(copaEntries)
        .where(and(inArray(copaEntries.editionId, ids), eq(copaEntries.eligible, true)))
        .groupBy(copaEntries.editionId)
    : [];
  const done = eds.filter((e) => e.status === 'encerrada').map((e) => e.id);
  const top = done.length
    ? await db
        .select({
          editionId: copaEntries.editionId,
          userId: copaEntries.userId,
          nickname: profiles.nickname,
          rank: copaEntries.rank,
          hits: copaEntries.hits,
          durationMs: copaEntries.durationMs,
          prizeCents: copaEntries.prizeCents,
          prizePmc: copaEntries.prizePmc,
        })
        .from(copaEntries)
        .innerJoin(profiles, eq(profiles.userId, copaEntries.userId))
        .where(and(inArray(copaEntries.editionId, done), sql`${copaEntries.rank} <= 10`))
        .orderBy(asc(copaEntries.rank))
    : [];
  return {
    rounds: COPA_ROUNDS,
    secondsPerRound: COPA_SECONDS_PER_ROUND,
    nextPrizes: copaPrizesSchema.parse(s['copa.prizes']),
    nextAt:
      eds[0] && interval > 0 ? new Date(eds[0].startsAt.getTime() + interval * DAY).toISOString() : null,
    editions: eds.map((e) => {
      const m = mine.find((x) => x.editionId === e.id);
      const published = e.status === 'encerrada';
      return {
        id: e.id,
        number: e.number,
        status: e.status,
        /** Dentro do prazo: a prova pode começar. */
        accepting: e.status === 'aberta' && now < e.endsAt,
        startsAt: e.startsAt.toISOString(),
        endsAt: e.endsAt.toISOString(),
        prizes: e.prizes,
        minHitsPct: e.minHitsPct,
        participants: counts.find((c) => c.id === e.id)?.n ?? 0,
        note: e.status === 'anulada' ? e.note : '',
        mine: m
          ? {
              finished: !!m.finishedAt,
              hits: m.hits,
              durationMs: m.durationMs,
              eligible: m.eligible,
              rank: published ? m.rank : null,
              hasReview: e.status !== 'aberta' && m.review != null,
            }
          : null,
        top: top.filter((t) => t.editionId === e.id).map(({ editionId: _, ...t }) => t),
      };
    }),
  };
}

/** A própria prova comentada, liberada quando a edição deixa de aceitar respostas. */
export async function copaReview(db: Db, userId: string, editionId: string) {
  const [r] = await db
    .select({ review: copaEntries.review, status: copaEditions.status })
    .from(copaEntries)
    .innerJoin(copaEditions, eq(copaEditions.id, copaEntries.editionId))
    .where(and(eq(copaEntries.userId, userId), eq(copaEntries.editionId, editionId)));
  if (!r?.review) throw new DomainError('COPA_NOT_FOUND', 'Você não concluiu a prova desta edição', 404);
  if (r.status === 'aberta')
    throw new DomainError('COPA_OPEN', 'O gabarito aparece quando a edição terminar', 409);
  return { items: r.review };
}
