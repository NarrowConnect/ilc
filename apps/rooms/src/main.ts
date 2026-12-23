import {
  checkSpyEntry,
  createSpyAbuse,
  getSettings,
  ROOMS_OPEN,
  ROOMS_STATUS,
  settleSpyMatch,
  takeSpyTicket,
} from '@nd/core';
import { createDb, setStatus } from '@nd/db';
import { EnvError, hasBlockedTerm, loadEnv, ROOMS_BEAT_MS, roomsEnv, type SpyMatchRecord } from '@nd/shared';
import { Rooms } from './rooms.js';
import { createRoomsServer } from './server.js';

/** Serviço de salas do jogo dos espiões (doc 39). Use UMA instância: as salas ficam na memória. */
try {
  const env = loadEnv(roomsEnv);
  // As migrations ficam com a API e o worker.
  const { db, pool } = createDb(env.DATABASE_URL, { max: 4 });
  /** O registro é idempotente: tentar de novo nunca paga duas vezes. */
  const settle = async (r: SpyMatchRecord) => {
    for (let i = 1; ; i++) {
      try {
        return await settleSpyMatch(db, r, env.TZ_GAME);
      } catch (e) {
        console.error(`[salas] partida ${r.id} não gravada (${i}):`, e instanceof Error ? e.message : 'erro');
        if (i === 4) throw e;
        await new Promise((ok) => setTimeout(ok, i * 1500));
      }
    }
  };
  // A lista de termos do Feed fica na memória, para o filtro responder na hora.
  let terms: unknown = [];
  const loadTerms = async () => {
    terms = (await getSettings(db, ['feed.blocked_words']))['feed.blocked_words'];
  };
  await loadTerms();
  const server = createRoomsServer({
    login: (ticket) => takeSpyTicket(db, ticket),
    check: () => checkSpyEntry(db),
    rooms: new Rooms(Date.now, {
      settle,
      blocked: (text) => hasBlockedTerm(text, terms),
      abuse: (a) => createSpyAbuse(db, a),
    }),
  });

  let listed = '';
  const publish = async () => {
    const open = server.rooms.openRooms();
    const now = JSON.stringify(open);
    if (now === listed) return;
    await setStatus(db, ROOMS_OPEN, open);
    listed = now;
  };
  const failed = (what: string) => (e: unknown) =>
    console.error(`[salas] ${what}:`, e instanceof Error ? e.message : 'erro');
  const beat = () => {
    loadTerms().catch(failed('lista de termos não atualizada'));
    return setStatus(db, ROOMS_STATUS, { rooms: server.rooms.count }).catch(failed('sinal de vida falhou'));
  };
  const port = await server.listen(env.PORT, env.HOST);
  console.log(`[salas] no ar na porta ${port}`);
  await setStatus(db, ROOMS_OPEN, []).catch(failed('lista de salas não limpa'));
  await beat();
  const timer = setInterval(beat, ROOMS_BEAT_MS);
  const lister = setInterval(() => void publish().catch(failed('lista de salas não publicada')), 2000);

  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    clearInterval(timer);
    clearInterval(lister);
    await server.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', () => void close());
  process.on('SIGINT', () => void close());
} catch (e) {
  if (e instanceof EnvError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}
