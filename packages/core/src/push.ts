import {
  civicCases,
  companies,
  companyStages,
  copaEditions,
  feedNotifications,
  marketOrders,
  marketTrades,
  militaryServices,
  plotBuilds,
  plots,
  productionRuns,
  profiles,
  pushDevices,
  pushOutbox,
  pushPrefs,
  snppCycles,
  snppProposals,
  users,
  warState,
  worldVersions,
  type Db,
} from '@nd/db';
import {
  COMPANY_ACTIVITIES,
  DEFAULT_PUSH_RULES,
  isQuietHour,
  PRODUCTS,
  provinceById,
  PUSH_OFF_BY_DEFAULT,
  serviceById,
  type PushDeviceInput,
  type PushRules,
  type PushTopic,
} from '@nd/shared';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { promotionNews } from './careers.js';
import { eventNews } from './events.js';
import { getSettings } from './settings.js';
import { dropClosedIncidentPush, incidentNews } from './incidents.js';
import { techNews } from './planes.js';
import { dropGoneShipPush, portNews } from './port.js';
import { openVotes } from './snpp.js';
import { townNews } from './town.js';

/**
 * Avisos no celular (doc 36). O worker lê o que já aconteceu no jogo, põe na fila e envia.
 * As regras do jogo não conhecem os avisos: se o envio falhar, nada do jogo muda.
 */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MAX_DEVICES = 10;
const MAX_ATTEMPTS = 3;
const BATCH = 200;

export interface PushMessage {
  title: string;
  body: string;
  route: string;
  /** Avisos com a mesma marca se substituem na tela do celular. */
  tag: string;
}
export type PushDevice = Pick<typeof pushDevices.$inferSelect, 'platform' | 'token' | 'p256dh' | 'auth'>;
/** `sumiu`: o aparelho não aceita mais avisos. `falhou`: tenta de novo depois. */
export type PushResult = 'ok' | 'sumiu' | 'falhou';
export type PushSenders = Partial<
  Record<PushDevice['platform'], (d: PushDevice, m: PushMessage) => Promise<PushResult>>
>;

// ───── Do cidadão ─────

/** Guarda o aparelho. Quem entrou por último nele é quem recebe os avisos. */
export async function savePushDevice(db: Db, userId: string, d: PushDeviceInput) {
  const row = {
    userId,
    platform: d.platform,
    token: d.token,
    p256dh: d.platform === 'web' ? d.p256dh : null,
    auth: d.platform === 'web' ? d.auth : null,
  };
  await db.transaction(async (tx) => {
    // Outra conta no mesmo aparelho: a data recomeça, para não herdar avisos antigos.
    await tx
      .insert(pushDevices)
      .values(row)
      .onConflictDoUpdate({
        target: pushDevices.token,
        set: {
          ...row,
          seenAt: sql`now()`,
          createdAt: sql`case when ${pushDevices.userId} = ${userId} then ${pushDevices.createdAt} else now() end`,
        },
      });
    await tx
      .insert(pushPrefs)
      .values({ userId, wanted: true })
      .onConflictDoUpdate({ target: pushPrefs.userId, set: { wanted: true } });
    const keep = tx
      .select({ id: pushDevices.id })
      .from(pushDevices)
      .where(eq(pushDevices.userId, userId))
      .orderBy(desc(pushDevices.seenAt))
      .limit(MAX_DEVICES);
    await tx.delete(pushDevices).where(and(eq(pushDevices.userId, userId), notInArray(pushDevices.id, keep)));
  });
}

/** `keep`: a pessoa só saiu da conta. Sem isso ela desligou, e a conta esquece quando não sobra aparelho. */
export async function removePushDevice(db: Db, userId: string, token: string, keep = false) {
  await db.transaction(async (tx) => {
    await tx.delete(pushDevices).where(and(eq(pushDevices.userId, userId), eq(pushDevices.token, token)));
    if (keep) return;
    const [left] = await tx.select({ n: count() }).from(pushDevices).where(eq(pushDevices.userId, userId));
    if (!left!.n) await tx.update(pushPrefs).set({ wanted: false }).where(eq(pushPrefs.userId, userId));
  });
}

