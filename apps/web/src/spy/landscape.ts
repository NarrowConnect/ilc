import { Capacitor, registerPlugin } from '@capacitor/core';

const Landscape = registerPlugin<{ set(o: { on: boolean }): Promise<void> }>('Landscape');

/** Deita a tela do app durante a partida. APK antigo não tem o recurso: o desenho girado continua valendo. */
export function lockLandscape(on: boolean) {
  if (Capacitor.isPluginAvailable('Landscape')) void Landscape.set({ on }).catch(() => {});
}
