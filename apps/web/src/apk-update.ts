import { App as CapApp } from '@capacitor/app';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { ApkVersion } from './install';

interface ApkUpdaterPlugin {
  install(o: { url: string; sha256: string }): Promise<void>;
  addListener(e: 'progress', f: (p: { percent: number }) => void): Promise<PluginListenerHandle>;
}
const ApkUpdater = registerPlugin<ApkUpdaterPlugin>('ApkUpdater');

/** Versão do APK em uso (só dentro dele). */
export async function currentBuild(): Promise<number | null> {
  if (!Capacitor.isNativePlatform()) return null;
  return Number((await CapApp.getInfo()).build);
}

/** O atualizador chegou no APK 2.1.4. Nos anteriores, o download sai pelo navegador. */
export const canSelfUpdate = (apk: ApkVersion) =>
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('ApkUpdater') && !!apk.sha256;

export async function selfUpdate(apk: ApkVersion, onProgress: (percent: number) => void) {
  const h = await ApkUpdater.addListener('progress', (p) => onProgress(p.percent));
  try {
    await ApkUpdater.install({ url: apk.url, sha256: apk.sha256! });
  } finally {
    void h.remove();
  }
}

/** APK antigo: a janela do app ignora downloads, então o endereço vai para o Chrome. */
export function openInChrome(apk: ApkVersion) {
  location.href = `googlechrome://navigate?url=${new URL(apk.url, location.origin).href}`;
}
