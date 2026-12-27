import {
  auditLog,
  researchProjects,
  technologies,
  townBanners,
  townPolls,
  townWorks,
  unlockedTechnologies,
  type Db,
} from '@nd/db';
import { BANNER, bannerText, techProp, townWork, countryById } from '@nd/shared';
import { and, asc, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import { mapPort } from './port.js';
import type { Tx } from './ledger.js';
import { getSettings } from './settings.js';
import { openVotes } from './snpp.js';

/**
 * Pesquisas no mapa e aviões com faixa (doc 53, etapa 4). Só leitura do que já aconteceu no jogo, mais os
 * recados da administração. Nenhum texto de jogador chega ao céu.
 */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WHERE = (id: string) => `/mundo#pesquisa/${id}`;

const audit = (tx: Tx, actorId: string, action: string, id: string, oldData: unknown, newData: unknown) =>
  tx
    .insert(auditLog)
    .values({ actorId, actorKind: 'user', action, entity: 'town_banner', entityId: id, oldData, newData });

/** Pesquisas prontas e em andamento que têm lugar no bairro. */
export async function mapTechs(db: Db) {
  const cols = {
    id: technologies.id,
    name: technologies.name,
    area: technologies.area,
    effects: technologies.effects,
  };
  const done = await db
    .select(cols)
    .from(unlockedTechnologies)
    .innerJoin(technologies, eq(technologies.id, unlockedTechnologies.technologyId))
    .orderBy(asc(unlockedTechnologies.unlockedAt));
  const doing = await db
    .select(cols)
    .from(researchProjects)
    .innerJoin(technologies, eq(technologies.id, researchProjects.technologyId))
    .where(inArray(researchProjects.status, ['ativo', 'suspenso']));
  return [...done.map((t) => ({ ...t, done: true })), ...doing.map((t) => ({ ...t, done: false }))].filter(
    (t) => techProp(t.id),
  );
}

export interface PlaneMessage {
  id: string;
  text: string;
  /** Tela do assunto; o recado da administração não tem. */
  route: string | null;
}

/** O que os aviões mostram agora: primeiro os recados da administração, depois as notícias do dia. */
export async function planeFeed(db: Db, now = new Date()) {
  const s = await getSettings(db, ['town.plane_minutes', 'town.open']);
  const minutes = s['town.plane_minutes'] as number;
  if (!minutes) return { minutes: 0, messages: [] as PlaneMessage[] };
  const since = new Date(now.getTime() - DAY);
  const out: PlaneMessage[] = (await openBanners(db, now)).map((b) => ({
    id: `recado:${b.id}`,
    text: b.text,
    route: null,
  }));
  const techs = await db
    .select({ id: technologies.id, name: technologies.name })
    .from(unlockedTechnologies)
    .innerJoin(technologies, eq(technologies.id, unlockedTechnologies.technologyId))
    .where(gte(unlockedTechnologies.unlockedAt, since))
    .orderBy(desc(unlockedTechnologies.unlockedAt))
    .limit(2);
  for (const t of techs)
    out.push({
      id: `pesquisa:${t.id}`,
      text: bannerText(`Pesquisa pronta: ${t.name}`),
      route: techProp(t.id) ? WHERE(t.id) : '/governo#ciencia',
    });
  for (const v of await openVotes(db, now))
    out.push({
      id: `snpp:${v.id}:${v.stage}`,
      text: v.research ? 'Vote na próxima pesquisa' : 'Votação aberta: participe',
      route: '/governo#votacao',
    });
  if (s['town.open'] !== 1) return { minutes, messages: out };
  const [poll] = await db
    .select({ id: townPolls.id })
    .from(townPolls)
    .where(and(eq(townPolls.status, 'aberta'), gt(townPolls.endsAt, now)));
  if (poll) out.push({ id: `voto:${poll.id}`, text: 'Vote na próxima obra', route: '/bairro#votacao' });
  const works = await db
    .select()
    .from(townWorks)
    .where(inArray(townWorks.status, ['em_obra', 'concluida']))
    .orderBy(desc(townWorks.createdAt))
    .limit(3);
  for (const w of works) {
    const name = townWork(w.work)?.name ?? w.work;
    if (w.status === 'em_obra')
      out.push({ id: `obra:${w.id}`, text: bannerText(`Ajude na obra: ${name}`), route: '/bairro#obra' });
    else if (w.closedAt && w.closedAt >= since)
      out.push({ id: `pronta:${w.id}`, text: bannerText(`Obra pronta: ${name}`), route: '/bairro' });
  }
  const port = await mapPort(db);
  for (const s of port.ships)
    out.push({
      id: `navio:${s.id}`,
      text: bannerText(`Navio ${countryById(s.country)?.of ?? 'de fora'} no cais`),
      route: '/porto',
    });
  for (const f of port.flights.slice(0, 1))
    out.push({
      id: `voo:${f.id}`,
      text: bannerText(`Pedido ${countryById(f.country)?.of ?? 'de fora'} no aeroporto`),
      route: '/aeroporto',
    });
  return { minutes, messages: out };
}

// ───────────── Recados da administração ─────────────

export const openBanners = (db: Db, now = new Date()) =>
  db
    .select({ id: townBanners.id, text: townBanners.text, endsAt: townBanners.endsAt })
    .from(townBanners)
    .where(gt(townBanners.endsAt, now))
    .orderBy(asc(townBanners.createdAt));

export async function createBanner(
  db: Db,
  actorId: string,
  input: { text: string; hours: number },
  now = new Date(),
) {
  const text = input.text.replace(/\s+/g, ' ').trim();
  if (text.length < BANNER.minText || text.length > BANNER.maxText)
    throw new DomainError(
      'BANNER_TEXT',
      `O recado precisa ter de ${BANNER.minText} a ${BANNER.maxText} letras`,
      400,
    );
  if (!Number.isInteger(input.hours) || input.hours < BANNER.minHours || input.hours > BANNER.maxHours)
    throw new DomainError('BANNER_HOURS', 'O recado fica no ar de 1 hora a 7 dias', 400);
  return db.transaction(async (tx) => {
    // Dois admins ao mesmo tempo não passam do limite.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('town-banners'))`);
    const open = await tx.$count(townBanners, gt(townBanners.endsAt, now));
    if (open >= BANNER.maxOpen)
      throw new DomainError('BANNER_LIMIT', `Já há ${BANNER.maxOpen} recados no ar. Tire um antes.`, 409);
    const endsAt = new Date(now.getTime() + input.hours * HOUR);
    const [row] = await tx
      .insert(townBanners)
      .values({ text, endsAt, createdAt: now, createdBy: actorId })
      .returning({ id: townBanners.id, text: townBanners.text, endsAt: townBanners.endsAt });
    await audit(tx, actorId, 'town.banner_created', row!.id, null, { text, endsAt });
    return row!;
  });
}

/** Tira do ar antes da hora. O recado continua guardado. */
export async function endBanner(db: Db, actorId: string, id: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [b] = await tx.select().from(townBanners).where(eq(townBanners.id, id)).for('update');
    if (!b) throw new DomainError('BANNER_NOT_FOUND', 'Recado não encontrado', 404);
    if (b.endsAt <= now) return { ended: false };
    await tx.update(townBanners).set({ endsAt: now }).where(eq(townBanners.id, id));
    await audit(tx, actorId, 'town.banner_ended', id, { text: b.text, endsAt: b.endsAt }, { endsAt: now });
    return { ended: true };
  });
}

/** Pesquisa pronta que mudou o bairro: aviso no celular para todos (doc 36). */
export async function techNews(db: Db, since: Date, now: Date) {
  const rows = await db
    .select({ id: technologies.id, name: technologies.name, at: unlockedTechnologies.unlockedAt })
    .from(unlockedTechnologies)
    .innerJoin(technologies, eq(technologies.id, unlockedTechnologies.technologyId))
    .where(gte(unlockedTechnologies.unlockedAt, since));
  return rows.flatMap((t) => {
    const prop = techProp(t.id);
    return prop && t.at <= now
      ? [
          {
            key: `pesquisa:${t.id}`,
            title: `Pesquisa pronta: ${t.name}`,
            body: `No bairro: ${prop.text[0]!.toLowerCase()}${prop.text.slice(1)}`,
            route: WHERE(t.id),
            at: t.at,
          },
        ]
      : [];
  });
}
