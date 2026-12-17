import { auditLog, plots, profiles, users, TRAJECTORIES, type Db } from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import { citizenAccountId, openAccount, systemAccountId, transfer } from './ledger.js';
import { getSettings } from './settings.js';
import { ageOn, gameDate } from './time.js';

export type Trajectory = (typeof TRAJECTORIES)[number];

export interface Privacy {
  showProfile: boolean;
  showBalance: boolean;
  showIlc: boolean;
  showIcf: boolean;
  showMerits: boolean;
  /** Mostra o nome do dono a quem toca no terreno dele no Mundo. */
  showNameOnPlot: boolean;
}

/** Perfil, saldo, ILC e ICF são privados por padrão; exibir mérito é opt-in. */
export const DEFAULT_PRIVACY: Privacy = {
  showProfile: false,
  showBalance: false,
  showIlc: false,
  showIcf: false,
  showMerits: false,
  showNameOnPlot: false,
};

export interface OnboardingInput {
  name: string;
  nickname: string;
  bio: string;
  interests: string[];
  trajectory: Trajectory;
  birthDate: string;
}

export interface OnboardingResult {
  citizenNo: string;
  accountId: string;
  openingCents: number;
  plots: string[];
  alreadyDone: boolean;
}

/**
 * Emite a cidadania numa única transação: Carteira Nacional (DG-xxxxxx), conta cidadã,
 * capital inicial vindo do Tesouro e terrenos reservados. Repetir não duplica nada.
 */
export async function completeOnboarding(
  db: Db,
  userId: string,
  input: OnboardingInput,
  opts: { tz: string; now?: Date } = { tz: 'America/Sao_Paulo' },
): Promise<OnboardingResult> {
  const cfg = await getSettings(db, [
    'auth.min_age',
    'citizen.initial_balance',
    'citizen.initial_plots',
    'citizen.id_prefix',
  ]);
  const minAge = cfg['auth.min_age'] as number;
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate) || Number.isNaN(Date.parse(input.birthDate))) {
    throw new DomainError('INVALID_BIRTH_DATE', 'Data de nascimento inválida');
  }
  const age = ageOn(input.birthDate, today);
  if (age < minAge) {
    throw new DomainError('UNDERAGE', `A Nação Digital é para maiores de ${minAge} anos`, 403, { minAge });
  }
  if (age > 120) throw new DomainError('INVALID_BIRTH_DATE', 'Data de nascimento inválida');

  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
    if (!user) throw new DomainError('USER_NOT_FOUND', 'Usuário não encontrado', 404);
    if (user.onboardedAt) {
      const [p] = await tx.select().from(profiles).where(eq(profiles.userId, userId));
      const acc = await citizenAccountId(tx, userId);
      const owned = await tx.select({ cnp: plots.cnp }).from(plots).where(eq(plots.ownerUserId, userId));
      return {
        citizenNo: p!.citizenNo,
        accountId: acc!,
        openingCents: cfg['citizen.initial_balance'] as number,
        plots: owned.map((x) => x.cnp),
        alreadyDone: true,
      };
    }

    const seq = await tx.execute<{ n: string }>(sql`select nextval('citizen_no_seq') as n`);
    const citizenNo = `${cfg['citizen.id_prefix'] as string}${String(seq.rows[0]!.n).padStart(6, '0')}`;

    await tx.insert(profiles).values({
      userId,
      citizenNo,
      name: input.name,
      nickname: input.nickname,
      bio: input.bio,
      interests: input.interests,
      trajectory: input.trajectory,
      privacy: DEFAULT_PRIVACY,
    });

    const accountId = await openAccount(tx, {
      kind: 'citizen',
      name: `Conta cidadã ${citizenNo}`,
      ownerUserId: userId,
    });
    const opening = cfg['citizen.initial_balance'] as number;
    if (opening > 0) {
      await transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: accountId,
        amountCents: opening,
        reason: 'citizen_opening',
        description: 'Capital inicial de cidadania',
        idempotencyKey: `opening:${userId}`,
        refType: 'user',
        refId: userId,
      });
    }

    const plotCount = cfg['citizen.initial_plots'] as number;
    const cnps: string[] = [];
    for (let i = 0; i < plotCount; i++) {
      const p = await tx.execute<{ n: string }>(sql`select nextval('plot_no_seq') as n`);
      const cnp = `CNP-${String(p.rows[0]!.n).padStart(6, '0')}`;
      await tx.insert(plots).values({ cnp, ownerUserId: userId, status: 'reservado' });
      cnps.push(cnp);
    }

    await tx
      .update(users)
      .set({ onboardedAt: sql`now()`, birthDate: input.birthDate })
      .where(eq(users.id, userId));
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'citizenship.issued',
      entity: 'user',
      entityId: userId,
      newData: { citizenNo, accountId, openingCents: opening, plots: cnps, trajectory: input.trajectory },
    });

    return { citizenNo, accountId, openingCents: opening, plots: cnps, alreadyDone: false };
  });
}
