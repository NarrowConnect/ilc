import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Download, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card } from './ui';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}
interface ApkVersion {
  versionCode: number;
  versionName: string;
  url: string;
}

const DISMISS_KEY = 'nd.install.dismissed';

/**
 * Aviso de instalação/atualização:
 * - no APK: avisa quando há versão mais nova em /downloads/version.json;
 * - no Android pelo navegador: oferece o APK (ou o PWA);
 * - no iPhone: explica como adicionar à Tela de Início.
 */
export function InstallBanner() {
  const [kind, setKind] = useState<'update' | 'apk' | 'pwa' | 'ios' | null>(null);
  const [apk, setApk] = useState<ApkVersion | null>(null);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches;
    const ua = navigator.userAgent;
    const dismissed = localStorage.getItem(DISMISS_KEY) === '1';
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
      if (!dismissed && !Capacitor.isNativePlatform()) setKind((k) => k ?? 'pwa');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);

    fetch('/downloads/version.json', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<ApkVersion>) : null))
      .then(async (v) => {
        if (!v) return;
        setApk(v);
        if (Capacitor.isNativePlatform()) {
          const info = await CapApp.getInfo();
          if (Number(info.build) < v.versionCode) setKind('update');
        } else if (/Android/i.test(ua) && !standalone && !dismissed) {
          setKind('apk');
        }
      })
      .catch(() => {});

    if (/iPhone|iPad/i.test(ua) && !standalone && !dismissed) setKind((k) => k ?? 'ios');
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!kind) return null;
  const close = () => {
    if (kind !== 'update') localStorage.setItem(DISMISS_KEY, '1');
    setKind(null);
  };

  return (
    <Card>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="ico">
          {kind === 'update' || kind === 'apk' ? <Download size={20} /> : <Smartphone size={20} />}
        </div>
        <div className="grow">
          <div className="h" style={{ fontSize: 15 }}>
            {kind === 'update' ? `Nova versão do app (${apk?.versionName})` : 'Instale a Nação Digital'}
          </div>
          <div className="sm">
            {kind === 'update' && 'Baixe e instale por cima: seus dados continuam na conta.'}
            {kind === 'apk' &&
              'App para Android, com o mesmo login. Se o Android pedir, permita instalar de fontes desconhecidas.'}
            {kind === 'pwa' && 'Adicione à tela inicial para abrir como app.'}
            {kind === 'ios' && 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".'}
          </div>
          {kind === 'update' || kind === 'apk' ? (
            <a href={apk?.url} download style={{ textDecoration: 'none' }}>
              <Button style={{ marginTop: 8 }}>Baixar APK {apk?.versionName}</Button>
            </a>
          ) : null}
          {kind === 'pwa' && prompt ? (
            <Button style={{ marginTop: 8 }} onClick={() => prompt.prompt().then(() => setKind(null))}>
              Instalar
            </Button>
          ) : null}
        </div>
        <button
          className="iconbtn"
          aria-label="Fechar aviso"
          onClick={close}
          style={{ width: 32, height: 32 }}
        >
          <X size={16} />
        </button>
      </div>
    </Card>
  );
}
