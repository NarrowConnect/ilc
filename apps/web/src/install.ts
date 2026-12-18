import { Capacitor } from '@capacitor/core';

/**
 * Detecção de "app já instalado" (APK ou PWA) e do jeito de instalar.
 *
 * Sinais de instalado, do mais forte ao mais fraco:
 * - rodando dentro do APK (Capacitor);
 * - rodando como PWA (display-mode standalone, ou navigator.standalone no iPhone);
 * - `getInstalledRelatedApps()` (Chrome no Android) acha o APK ou o PWA,
 *   graças ao `related_applications` do manifest e ao `asset_statements` do APK;
 * - o evento `appinstalled` ou uma abertura anterior como app deixaram a marca local.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type Platform = 'android' | 'ios' | 'desktop';

export interface InstallState {
  native: boolean;
  standalone: boolean;
  relatedInstalled: boolean;
  markedInstalled: boolean;
  snoozed: boolean;
  platform: Platform;
  hasApk: boolean;
  hasPwaPrompt: boolean;
}

export type InstallOffer = 'android' | 'ios' | 'desktop' | null;

/** Regra pura: decide se pergunta e qual oferta mostrar. */
export function installOffer(s: InstallState): InstallOffer {
  if (s.native || s.standalone || s.relatedInstalled || s.markedInstalled || s.snoozed) return null;
  if (s.platform === 'ios') return 'ios';
  if (s.platform === 'android') return s.hasApk || s.hasPwaPrompt ? 'android' : null;
  return s.hasPwaPrompt ? 'desktop' : null;
}

const INSTALLED_KEY = 'nd.install.installed';
const SNOOZE_KEY = 'nd.install.snoozeUntil';
/** "Agora não" vale por 7 dias. */
export const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* armazenamento indisponível (aba privada): só não lembra */
  }
}

export function isStandalone(): boolean {
  const mq = (q: string) => window.matchMedia?.(q).matches ?? false;
  return (
    mq('(display-mode: standalone)') ||
    mq('(display-mode: fullscreen)') ||
    mq('(display-mode: minimal-ui)') ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function detectPlatform(ua = navigator.userAgent): Platform {
  if (/Android/i.test(ua)) return 'android';
  // iPadOS se apresenta como Mac; o toque denuncia.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return 'desktop';
}

export function markInstalled() {
  safeSet(INSTALLED_KEY, '1');
}
export function snoozeInstall(now = Date.now()) {
  safeSet(SNOOZE_KEY, String(now + SNOOZE_MS));
}
export function isSnoozed(now = Date.now()): boolean {
  return Number(safeGet(SNOOZE_KEY) ?? 0) > now;
}

// O navegador dispara `beforeinstallprompt` uma vez, cedo: guardamos já no carregamento.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    markInstalled();
    deferred = null;
    listeners.forEach((f) => f());
  });
  // Abriu como app (PWA ou APK): lembra, para não perguntar no navegador do mesmo aparelho.
  if (Capacitor.isNativePlatform() || isStandalone()) markInstalled();
}

export function pwaPrompt(): BeforeInstallPromptEvent | null {
  return deferred;
}
export function onPwaPromptChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export async function relatedAppInstalled(): Promise<boolean> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
  if (!nav.getInstalledRelatedApps) return false;
  try {
    return (await nav.getInstalledRelatedApps()).length > 0;
  } catch {
    return false;
  }
}

export interface ApkVersion {
  versionCode: number;
  versionName: string;
  url: string;
}
export async function fetchApkVersion(): Promise<ApkVersion | null> {
  try {
    const r = await fetch('/downloads/version.json', { cache: 'no-store' });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return null;
    return (await r.json()) as ApkVersion;
  } catch {
    return null;
  }
}

export async function readInstallState(apk: ApkVersion | null): Promise<InstallState> {
  return {
    native: Capacitor.isNativePlatform(),
    standalone: isStandalone(),
    relatedInstalled: await relatedAppInstalled(),
    markedInstalled: safeGet(INSTALLED_KEY) === '1',
    snoozed: isSnoozed(),
    platform: detectPlatform(),
    hasApk: apk !== null,
    hasPwaPrompt: deferred !== null,
  };
}
