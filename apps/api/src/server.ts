import { ActivityRegistry, bootstrapState } from '@nd/core';
import { createDb, getStatus, runMigrations, seedDefaults } from '@nd/db';
import { apiEnv, EnvError, loadEnv, optionalEnv, r2Env, resendEnv, wahaEnv } from '@nd/shared';
import { sql } from 'drizzle-orm';
import { buildApp } from './app.js';
import { createGoogleVerifier } from './auth/google.js';
import { createMessenger } from './auth/messenger.js';
import { createOtpService } from './auth/otp.js';
import { createTokenService } from './auth/tokens.js';
import { createR2 } from './integrations/r2.js';
import { createMailer } from './integrations/resend.js';
import { createWaha } from './integrations/waha.js';

const VERSION = process.env.APP_VERSION ?? '2.0.0-dev';

try {
  const env = loadEnv(apiEnv);
  const r2Cfg = optionalEnv(r2Env);
  const wahaCfg = optionalEnv(wahaEnv);
  const resendCfg = optionalEnv(resendEnv);
  const prod = env.NODE_ENV === 'production';
  if (prod && !resendCfg)
    throw new EnvError(
      'Em produção, RESEND_API_KEY e MAIL_FROM são obrigatórias (códigos de acesso por e-mail)',
    );

  if (process.env.MIGRATE_ON_START !== 'false') await runMigrations(env.DATABASE_URL);
  const { db, pool } = createDb(env.DATABASE_URL);
  await seedDefaults(db);
  const boot = await bootstrapState(db);

  const messenger = createMessenger({
    waha: wahaCfg ? createWaha(wahaCfg) : null,
    mailer: resendCfg ? createMailer(resendCfg) : null,
    // Só em desenvolvimento: sem integrações, o código aparece no log do servidor (nunca na resposta).
    devLog: prod ? undefined : (m) => console.log(m),
  });

  const app = await buildApp({
    logger: true,
    version: VERSION,
    checkDb: async () => {
      await db.execute(sql`select 1`);
      return true;
    },
    workerHeartbeat: async () => (await getStatus(db, 'worker.heartbeat'))?.updatedAt ?? null,
    security: { corsOrigins: env.CORS_ORIGINS, rateLimitPerMinute: env.RATE_LIMIT_PER_MINUTE },
    domain: {
      db,
      tokens: createTokenService(env.JWT_SECRET),
      otp: createOtpService(db, messenger, env.JWT_SECRET, (m) => app.log.warn(m)),
      messenger,
      google: env.GOOGLE_CLIENT_ID ? createGoogleVerifier([env.GOOGLE_CLIENT_ID]) : null,
      googleClientId: env.GOOGLE_CLIENT_ID ?? null,
      adminEmails: env.ADMIN_EMAILS,
      tz: env.TZ_GAME,
      secureCookies: prod,
      r2: r2Cfg ? createR2(r2Cfg) : null,
      // Os mini jogos do Mundo entram aqui quando forem desenhados.
      activities: new ActivityRegistry(),
    },
  });
  if (boot.genesisCreated) app.log.info('Emissão inicial do BCD registrada');

  const close = async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', close);
  process.on('SIGINT', close);

  await app.listen({ port: env.PORT, host: env.HOST });
} catch (err) {
  if (err instanceof EnvError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
