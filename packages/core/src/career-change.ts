import {
  auditLog,
  careerChanges,
  careerMembers,
  nationalProjects,
  pushPrefs,
  settings,
  xpEvents,
  type Db,
} from '@nd/db';
import { canReceiveXp, careerById, ENDED_CAREER_IDS, ENDED_CAREERS } from '@nd/shared';
import { and, asc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import { xpTotal } from './careers.js';
import type { Tx } from './ledger.js';
import { gameDate } from './time.js';

const MARK = 'careers.ended';
const REASON = 'Fim das carreiras Polícia e Bombeiros, aprovado pelo dono em 28/12/2026 (doc 57)';

/**
 * Encerra as carreiras de polícia e bombeiros no banco que já existe, uma única vez (doc 57, etapa 2).
 * O vínculo fica como histórico, a patente e o salário do momento ficam guardados em `career_changes`,
 * e os avisos de chamado continuam ligados só para quem já os recebia.
 */
export async function endCareers(db: Db): Promise<{ applied: boolean; people: number }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${MARK}))`);
    const [done] = await tx
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(eq(auditLog.action, MARK))
      .limit(1);
    if (done) return { applied: false, people: 0 };
    const ended = [...ENDED_CAREER_IDS];
    const key = 'careers.salaries';
    const [row] = await tx.select().from(settings).where(eq(settings.key, key)).for('update');
    const table = (row?.value ?? {}) as Record<string, number[]>;
    const members = await tx
      .select()
      .from(careerMembers)
      .where(inArray(careerMembers.career, ended))
      .for('update');
    if (members.length)
      await tx.insert(careerChanges).values(
        members.map((m) => ({
          userId: m.userId,
          fromCareer: m.career,
          rank: m.rank,
          keepCents: m.status === 'ativo' ? (table[m.career]?.[m.rank] ?? 0) : 0,
        })),
      );
    const active = members.filter((m) => m.status === 'ativo').map((m) => m.userId);
    // Quem atendia e nunca mexeu nos avisos continua recebendo; para os outros, o assunto nasce desligado.
    if (active.length)
      await tx
        .insert(pushPrefs)
        .values([...new Set(active)].map((userId) => ({ userId, off: [] })))
        .onConflictDoNothing();
    await tx
      .update(pushPrefs)
      .set({ off: sql`array_append(${pushPrefs.off}, 'ocorrencias')` })
      .where(
        and(
          sql`not ('ocorrencias' = any(${pushPrefs.off}))`,
          active.length ? notInArray(pushPrefs.userId, active) : undefined,
        ),
      );
    await tx
      .update(careerMembers)
      .set({ status: 'saiu', qualifiedAt: null, updatedAt: sql`now()` })
      .where(inArray(careerMembers.career, ended));
    // Projeto nacional que era só destas carreiras passa a aceitar qualquer uma.
    await tx
      .update(nationalProjects)
      .set({ career: null })
      .where(and(inArray(nationalProjects.career, ended), eq(nationalProjects.status, 'aberto')));
    if (row && ended.some((id) => id in table)) {
      const value = Object.fromEntries(Object.entries(table).filter(([id]) => !ended.includes(id)));
      await tx
        .update(settings)
        .set({ value, updatedAt: sql`now()` })
        .where(eq(settings.key, key));
      await tx.insert(auditLog).values({
        actorKind: 'system',
        action: 'setting.updated',
        entity: 'setting',
        entityId: key,
        oldData: { value: table },
        newData: { value },
        reason: REASON,
      });
    }
    await tx.insert(auditLog).values({
      actorKind: 'system',
      action: MARK,
      entity: 'career',
      entityId: ended.join(','),
      newData: {
        members: members.map((m) => ({ userId: m.userId, career: m.career, rank: m.rank, status: m.status })),
      },
      reason: REASON,
    });
    return { applied: true, people: new Set(members.map((m) => m.userId)).size };
  });
}

const rowsOf = (db: Db | Tx, userId: string) =>
  db
    .select()
    .from(careerChanges)
    .where(eq(careerChanges.userId, userId))
    .orderBy(asc(careerChanges.fromCareer));

/**
 * Para a tela de Carreiras: os títulos de quem serviu e, enquanto a pessoa não escolher, o XP que espera
 * por uma carreira civil. Não há prazo.
 */
export async function careerChange(db: Db, userId: string) {
  const rows = await rowsOf(db, userId);
  const served = rows.map((r) => {
    const c = ENDED_CAREERS.find((x) => x.id === r.fromCareer);
    return { career: r.fromCareer, name: c?.name ?? r.fromCareer, rankName: c?.ranks[r.rank] ?? '' };
  });
  const open = rows.filter((r) => !r.toCareer);
  let xp = 0;
  for (const r of open) xp += await xpTotal(db, userId, r.fromCareer);
  return {
    served,
    pending: open.length ? { xp, keepCents: Math.max(...open.map((r) => r.keepCents)) } : null,
  };
}

/**
 * Leva todo o XP das carreiras encerradas para uma carreira civil, uma vez só. Quem não está nela entra sem
 * prova, na primeira patente. O lançamento fica fora dos tetos do dia, porque o XP já foi ganho.
 */
export async function moveCareer(db: Db, userId: string, careerId: string, tz: string, now = new Date()) {
  const career = careerById(careerId);
  if (!career) throw new DomainError('CAREER_NOT_FOUND', 'Carreira não encontrada', 404);
  if (!canReceiveXp(careerId))
    throw new DomainError('CAREER_NOT_CIVIL', 'Escolha uma carreira civil para receber o seu XP', 409);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'career:' + userId + careerId}))`);
    const open = (
      await tx.select().from(careerChanges).where(eq(careerChanges.userId, userId)).for('update')
    ).filter((r) => !r.toCareer);
    if (!open.length)
      throw new DomainError('CHANGE_DONE', 'Você não tem XP de carreira encerrada para levar', 409);
    const [m] = await tx
      .select()
      .from(careerMembers)
      .where(and(eq(careerMembers.userId, userId), eq(careerMembers.career, careerId)))
      .for('update');
    if (!m)
      await tx
        .insert(careerMembers)
        .values({ userId, career: careerId, rank: 0, joinedAt: now, rankSince: now });
    else if (m.status !== 'ativo')
      await tx
        .update(careerMembers)
        .set({ status: 'ativo', updatedAt: now })
        .where(eq(careerMembers.id, m.id));
    let total = 0;
    for (const r of open) {
      const xp = await xpTotal(tx, userId, r.fromCareer);
      const name = ENDED_CAREERS.find((c) => c.id === r.fromCareer)?.name ?? r.fromCareer;
      if (xp > 0)
        await tx.insert(xpEvents).values({
          userId,
          career: careerId,
          source: 'troca',
          xp,
          day: gameDate(now, tz),
          description: `XP que veio de ${name}`,
          idempotencyKey: `xp:troca:${r.fromCareer}:${userId}`,
        });
      await tx
        .update(careerChanges)
        .set({ toCareer: careerId, xp, chosenAt: now })
        .where(and(eq(careerChanges.userId, userId), eq(careerChanges.fromCareer, r.fromCareer)));
      total += xp;
    }
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'career.changed',
      entity: 'career',
      entityId: careerId,
      oldData: { from: open.map((r) => ({ career: r.fromCareer, rank: r.rank })) },
      newData: { career: career.name, xp: total },
    });
    return { career: careerId, xp: total, joined: !m };
  });
}
