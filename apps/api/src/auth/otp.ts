import { getSettings } from '@nd/core';
import { otpCodes, users, type Db } from '@nd/db';
import { and, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { ApiError } from '../errors.js';
import { findByPhone, maskEmail, maskPhone, phoneSpellings, type Identifier } from './identifiers.js';
import { otpEmail, otpWhatsApp, type Channel, type Messenger } from './messenger.js';

type Purpose = 'login' | 'phone_verify';

export interface OtpService {
  request(
    id: Identifier,
    opts?: { purpose?: Purpose; userId?: string },
  ): Promise<{ channel: Channel; to: string }>;
  /** Devolve a conta para a qual o código foi enviado (nula no primeiro acesso por e-mail). */
  verify(id: Identifier, code: string, opts?: { purpose?: Purpose; userId?: string }): Promise<string | null>;
}

/**
 * Códigos de 6 dígitos, guardados só como HMAC. Regras: validade, tentativas e envios por hora vêm de `settings`.
 * Login: quem tem telefone verificado recebe pelo WhatsApp; os demais, por e-mail. Se o WhatsApp falhar, vai por e-mail.
 */
export function createOtpService(
  db: Db,
  messenger: Messenger,
  pepper: string,
  log: (m: string) => void,
): OtpService {
  const digest = (dest: string, code: string) =>
    createHmac('sha256', pepper).update(`${dest}:${code}`).digest('hex');

  async function limits() {
    const s = await getSettings(db, [
      'auth.otp_ttl_seconds',
      'auth.otp_max_attempts',
      'auth.otp_max_sends_per_hour',
    ]);
    return {
      ttl: s['auth.otp_ttl_seconds'] as number,
      attempts: s['auth.otp_max_attempts'] as number,
      perHour: s['auth.otp_max_sends_per_hour'] as number,
    };
  }

  return {
    async request(id, opts = {}) {
      const purpose = opts.purpose ?? 'login';
      const lim = await limits();
      // Com e sem o nono dígito é o mesmo celular: os envios contam juntos.
      const spellings = id.kind === 'phone' ? phoneSpellings(id.value) : [id.value];
      const sent = await db
        .select({ n: sql<number>`count(*)` })
        .from(otpCodes)
        .where(
          and(
            inArray(otpCodes.destination, spellings),
            gt(otpCodes.createdAt, sql`now() - interval '1 hour'`),
          ),
        );
      if (Number(sent[0]?.n ?? 0) >= lim.perHour) {
        throw new ApiError(429, 'OTP_RATE_LIMITED', 'Muitos códigos pedidos. Tente de novo em até 1 hora.');
      }

      // Decide o canal.
      let channel: Channel;
      let phone: string | null = null;
      let email: string | null = null;
      let userId: string | null = opts.userId ?? null;
      if (purpose === 'phone_verify') {
        channel = 'whatsapp';
        phone = id.value;
      } else if (id.kind === 'email') {
        email = id.value;
        const [u] = await db
          .select()
          .from(users)
          .where(sql`lower(${users.email}) = ${id.value}`);
        userId = u?.id ?? null;
        if (u?.phone && u.phoneVerifiedAt && messenger.hasWhatsApp) {
          channel = 'whatsapp';
          phone = u.phone;
        } else channel = 'email';
      } else {
        const u = await findByPhone(db, id.value);
        channel = 'whatsapp';
        if (!u) {
          // Não revela se o número tem conta: responde igual, sem enviar. O log ajuda a achar a causa, sem o número.
          log('Login por celular sem conta confirmada: nenhum código enviado');
          return { channel, to: maskPhone(id.value) };
        }
        phone = u.phone;
        userId = u.id;
        email = u.email;
      }
      if (channel === 'email' && !messenger.hasEmail) {
        throw new ApiError(503, 'EMAIL_UNAVAILABLE', 'Envio de e-mail indisponível no momento');
      }
      if (channel === 'whatsapp' && !messenger.hasWhatsApp && !email) {
        throw new ApiError(503, 'WHATSAPP_UNAVAILABLE', 'Envio pelo WhatsApp indisponível no momento');
      }

      // Invalida códigos anteriores do mesmo destino.
      await db
        .update(otpCodes)
        .set({ consumedAt: sql`now()` })
        .where(
          and(eq(otpCodes.destination, id.value), eq(otpCodes.purpose, purpose), isNull(otpCodes.consumedAt)),
        );

      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      const minutes = Math.round(lim.ttl / 60);

      let used: Channel = channel;
      if (channel === 'whatsapp') {
        try {
          await messenger.whatsapp(phone!, otpWhatsApp(code, minutes));
        } catch (e) {
          log(`WhatsApp falhou (${(e as Error).message}); usando e-mail`);
          if (!email || purpose === 'phone_verify') {
            throw new ApiError(503, 'WHATSAPP_UNAVAILABLE', 'Não foi possível enviar pelo WhatsApp agora');
          }
          used = 'email';
        }
      }
      if (used === 'email') {
        const m = otpEmail(code, minutes);
        try {
          await messenger.email(email!, m.subject, m.html, m.text);
        } catch (e) {
          log(`E-mail falhou: ${(e as Error).message}`);
          throw new ApiError(503, 'EMAIL_UNAVAILABLE', 'Não foi possível enviar o código agora');
        }
      }

      await db.insert(otpCodes).values({
        purpose,
        channel: used,
        destination: id.value,
        userId,
        codeHash: digest(id.value, code),
        expiresAt: new Date(Date.now() + lim.ttl * 1000),
      });
      return { channel: used, to: used === 'email' ? maskEmail(email!) : maskPhone(phone!) };
    },

    async verify(id, code, opts = {}) {
      const purpose = opts.purpose ?? 'login';
      const lim = await limits();
      if (!/^\d{6}$/.test(code)) throw new ApiError(400, 'OTP_INVALID', 'Código inválido');
      const [row] = await db
        .select()
        .from(otpCodes)
        .where(
          and(
            eq(otpCodes.destination, id.value),
            eq(otpCodes.purpose, purpose),
            isNull(otpCodes.consumedAt),
            gt(otpCodes.expiresAt, sql`now()`),
            opts.userId ? eq(otpCodes.userId, opts.userId) : undefined,
          ),
        )
        .orderBy(desc(otpCodes.createdAt))
        .limit(1);
      if (!row) throw new ApiError(400, 'OTP_INVALID', 'Código inválido ou expirado');
      if (row.attempts >= lim.attempts) {
        throw new ApiError(429, 'OTP_LOCKED', 'Tentativas esgotadas. Peça um novo código.');
      }
      const ok = timingSafeEqual(
        Buffer.from(row.codeHash, 'hex'),
        Buffer.from(digest(id.value, code), 'hex'),
      );
      if (!ok) {
        await db
          .update(otpCodes)
          .set({ attempts: sql`${otpCodes.attempts} + 1` })
          .where(eq(otpCodes.id, row.id));
        const left = lim.attempts - row.attempts - 1;
        throw new ApiError(400, 'OTP_INVALID', 'Código incorreto', { attemptsLeft: Math.max(0, left) });
      }
      const consumed = await db
        .update(otpCodes)
        .set({ consumedAt: sql`now()` })
        .where(and(eq(otpCodes.id, row.id), isNull(otpCodes.consumedAt)))
        .returning({ id: otpCodes.id });
      if (consumed.length === 0) throw new ApiError(400, 'OTP_INVALID', 'Código já usado');
      return row.userId;
    },
  };
}
