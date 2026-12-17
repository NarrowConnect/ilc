import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from './crypto.js';

describe('criptografia de backup', () => {
  it('ida e volta', () => {
    const data = Buffer.from('conteúdo do dump');
    expect(decrypt(encrypt(data, 'senha-bem-longa-123'), 'senha-bem-longa-123').toString()).toBe(
      'conteúdo do dump',
    );
  });
  it('senha errada falha', () => {
    expect(() =>
      decrypt(encrypt(Buffer.from('x'), 'senha-bem-longa-123'), 'outra-senha-longa-123'),
    ).toThrow();
  });
});
