import { auditLog, getStatus, setStatus, type Db } from '@nd/db';

/**
 * Manutenção do jogo (doc 51). Fica em `system_status`, e não nos parâmetros: é um estado de operação,
 * não uma regra, e não pode ir junto quando o dono exporta a configuração.
 */
const KEY = 'game.maintenance';

export interface Maintenance {
  on: boolean;
  /** Recado do admin para os jogadores. Vazio: a tela usa o texto padrão. */
  message: string;
  /** Quando foi ligada ou desligada pela última vez. */
  at: string | null;
}

export async function getMaintenance(db: Db): Promise<Maintenance> {
  const v = (await getStatus(db, KEY))?.value as Partial<Maintenance> | undefined;
  return { on: v?.on === true, message: v?.message ?? '', at: v?.at ?? null };
}

export async function setMaintenance(
  db: Db,
  actorId: string,
  input: { on: boolean; message: string },
  ip?: string,
): Promise<Maintenance> {
  const old = await getMaintenance(db);
  // Trocar só o recado não muda a hora em que a manutenção começou.
  const at = old.on === input.on && old.at ? old.at : new Date().toISOString();
  const next: Maintenance = { on: input.on, message: input.message, at };
  await db.transaction(async (tx) => {
    await setStatus(tx, KEY, next);
    await tx.insert(auditLog).values({
      actorId,
      actorKind: 'user',
      action: 'maintenance.updated',
      entity: 'system',
      entityId: KEY,
      oldData: old,
      newData: next,
      ip,
    });
  });
  return next;
}
