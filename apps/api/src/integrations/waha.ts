export interface WahaConfig {
  WAHA_URL: string;
  WAHA_API_KEY: string;
  WAHA_SESSION: string;
}

/** Normaliza telefone brasileiro para o chatId do WhatsApp (ex.: 5511999990000@c.us). */
export function toChatId(phone: string): string {
  // Zero na frente é prefixo de ligação (011…, 0055…), nunca parte do número.
  let digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  if (digits.length < 12 || digits.length > 13) throw new Error('Telefone inválido');
  return `${digits}@c.us`;
}

export function createWaha(cfg: WahaConfig, fetchImpl: typeof fetch = fetch) {
  const base = cfg.WAHA_URL.replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json', 'X-Api-Key': cfg.WAHA_API_KEY };
  const send = async (chatId: string, text: string) => {
    const res = await fetchImpl(`${base}/api/sendText`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ session: cfg.WAHA_SESSION, chatId, text }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`WAHA sendText falhou: ${res.status} ${await res.text()}`);
  };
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
      await send(toChatId(phone), text);
    },
    async sendGroup(groupId: string, text: string): Promise<void> {
      if (!groupId.endsWith('@g.us')) throw new Error('O destino não é um grupo');
      await send(groupId, text);
    },
  };
}
export type Waha = ReturnType<typeof createWaha>;
