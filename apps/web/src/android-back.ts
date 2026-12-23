import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useEffect } from 'react';
import { pressBack } from './router';
import { useToast } from './ui';

const EXIT_MS = 2000;

/** Botão e gesto de voltar do Android. No Início, o segundo toque guarda o app sem encerrar a sessão. */
export function useAndroidBack(root: boolean) {
  const toast = useToast();
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let last = 0;
    const h = CapApp.addListener('backButton', () => {
      if (pressBack(root) !== 'sair') return;
      if (Date.now() - last < EXIT_MS) {
        last = 0;
        void CapApp.minimizeApp();
      } else {
        last = Date.now();
        toast('Toque em voltar de novo para sair');
      }
    });
    return () => void h.then((x) => x.remove());
  }, [root, toast]);
}
