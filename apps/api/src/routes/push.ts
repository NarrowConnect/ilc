import { pushSettings, queueTestPush, removePushDevice, savePushDevice, setPushTopics } from '@nd/core';
import { getStatus } from '@nd/db';
import { PUSH_TOPICS, pushDeviceSchema, pushTopicSchema } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Avisos no celular (doc 36). Quem envia é o worker; aqui a pessoa liga, desliga e escolhe os assuntos. */
export async function pushRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };

  /** O worker publica o que está configurado nele, inclusive a chave pública do navegador. */
  async function channels() {
    const s = (await getStatus(ctx.db, 'push.channels'))?.value as
      { web?: string; app?: boolean } | undefined;
    return { web: s?.web ?? null, app: !!s?.app };
  }

  app.get('/me/push', citizen, async (req) => ({
    ...(await pushSettings(ctx.db, req.user!.id)),
    channels: await channels(),
    topics: PUSH_TOPICS,
  }));

  app.put('/me/push/topics', citizen, async (req) => {
    const { off } = z.object({ off: z.array(pushTopicSchema).max(PUSH_TOPICS.length) }).parse(req.body);
    await setPushTopics(ctx.db, req.user!.id, off);
    return { off };
  });

  app.post('/me/push/devices', citizen, async (req) => {
    const device = pushDeviceSchema.parse(req.body);
    const c = await channels();
    if (device.platform === 'web' ? !c.web : !c.app)
      throw new ApiError(409, 'PUSH_OFF', 'Os avisos ainda não estão disponíveis');
    await savePushDevice(ctx.db, req.user!.id, device);
    return { ok: true };
  });

  app.post('/me/push/devices/remove', citizen, async (req) => {
    const { token, keep } = z
      .object({ token: z.string().min(1).max(4096), keep: z.boolean().default(false) })
      .parse(req.body);
    await removePushDevice(ctx.db, req.user!.id, token, keep);
    return { ok: true };
  });

  app.post('/me/push/test', citizen, async (req) => {
    await queueTestPush(ctx.db, req.user!.id);
    return { ok: true };
  });
}
