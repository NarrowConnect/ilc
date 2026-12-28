import { z } from 'zod';
import { users, type Db } from '@nd/db';
import { and, inArray, isNotNull } from 'drizzle-orm';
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

/** O celular brasileiro com e sem o nono dígito, do jeito escrito primeiro. Telefone fixo só tem um jeito. */
export function phoneSpellings(value: string): string[] {
  const m = /^55(\d{2})(9?)([6-9]\d{7})$/.exec(value);
  return m ? [value, `55${m[1]}${m[2] ? '' : '9'}${m[3]}`] : [value];
}

/** Conta dona de um celular confirmado. O número igual ao escrito vale antes do que só muda no nono dígito. */
export async function findByPhone(db: Db, value: string) {
  const found = await db
    .select()
    .from(users)
    .where(and(inArray(users.phone, phoneSpellings(value)), isNotNull(users.phoneVerifiedAt)));
  return found.find((u) => u.phone === value) ?? found[0];
}

export function maskEmail(e: string): string {
  const [user = '', domain = ''] = e.split('@');
  return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}@${domain}`;
}

export function maskPhone(p: string): string {
  return `+${p.slice(0, 2)} (${p.slice(2, 4)}) •••••-${p.slice(-4)}`;
}
