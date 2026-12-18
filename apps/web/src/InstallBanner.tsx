import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Download, Share, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  fetchApkVersion,
  installOffer,
  markInstalled,
  onPwaPromptChange,
  pwaPrompt,
  readInstallState,
  snoozeInstall,
  type ApkVersion,
  type InstallOffer,
} from './install';
import { Button, Card, Sheet } from './ui';

/** Dentro do APK: avisa quando há versão mais nova em /downloads/version.json. */
export function AppUpdateBanner() {
  const [apk, setApk] = useState<ApkVersion | null>(null);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    fetchApkVersion()
      .then(async (v) => {
        if (!v) return;
        const info = await CapApp.getInfo();
        if (Number(info.build) < v.versionCode) setApk(v);
      })
      .catch(() => {});
  }, []);

  if (!apk) return null;
  return (
    <Card>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="ico">
          <Download size={20} />
        </div>
        <div className="grow">
          <div className="h" style={{ fontSize: 15 }}>
            Nova versão do app ({apk.versionName})
          </div>
          <div className="sm">Baixe e instale por cima: seus dados continuam na conta.</div>
          <a href={apk.url} download style={{ textDecoration: 'none' }}>
            <Button style={{ marginTop: 8 }}>Baixar APK {apk.versionName}</Button>
          </a>
        </div>
      </div>
    </Card>
  );
}

/**
 * Pergunta se a pessoa quer baixar o app (tela de login e tela inicial).
 * Não pergunta se o app já está instalado (APK ou PWA) nem por 7 dias depois de "Agora não".
 */
export function InstallPrompt() {
  const [offer, setOffer] = useState<InstallOffer>(null);
  const [apk, setApk] = useState<ApkVersion | null>(null);
  const [, refresh] = useState(0);

  useEffect(() => {
    let alive = true;
    let apkVersion: ApkVersion | null = null;
    const decide = async () => {
      const state = await readInstallState(apkVersion);
      if (alive) setOffer(installOffer(state));
    };
    const off = onPwaPromptChange(() => {
      refresh((n) => n + 1);
      void decide();
    });
    // Um instante de espera: a tela aparece antes da pergunta.
    const t = setTimeout(() => {
      void fetchApkVersion().then((v) => {
        apkVersion = v;
        if (alive) setApk(v);
        return decide();
      });
    }, 1200);
    return () => {
      alive = false;
      off();
      clearTimeout(t);
    };
  }, []);

  const later = () => {
    snoozeInstall();
    setOffer(null);
  };
  const installPwa = async () => {
    const p = pwaPrompt();
    if (!p) return;
    await p.prompt();
    const choice = await p.userChoice?.catch(() => null);
    if (choice?.outcome === 'accepted') markInstalled();
    else snoozeInstall();
    setOffer(null);
  };
  const prompt = pwaPrompt();

  return (
    <Sheet open={offer !== null} onClose={later}>
      <div className="stack">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="ico">
            <Smartphone size={20} />
          </div>
          <div className="grow">
            <div className="h" style={{ fontSize: 17 }}>
              Quer baixar o aplicativo?
            </div>
            <div className="sm">
              A Nação Digital abre direto da tela inicial, em tela cheia, com o mesmo login.
            </div>
          </div>
        </div>

        {offer === 'android' && apk ? (
          <>
            <a href={apk.url} download onClick={() => snoozeInstall()} style={{ textDecoration: 'none' }}>
              <Button block>
                <Download size={16} /> Baixar APK {apk.versionName}
              </Button>
            </a>
            <div className="sm">
              Se o Android pedir, permita instalar de fontes desconhecidas para o navegador.
            </div>
          </>
        ) : null}

        {(offer === 'android' || offer === 'desktop') && prompt ? (
          <Button block variant={apk && offer === 'android' ? 'secondary' : 'primary'} onClick={installPwa}>
            {apk && offer === 'android' ? 'Instalar pelo navegador' : 'Instalar o app'}
          </Button>
        ) : null}

        {offer === 'ios' ? (
          <div className="sm">
            No Safari, toque em <Share size={14} style={{ verticalAlign: '-2px' }} /> <b>Compartilhar</b> e
            depois em <b>Adicionar à Tela de Início</b>.
          </div>
        ) : null}

        <Button block variant="ghost" onClick={later}>
          {offer === 'ios' ? 'Entendi' : 'Agora não'}
        </Button>
      </div>
    </Sheet>
  );
}
