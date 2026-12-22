import { careerMembers, careerSkills, xpEvents, type Db } from '@nd/db';
import {
  CAREER_SKILL_MESSAGES,
  careerPerks,
  careerSkillById,
  careerSkillProblem,
  careerSkillRulesSchema,
  DEFAULT_CAREER_SKILLS,
  type CareerPerks,
  type CareerSkillRules,
} from '@nd/shared';
import { and, eq, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getSettings } from './settings.js';

type Conn = Db | Tx;

/** Habilidades das carreiras civis (doc 34, etapa 4). Só depende do banco e das regras: qualquer área pode ler. */
export const careerSkillRules = async (db: Conn): Promise<CareerSkillRules> =>
  careerSkillRulesSchema.parse((await getSettings(db, ['careers.skills']))['careers.skills']);

export async function careerSkillsOf(db: Conn, userId: string): Promise<string[]> {
  const rows = await db.select().from(careerSkills).where(eq(careerSkills.userId, userId));
  return rows.map((r) => r.skill);
}

/** Efeitos em vigor: só contam as habilidades das carreiras em que a pessoa está ativa. */
export async function perksOf(db: Conn, userId: string): Promise<CareerPerks> {
  // Em sequência: também roda dentro de transações, que usam uma conexão só.
  const owned = await careerSkillsOf(db, userId);
  if (!owned.length) return careerPerks([], DEFAULT_CAREER_SKILLS);
  const rules = await careerSkillRules(db);
  const active = await db
    .select({ career: careerMembers.career })
    .from(careerMembers)
    .where(and(eq(careerMembers.userId, userId), eq(careerMembers.status, 'ativo')));
  const careers = new Set(active.map((a) => a.career));
  return careerPerks(
    owned.filter((id) => careers.has(careerSkillById(id)?.career ?? '')),
    rules,
  );
}

/** Aprende uma habilidade. O XP não é gasto: os pontos são contados a partir dele. */
export async function learnCareerSkill(db: Db, userId: string, skill: string, now = new Date()) {
  const def = careerSkillById(skill);
  if (!def) throw new DomainError('SKILL_NOT_FOUND', 'Habilidade não encontrada', 404);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'career-skill:' + userId}))`);
    const [m] = await tx
      .select({ status: careerMembers.status })
      .from(careerMembers)
      .where(and(eq(careerMembers.userId, userId), eq(careerMembers.career, def.career)));
    if (m?.status !== 'ativo')
      throw new DomainError('CAREER_NOT_MEMBER', 'Você não está ativo nesta carreira', 409);
    const [x] = await tx
      .select({ n: sql<number>`coalesce(sum(${xpEvents.xp}), 0)::int` })
      .from(xpEvents)
      .where(and(eq(xpEvents.userId, userId), eq(xpEvents.career, def.career)));
    const p = careerSkillProblem(
      skill,
      await careerSkillsOf(tx, userId),
      x?.n ?? 0,
      await careerSkillRules(tx),
    );
    if (p) throw new DomainError(p, CAREER_SKILL_MESSAGES[p], 409);
    await tx.insert(careerSkills).values({ userId, skill, at: now });
    return { skill };
  });
}
