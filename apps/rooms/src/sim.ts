import { SPY_ARREST_WAIT, SPY_ROOM_RULES, type SpyRoomRules } from '@nd/shared';
import { Match } from './match.js';

/**
 * Joga partidas inteiras só com jogadores de teste, sem esperar o relógio, e mostra quem ganha.
 * Uso: `pnpm --filter @nd/rooms sim [partidas] [tarefas] [espera para 5,6,7,8,9,10 pessoas]`
 */
const [games = '200', tasks, waits] = process.argv.slice(2);
const rules: SpyRoomRules = {
  ...SPY_ROOM_RULES,
  tasks: Number(tasks ?? SPY_ROOM_RULES.tasks) as SpyRoomRules['tasks'],
  sabotage: process.env.SABOTAGEM !== '0',
  clues: process.env.PISTAS !== '0',
};
waits?.split(',').forEach((v, i) => (SPY_ARREST_WAIT[i + 5] = Number(v)));

for (let people = 5; people <= 10; people++) {
  const why: Record<string, number> = {};
  let guards = 0;
  let ms = 0;
  for (let i = 0; i < Number(games); i++) {
    let now = 0;
    const match = new Match(
      Array.from({ length: people }, (_, k) => ({
        userId: `robo:${k}`,
        nickname: `Teste ${k}`,
        seat: k + 1,
        bot: true,
      })),
      now,
      Math.random,
      rules,
    );
    while (!match.over) {
      now += 100;
      match.tick(0.1, now);
      match.talks.length = 0;
    }
    const r = match.record()!;
    if (r.winner === 'guarda') guards++;
    why[r.why] = (why[r.why] ?? 0) + 1;
    ms += now;
  }
  const n = Number(games);
  console.log(
    `${people} pessoas: guardas ganham ${Math.round((guards / n) * 100)}%, ${(ms / n / 60_000).toFixed(1)} min`,
    why,
  );
}
