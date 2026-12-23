import { describe, expect, it } from 'vitest';
import { parseServiceAccount } from './env.js';
import { isPushEndpoint, isQuietHour } from './push.js';

describe('avisos no celular', () => {
  it('só aceita os serviços de aviso dos navegadores', () => {
    for (const ok of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://web.push.apple.com/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-by3p.notify.windows.com/w/?token=abc',
    ])
      expect(isPushEndpoint(ok), ok).toBe(true);
    for (const bad of [
      'http://fcm.googleapis.com/x',
      'https://localhost/x',
      'https://169.254.169.254/latest',
      'https://fcm.googleapis.com.exemplo.com/x',
      'https://fcm.googleapis.com:8443/x',
      'https://a@fcm.googleapis.com/x',
      'https://exemplo-push.apple.com.br/x',
      'x',
    ])
      expect(isPushEndpoint(bad), bad).toBe(false);
  });

  it('silêncio que atravessa a meia-noite', () => {
    const r = { quietFrom: 22, quietTo: 8 };
    expect([21, 22, 23, 0, 7, 8].map((h) => isQuietHour(r, h))).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(isQuietHour({ quietFrom: 8, quietTo: 8 }, 8)).toBe(false);
  });

  it('conta de serviço em JSON ou base64; erro não mostra o conteúdo', () => {
    const json = JSON.stringify({ project_id: 'p', client_email: 'a@b.c', private_key: 'x\\ny' });
    expect(parseServiceAccount(json)?.project_id).toBe('p');
    expect(parseServiceAccount(Buffer.from(json).toString('base64'))?.private_key).toBe('x\ny');
    expect(parseServiceAccount('nada')).toBeNull();
  });
});
