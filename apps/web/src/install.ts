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
  /** O navegador achou o APK instalado, em versão mais antiga que a publicada. */
  relatedOutdated: boolean;
  markedInstalled: boolean;
  snoozed: boolean;
  updateSnoozed: boolean;
  platform: Platform;
  hasApk: boolean;
  hasPwaPrompt: boolean;
}

export type InstallOffer = 'android' | 'ios' | 'desktop' | 'update' | null;

/** Regra pura: decide se pergunta e qual oferta mostrar. */
export function installOffer(s: InstallState): InstallOffer {
  if (s.native) return null;
  if (s.relatedOutdated && s.hasApk) return s.updateSnoozed ? null : 'update';
  if (s.standalone || s.relatedInstalled || s.markedInstalled || s.snoozed) return null;
  if (s.platform === 'ios') return 'ios';
  if (s.platform === 'android') return s.hasApk || s.hasPwaPrompt ? 'android' : null;
  return s.hasPwaPrompt ? 'desktop' : null;
}

const INSTALLED_KEY = 'nd.install.installed';
const SNOOZE_KEY = 'nd.install.snoozeUntil';
/** `versão:até quando`: uma versão mais nova volta a avisar na hora. */
const UPDATE_KEY = 'nd.update.snooze';
export const UPDATE_SNOOZE_MS = 24 * 60 * 60 * 1000;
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

/**
 * Por onde a pessoa abriu o site no iPhone; cada um instala de um jeito (doc 05, seção 5).
 * - `safari` e `chrome`: instalam por Compartilhar;
 * - `meta`: janela do Instagram, Facebook ou Threads, que só sai pelo menu dela;
 * - `outro`: outra janela ou navegador, de onde tentamos abrir o Safari.
 */
export type IosBrowser = 'safari' | 'chrome' | 'meta' | 'outro';
export interface IosWay {
  browser: IosBrowser;
  /** A partir do Safari 26, Compartilhar pode ficar dentro dos três pontinhos. */
  dots: boolean;
  ipad: boolean;
}
export function iosWay(ua = navigator.userAgent): IosWay {
  const ipad = /iPad|Macintosh/i.test(ua);
  const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  const browser: IosBrowser = /Instagram|FBAN|FBAV|IABMV|Barcelona/.test(ua)
    ? 'meta'
    : /CriOS\//.test(ua)
      ? 'chrome'
      : version > 0 && /Safari\//.test(ua) && !/FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser/.test(ua)
        ? 'safari'
        : 'outro';
  return { browser, dots: browser === 'safari' && version >= 26 && !ipad, ipad };
}

/** No iPhone, fora do app: dá para ensinar a instalar. */
export const canInstallIos = () =>
  !Capacitor.isNativePlatform() && detectPlatform() === 'ios' && !isStandalone();

export const openedByIcon = () => detectPlatform() === 'ios' && isStandalone();

/** O endereço que leva ao Safari já abre o passo a passo, uma vez. */
const GUIDE_PARAM = 'instalar';
export const guideUrl = () => `${location.origin}/?${GUIDE_PARAM}=1`;
/** Endereço que o iPhone entende como "abra no Safari". */
export const safariUrl = () => guideUrl().replace(/^https:/, 'x-safari-https:');
let guideAsked = typeof location !== 'undefined' && new URLSearchParams(location.search).has(GUIDE_PARAM);
export function takeGuideAsk(): boolean {
  const asked = guideAsked && canInstallIos();
  guideAsked = false;
  return asked;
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

export function snoozeUpdate(versionCode: number, now = Date.now()) {
  safeSet(UPDATE_KEY, `${versionCode}:${now + UPDATE_SNOOZE_MS}`);
}
export function isUpdateSnoozed(versionCode: number, now = Date.now()): boolean {
  const [v, until] = (safeGet(UPDATE_KEY) ?? '').split(':').map(Number);
  return v === versionCode && (until ?? 0) > now;
}
/** Mesma conta do Gradle: 2.1.4 vira 20104. */
export function versionCodeOf(name: string): number | null {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(name);
  return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : null;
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

interface RelatedApp {
  platform: string;
  version?: string;
}
export async function relatedApps(): Promise<RelatedApp[]> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<RelatedApp[]> };
  try {
    return (await nav.getInstalledRelatedApps?.()) ?? [];
  } catch {
    return [];
  }
}

export interface ApkVersion {
  versionCode: number;
  versionName: string;
  url: string;
  /** A partir do APK 2.1.4. */
  size?: number;
  sha256?: string;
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
  const related = await relatedApps();
  const installed = versionCodeOf(related.find((a) => a.platform === 'play')?.version ?? '');
  return {
    native: Capacitor.isNativePlatform(),
    standalone: isStandalone(),
    relatedInstalled: related.length > 0,
    relatedOutdated: !!apk && installed !== null && installed < apk.versionCode,
    markedInstalled: safeGet(INSTALLED_KEY) === '1',
    snoozed: isSnoozed(),
    updateSnoozed: !!apk && isUpdateSnoozed(apk.versionCode),
    platform: detectPlatform(),
    hasApk: apk !== null,
    hasPwaPrompt: deferred !== null,
  };
}
