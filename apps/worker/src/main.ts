import {
  applyAlphaConfig,
  applyCareerPace,
  applyPricePlan,
  endCareers,
  bootstrapState,
  completeDueBuilds,
  closeCompanyDays,
  populationDaily,
  publishCitySummary,
  closeIncomeTaxPeriods,
  closePropertyTaxPeriods,
  fillCareerVacancies,
  releaseFromReserve,
  updateMarketReferences,
  economySnapshot,
  researchTick,
  closeDueCycles,
  copaTick,
  portTick,
  townTick,
  trainTick,
  warTick,
  civicRehabilitate,
  completeDueRuns,
  completeStages,
  expireOrders,
  startAutoRuns,
  ActivityRegistry,
  expireStaleSessions,
  registerMinigames,
  gameDate,
  payCareerSalaries,
  payGuaranteedIncome,
  collectPush,
  getMaintenance,
  deliverPush,
  prunePush,
} from '@nd/core';
import { createDb, runMigrations, seedDefaults, setStatus } from '@nd/db';
import { EnvError, firebaseEnv, loadEnv, optionalEnv, r2Env, vapidEnv, workerEnv } from '@nd/shared';
import { PgBoss } from 'pg-boss';
import { runBackup } from './backup.js';
import { createPushSenders } from './push.js';

export const QUEUES = {
  heartbeat: 'system.heartbeat',
  backup: 'system.backup',
  prbc: 'prbc.daily_income',
  salaries: 'careers.salaries',
  expireSessions: 'activities.expire_sessions',
  builds: 'cnp.complete_builds',
  runs: 'cne.complete_runs',
  closeDays: 'cne.close_days',
  population: 'pop.daily',
  ipi: 'tax.monthly_ipi',
  town: 'town.tick',
  trade: 'trade.tick',
  market: 'market.references',
  orders: 'market.expire_orders',
  careers: 'careers.vacancies',
  snapshot: 'econ.snapshot',
  research: 'research.tick',
  snpp: 'snpp.close',
  civic: 'civic.rehab',
  copa: 'copa.tick',
  war: 'war.tick',
  push: 'push.tick',
} as const;

