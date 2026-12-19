/** Cliente da API: access token só em memória; a sessão é restaurada pelo cookie httpOnly de refresh. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionLost: (() => void) | null = null;

export function setSessionLostHandler(fn: () => void) {
  onSessionLost = fn;
}
export function setAccessToken(t: string | null) {
  accessToken = t;
}

async function parse(res: Response) {
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body?.code ?? 'HTTP_ERROR',
      body?.message ?? `Erro ${res.status}`,
      body?.details,
    );
  }
  return body;
}

/** Troca o refresh token (cookie) por um novo access token. Chamadas simultâneas compartilham a mesma troca. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/v1/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-ND-Client': 'web' },
  })
    .then(async (r) => {
      if (!r.ok) return false;
      const b = await r.json();
      accessToken = b.accessToken;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api<T = unknown>(
  path: string,
  opts: {
    method?: string;
    body?: unknown;
    form?: FormData;
    headers?: Record<string, string>;
    retry?: boolean;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = { ...opts.headers };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api/v1${path}`, {
    method: opts.method ?? (opts.body !== undefined || opts.form ? 'POST' : 'GET'),
    headers,
    credentials: 'same-origin',
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  if (res.status === 401 && opts.retry !== false && !path.startsWith('/auth/')) {
    if (await refreshSession()) return api<T>(path, { ...opts, retry: false });
    accessToken = null;
    onSessionLost?.();
  }
  if (res.status === 403) {
    const b = await res
      .clone()
      .json()
      .catch(() => null);
    if (b?.code === 'ACCOUNT_BLOCKED' || b?.code === 'SESSION_REVOKED') {
      accessToken = null;
      onSessionLost?.();
    }
  }
  return parse(res) as Promise<T>;
}

export async function logout() {
  await fetch('/api/v1/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-ND-Client': 'web' },
  }).catch(() => {});
  accessToken = null;
}

// ─── Tipos das respostas ───
export interface PublicConfig {
  googleClientId: string | null;
  minAge: number;
  initialBalanceCents: number;
  guaranteedDailyCents: number;
  phoneOptional: boolean;
  trajectories: string[];
}
export interface Privacy {
  showProfile: boolean;
  showBalance: boolean;
  showIlc: boolean;
  showIcf: boolean;
  showMerits: boolean;
  showNameOnPlot: boolean;
}
export interface Me {
  user: { id: string; email: string; phone: string | null; roles: string[]; createdAt: string };
  onboarded: boolean;
  avatarHint: string | null;
  profile: null | {
    citizenNo: string;
    name: string;
    nickname: string;
    bio: string;
    interests: string[];
    trajectory: 'cidadao' | 'empresario' | 'servidor';
    nationality: string;
    privacy: Privacy;
    avatarUrl: string | null;
    issuedAt: string;
  };
  indicators: {
    ilc: { score: number; cls?: 'A' | 'B' | 'C' | 'D' | 'E'; label?: string };
    icf: { score: number | null; provisional: boolean };
    pmc: number;
    xp: number | null;
  };
}
export interface Wallet {
  accountId: string;
  balanceCents: number;
  todayIncomeCents: number;
  guaranteedTodayPaid: boolean;
  weekIncomeDays: number;
  weekIncomeCents: number;
  monthInCents: number;
  monthOutCents: number;
  plots: { cnp: string; status: string; x: number | null; y: number | null }[];
  certificates: unknown[];
}
export interface StatementItem {
  id: number;
  direction: 'in' | 'out';
  amountCents: number;
  reason: string;
  description: string;
  counterparty: string;
  createdAt: string;
}
export interface Announcement {
  id: string;
  title: string;
  body: string;
  ministry: string | null;
  publishedAt: string;
}
export interface Session {
  accessToken: string;
  expiresIn: number;
  onboarded: boolean;
}
export interface RewardsToday {
  day: string;
  capCents: number;
  earnedCents: number;
  remainingCents: number;
  complementaryCents: number;
  complementaryPaid: boolean;
  weekActiveDays: number;
  weekGoalDays: number;
}
export interface EconomyReport {
  today: string;
  treasuryBalanceCents: number;
  issuedCents: number;
  population: {
    total: number;
    active: number;
    employed: number;
    unemployed: number;
    history: { day: string; total: number; employed: number }[];
  };
  days: {
    day: string;
    treasuryOutByReason: Record<string, number>;
    treasuryInByReason: Record<string, number>;
    rewardsBySource: Record<string, { requested: number; granted: number; count: number }>;
  }[];
}
