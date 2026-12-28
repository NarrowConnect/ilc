import { openedByIcon } from './install';
import { noteResponse, noteStatus } from './maintenance';
import { loadFailed, movesPlan, noteWrite, planMoved } from './net';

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
/** `offline`: não deu para perguntar ao servidor. A sessão pode continuar valendo. */
export type Refresh = 'ok' | 'lost' | 'offline';
let refreshing: Promise<Refresh> | null = null;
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

/** Só estas respostas dizem que a conta saiu. Servidor ocupado (429) ou fora do ar não tira ninguém. */
export const sessionEnded = (status: number) => status === 401 || status === 403;

/** Troca o refresh token (cookie) por um novo access token. Chamadas simultâneas compartilham a mesma troca. */
export function refreshSession(): Promise<Refresh> {
  refreshing ??= fetch('/api/v1/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin',
    // Aberto pelo ícone do iPhone: usa a sessão que o Safari deixou pronta ao instalar.
    headers: { 'X-ND-Client': openedByIcon() ? 'icone' : 'web' },
  })
    .then(async (r) => {
      // Um 404 ou uma página do caminho não dizem nada sobre a conta.
      if (noteResponse(r)) return 'offline' as const;
      if (!r.ok) return sessionEnded(r.status) ? ('lost' as const) : ('offline' as const);
      const b = await r.json();
      accessToken = b.accessToken;
      return 'ok' as const;
    })
    .catch(() => 'offline' as const)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

interface Opts {
  method?: string;
  body?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
  retry?: boolean;
}

const UPKEEP = 'O jogo está fora do ar por alguns instantes. Tente de novo daqui a pouco.';
const OFFLINE = 'Sem conexão com o servidor. Confira a internet e tente de novo.';

export function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const writes = !!opts.body || !!opts.form || (!!opts.method && opts.method !== 'GET');
  const p = send<T>(path, opts);
  if (writes) {
    noteWrite(p);
    if (movesPlan(path)) p.then(planMoved.emit, () => {});
  } else p.catch(loadFailed.emit);
  return p;
}

async function send<T>(path: string, opts: Opts): Promise<T> {
  const headers: Record<string, string> = { ...opts.headers };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api/v1${path}`, {
    method: opts.method ?? (opts.body !== undefined || opts.form ? 'POST' : 'GET'),
    headers,
    credentials: 'same-origin',
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  }).catch(() => {
    throw new ApiError(0, 'SEM_CONEXAO', OFFLINE);
  });
  if (noteResponse(res)) throw new ApiError(503, 'FORA_DO_AR', UPKEEP);
  if (res.status === 401 && opts.retry !== false && !path.startsWith('/auth/')) {
    const r = await refreshSession();
    if (r === 'ok') return send<T>(path, { ...opts, retry: false });
    if (r === 'offline') throw new ApiError(0, 'SEM_CONEXAO', OFFLINE);
    accessToken = null;
    onSessionLost?.();
  }
  if (res.status === 503) {
    const b = await res
      .clone()
      .json()
      .catch(() => null);
    if (b?.code === 'MAINTENANCE') noteStatus({ on: true, message: b.details?.message ?? '' });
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
    icf: { score: number };
    pmc: number;
    xp: number;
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
