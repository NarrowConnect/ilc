import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type Session } from '../api';
import { IosInstallLink } from '../IosInstall';
import { ApkLink, AppUpdatePrompt, InstallPrompt } from '../InstallBanner';
import { useSession } from '../session';
import { wakeSound, useAmbient } from '../sound';
import { TopBar } from '../shell';
import { Button, Field } from '../ui';
import { HymnButton } from '../ui/HymnButton';
import { Art } from '../ui/Art';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(o: {
            client_id: string;
            callback: (r: { credential: string }) => void;
            ux_mode?: string;
          }): void;
          renderButton(el: HTMLElement, o: Record<string, unknown>): void;
        };
      };
    };
  }
}

/** Login nativo no APK (Credential Manager): o Google bloqueia o login web dentro de WebView. */
function NativeGoogleButton({ clientId, onToken }: { clientId: string; onToken: (t: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      await SocialLogin.initialize({ google: { webClientId: clientId } });
      const r = await SocialLogin.login({ provider: 'google', options: {} });
      const token = r.result.responseType === 'online' ? r.result.idToken : null;
      if (!token) throw new Error('sem token');
      onToken(token);
    } catch {
      setErr('Não foi possível entrar com o Google. Use o código por e-mail.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button block className="btn-light" disabled={busy} onClick={() => void go()}>
        {busy ? 'Abrindo o Google…' : 'Continuar com Google'}
      </Button>
      {err ? <div className="sm">{err}</div> : null}
    </>
  );
}

function GoogleButton({ clientId, onToken }: { clientId: string; onToken: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const render = () => {
      if (!window.google || !ref.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => onToken(r.credential) });
      window.google.accounts.id.renderButton(ref.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        locale: 'pt-BR',
        width: 320,
      });
    };
    if (window.google) return render();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
  }, [clientId, onToken]);
  return <div ref={ref} style={{ display: 'flex', justifyContent: 'center', minHeight: 44 }} />;
}

export function Login() {
  const { config, signIn } = useSession();
  // Onde o aparelho deixa, o hino começa sozinho; no navegador, no primeiro toque.
  useAmbient('hino');
  useEffect(wakeSound, []);
  const [typing, setTyping] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [step, setStep] = useState<'id' | 'code'>('id');
  const [sent, setSent] = useState<{ channel: 'email' | 'whatsapp'; to: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function request(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ channel: 'email' | 'whatsapp'; to: string }>('/auth/otp/request', {
        body: { identifier },
      });
      setSent(r);
      setStep('code');
      setCode('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Falha de conexão');
    } finally {
      setBusy(false);
    }
  }

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const s = await api<Session>('/auth/otp/verify', { body: { identifier, code } });
      await signIn(s);
    } catch (err) {
      if (err instanceof ApiError) {
        const left = (err.details as { attemptsLeft?: number } | undefined)?.attemptsLeft;
        setError(left !== undefined ? `${err.message}. Restam ${left} tentativa(s).` : err.message);
      } else setError('Falha de conexão');
    } finally {
      setBusy(false);
    }
  }

  async function google(idToken: string) {
    setError(null);
    try {
      await signIn(await api<Session>('/auth/google', { body: { idToken } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Falha de conexão');
    }
  }

  const notices = (
    <>
      <AppUpdatePrompt />
      <InstallPrompt />
    </>
  );
  if (step === 'code')
    return (
      <>
        <TopBar title="Código de acesso" back={() => setStep('id')} right={<HymnButton />} />
        <main className="page">
          <form className="stack" style={{ gap: 20 }} onSubmit={verify}>
            <h2 className="title">Digite os 6 números</h2>
            <p className="muted" style={{ margin: 0 }}>
              {sent?.channel === 'whatsapp' ? 'Código pelo WhatsApp' : 'Enviamos por e-mail'} para{' '}
              <b style={{ color: 'var(--text)' }}>{sent?.to}</b>. Vale por 5 minutos.
            </p>
            {sent?.channel === 'whatsapp' && !identifier.includes('@') ? (
              <p className="sm" style={{ margin: 0 }}>
                O código só chega se este celular estiver confirmado no seu Perfil. Se não chegar, volte e
                entre com o e-mail.
              </p>
            ) : null}
            <div>
              <input
                className="input code"
                aria-label="Código de 6 números"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
              {error ? (
                <p className="err" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
            <Button type="submit" block disabled={busy || code.length !== 6}>
              {busy ? 'Conferindo…' : 'Entrar'}
            </Button>
            <div className="between">
              <span className="muted">Não chegou?</span>
              <button type="button" className="linkbtn" disabled={busy} onClick={() => request()}>
                Reenviar código
              </button>
            </div>
          </form>
        </main>
      </>
    );

  return (
    <main className="welcome under-bar">
      <Art id="cidade" className="welcome-art" />
      <div className="welcome-hymn">
        <HymnButton />
      </div>
      <div className="welcome-box">
        {notices}
        <div className="row" style={{ gap: 14 }}>
          <img src="/logo.png" alt="Nação Digital" width={52} height={52} style={{ borderRadius: '50%' }} />
          <h1 className="title">Sua vida na nação começa aqui</h1>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Tenha um lote, abra uma empresa, vote e sirva. Tudo num país que só existe aqui.
        </p>
        {/* No navegador: botão do Google. No APK: login nativo (o Google bloqueia WebView). */}
        {config?.googleClientId ? (
          Capacitor.isNativePlatform() ? (
            <NativeGoogleButton clientId={config.googleClientId} onToken={google} />
          ) : (
            <GoogleButton clientId={config.googleClientId} onToken={google} />
          )
        ) : null}
        {typing || !config?.googleClientId ? (
          <form className="stack" onSubmit={request}>
            <Field label="E-mail ou celular" error={error}>
              <input
                className="input"
                autoComplete="username"
                inputMode="email"
                placeholder="voce@email.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoFocus={typing}
                required
              />
            </Field>
            <p className="sm" style={{ margin: 0 }}>
              No primeiro acesso, use o e-mail. O celular vale depois de cadastrado no Perfil.
            </p>
            <Button type="submit" block disabled={busy || identifier.trim().length < 3}>
              {busy ? 'Enviando…' : 'Receber código'}
            </Button>
          </form>
        ) : (
          <>
            <Button block variant="secondary" onClick={() => setTyping(true)}>
              Usar e-mail ou WhatsApp
            </Button>
            {error ? (
              <p className="err" role="alert">
                {error}
              </p>
            ) : null}
          </>
        )}
        <ApkLink />
        <IosInstallLink />
        <p className="sm" style={{ margin: 0, textAlign: 'center' }}>
          Só para maiores de {config?.minAge ?? 18} anos. Os Democratas (Đ) são moeda virtual e não valem
          dinheiro.
        </p>
      </div>
    </main>
  );
}