try {
  const env = loadEnv(workerEnv);
  const r2 = optionalEnv(r2Env);
  const vapid = optionalEnv(vapidEnv);
  const firebase = optionalEnv(firebaseEnv)?.FIREBASE_SERVICE_ACCOUNT ?? null;
  if (env.BACKUP_ENABLED && !r2) throw new EnvError('BACKUP_ENABLED=true exige as variáveis R2_*');

  if (process.env.MIGRATE_ON_START !== 'false') await runMigrations(env.DATABASE_URL);
  const { db, pool } = createDb(env.DATABASE_URL, { max: 2 });
  await seedDefaults(db);
  const boss = new PgBoss({ connectionString: env.DATABASE_URL, schema: 'pgboss' });
  boss.on('error', (e) => console.error('[pg-boss]', e));
  await boss.start();

  await boss.createQueue(QUEUES.heartbeat);
  await boss.schedule(QUEUES.heartbeat, '* * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.heartbeat, async () => {
    await setStatus(db, 'worker.heartbeat', { at: new Date().toISOString(), backup: env.BACKUP_ENABLED });
  });
  await setStatus(db, 'worker.heartbeat', { at: new Date().toISOString(), backup: env.BACKUP_ENABLED });

  // PRBC: renda garantida à 00:00 no fuso do jogo. Idempotente por cidadão e data.
  await applyAlphaConfig(db, { tz: env.TZ_GAME });
  await applyPricePlan(db);
  await applyCareerPace(db);
  await endCareers(db);
  await publishCitySummary(db);
  await bootstrapState(db);
  await boss.createQueue(QUEUES.prbc, { retryLimit: 5, retryDelay: 300 });
  await boss.schedule(QUEUES.prbc, '0 0 * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.prbc, async () => {
    const date = gameDate(new Date(), env.TZ_GAME);
    const report = await payGuaranteedIncome(db, date);
    await setStatus(db, 'prbc.last_run', { ...report, at: new Date().toISOString() });
    console.log(
      `[prbc] ${date}: pagos ${report.paid}, já pagos ${report.alreadyPaid}, falhas ${report.failed}`,
    );
    if (report.stoppedReason) throw new Error(report.stoppedReason);
  });

  // Salário das carreiras (doc 21), logo depois da renda garantida. Idempotente por cidadão e data.
  await boss.createQueue(QUEUES.salaries, { retryLimit: 5, retryDelay: 300 });
  await boss.schedule(QUEUES.salaries, '5 0 * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.salaries, async () => {
    const date = gameDate(new Date(), env.TZ_GAME);
    const report = await payCareerSalaries(db, date);
    await setStatus(db, 'careers.salaries_last_run', { ...report, at: new Date().toISOString() });
    console.log(`[salarios] ${date}: pagos ${report.paid}, falhas ${report.failed}`);
    if (report.stoppedReason) throw new Error(report.stoppedReason);
  });

  // Partidas abandonadas: fecha as que passaram do prazo. Só o quiz com resultado já visto paga, pelo que foi acertado.
  const activities = registerMinigames(new ActivityRegistry());
  await boss.createQueue(QUEUES.expireSessions);
  await boss.schedule(QUEUES.expireSessions, '*/10 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.expireSessions, async () => {
    const n = await expireStaleSessions(db, activities);
    if (n > 0) console.log(`[atividades] ${n} partidas abandonadas encerradas`);
  });

  // Obras no terreno: conclui as que chegaram ao fim (a tela também conclui as do próprio cidadão).
  await boss.createQueue(QUEUES.builds);
  await boss.schedule(QUEUES.builds, '* * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.builds, async () => {
    const n = await completeDueBuilds(db);
    if (n > 0) console.log(`[obras] ${n} obras concluídas`);
  });

  // Ciclos de produção das empresas (doc 14): o produto entra no estoque quando o ciclo termina.
  await boss.createQueue(QUEUES.runs);
  await boss.schedule(QUEUES.runs, '* * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.runs, async () => {
    const g = await completeStages(db, { tz: env.TZ_GAME });
    if (g > 0) console.log(`[empresas] ${g} ampliações prontas`);
    const n = await completeDueRuns(db);
    if (n > 0) console.log(`[empresas] ${n} ciclos de produção concluídos`);
    // Habilidade Automático dos funcionários (doc 46): recomeça logo depois de concluir.
    const a = await startAutoRuns(db, { tz: env.TZ_GAME });
    if (a > 0) console.log(`[empresas] ${a} ciclos começaram sozinhos`);
  });

  // Fechamento diário das empresas (doc 15): demonstrativo e ILE dos dias que já acabaram.
  // Roda toda hora (minuto 5) para recuperar sozinho um dia que ficou para trás.
  await boss.createQueue(QUEUES.closeDays);
  await boss.schedule(QUEUES.closeDays, '5 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.closeDays, async () => {
    const n = await closeCompanyDays(db, { tz: env.TZ_GAME });
    if (n > 0) console.log(`[empresas] ${n} demonstrativos diários fechados`);
  });

  // População virtual (doc 16, F5-6): cresce uma vez por dia de jogo; roda de hora em hora e recupera atrasos.
  await boss.createQueue(QUEUES.population);
  await boss.schedule(QUEUES.population, '10 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.population, async () => {
    const n = await populationDaily(db, { tz: env.TZ_GAME });
    if (n > 0) console.log(`[populacao] ${n} dia(s) gravado(s)`);
  });
  await populationDaily(db, { tz: env.TZ_GAME });

  // Estabilidade (doc 16, F5-11): retrato diário da economia, faixa de inflação e alerta de mudança de faixa.
  await boss.createQueue(QUEUES.snapshot);
  await boss.schedule(QUEUES.snapshot, '30 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.snapshot, async () => {
    if (await economySnapshot(db, { tz: env.TZ_GAME })) console.log('[snee] retrato diário gravado');
  });

  // Pesquisa (doc 20): PP passivo proporcional ao tempo, desbloqueios e fila. Avança sem ninguém conectado.
  await boss.createQueue(QUEUES.research);
  await boss.schedule(QUEUES.research, '0 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.research, async () => {
    const n = await researchTick(db);
    if (n > 0) console.log(`[pesquisa] ${n} tecnologia(s) desbloqueada(s)`);
  });

  // SNPP (doc 23): fecha as etapas de votação vencidas e abre a etapa 2 ou publica o resultado.
  await boss.createQueue(QUEUES.snpp);
  await boss.schedule(QUEUES.snpp, '*/10 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.snpp, async () => {
    const n = await closeDueCycles(db);
    if (n > 0) console.log(`[snpp] ${n} etapa(s) de votação encerrada(s)`);
  });

  // Bairro vivo (doc 53): retrato do dia, votação da próxima obra e andamento do canteiro.
  await boss.createQueue(QUEUES.town);
  await boss.schedule(QUEUES.town, '*/5 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.town, async () => {
    const r = await townTick(db, { tz: env.TZ_GAME });
    if (r.closed || r.opened || r.finished || r.polls || r.calls)
      console.log(
        `[bairro] votações abertas ${r.polls} e encerradas ${r.closed}, obras abertas ${r.opened} e prontas ${r.finished}, ocorrências ${r.calls}`,
      );
  });

  // Porto, aeroporto e trem (doc 53): navio que chega ou sai, pedido novo do avião e a última viagem do trem.
  await boss.createQueue(QUEUES.trade);
  await boss.schedule(QUEUES.trade, '*/5 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.trade, async () => {
    const r = await portTick(db, { tz: env.TZ_GAME });
    const t = await trainTick(db, { tz: env.TZ_GAME });
    if (r.docked || r.left || r.flights || t)
      console.log(
        `[porto] navios que chegaram ${r.docked}, partidas ${r.left}, pedidos de avião ${r.flights}, empresas no trem ${t}`,
      );
  });

  // Copa (doc 31): apura a edição vencida e abre a próxima quando chega o intervalo.
  await boss.createQueue(QUEUES.copa);
  await boss.schedule(QUEUES.copa, '*/10 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.copa, async () => {
    // Antes de apurar, entrega as provas abandonadas no meio, com o que foi respondido.
    await expireStaleSessions(db, activities);
    const r = await copaTick(db);
    if (r.closed || r.opened)
      console.log(`[copa] ${r.closed ? 'edição apurada' : ''}${r.opened ? ' nova edição aberta' : ''}`);
  });

  // Conflito (doc 33): resolve os ciclos vencidos da guerra e os desafios de rota abandonados.
  await boss.createQueue(QUEUES.war);
  await boss.schedule(QUEUES.war, '*/5 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.war, async () => {
    // Antes, entrega os desafios abandonados no meio, com o que foi respondido.
    await expireStaleSessions(db, activities);
    const r = await warTick(db);
    if (r.cycles > 1) console.log(`[conflito] ${r.cycles} ciclos resolvidos`);
  });

  // PNR (doc 24): devolve os pontos de ILC de penalidades regularizadas que cumpriram o período limpo.
  await boss.createQueue(QUEUES.civic);
  await boss.schedule(QUEUES.civic, '10 0 * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.civic, async () => {
    const n = await civicRehabilitate(db);
    if (n > 0) console.log(`[pnr] ${n} caso(s) reabilitado(s)`);
  });

  // IPI e IR (docs 15 e 40): fecham os períodos fiscais encerrados; idempotentes, rodam de hora em hora.
  await boss.createQueue(QUEUES.ipi);
  await boss.schedule(QUEUES.ipi, '20 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.ipi, async () => {
    const n = await closePropertyTaxPeriods(db, { tz: env.TZ_GAME });
    if (n > 0) console.log(`[ipi] ${n} comprovante(s) gerados`);
    const ir = await closeIncomeTaxPeriods(db, { tz: env.TZ_GAME });
    if (ir > 0) console.log(`[ir] ${ir} demonstrativo(s) gerados`);
  });

  // Mercado (doc 40): referência do dia pelas negociações entre jogadores e liberação da Reserva do BCD.
  await boss.createQueue(QUEUES.market);
  await boss.schedule(QUEUES.market, '15 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.market, async () => {
    const n = await updateMarketReferences(db, { tz: env.TZ_GAME });
    if (n > 0) console.log(`[mercado] ${n} referência(s) de preço atualizada(s)`);
    const freed = await releaseFromReserve(db, { tz: env.TZ_GAME });
    if (freed > 0) console.log(`[bcd] ${freed} liberação(ões) da Reserva`);
  });

  // Anúncios vencidos (doc 14, seção 15): devolvem o produto ou o dinheiro que guardavam.
  await boss.createQueue(QUEUES.orders);
  await boss.schedule(QUEUES.orders, '* * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.orders, async () => {
    const n = await expireOrders(db);
    if (n > 0) console.log(`[mercado] ${n} anúncio(s) vencido(s) encerrado(s)`);
  });

  // Carreiras (doc 40, etapa 3): quem aguarda vaga é promovido, por ordem de habilitação, quando ela abre.
  await boss.createQueue(QUEUES.careers);
  await boss.schedule(QUEUES.careers, '25 * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.careers, async () => {
    const n = await fillCareerVacancies(db);
    if (n > 0) console.log(`[carreiras] ${n} promoção(ões) da fila de vagas`);
  });

  // Avisos no celular (doc 36). A tela lê daqui o que está ligado e a chave pública do navegador.
  await setStatus(db, 'push.channels', { web: vapid?.VAPID_PUBLIC_KEY ?? null, app: !!firebase });
  await boss.createQueue(QUEUES.push);
  if (vapid || firebase) {
    const senders = createPushSenders(vapid, firebase);
    await boss.schedule(QUEUES.push, '* * * * *', null, { tz: env.TZ_GAME });
    await boss.work(QUEUES.push, async () => {
      // Ninguém é chamado para um jogo fechado (doc 51). Na volta, sai o que ainda estiver na validade.
      if ((await getMaintenance(db)).on) return;
      await collectPush(db);
      const r = await deliverPush(db, senders, env.TZ_GAME);
      if (r.sent || r.failed)
        console.log(
          `[avisos] ${r.sent} enviado(s), ${r.failed} falha(s), ${r.removed} aparelho(s) removido(s)`,
        );
      await prunePush(db);
    });
    console.log(
      `[worker] avisos ligados: ${[vapid && 'navegador', firebase && 'app'].filter(Boolean).join(' e ')}`,
    );
  } else {
    await boss.unschedule(QUEUES.push);
    console.log('[worker] avisos desligados (sem FIREBASE_SERVICE_ACCOUNT nem VAPID_*)');
  }

  if (env.BACKUP_ENABLED && r2 && env.BACKUP_PASSPHRASE) {
    const passphrase = env.BACKUP_PASSPHRASE;
    await boss.createQueue(QUEUES.backup, { retryLimit: 3, retryDelay: 600 });
    await boss.schedule(QUEUES.backup, env.BACKUP_CRON, null, { tz: env.TZ_GAME });
    await boss.work(QUEUES.backup, async () => {
      const out = await runBackup({ databaseUrl: env.DATABASE_URL, passphrase, r2 });
      await setStatus(db, 'worker.last_backup', { ...out, at: new Date().toISOString() });
      console.log(`[backup] ${out.key} (${out.bytes} bytes)`);
    });
    console.log(`[worker] backup agendado: "${env.BACKUP_CRON}" (${env.TZ_GAME})`);
  } else {
    console.log('[worker] backup desligado (BACKUP_ENABLED=false)');
  }

  console.log('[worker] pronto');
  const stop = async () => {
    await boss.stop({ graceful: true });
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (err) {
  if (err instanceof EnvError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
