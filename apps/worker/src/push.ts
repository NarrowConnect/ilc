import { createSign } from 'node:crypto';
import type { PushDevice, PushMessage, PushResult, PushSenders } from '@nd/core';
import type { ServiceAccount } from '@nd/shared';
import { sendNotification, WebPushError } from 'web-push';

/** Envio dos avisos (doc 36). Nada daqui registra token, endereço ou chave: só o código do erro. */
const TTL_SECONDS = 12 * 3600;
const TIMEOUT_MS = 10_000;

export interface VapidConfig {
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
}

/** Web Push: navegador no computador e no Android, e o app na Tela de Início do iPhone. */
export function createWebSender(cfg: VapidConfig) {
  return async (d: PushDevice, m: PushMessage): Promise<PushResult> => {
    try {
      await sendNotification(
        { endpoint: d.token, keys: { p256dh: d.p256dh!, auth: d.auth! } },
        JSON.stringify(m),
        {
          TTL: TTL_SECONDS,
          urgency: 'normal',
          timeout: TIMEOUT_MS,
          vapidDetails: {
            subject: cfg.VAPID_SUBJECT,
            publicKey: cfg.VAPID_PUBLIC_KEY,
            privateKey: cfg.VAPID_PRIVATE_KEY,
          },
        },
      );
      return 'ok';
    } catch (e) {
      const code = e instanceof WebPushError ? e.statusCode : 0;
      if (code === 404 || code === 410) return 'sumiu';
      console.warn(`[avisos] navegador recusou o envio (${code || 'sem resposta'})`);
      return 'falhou';
    }
  };
}

const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');

/** Firebase Cloud Messaging (HTTP v1), para o APK. */
export function createFirebaseSender(account: ServiceAccount, http: typeof fetch = fetch) {
  let token: { value: string; until: number } | null = null;

  async function accessToken() {
    if (token && token.until > Date.now()) return token.value;
    const now = Math.floor(Date.now() / 1000);
    const claim = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })}`;
    const signature = createSign('RSA-SHA256').update(claim).sign(account.private_key, 'base64url');
    const res = await http('https://oauth2.googleapis.com/token', {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${claim}.${signature}`,
      }),
    });
    if (!res.ok) throw new Error(`autorização recusada (${res.status})`);
    const r = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000 };
    return token.value;
  }

  return async (d: PushDevice, m: PushMessage): Promise<PushResult> => {
    try {
      const res = await http(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.project_id)}/messages:send`,
        {
          method: 'POST',
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: {
              token: d.token,
              notification: { title: m.title, body: m.body },
              data: { route: m.route },
              android: {
                priority: 'HIGH',
                ttl: `${TTL_SECONDS}s`,
                notification: { channel_id: 'avisos', tag: m.tag },
              },
            },
          }),
        },
      );
      if (res.ok) return 'ok';
      if (res.status === 401) token = null;
      const err = (await res.json().catch(() => null)) as {
        error?: { details?: { errorCode?: string }[] };
      } | null;
      const code = err?.error?.details?.find((x) => x.errorCode)?.errorCode;
      if (code === 'UNREGISTERED' || code === 'SENDER_ID_MISMATCH') return 'sumiu';
      console.warn(`[avisos] Firebase recusou o envio (${res.status}${code ? ` ${code}` : ''})`);
      return 'falhou';
    } catch (e) {
      console.warn(`[avisos] Firebase sem resposta: ${e instanceof Error ? e.message : 'erro'}`);
      return 'falhou';
    }
  };
}

export function createPushSenders(vapid: VapidConfig | null, firebase: ServiceAccount | null): PushSenders {
  return {
    ...(vapid ? { web: createWebSender(vapid) } : {}),
    ...(firebase ? { app: createFirebaseSender(firebase) } : {}),
  };
}
