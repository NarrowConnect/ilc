import { ROOMS_STATUS, settleSpyMatch, takeSpyTicket } from '@nd/core';
import { createDb, setStatus } from '@nd/db';
import { EnvError, loadEnv, ROOMS_BEAT_MS, roomsEnv, type SpyMatchRecord } from '@nd/shared';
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
  const server = createRoomsServer({
    login: (ticket) => takeSpyTicket(db, ticket),
    rooms: new Rooms(Date.now, settle),
  });

  const beat = () =>
    setStatus(db, ROOMS_STATUS, { rooms: server.rooms.count }).catch((e: Error) =>
      console.error('[salas] sinal de vida falhou:', e.message),
    );
  const port = await server.listen(env.PORT, env.HOST);
  console.log(`[salas] no ar na porta ${port}`);
  await beat();
  const timer = setInterval(beat, ROOMS_BEAT_MS);

  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    clearInterval(timer);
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