export async function pushSettings(db: Db, userId: string) {
  const [prefs] = await db.select().from(pushPrefs).where(eq(pushPrefs.userId, userId));
  const [n] = await db.select({ n: count() }).from(pushDevices).where(eq(pushDevices.userId, userId));
  return {
    off: (prefs?.off ?? PUSH_OFF_BY_DEFAULT) as PushTopic[],
    wanted: prefs?.wanted ?? false,
    devices: n!.n,
    rules: await rulesOf(db),
  };
}

export async function setPushTopics(db: Db, userId: string, off: PushTopic[]) {
  const value = [...new Set(off)];
  await db
    .insert(pushPrefs)
    .values({ userId, off: value })
    .onConflictDoUpdate({ target: pushPrefs.userId, set: { off: value } });
  if (value.length)
    await db
      .update(pushOutbox)
      .set({ status: 'descartado' })
      .where(
        and(
          eq(pushOutbox.userId, userId),
          eq(pushOutbox.status, 'pendente'),
          inArray(pushOutbox.topic, value),
        ),
      );
}

/** Aviso de teste, um por minuto. Sai mesmo no horário de silêncio, porque a pessoa pediu agora. */
export async function queueTestPush(db: Db, userId: string, now = new Date()) {
  await db
    .insert(pushOutbox)
    .values({
      userId,
      topic: 'teste',
      key: `teste:${Math.floor(now.getTime() / 60_000)}`,
      title: 'Os avisos estão funcionando',
      body: 'É assim que a nação vai chamar você.',
      route: '/avisos',
      at: now,
    })
    .onConflictDoNothing();
}

async function rulesOf(db: Db): Promise<PushRules> {
  const s = await getSettings(db, ['push.rules']);
  return { ...DEFAULT_PUSH_RULES, ...(s['push.rules'] as Partial<PushRules>) };
}

// ───── Do worker ─────

interface Found {
  /** Nulo: todos os que têm aparelho. */
  userId: string | null;
  topic: PushTopic;
  key: string;
  title: string;
  body: string;
  route: string;
  at: Date;
}

