import {
  CAREER_BANK,
  DEFAULT_SERVICES,
  DEFAULT_SETTINGS,
  LIBRARY_BANK,
  SEED_INFRACTIONS,
  SEED_TECHS,
  SERVICE_IDS,
} from '@nd/shared';
import { sql } from 'drizzle-orm';
import type { Db } from './client.js';
import {
  careerQuestions,
  featureFlags,
  infractionTypes,
  libraryItems,
  settings,
  technologies,
} from './schema.js';

export const DEFAULT_FLAGS = [
  {
    key: 'require_phone_otp',
    enabled: false,
    description: 'Exigir telefone no cadastro (hoje opcional: decisão de 17/12/2026)',
  },
  { key: 'bots_enabled', enabled: false, description: 'Liga os assistentes/NPCs do worker (Fase 8)' },
] as const;

/**
 * Insere os parâmetros padrão sem sobrescrever valores já editados pela Configuração.
 * Descrição e referência são do código: se mudarem, são atualizadas (o valor e o status, nunca).
 */
export async function seedDefaults(db: Db): Promise<{ settings: number; flags: number }> {
  const s = await db
    .insert(settings)
    .values(
      DEFAULT_SETTINGS.map((d) => ({
        key: d.key,
        value: d.value,
        description: d.description,
        status: d.status,
        ref: d.ref,
      })),
    )
    .onConflictDoNothing()
    .returning({ key: settings.key });
  const meta = JSON.stringify(
    DEFAULT_SETTINGS.map((d) => ({ key: d.key, description: d.description, ref: d.ref })),
  );
  await db.execute(sql`
    update settings s set description = d.description, ref = d.ref
    from jsonb_to_recordset(${meta}::jsonb) as d(key text, description text, ref text)
    where s.key = d.key and (s.description is distinct from d.description or s.ref is distinct from d.ref)`);
  // Serviço militar novo entra na tabela gravada com o valor padrão; os que já estão lá não mudam.
  await db.execute(sql`
    update settings set value = ${JSON.stringify(DEFAULT_SERVICES)}::jsonb || value
    where key = 'war.services' and not value ?& ${sql.raw(`array[${SERVICE_IDS.map((i) => `'${i}'`).join()}]`)}`);
  const f = await db
    .insert(featureFlags)
    .values([...DEFAULT_FLAGS])
    .onConflictDoNothing()
    .returning({ key: featureFlags.key });
  // Banco das carreiras: entra só na carreira que ainda não tem nada (o admin passa a editar).
  const filled = async (table: 'career_questions' | 'library_items') =>
    new Set(
      (
        await db.execute<{ career: string }>(sql`select distinct career from ${sql.identifier(table)}`)
      ).rows.map((r) => r.career),
    );
  const withQuestions = await filled('career_questions');
  const questions = CAREER_BANK.filter((q) => !withQuestions.has(q.career));
  if (questions.length)
    await db.insert(careerQuestions).values(
      questions.map((q) => ({
        career: q.career,
        question: q.question,
        options: q.options,
        correct: 0,
        explanation: q.explanation,
      })),
    );
  const withLibrary = await filled('library_items');
  const library = LIBRARY_BANK.filter((i) => !withLibrary.has(i.career));
  if (library.length) await db.insert(libraryItems).values(library.map((i) => ({ ...i, correct: 0 })));
  // Catálogo de infrações: só insere as que faltam; o que o admin editou não é sobrescrito.
  await db.insert(infractionTypes).values(SEED_INFRACTIONS).onConflictDoNothing();
  // Árvore de tecnologias: só insere as que faltam; o que o admin editou não é sobrescrito.
  await db
    .insert(technologies)
    .values(
      SEED_TECHS.map((t) => ({
        id: t.id,
        area: t.area,
        name: t.name,
        description: t.description,
        tier: t.tier,
        ppGoal: t.ppGoal,
        costCents: t.costCents,
        baseSeconds: t.baseSeconds,
        regime: t.regime,
        active: t.active,
        prereqs: t.prereqs,
        effects: t.effects,
      })),
    )
    .onConflictDoNothing();
  await db.execute(sql`select 1`);
  return { settings: s.length, flags: f.length };
}
