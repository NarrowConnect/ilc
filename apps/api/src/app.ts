import Fastify from 'fastify';
import { registerSecurity, type SecurityOptions } from './plugins/security.js';
import { healthRoutes, type HealthDeps } from './routes/health.js';

export interface AppDeps extends HealthDeps {
  security: SecurityOptions;
  logger?: boolean;
}

export async function buildApp(deps: AppDeps) {
  const app = Fastify({ logger: deps.logger ?? false, trustProxy: true, bodyLimit: 1_048_576 });
  await registerSecurity(app, deps.security);
  await app.register(healthRoutes, { prefix: '/api', ...deps });
  return app;
}