/** O que aconteceu desde `since` e pede aviso. */
async function findNews(db: Db, since: Date, now: Date): Promise<Found[]> {
  const out: Found[] = [];
  const recent = (d: Date) => d >= since && d <= now;

  const services = await db
    .select()
    .from(militaryServices)
    .where(
      and(
        inArray(militaryServices.status, ['andamento', 'rota']),
        isNull(militaryServices.routeAt),
        lte(militaryServices.endsAt, now),
        gt(militaryServices.endsAt, since),
      ),
    );
  for (const s of services)
    out.push({
      userId: s.userId,
      topic: 'servico',
      key: `servico:${s.id}`,
      title: 'Serviço pronto',
      body: `${serviceById(s.service)?.name ?? 'Seu serviço militar'}: volte ao quartel para concluir.`,
      route: '/conflito#servicos',
      at: s.endsAt,
    });

  const [war] = await db.select({ state: warState.state }).from(warState);
  for (const b of war?.state.battles ?? []) {
    const at = new Date(b.startedAt);
    if (!recent(at)) continue;
    const who = new Set(
      war!.state.divisions.filter((d) => d.battle === b.id && d.commander).map((d) => d.commander!),
    );
    for (const userId of who)
      out.push({
        userId,
        topic: 'batalha',
        key: `batalha:${b.id}:${b.startedAt}`,
        title: `Batalha em ${provinceById(b.province).name}`,
        body: 'Sua divisão entrou em combate. Veja o mapa e dê as ordens.',
        route: '/conflito',
        at,
      });
  }

  const builds = await db
    .select()
    .from(plotBuilds)
    .where(and(eq(plotBuilds.status, 'concluida'), gt(plotBuilds.completedAt, since)));
  for (const b of builds)
    out.push({
      userId: b.userId,
      topic: 'producao',
      key: `obra:${b.id}`,
      title: 'Obra concluída',
      body: `Seu terreno chegou ao nível ${b.toLevel}.`,
      route: '/mundo#terreno',
      at: b.completedAt!,
    });

  // O mapa cresceu (doc 52): um aviso por dono, com o que aconteceu com o lugar dele.
  const [grown] = await db
    .select()
    .from(worldVersions)
    .where(and(eq(worldVersions.kind, 'troca'), gt(worldVersions.createdAt, since)));
  if (grown) {
    const owners = await db
      .select({
        userId: plots.ownerUserId,
        moved: sql<boolean>`bool_or(${plots.relocatedAt} is not null)`,
      })
      .from(plots)
      .where(isNotNull(plots.worldObjectId))
      .groupBy(plots.ownerUserId);
    for (const o of owners)
      if (o.userId)
        out.push({
          userId: o.userId,
          topic: 'terreno',
          key: `bairro:${grown.id}`,
          title: 'O bairro cresceu',
          body: o.moved
            ? 'Seu terreno foi para a quadra da Recepção, com tudo o que tinha. Você pode mudar de graça.'
            : 'Seu terreno continua no mesmo lugar. Se quiser, mude uma vez de graça.',
          route: '/mundo#terreno',
          at: grown.createdAt,
        });
  }

  const runs = await db
    .select({ run: productionRuns, owner: companies.ownerUserId, company: companies.name })
    .from(productionRuns)
    .innerJoin(companies, eq(companies.id, productionRuns.companyId))
    .where(
      and(
        eq(productionRuns.status, 'concluida'),
        gt(productionRuns.completedAt, since),
        ne(companies.status, 'encerrada'),
      ),
    );
  for (const { run, owner, company } of runs)
    out.push({
      userId: owner,
      topic: 'producao',
      key: `ciclo:${run.id}`,
      title: `${company}: produção pronta`,
      body: `${PRODUCTS[run.outputProduct].name} no estoque. Já dá para vender e começar outro ciclo.`,
      route: `/mundo#empresa/${run.companyId}/producao`,
      at: run.completedAt!,
    });

  // Automático da equipe parado por falta de insumo (doc 46): um aviso por espera.
  const waiting = await db
    .select({
      id: companies.id,
      ownerUserId: companies.ownerUserId,
      name: companies.name,
      since: companyStages.autoWaitingSince,
    })
    .from(companyStages)
    .innerJoin(companies, eq(companies.id, companyStages.companyId))
    .where(and(gt(companyStages.autoWaitingSince, since), ne(companies.status, 'encerrada')));
  for (const c of waiting)
    out.push({
      userId: c.ownerUserId,
      topic: 'producao',
      key: `insumo:${c.id}:${c.since!.getTime()}`,
      title: `${c.name}: falta insumo`,
      body: 'A equipe quer começar outro ciclo e o depósito está sem insumo.',
      route: `/mundo#empresa/${c.id}/mercado`,
      at: c.since!,
    });

  // Ampliação pronta (doc 53, etapa 5). A etapa da abertura nasce pronta, sem obra e sem aviso.
  const expanded = await db
    .select({ stage: companyStages, ownerUserId: companies.ownerUserId, name: companies.name })
    .from(companyStages)
    .innerJoin(companies, eq(companies.id, companyStages.companyId))
    .where(
      and(
        gt(companyStages.completedAt, since),
        gt(companyStages.readyAt, companyStages.startedAt),
        ne(companies.status, 'encerrada'),
      ),
    );
  for (const { stage, ownerUserId, name } of expanded)
    out.push({
      userId: ownerUserId,
      topic: 'producao',
      key: `ampliacao:${stage.id}`,
      title: `${name}: ampliação pronta`,
      body: `${COMPANY_ACTIVITIES[stage.activity].name}: a obra terminou. Já dá para começar o primeiro ciclo.`,
      route: `/mundo#empresa/${stage.companyId}/producao`,
      at: stage.completedAt!,
    });

  // Anúncios (doc 14, seção 15). Quem fez a negociação está com o app aberto: só avisa o dono do anúncio que
  // esperava. A ordem que casa ao ser enviada nasce na mesma transação da troca, com a mesma hora.
  const traded = await db
    .select({
      order: marketOrders,
      owner: companies.ownerUserId,
      at: sql<string>`max(${marketTrades.createdAt})`,
    })
    .from(marketTrades)
    .innerJoin(
      marketOrders,
      or(eq(marketOrders.id, marketTrades.buyOrderId), eq(marketOrders.id, marketTrades.sellOrderId)),
    )
    .innerJoin(companies, eq(companies.id, marketOrders.companyId))
    .where(and(gt(marketTrades.createdAt, since), ne(marketTrades.createdAt, marketOrders.createdAt)))
    .groupBy(marketOrders.id, companies.ownerUserId);
  for (const { order: o, owner, at } of traded) {
    const when = new Date(at);
    const sale = o.side === 'venda';
    const name = PRODUCTS[o.product].name;
    const all = o.status === 'executada';
    out.push({
      userId: owner,
      topic: 'mercado',
      // Uma troca parcial avisa no máximo uma vez por dia; vender tudo avisa sempre.
      key: `anuncio:${o.id}:${all ? 'fim' : when.toISOString().slice(0, 10)}`,
      title: `${name}: ${sale ? 'venda' : 'compra'} feita`,
      body: all
        ? `Seu anúncio de ${sale ? 'venda' : 'compra'} foi atendido por inteiro.`
        : `Parte do seu anúncio de ${sale ? 'venda' : 'compra'} foi atendida. O resto continua aberto.`,
      route: `/mundo#empresa/${o.companyId}/mercado`,
      at: when,
    });
  }
  const expired = await db
    .select({ order: marketOrders, owner: companies.ownerUserId })
    .from(marketOrders)
    .innerJoin(companies, eq(companies.id, marketOrders.companyId))
    .where(
      and(
        eq(marketOrders.status, 'expirada'),
        gt(marketOrders.expiresAt, since),
        lte(marketOrders.expiresAt, now),
      ),
    );
  for (const { order: o, owner } of expired)
    out.push({
      userId: owner,
      topic: 'mercado',
      key: `anuncio:${o.id}:venceu`,
      title: `${PRODUCTS[o.product].name}: anúncio encerrado`,
      body:
        o.side === 'venda'
          ? 'O prazo terminou. O que não vendeu voltou para o estoque.'
          : 'O prazo terminou. O dinheiro reservado voltou para o caixa livre.',
      route: `/mundo#empresa/${o.companyId}/mercado`,
      at: o.expiresAt!,
    });

  const cycles = await db
    .select()
    .from(snppCycles)
    .where(inArray(snppCycles.status, ['etapa1', 'etapa2']));
  for (const c of cycles) {
    const second = c.status === 'etapa2';
    const ends = second ? c.stage2EndsAt : c.stage1EndsAt;
    if (!ends || ends <= now) continue;
    const at = new Date(ends.getTime() - (second ? c.stage2Days : c.stage1Days) * DAY);
    if (recent(at))
      out.push({
        userId: null,
        topic: 'votacao',
        key: `votacao:${c.id}:${c.status}`,
        title: second ? 'Votação: escolha a ordem' : 'Votação aberta',
        body: `${c.title}. Seu voto é secreto.`,
        route: '/governo#votacao',
        at,
      });
  }

  // Último dia da etapa: só para quem ainda não votou.
  for (const v of await openVotes(db, now)) {
    const at = new Date(v.endsAt.getTime() - DAY);
    if (v.days < 2 || !recent(at)) continue;
    const devices = await db.selectDistinct({ id: pushDevices.userId }).from(pushDevices);
    for (const { id } of devices)
      if (!v.voters.has(id))
        out.push({
          userId: id,
          topic: 'votacao',
          key: `votacao:${v.id}:${v.stage}:fim`,
          title: 'Falta o seu voto',
          body: `${v.title} Termina em menos de um dia.`,
          route: '/governo#votacao',
          at,
        });
  }
  const closed = await db
    .select()
    .from(snppCycles)
    .where(and(eq(snppCycles.status, 'encerrado'), gte(snppCycles.closedAt, since)));
  for (const c of closed) {
    if (!c.closedAt || !recent(c.closedAt)) continue;
    const [first] = await db
      .select({ title: snppProposals.title })
      .from(snppProposals)
      .where(and(eq(snppProposals.cycleId, c.id), eq(snppProposals.priorityRank, 1)));
    out.push({
      userId: null,
      topic: 'votacao',
      key: `votacao:${c.id}:resultado`,
      title: 'Saiu o resultado da votação',
      body: first ? `Os cidadãos escolheram: ${first.title}.` : `${c.title} Nenhuma proposta foi aprovada.`,
      route: '/governo#votacao',
      at: c.closedAt,
    });
  }

  for (const n of await eventNews(db, since, now))
    out.push({ ...n, topic: 'eventos', route: '/governo#eventos' });

  for (const n of await townNews(db, since, now)) out.push({ ...n, topic: 'bairro', userId: null });
  for (const n of await portNews(db, since, now)) out.push({ ...n, topic: 'transporte' });
  for (const n of await techNews(db, since, now)) out.push({ ...n, topic: 'pesquisas', userId: null });

  for (const n of await incidentNews(db, since, now)) out.push({ ...n, topic: 'ocorrencias' });

  for (const n of await promotionNews(db, since, now)) out.push({ ...n, topic: 'carreira' });

  const [copa] = await db.select().from(copaEditions).where(eq(copaEditions.status, 'aberta'));
  if (copa && recent(copa.startsAt) && copa.endsAt > now)
    out.push({
      userId: null,
      topic: 'copa',
      key: `copa:${copa.id}`,
      title: `${copa.number}ª Copa de Inteligência aberta`,
      body: 'Uma prova por cidadão. Faça a sua antes do fim.',
      route: '/copa',
      at: copa.startsAt,
    });

  // A tela bloqueada é pública: o aviso diz quem foi, nunca o texto escrito.
  const social = await db
    .select({ n: feedNotifications, actor: profiles.nickname })
    .from(feedNotifications)
    .innerJoin(profiles, eq(profiles.userId, feedNotifications.actorId))
    .where(
      and(
        inArray(feedNotifications.kind, ['comentario', 'mencao', 'seguidor']),
        isNull(feedNotifications.readAt),
        gt(feedNotifications.createdAt, since),
      ),
    );
  const SOCIAL = {
    comentario: 'comentou na sua publicação',
    mencao: 'citou você',
    seguidor: 'começou a seguir você',
    curtida: '',
  } as const;
  for (const { n, actor } of social)
    out.push({
      userId: n.userId,
      topic: 'feed',
      key: `feed:${n.id}`,
      title: `@${actor}`,
      body: `${SOCIAL[n.kind]}.`,
      route: n.kind === 'seguidor' ? `/c/${n.actorId}` : '/',
      at: n.createdAt,
    });

  const cases = await db
    .select()
    .from(civicCases)
    .where(
      sql`(${civicCases.status} = 'aberto' and ${civicCases.openedAt} > ${since.toISOString()}) or ${civicCases.decidedAt} > ${since.toISOString()}`,
    );
  for (const c of cases) {
    const open = c.status === 'aberto';
    out.push({
      userId: c.userId,
      topic: 'justica',
      key: `justica:${c.id}:${open ? 'aberto' : 'decidido'}`,
      title: 'Justiça cívica',
      body: open ? 'Você tem um prazo de defesa aberto.' : 'Saiu a decisão de um caso seu.',
      route: '/justica',
      at: open ? c.openedAt : c.decidedAt!,
    });
  }
  return out;
}

