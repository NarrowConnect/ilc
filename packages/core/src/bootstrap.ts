import { ledgerEntries, type Db } from '@nd/db';
import { releaseRulesSchema, splitSchema } from '@nd/shared';
import { eq, sql } from 'drizzle-orm';
import {
  balanceOf,
  ensureSystemAccounts,
  issue,
  systemAccountId,
  transfer,
  type SystemAccount,
  type Tx,
} from './ledger.js';
import { getNumber, getSettings } from './settings.js';
import { gameDate } from './time.js';

const happened = async (db: Db | Tx, key: string) =>
  (await db.select({ id: ledgerEntries.id }).from(ledgerEntries).where(eq(ledgerEntries.idempotencyKey, key)))
    .length > 0;

/**
 * Prepara o Estado na primeira subida: contas de sistema, o ato de emissão inicial (BCD → Tesouro) e
 * a distribuição dela entre a Reserva do BCD e o fundo do Mercado Nacional (doc 40, etapa 2).
 * Idempotente: cada passo usa uma chave fixa e acontece uma única vez.
 */
export async function bootstrapState(db: Db): Promise<{ genesisCreated: boolean }> {
  await ensureSystemAccounts(db);
  const amount = await getNumber(db, 'bcd.initial_issuance');
  if (amount <= 0) return { genesisCreated: false };
  // Com o jogo no ar, mudar o parâmetro não refaz a emissão nem pode impedir a API de subir.
  const done = await happened(db, 'issuance:genesis');
  if (!done)
    await issue(db, {
      amountCents: amount,
      justification:
        'Emissão inicial da Nação Digital (lastro para aberturas de cidadania e renda garantida)',
      idempotencyKey: 'issuance:genesis',
    });
  await splitIssuance(db, amount);
  return { genesisCreated: !done };
}

const move = async (
  db: Db,
  from: SystemAccount,
  to: SystemAccount,
  key: string,
  description: string,
  /** Quanto mover, sabendo o saldo de quem paga. */
  amount: (balance: number) => number,
): Promise<number> =>
  db.transaction(async (tx) => {
    // O valor depende do saldo de agora: repetir daria outro valor para a mesma chave.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
    if (await happened(tx, key)) return 0;
    const source = await systemAccountId(tx, from);
    const cents = Math.floor(amount(await balanceOf(tx, source)));
    if (cents <= 0) return 0;
    const t = await transfer(tx, {
      from: source,
      to: await systemAccountId(tx, to),
      amountCents: cents,
      reason: 'bcd_allocation',
      description,
      idempotencyKey: key,
    });
    return t.created ? cents : 0;
  });

/**
 * O Tesouro fica com a parte dele; o resto vai para o fundo do Mercado e para a Reserva. Num jogo que
 * já estava no ar, parte da emissão já circulou: distribui-se só o que ainda está no Tesouro acima da
 * parte que é dele.
 */
async function splitIssuance(db: Db, issued: number) {
  const split = splitSchema.parse(
    (await getSettings(db, ['bcd.initial_split_bps']))['bcd.initial_split_bps'],
  );
  const keep = (issued * split.tesouro) / 10_000;
  const share = (bps: number) => (balance: number) =>
    Math.max(0, Math.min((issued * bps) / 10_000, balance - keep));
  await move(
    db,
    'treasury',
    'npc_fund',
    'bcd:split:npc',
    'Distribuição da emissão inicial: fundo do Mercado Nacional',
    share(split.npc),
  );
  await move(
    db,
    'treasury',
    'bcd_reserve',
    'bcd:split:reserva',
    'Distribuição da emissão inicial: Reserva do BCD',
    share(split.reserva),
  );
}

/**
 * Libera uma parcela da Reserva quando o Tesouro ou o fundo do Mercado cai abaixo do piso. É dinheiro
 * que já existe, não emissão. No máximo uma parcela por conta e por dia. Devolve quantas liberou.
 */
export async function releaseFromReserve(db: Db, opts: { tz: string; now?: Date }): Promise<number> {
  const rules = releaseRulesSchema.parse((await getSettings(db, ['bcd.release_rules']))['bcd.release_rules']);
  const day = gameDate(opts.now ?? new Date(), opts.tz);
  const plan = [
    ['treasury', 'Tesouro Nacional', rules.treasuryFloorCents, rules.treasuryReleaseCents],
    ['npc_fund', 'fundo do Mercado Nacional', rules.npcFloorCents, rules.npcReleaseCents],
  ] as const;
  let released = 0;
  for (const [account, name, floor, amount] of plan) {
    if ((await balanceOf(db, await systemAccountId(db, account))) >= floor) continue;
    const cents = await move(
      db,
      'bcd_reserve',
      account,
      `bcd:release:${account}:${day}`,
      `Liberação da Reserva do BCD: ${name}`,
      (balance) => Math.min(amount, balance),
    );
    if (cents > 0) released++;
  }
  return released;
}
