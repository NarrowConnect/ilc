import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { ImageRejected, toWebp } from './r2.js';
import { createWaha, toChatId } from './waha.js';

describe('waha', () => {
  it('normaliza telefone', () => {
    expect(toChatId('(11) 99999-0000')).toBe('5511999990000@c.us');
    expect(toChatId('+55 11 99999-0000')).toBe('5511999990000@c.us');
    expect(toChatId('011 99999-0000')).toBe('5511999990000@c.us');
    expect(toChatId('0055 11 99999-0000')).toBe('5511999990000@c.us');
    expect(() => toChatId('123')).toThrow();
  });
  it('envia com X-Api-Key e sessão', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 201 }));
    await createWaha({ WAHA_URL: 'https://w.x/', WAHA_API_KEY: 'k', WAHA_SESSION: 'default' }, f).sendText(
      '11999990000',
      'oi',
    );
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://w.x/api/sendText');
    expect((init.headers as Record<string, string>)['X-Api-Key']).toBe('k');
    expect(JSON.parse(init.body as string)).toEqual({
      session: 'default',
      chatId: '5511999990000@c.us',
      text: 'oi',
    });
  });
});

describe('waha: grupo', () => {
  it('só escreve em grupo', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 201 }));
    const w = createWaha({ WAHA_URL: 'https://w.x', WAHA_API_KEY: 'k', WAHA_SESSION: 'default' }, f);
    await w.sendGroup('120363000@g.us', 'oi');
    expect(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).chatId).toBe(
      '120363000@g.us',
    );
    await expect(w.sendGroup('5511999990000@c.us', 'oi')).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('imagem', () => {
  it('converte PNG em WebP e limita tamanho', async () => {
    const png = await sharp({ create: { width: 3000, height: 1000, channels: 3, background: '#000' } })
      .png()
      .toBuffer();
    const out = await toWebp(png);
    expect((await sharp(out.data).metadata()).format).toBe('webp');
    expect(out.width).toBe(1600);
  });
  it('recusa SVG e lixo', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
    );
    await expect(toWebp(svg)).rejects.toBeInstanceOf(ImageRejected);
    await expect(toWebp(Buffer.from('nada'))).rejects.toBeInstanceOf(ImageRejected);
  });
});
