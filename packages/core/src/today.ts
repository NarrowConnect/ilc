import { careerMembers, civicCases, snppCycles, snppParticipation, spyAbuse, type Db } from '@nd/db';
import { careerById, eventWhen } from '@nd/shared';
import { and, eq, gt, inArray } from 'drizzle-orm';
import { careerPromotion, careerRoute, missionsToday } from './careers.js';
import { companyTodo } from './companies.js';
import { openCopaFor } from './copa.js';
import { eventsSoonFor } from './events.js';
import { feedNotificationCount, moderationQueue } from './feed.js';
import { homologationQueue } from './homologation.js';
import { squadReward } from './squads.js';
import { incidentTodo } from './incidents.js';
import { portTodo } from './port.js';
import { townTodo } from './town.js';
import { serviceWaiting } from './war.js';

/**
 * "Para você hoje" (central do dia): só o que está pendente e que a pessoa pode resolver agora.
 * Alimenta o bloco do Início e os contadores do menu. É só leitura: nada aqui decide, paga ou muda estado.
 */
export type TodayKind =
  | 'votacao'
  | 'defesa'
  | 'missao'
  | 'promocao'
  | 'homologacao'
  | 'moderacao'
  | 'copa'
  | 'servico'
  | 'esquadrao'
  | 'evento'
  | 'empresa'
  | 'bairro'
  | 'navio'
  | 'aviao'
  | 'ocorrencia';

export interface TodayItem {
  id: string;
  kind: TodayKind;
  title: string;
  detail: string;
  /** Rota do app onde o item se resolve. */
  route: string;
  /** Prazo, quando houver (ISO). */
  deadline: string | null;
}

