import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import Fastify from 'fastify';
import type { DomainContext } from './context.js';
import { MAX_UPLOAD_BYTES } from './integrations/r2.js';
import { authGuards } from './plugins/auth.js';
import { maintenance } from './plugins/maintenance.js';
import { registerSecurity, type SecurityOptions } from './plugins/security.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { configRoutes } from './routes/config.js';
import { healthRoutes, type HealthDeps } from './routes/health.js';
import { meRoutes } from './routes/me.js';
import { activityRoutes } from './routes/activities.js';
import { buildRoutes } from './routes/builds.js';
import { companyRoutes } from './routes/companies.js';
import { careerRoutes } from './routes/careers.js';
import { copaRoutes } from './routes/copa.js';
import { portRoutes } from './routes/port.js';
import { townRoutes } from './routes/town.js';
import { spyTestRoutes } from './routes/spy-tests.js';
import { spyRoutes } from './routes/spy.js';
import { squadRoutes } from './routes/squads.js';
import { warRoutes } from './routes/war.js';
import { researchRoutes } from './routes/research.js';
import { civicRoutes } from './routes/civic.js';
import { meritRoutes } from './routes/merit.js';
import { snppRoutes } from './routes/snpp.js';
import { eventRoutes } from './routes/events.js';
import { feedRoutes } from './routes/feed.js';
import { pushRoutes } from './routes/push.js';
import { todayRoutes } from './routes/today.js';
import { surveyRoutes } from './routes/survey.js';
import { walletRoutes } from './routes/wallet.js';
import { worldRoutes } from './routes/world.js';

export interface AppDeps extends HealthDeps {
  security: SecurityOptions;
  logger?: boolean;
  /** Sem `domain`, sobe só o /health (usado em testes de infraestrutura). */
  domain?: DomainContext;
}

export async function buildApp(deps: AppDeps) {
  const app = Fastify({ logger: deps.logger ?? false, trustProxy: true, bodyLimit: 1_048_576 });
  await registerSecurity(app, deps.security);
  await app.register(healthRoutes, { prefix: '/api', ...deps });

  if (deps.domain) {
    const ctx = { ...deps.domain, guards: authGuards(deps.domain) };
    const upkeep = maintenance(ctx);
    await app.register(cookie);
    await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });
    await app.register(
      async (v1) => {
        v1.addHook('onRequest', upkeep.gate);
        await v1.register(upkeep.routes);
        await v1.register(configRoutes, ctx);
        await v1.register(authRoutes, { ...ctx, prefix: '/auth' });
        await v1.register(meRoutes, ctx);
        await v1.register(walletRoutes, ctx);
        await v1.register(surveyRoutes, ctx);
        await v1.register(activityRoutes, ctx);
        await v1.register(worldRoutes, ctx);
        await v1.register(buildRoutes, ctx);
        await v1.register(companyRoutes, ctx);
        await v1.register(researchRoutes, ctx);
        await v1.register(snppRoutes, ctx);
        await v1.register(eventRoutes, ctx);
        await v1.register(spyRoutes, ctx);
        await v1.register(spyTestRoutes, ctx);
        await v1.register(todayRoutes, ctx);
        await v1.register(pushRoutes, ctx);
        await v1.register(feedRoutes, ctx);
        await v1.register(civicRoutes, ctx);
        await v1.register(meritRoutes, ctx);
        await v1.register(careerRoutes, ctx);
        await v1.register(copaRoutes, ctx);
        await v1.register(townRoutes, ctx);
        await v1.register(portRoutes, ctx);
        await v1.register(warRoutes, ctx);
        await v1.register(squadRoutes, ctx);
        await v1.register(adminRoutes, { ...ctx, prefix: '/admin' });
      },
      { prefix: '/api/v1' },
    );
  }
  return app;
}
