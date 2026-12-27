import { useSyncExternalStore } from 'react';

/**
 * Manutenção (doc 51). Dois casos, a mesma tela:
 * - `on`: o admin ligou a manutenção e o servidor responde 503 `MAINTENANCE` a quem não é da administração;
 * - `down`: quem respondeu não foi a nossa API (deploy no meio, ou a página de manutenção do Easypanel).
 * Enquanto durar, pergunta de tempos em tempos e avisa quando o jogo volta.
 */
export interface Upkeep {
  kind: 'on' | 'down';
  message: string;
}
export interface MaintenanceStatus {
  on: boolean;
  message: string;
  at: string | null;
}

const URL = '/api/v1/maintenance';
const POLL_MS = 8000;
/** Uma falha isolada não fecha a tela de ninguém: confirma antes. */
const CONFIRM_MS = 2000;

/** A resposta veio do caminho (nginx, Easypanel), e não da API, que só fala JSON. */
export function fromProxy(status: number, contentType: string | null) {
  if (/json/.test(contentType ?? '')) return false;
  if (status < 400) return /html/.test(contentType ?? '');
  return [404, 502, 503, 504].includes(status);
}

let now: Upkeep | null = null;
let held = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let confirming = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function set(next: Upkeep | null) {
  if (next?.kind === now?.kind && next?.message === now?.message) return;
  now = next;
  clearTimeout(timer);
  if (now) schedule();
  emit();
}

/** Sorteia o intervalo, para os aparelhos não voltarem todos no mesmo segundo. */
function schedule() {
  timer = setTimeout(
    () => void look().finally(() => now && schedule()),
    POLL_MS * (0.8 + Math.random() * 0.4),
  );
}

/** Pergunta ao servidor como está. Sem resposta da API, fica como estava. */
async function look(): Promise<'api' | 'proxy' | 'offline'> {
  try {
    const res = await fetch(URL, { cache: 'no-store' });
    if (fromProxy(res.status, res.headers.get('content-type'))) return 'proxy';
    if (res.ok) noteStatus((await res.json()) as MaintenanceStatus);
    // Respondeu, mesmo recusando: a API está de pé.
    else if (res.status < 500 && now?.kind === 'down') set(null);
    return 'api';
  } catch {
    return 'offline';
  }
}

export function noteStatus(m: Pick<MaintenanceStatus, 'on' | 'message'>) {
  set(m.on ? { kind: 'on', message: m.message } : null);
}

/** Toda resposta passa por aqui. Devolve se ela veio do caminho, e não da API. */
export function noteResponse(res: Response): boolean {
  if (!fromProxy(res.status, res.headers.get('content-type'))) return false;
  if (!now && !confirming) {
    confirming = true;
    setTimeout(
      () =>
        void look()
          .then((r) => r === 'proxy' && !now && set({ kind: 'down', message: '' }))
          .finally(() => (confirming = false)),
      CONFIRM_MS,
    );
  }
  return true;
}

/** Partida ao vivo: roda em outro serviço e pode terminar. A tela de manutenção espera. */
export function holdMaintenance(on: boolean) {
  held = on;
  emit();
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const currentUpkeep = () => now;
export const useMaintenance = () => useSyncExternalStore(subscribe, currentUpkeep);
export const useHeld = () => useSyncExternalStore(subscribe, () => held);