/** Põe na fila o que há de novo, só para quem tem aparelho e não desligou o assunto. */
export async function collectPush(db: Db, now = new Date()): Promise<number> {
  const people = await db
    .select({
      id: pushDevices.userId,
      since: sql<string>`min(${pushDevices.createdAt})`,
      off: sql<string[] | null>`(array_agg(${pushPrefs.off}::text))[1]::text[]`,
    })
    .from(pushDevices)
    .innerJoin(users, and(eq(users.id, pushDevices.userId), eq(users.status, 'active')))
    .leftJoin(pushPrefs, eq(pushPrefs.userId, pushDevices.userId))
    .groupBy(pushDevices.userId);
  if (!people.length) return 0;
  const rules = await rulesOf(db);
  const news = await findNews(db, new Date(now.getTime() - rules.maxAgeHours * HOUR), now);
  const byId = new Map(people.map((p) => [p.id, { ...p, since: new Date(p.since) }]));
  const rows = news.flatMap(({ userId, ...n }) =>
    (userId ? [byId.get(userId)] : [...byId.values()])
      // Quem ligou os avisos agora não recebe o que aconteceu antes.
      .filter((p) => p && !(p.off ?? PUSH_OFF_BY_DEFAULT).includes(n.topic) && n.at >= p.since)
      .map((p) => ({ ...n, userId: p!.id })),
  );
  let added = 0;
  for (let i = 0; i < rows.length; i += 500)
    added += (
      await db
        .insert(pushOutbox)
        .values(rows.slice(i, i + 500))
        .onConflictDoNothing()
        .returning({ id: pushOutbox.id })
    ).length;
  return added;
}

