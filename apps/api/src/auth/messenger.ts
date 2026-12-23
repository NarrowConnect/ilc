import type { Mailer } from '../integrations/resend.js';
import type { Waha } from '../integrations/waha.js';

export type Channel = 'email' | 'whatsapp';

/** Canais de envio. Em desenvolvimento sem integrações, o código vai só para o log do servidor. */
export interface Messenger {
  hasWhatsApp: boolean;
  hasEmail: boolean;
  /** Mensagem no grupo oficial (doc 37). Nulo quando o grupo não está configurado. */
  group?: ((text: string) => Promise<void>) | null;
  whatsapp(phone: string, text: string): Promise<void>;
  email(to: string, subject: string, html: string, text: string): Promise<void>;
}

export function createMessenger(deps: {
  waha: Waha | null;
  groupId?: string;
  mailer: Mailer | null;
  devLog?: (msg: string) => void;
}): Messenger {
  return {
    hasWhatsApp: !!deps.waha || !!deps.devLog,
    hasEmail: !!deps.mailer || !!deps.devLog,
    group:
      deps.waha && deps.groupId
        ? (text) => deps.waha!.sendGroup(deps.groupId!, text)
        : deps.devLog && !deps.waha
          ? async (text) => deps.devLog!(`[dev] WhatsApp para o grupo: ${text}`)
          : null,
    async whatsapp(phone, text) {
      if (deps.waha) return deps.waha.sendText(phone, text);
      if (deps.devLog) return deps.devLog(`[dev] WhatsApp para ${phone}: ${text}`);
      throw new Error('WhatsApp não configurado');
    },
    async email(to, subject, html, text) {
      if (deps.mailer) {
        await deps.mailer.send({ to, subject, html, text });
        return;
      }
      if (deps.devLog) return deps.devLog(`[dev] E-mail para ${to}: ${subject} — ${text}`);
      throw new Error('E-mail não configurado');
    },
  };
}

export function otpEmail(code: string, minutes: number) {
  const text = `Seu código de acesso à Nação Digital é ${code}. Ele vale por ${minutes} minutos. Se não foi você, ignore esta mensagem.`;
  const html = `<div style="font-family:Arial,sans-serif;background:#050B14;color:#E8EDF5;padding:24px;border-radius:12px">
<h2 style="color:#D4AF37;margin:0 0 12px">Nação Digital</h2>
<p>Seu código de acesso:</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#F0D77A">${code}</p>
<p>Ele vale por ${minutes} minutos. Se não foi você, ignore esta mensagem.</p></div>`;
  return { subject: `Seu código: ${code}`, html, text };
}

export function otpWhatsApp(code: string, minutes: number) {
  return `*Nação Digital*\nSeu código de acesso: *${code}*\nVale por ${minutes} minutos. Não compartilhe com ninguém.`;
}
