export interface WahaConfig {
  WAHA_URL: string;
  WAHA_API_KEY: string;
  WAHA_SESSION: string;
}

/** Normaliza telefone brasileiro para o chatId do WhatsApp (ex.: 5511999990000@c.us). */
export function toChatId(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  if (digits.length < 12 || digits.length > 13) throw new Error('Telefone inválido');
  return `${digits}@c.us`;
}

export function createWaha(cfg: WahaConfig, fetchImpl: typeof fetch = fetch) {
  const base = cfg.WAHA_URL.replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json', 'X-Api-Key': cfg.WAHA_API_KEY };
  return {
    async sessionStatus(): Promise<string> {
      const res = await fetchImpl(`${base}/api/sessions/${encodeURIComponent(cfg.WAHA_SESSION)}`, {
        headers,
      });
      if (!res.ok) throw new Error(`WAHA respondeu ${res.status}`);
      const body = (await res.json()) as { status?: string };
      return body.status ?? 'UNKNOWN';
    },
    async sendText(phone: string, text: string): Promise<void> {
      const res = await fetchImpl(`${base}/api/sendText`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ session: cfg.WAHA_SESSION, chatId: toChatId(phone), text }),
      });
      if (!res.ok) throw new Error(`WAHA sendText falhou: ${res.status} ${await res.text()}`);
    },
  };
}
export type Waha = ReturnType<typeof createWaha>;
