import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Copy, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IosInstallSheet } from './IosInstall';
import { canSelfUpdate, currentBuild, openInChrome, selfUpdate } from './apk-update';
import {
  detectPlatform,
  fetchApkVersion,
  installOffer,
  isStandalone,
  isUpdateSnoozed,
  markInstalled,
  onPwaPromptChange,
  pwaPrompt,
  readInstallState,
  snoozeInstall,
  snoozeUpdate,
  takeGuideAsk,
  type ApkVersion,
  type InstallOffer,
} from './install';
import { Button, ProgressBar, Sheet, useToast } from './ui';

const mb = (apk: ApkVersion) => (apk.size ? ` (${(apk.size / 1048576).toFixed(0)} MB)` : '');

/** Dentro do APK: a versão nova publicada, ou null se está em dia. Confere ao abrir e ao voltar para o app. */
export function useApkUpdate(): ApkVersion | null {
  const [apk, setApk] = useState<ApkVersion | null>(null);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let alive = true;
    const check = () =>
      Promise.all([fetchApkVersion(), currentBuild()])
        .then(([v, build]) => alive && setApk(v && build && build < v.versionCode ? v : null))
        .catch(() => {});
    void check();
    const h = CapApp.addListener('resume', () => void check());
    return () => {
      alive = false;
      void h.then((x) => x.remove());
    };
  }, []);
  return apk;
}

/** Baixa e instala sem sair do app; no APK antigo, sem o atualizador, abre o Chrome. */
export function UpdateSheet({
  apk,
  open,
  onClose,
}: {
  apk: ApkVersion | null;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!apk) return null;
  const self = canSelfUpdate(apk);
  const run = async () => {
    setError(null);
    if (!self) return openInChrome(apk);
    setPct(0);
    try {
      await selfUpdate(apk, setPct);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar.');
    } finally {
      setPct(null);
    }
  };
  const copy = () =>
    navigator.clipboard
      .writeText(new URL(apk.url, location.origin).href)
      .then(() => toast('Endereço copiado'))
      .catch(() => toast('Não foi possível copiar', 'danger'));
  return (
    <Sheet open={open} onClose={onClose} title="Nova versão do aplicativo">
      <div className="stack">
        <div className="sm">
          Versão {apk.versionName}
          {mb(apk)}. Instala por cima: sua conta continua igual.
        </div>
        {pct !== null ? (
          <ProgressBar value={pct} label="Baixando" right={`${pct}%`} />
        ) : (
          <Button block onClick={run}>
            <Download size={16} /> {self ? 'Atualizar agora' : 'Baixar pelo Chrome'}
          </Button>
        )}
        {error ? (
          <div className="sm" role="alert" style={{ color: 'var(--danger)' }}>
            {error}
          </div>
        ) : null}
        {self ? (
          <div className="sm">Na primeira vez, o Android pede para permitir a instalação por este app.</div>
        ) : (
          <Button block variant="secondary" onClick={copy}>
            <Copy size={16} /> Copiar endereço do APK
          </Button>
        )}
        <Button block variant="ghost" disabled={pct !== null} onClick={onClose}>
          Depois
        </Button>
      </div>
    </Sheet>
  );
}

/** Aviso ao abrir o app desatualizado. "Depois" vale por um dia; a opção continua no menu Mais. */
export function AppUpdatePrompt() {
  const apk = useApkUpdate();
  const [closed, setClosed] = useState(false);
  return (
    <UpdateSheet
      apk={apk}
      open={!!apk && !closed && !isUpdateSnoozed(apk.versionCode)}
      onClose={() => {
        if (apk) snoozeUpdate(apk.versionCode);
        setClosed(true);
      }}
    />
  );
}

/** No site: a versão para baixar, em qualquer aparelho que não seja iPhone nem o próprio APK. */
export function useApkDownload(): ApkVersion | null {
  const [apk, setApk] = useState<ApkVersion | null>(null);
  useEffect(() => {
    if (Capacitor.isNativePlatform() || detectPlatform() === 'ios') return;
    let alive = true;
    void fetchApkVersion().then((v) => alive && setApk(v));
    return () => {
      alive = false;
    };
  }, []);
  return apk;
}

/** Link fixo da tela de login. */
export function ApkLink() {
  const apk = useApkDownload();
  if (!apk || isStandalone()) return null;
  return (
    <a className="btn btn-secondary btn-block" href={apk.url} download>
      <Download size={16} /> Baixar o app para Android{mb(apk)}
    </a>
  );
}

/**
 * Pergunta se a pessoa quer baixar o app (tela de login e tela inicial).
 * Não pergunta se o app já está instalado (APK ou PWA) nem por 7 dias depois de "Agora não".
 * Quem abre o site com um APK antigo instalado recebe a oferta de atualizar.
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
    // Veio de outro aplicativo para instalar: o passo a passo abre na hora.
    if (takeGuideAsk()) {
      setOffer('ios');
      return;
    }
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
    if (offer === 'update' && apk) snoozeUpdate(apk.versionCode);
    else snoozeInstall();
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
  const update = offer === 'update';

  if (offer === 'ios')
    return (
      <IosInstallSheet
        open
        onClose={later}
        onDone={() => {
          markInstalled();
          setOffer(null);
        }}
      />
    );
  return (
    <Sheet
      open={offer !== null}
      onClose={later}
      title={update ? 'Seu aplicativo tem uma versão nova' : 'Quer baixar o aplicativo?'}
    >
      <div className="stack">
        <div className="sm">
          {update
            ? 'Baixe e instale por cima: sua conta continua igual.'
            : 'A Nação Digital abre direto da tela inicial, em tela cheia, com o mesmo login.'}
        </div>

        {(offer === 'android' || update) && apk ? (
          <>
            {/* O fechamento espera o clique terminar, senão o link some antes do download. */}
            <a
              className="btn btn-primary btn-block"
              href={apk.url}
              download
              onClick={() => setTimeout(later)}
            >
              <Download size={16} /> Baixar APK {apk.versionName}
              {mb(apk)}
            </a>
            <div className="sm">
              Depois de baixar, toque no arquivo. Se o Android pedir, permita a instalação pelo navegador.
            </div>
          </>
        ) : null}

        {(offer === 'android' || offer === 'desktop') && prompt ? (
          <Button block variant={apk && offer === 'android' ? 'secondary' : 'primary'} onClick={installPwa}>
            {apk && offer === 'android' ? 'Instalar pelo navegador' : 'Instalar o app'}
          </Button>
        ) : null}

        <Button block variant="ghost" onClick={later}>
          Agora não
        </Button>
      </div>
    </Sheet>
  );
}
