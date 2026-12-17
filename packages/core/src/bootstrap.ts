import type { Db } from '@nd/db';
import { ensureSystemAccounts, issue } from './ledger.js';
import { getNumber } from './settings.js';

/**
 * Prepara o Estado na primeira subida: contas de sistema e o ato de emissão inicial (BCD → Tesouro).
 * Idempotente: a emissão inicial usa uma chave fixa e acontece uma única vez.
 */
export async function bootstrapState(db: Db): Promise<{ genesisCreated: boolean }> {
  await ensureSystemAccounts(db);
  const amount = await getNumber(db, 'bcd.initial_issuance');
  if (amount <= 0) return { genesisCreated: false };
  const r = await issue(db, {
    amountCents: amount,
    justification: 'Emissão inicial da Nação Digital (lastro para aberturas de cidadania e renda garantida)',
    idempotencyKey: 'issuance:genesis',
  });
  return { genesisCreated: r.created };
}
