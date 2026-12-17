export interface ResendConfig {
  RESEND_API_KEY: string;
  MAIL_FROM: string;
}

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export function createMailer(cfg: ResendConfig, fetchImpl: typeof fetch = fetch) {
  return {
    async send(mail: Mail): Promise<string> {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: cfg.MAIL_FROM,
          to: [mail.to],
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        }),
      });
      if (!res.ok) throw new Error(`Resend falhou: ${res.status} ${await res.text()}`);
      const body = (await res.json()) as { id?: string };
      return body.id ?? '';
    },
  };
}
export type Mailer = ReturnType<typeof createMailer>;