export async function todayForYou(db: Db, userId: string, isAdmin: boolean, tz: string, now = new Date()) {
  const items: TodayItem[] = [];

  // Votações abertas em que a pessoa ainda não votou na etapa em andamento.
  const cycles = await db
    .select()
    .from(snppCycles)
    .where(inArray(snppCycles.status, ['etapa1', 'etapa2']));
  const voted = cycles.length
    ? await db
        .select({ cycleId: snppParticipation.cycleId, stage: snppParticipation.stage })
        .from(snppParticipation)
        .where(
          and(
            eq(snppParticipation.userId, userId),
            inArray(
              snppParticipation.cycleId,
              cycles.map((c) => c.id),
            ),
          ),
        )
    : [];
  for (const c of cycles) {
    const stage = c.status === 'etapa1' ? 1 : 2;
    const ends = stage === 1 ? c.stage1EndsAt : c.stage2EndsAt;
    if (!ends || now >= ends) continue;
    if (voted.some((v) => v.cycleId === c.id && v.stage === stage)) continue;
    items.push({
      id: `snpp:${c.id}:${stage}`,
      kind: 'votacao',
      title: `Votação aberta: ${c.title}`,
      detail: stage === 1 ? 'Etapa 1: aprovar ou rejeitar' : 'Etapa 2: ordenar as prioridades',
      route: '/governo#votacao',
      deadline: ends.toISOString(),
    });
  }

  // Bairro (doc 53): votação da próxima obra e dia de trabalho pronto.
  const town = await townTodo(db, userId, tz, now);
  if (town.poll)
    items.push({
      id: `bairro:${town.poll.id}`,
      kind: 'bairro',
      title: 'Escolha a próxima obra do bairro',
      detail: 'Um voto por cidadão, em segredo',
      route: '/bairro#votacao',
      deadline: town.poll.endsAt.toISOString(),
    });
  if (town.work)
    items.push({
      id: `obra:${town.work.id}`,
      kind: 'bairro',
      title: `Trabalhe na obra: ${town.work.name}`,
      detail: 'Sua missão de hoje vale um dia de trabalho',
      route: '/bairro#obra',
      deadline: null,
    });

  // Navio no cais ou pedido do aeroporto que compra o que a pessoa tem no depósito (doc 53).
  const ship = await portTodo(db, userId, tz, now);
  if (ship)
    items.push({
      id: `${ship.via}:${ship.id}`,
      kind: ship.via,
      title: `${ship.via === 'aviao' ? 'Avião' : 'Navio'} ${ship.country} compra ${ship.product}`,
      detail: 'Você tem no depósito, e ele paga mais que o Mercado Nacional',
      route: ship.via === 'aviao' ? '/aeroporto' : '/porto',
      deadline: ship.leavesAt.toISOString(),
    });

  // Ocorrência do bairro para quem é da polícia ou dos bombeiros e ainda não atendeu hoje.
  const call = await incidentTodo(db, userId, tz, now);
  if (call)
    items.push({
      id: `ocorrencia:${call.id}`,
      kind: 'ocorrencia',
      title: `Ocorrência: ${call.title}`,
      detail: `Perto de: ${call.place}${call.more ? `. Mais ${call.more} aberta${call.more > 1 ? 's' : ''}` : ''}`,
      route: `/ocorrencias#${call.id}`,
      deadline: call.endsAt.toISOString(),
    });

  // Copa aberta em que a pessoa ainda não fez a prova.
  const copa = await openCopaFor(db, userId, now);
  if (copa)
    items.push({
      id: `copa:${copa.id}`,
      kind: 'copa',
      title: `${copa.number}ª Copa de Inteligência aberta`,
      detail: 'Uma prova por cidadão. Prêmio em Đ e mérito cívico para o pódio',
      route: '/copa',
      deadline: copa.endsAt.toISOString(),
    });

  // Defesa pendente (casos notificados dentro do prazo e ainda sem defesa).
  const cases = await db
    .select({ id: civicCases.id, deadline: civicCases.defenseDeadline })
    .from(civicCases)
    .where(
      and(
        eq(civicCases.userId, userId),
        eq(civicCases.status, 'aberto'),
        gt(civicCases.defenseDeadline, now),
      ),
    );
  for (const k of cases)
    items.push({
      id: `defesa:${k.id}`,
      kind: 'defesa',
      title: 'Você tem uma notificação com prazo de defesa',
      detail: 'Nenhuma sanção sai sem a sua defesa ou o fim do prazo',
      route: '/justica',
      deadline: k.deadline.toISOString(),
    });

  let warPromotion = 0;
  // Missões profissionais prontas para resgatar.
  const careers = await db
    .select({ career: careerMembers.career })
    .from(careerMembers)
    .where(and(eq(careerMembers.userId, userId), eq(careerMembers.status, 'ativo')));
  for (const { career } of careers) {
    const m = await missionsToday(db, userId, career, tz, now);
    for (const it of m.items)
      if (it.ready && !it.claimed)
        items.push({
          id: `missao:${it.id}`,
          kind: 'missao',
          title: `Missão pronta: ${it.title}`,
          detail: `Resgate ${it.xp} XP de trabalho`,
          route: '/carreiras',
          deadline: null,
        });
    // Promoção pronta. Quem já está na fila não tem o que fazer: a vaga sai sozinha.
    const p = await careerPromotion(db, userId, career, now);
    if (p.eligible || (p.waiting && !p.queued)) {
      const item: TodayItem = {
        id: `promocao:${career}:${p.nextRank}`,
        kind: 'promocao',
        title: `Você já pode evoluir para ${careerById(career)!.ranks[p.nextRank!]}`,
        detail: p.eligible
          ? 'Tudo cumprido. Receba a nova patente'
          : 'Tudo cumprido, sem vaga agora. Entre na fila',
        // A fila fica em Carreiras, também para o militar.
        route: p.eligible ? careerRoute(career) : '/carreiras',
        deadline: null,
      };
      items.push(item);
      if (item.route.startsWith('/conflito')) warPromotion = 1;
    }
  }

  // Serviço militar que terminou e espera a conclusão ou o desafio final.
  const service = await serviceWaiting(db, userId, now);
  if (service)
    items.push({
      id: `servico:${service.id}`,
      kind: 'servico',
      title: `Serviço militar: ${service.name}`,
      detail: service.route ? `${service.route} esperando por você` : 'O tempo terminou. Conclua o serviço',
      route: '/conflito#servicos',
      deadline: null,
    });

  for (const e of await eventsSoonFor(db, userId, now))
    items.push({
      id: `evento:${e.id}`,
      kind: 'evento',
      title: `Seu evento: ${e.title}`,
      detail: [eventWhen(e.startsAt, tz), e.location].filter(Boolean).join(', '),
      route: '/governo#eventos',
      deadline: null,
    });

  const squad = await squadReward(db, userId, tz, now);
  if (squad)
    items.push({
      id: `esquadrao:${squad.week}`,
      kind: 'esquadrao',
      title: `Meta cumprida: ${squad.squad}`,
      detail: `${squad.units} parcela(s) de acelerador esperando`,
      route: '/esquadrao',
      deadline: null,
    });

  // Empresa: a equipe espera insumo ou já pode treinar (doc 46).
  for (const c of await companyTodo(db, userId, tz)) {
    if (c.waiting)
      items.push({
        id: `insumo:${c.id}`,
        kind: 'empresa',
        title: `${c.name}: falta insumo`,
        detail: 'A equipe quer começar outro ciclo sozinha',
        route: `/mundo#empresa/${c.id}/mercado`,
        deadline: null,
      });
    if (c.ready)
      items.push({
        id: `treino:${c.id}`,
        kind: 'empresa',
        title: `${c.name}: ${c.ready === 1 ? 'um funcionário pode' : `${c.ready} funcionários podem`} treinar`,
        detail: 'Escolha uma habilidade na aba Equipe',
        route: `/mundo#empresa/${c.id}/equipe`,
        deadline: null,
      });
  }

  // Administração: decisões esperando na Homologação.
  if (isAdmin) {
    const adminPending = (await homologationQueue(db)).length;
    if (adminPending > 0)
      items.push({
        id: 'homologacao',
        kind: 'homologacao',
        title: `${adminPending} na fila da Homologação`,
        detail: 'Despesas, méritos e recursos aguardando um administrador',
        route: '/homologacao',
        deadline: null,
      });
  }

  if (isAdmin) {
    const reports =
      (await moderationQueue(db)).length + (await db.$count(spyAbuse, eq(spyAbuse.status, 'aberta')));
    if (reports > 0)
      items.push({
        id: 'moderacao',
        kind: 'moderacao',
        title: `${reports} denúncia(s) para analisar`,
        detail: 'Feed e Infiltrados esperando a moderação',
        route: '/moderacao',
        deadline: null,
      });
  }

  const count = (...k: TodayKind[]) => items.filter((i) => k.includes(i.kind)).length;
  const notifications = await feedNotificationCount(db, userId);
  return {
    items,
    /** Avisos de curtida e comentário ainda não lidos (sino do Início). */
    notifications,
    /** Contadores do menu de baixo, por aba. Início não tem: ele mostra a lista inteira. */
    badges: {
      governo: count('votacao'),
      conflito: count('servico') + warPromotion,
      cidadao: count('defesa', 'missao', 'promocao', 'esquadrao', 'homologacao', 'moderacao') - warPromotion,
    },
  };
}
