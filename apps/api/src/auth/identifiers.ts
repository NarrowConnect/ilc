import { z } from 'zod';
import { toChatId } from '../integrations/waha.js';

export type Identifier = { kind: 'email'; value: string } | { kind: 'phone'; value: string };

const email = z.email().max(254);

/** Normaliza o que o usuário digitou: e-mail em minúsculas ou telefone só com dígitos (55DDDNÚMERO). */
export function parseIdentifier(raw: string): Identifier | null {
  const v = raw.trim();
  if (v.includes('@')) {
    const r = email.safeParse(v.toLowerCase());
    return r.success ? { kind: 'email', value: r.data } : null;
  }
  try {
    return { kind: 'phone', value: toChatId(v).replace('@c.us', '') };
  } catch {
    return null;
  }
}

export function maskEmail(e: string): string {
  const [user = '', domain = ''] = e.split('@');
  return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}@${domain}`;
}

export function maskPhone(p: string): string {
  return `+${p.slice(0, 2)} (${p.slice(2, 4)}) •••••-${p.slice(-4)}`;
}
