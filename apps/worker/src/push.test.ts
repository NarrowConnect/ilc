import { generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createFirebaseSender } from './push.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const account = {
  project_id: 'nacao',
  client_email: 'envio@nacao.iam',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
};
const device = { platform: 'app' as const, token: 'token-do-aparelho', p256dh: null, auth: null };
const msg = { title: 'Serviço pronto', body: 'Volte', route: '/conflito#servicos', tag: 'servico:1' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe('envio pelo Firebase', () => {
  it('assina o pedido, reaproveita a autorização e manda o destino do toque', async () => {
    const http = vi.fn(async (url: string | URL | Request, _init?: RequestInit) =>
      String(url).includes('oauth2') ? json(200, { access_token: 'abc', expires_in: 3600 }) : json(200, {}),
    );
    const send = createFirebaseSender(account, http as typeof fetch);
    expect(await send(device, msg)).toBe('ok');
    expect(await send(device, msg)).toBe('ok');
    expect(http).toHaveBeenCalledTimes(3);

    const jwt = (http.mock.calls[0]![1]!.body as URLSearchParams).get('assertion')!.split('.');
    expect(
      verify('RSA-SHA256', Buffer.from(`${jwt[0]}.${jwt[1]}`), publicKey, Buffer.from(jwt[2]!, 'base64url')),
    ).toBe(true);
    const [url, init] = http.mock.calls[1]!;
    expect(url).toBe('https://fcm.googleapis.com/v1/projects/nacao/messages:send');
    expect(JSON.parse(init!.body as string).message).toMatchObject({
      token: device.token,
      data: { route: msg.route },
      android: { notification: { channel_id: 'avisos' } },
    });
  });

  it('aparelho que sumiu sai da lista; erro do serviço tenta de novo; o token não vai para o log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sender = (status: number, body: unknown) =>
      createFirebaseSender(account, (async (url: string) =>
        String(url).includes('oauth2')
          ? json(200, { access_token: 'abc', expires_in: 3600 })
          : json(status, body)) as typeof fetch);
    expect(await sender(404, { error: { details: [{ errorCode: 'UNREGISTERED' }] } })(device, msg)).toBe(
      'sumiu',
    );
    expect(await sender(503, {})(device, msg)).toBe('falhou');
    expect(JSON.stringify(warn.mock.calls)).not.toContain(device.token);
    warn.mockRestore();
  });
});
