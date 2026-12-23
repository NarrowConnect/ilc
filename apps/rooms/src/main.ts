import { ROOMS_STATUS, takeSpyTicket } from '@nd/core';
import { createDb, setStatus } from '@nd/db';
import { EnvError, loadEnv, ROOMS_BEAT_MS, roomsEnv } from '@nd/shared';
import { createRoomsServer } from './server.js';

/** Serviço de salas do jogo dos espiões (doc 39). Use UMA instância: as salas ficam na memória. */
try {
  const env = loadEnv(roomsEnv);
  // As migrations ficam com a API e o worker.
  const { db, pool } = createDb(env.DATABASE_URL, { max: 4 });
  const server = createRoomsServer({ login: (ticket) => takeSpyTicket(db, ticket) });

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