/** Envia o que está na fila, respeitando silêncio, limite diário e validade. */
export async function deliverPush(db: Db, senders: PushSenders, tz: string, now = new Date()) {
  const rules = await rulesOf(db);
  await db
    .update(pushOutbox)
    .set({ status: 'descartado' })
    .where(
      and(
        eq(pushOutbox.status, 'pendente'),
        lte(pushOutbox.at, new Date(now.getTime() - rules.maxAgeHours * HOUR)),
      ),
    );
  await dropClosedIncidentPush(db, now);
  await dropGoneShipPush(db, now);
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now),
  );
  const pending = await db
    .select()
    .from(pushOutbox)
    .where(
      and(
        eq(pushOutbox.status, 'pendente'),
        isQuietHour(rules, hour) ? eq(pushOutbox.topic, 'teste') : undefined,
      ),
    )
    .orderBy(asc(pushOutbox.at))
    .limit(BATCH);
  const byUser = new Map<string, typeof pending>();
  for (const p of pending) byUser.set(p.userId, [...(byUser.get(p.userId) ?? []), p]);

  const report = { sent: 0, failed: 0, removed: 0 };
  const mark = (ids: number[], set: Partial<typeof pushOutbox.$inferInsert>) =>
    db.update(pushOutbox).set(set).where(inArray(pushOutbox.id, ids));

  for (const [userId, all] of byUser) {
    const devices = await db.select().from(pushDevices).where(eq(pushDevices.userId, userId));
    const reach = devices.filter((d) => senders[d.platform]);
    if (!reach.length) {
      await mark(
        all.map((p) => p.id),
        { status: 'descartado' },
      );
      continue;
    }
    const direct = all.filter((p) => p.topic === 'teste' || p.topic === 'justica');
    let normal = all.filter((p) => !direct.includes(p));
    if (normal.length) {
      const [today] = await db
        .select({ n: count() })
        .from(pushOutbox)
        .where(
          and(
            eq(pushOutbox.userId, userId),
            eq(pushOutbox.status, 'enviado'),
            notInArray(pushOutbox.topic, ['teste', 'justica']),
            gt(pushOutbox.sentAt, new Date(now.getTime() - DAY)),
          ),
        );
      const room = Math.max(0, rules.maxPerDay - today!.n);
      if (!room) {
        await mark(
          normal.map((p) => p.id),
          { status: 'descartado' },
        );
        normal = [];
      } else if (normal.length < rules.groupFrom && normal.length > room) {
        await mark(
          normal.slice(room).map((p) => p.id),
          { status: 'descartado' },
        );
        normal = normal.slice(0, room);
      }
    }
    const jobs: { ids: number[]; attempts: number; msg: PushMessage }[] = direct.map(one);
    if (normal.length >= rules.groupFrom)
      jobs.push({
        ids: normal.map((p) => p.id),
        attempts: Math.max(...normal.map((p) => p.attempts)),
        msg: {
          title: `${normal.length} novidades na nação`,
          body: [...new Set(normal.map((p) => p.title))].slice(0, 3).join(', '),
          route: '/plano',
          tag: 'resumo',
        },
      });
    else jobs.push(...normal.map(one));

    for (const job of jobs) {
      // Marca antes de enviar: se o worker cair no meio, é melhor perder um aviso do que repetir.
      await mark(job.ids.slice(0, 1), { status: 'enviado', sentAt: now, attempts: job.attempts + 1 });
      if (job.ids.length > 1) await mark(job.ids.slice(1), { status: 'agrupado', sentAt: now });
      const results = await Promise.all(
        reach.map(async (d) => {
          const r = await senders[d.platform]!(d, job.msg).catch((): PushResult => 'falhou');
          if (r === 'sumiu') {
            await db.delete(pushDevices).where(eq(pushDevices.id, d.id));
            report.removed++;
          }
          return r;
        }),
      );
      if (results.includes('ok')) report.sent++;
      else {
        report.failed++;
        const again = results.includes('falhou') && job.attempts + 1 < MAX_ATTEMPTS;
        await mark(job.ids, {
          status: again ? 'pendente' : 'descartado',
          sentAt: null,
          attempts: job.attempts + 1,
        });
      }
    }
  }
  return report;
}

const one = (p: typeof pushOutbox.$inferSelect) => ({
  ids: [p.id],
  attempts: p.attempts,
  msg: { title: p.title, body: p.body, route: p.route, tag: p.key },
});

/** A fila guarda 30 dias, só para não repetir avisos e para conferir problemas. */
export async function prunePush(db: Db, now = new Date()) {
  await db.delete(pushOutbox).where(lte(pushOutbox.at, new Date(now.getTime() - 30 * DAY)));
}
