import { z } from 'zod';

/**
 * Validação de ambiente. Os serviços chamam `loadEnv(schema)` na subida e o processo
 * ENCERRA se faltar algo obrigatório (corrige a falha do app antigo, que tinha segredos padrão no código).
 */
const csv = z
  .string()
  .default('')
  .transform((s) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  );

const bool = z
  .enum(['true', 'false', '1', '0', ''])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

export const baseEnv = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  TZ_GAME: z.string().default('America/Sao_Paulo'),
});

export const r2Env = z.object({
  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY: z.string().min(1),
  R2_SECRET: z.string().min(1),
  R2_BUCKET: z.string().default('ilc'),
  R2_PUBLIC_URL: z.string().url().optional(),
});

export const wahaEnv = z.object({
  WAHA_URL: z.string().url(),
  WAHA_API_KEY: z.string().min(1),
  WAHA_SESSION: z.string().default('default'),
  /** Grupo que recebe as convocações dos eventos (doc 37). Mesmo nome do app antigo. */
  WAHA_DEFAULT_CHAT_ID: z.string().optional(),
});

export const resendEnv = z.object({
  RESEND_API_KEY: z.string().min(1),
  MAIL_FROM: z.string().min(3),
});

export const apiEnv = baseEnv.extend({
  PORT: z.coerce.number().int().default(3000),
  HOST: z.string().default('0.0.0.0'),
  PUBLIC_URL: z.string().url().default('https://ilc.narrowconnect.com.br'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET precisa de pelo menos 32 caracteres'),
  CORS_ORIGINS: csv,
  ADMIN_EMAILS: csv,
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  REQUIRE_PHONE_OTP: bool,
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().default(120),
});

/** Avisos no navegador (Web Push). Gere o par uma vez e não troque: trocar desliga os avisos de todos. */
export const vapidEnv = z.object({
  VAPID_PUBLIC_KEY: z.string().regex(/^[\w-]{87}=?$/, 'Chave pública inválida'),
  VAPID_PRIVATE_KEY: z.string().regex(/^[\w-]{43}=?$/, 'Chave privada inválida'),
  /** Contato para o serviço de avisos: um endereço https:// ou mailto:. */
  VAPID_SUBJECT: z
    .string()
    .regex(/^(https:\/\/|mailto:)/)
    .default('https://ilc.narrowconnect.com.br'),
});

const serviceAccount = z.object({
  project_id: z.string().min(1),
  client_email: z.string().min(3),
  private_key: z.string().min(1),
});
export type ServiceAccount = z.infer<typeof serviceAccount>;
/** Conta de serviço do Firebase: o JSON inteiro, puro ou em base64. O erro nunca mostra o conteúdo. */
export function parseServiceAccount(raw: string): ServiceAccount | null {
  try {
    const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const a = serviceAccount.parse(JSON.parse(text));
    return { ...a, private_key: a.private_key.replace(/\\n/g, '\n') };
  } catch {
    return null;
  }
}
export const firebaseEnv = z.object({
  FIREBASE_SERVICE_ACCOUNT: z.string().transform((raw, ctx) => {
    const a = parseServiceAccount(raw);
    if (a) return a;
    ctx.addIssue({ code: 'custom', message: 'JSON da conta de serviço inválido' });
    return z.NEVER;
  }),
});

export const workerEnv = baseEnv
  .extend({
    BACKUP_ENABLED: bool,
    BACKUP_CRON: z.string().default('0 3 * * *'),
    BACKUP_PASSPHRASE: z.string().min(16, 'BACKUP_PASSPHRASE precisa de pelo menos 16 caracteres').optional(),
  })
  .refine((e) => !e.BACKUP_ENABLED || !!e.BACKUP_PASSPHRASE, {
    message: 'BACKUP_ENABLED=true exige BACKUP_PASSPHRASE',
    path: ['BACKUP_PASSPHRASE'],
  });

/** Serviço de salas do jogo dos espiões (doc 39). */
export const roomsEnv = baseEnv.extend({
  PORT: z.coerce.number().int().default(3100),
  HOST: z.string().default('0.0.0.0'),
});

export type ApiEnv = z.infer<typeof apiEnv>;
export type WorkerEnv = z.infer<typeof workerEnv>;

export class EnvError extends Error {}

export function loadEnv<S extends z.ZodType>(
  schema: S,
  source: Record<string, string | undefined> = process.env,
): z.infer<S> {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(raiz)'}: ${i.message}`);
    throw new EnvError(`Configuração inválida; o serviço não vai subir:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

/** Retorna a configuração opcional de uma integração, ou null se nenhuma variável dela estiver definida. */
export function optionalEnv<S extends z.ZodObject>(
  schema: S,
  source: Record<string, string | undefined> = process.env,
): z.infer<S> | null {
  const keys = Object.keys(schema.shape);
  if (!keys.some((k) => source[k])) return null;
  return loadEnv(schema, source);
}
