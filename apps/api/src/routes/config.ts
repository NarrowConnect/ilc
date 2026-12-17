import { getSettings } from '@nd/core';
import { TRAJECTORIES } from '@nd/db';
import type { FastifyInstance } from 'fastify';
import type { DomainContext } from '../context.js';

/** Configuração pública lida pelo app na abertura (evita rebuild para trocar o client ID do Google). */
export async function configRoutes(app: FastifyInstance, ctx: DomainContext) {
  app.get('/config', async () => {
    const s = await getSettings(ctx.db, ['auth.min_age', 'citizen.initial_balance', 'prbc.guaranteed_daily']);
    return {
      googleClientId: ctx.googleClientId,
      minAge: s['auth.min_age'],
      initialBalanceCents: s['citizen.initial_balance'],
      guaranteedDailyCents: s['prbc.guaranteed_daily'],
      phoneOptional: true,
      trajectories: TRAJECTORIES,
      channels: { whatsapp: ctx.messenger.hasWhatsApp, email: ctx.messenger.hasEmail },
    };
  });
}
