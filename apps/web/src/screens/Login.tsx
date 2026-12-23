import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { ArrowLeft, Mail, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type Session } from '../api';
import { ApkLink, AppUpdatePrompt, InstallPrompt } from '../InstallBanner';
import { useSession } from '../session';
import { Button, Card, Field } from '../ui';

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
      <Button block variant="secondary" disabled={busy} onClick={() => void go()}>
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
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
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

  return (
    <main className="center-page">
      <AppUpdatePrompt />
      <InstallPrompt />
      <div style={{ textAlign: 'center' }}>
        <img src="/logo.png" alt="" width={96} height={96} style={{ borderRadius: '50%' }} />
        <div className="display" style={{ fontSize: 40, color: 'var(--gold)', marginTop: 8 }}>
          NAÇÃO DIGITAL
        </div>
        <p className="sm">
          Simulação cívica da Democracia Gerenciada. Universo fictício; Democratas são moeda virtual.
        </p>
      </div>

      {step === 'id' ? (
        <Card>
          <form className="stack" onSubmit={request}>
            <Field label="E-mail ou celular" error={error}>
              <input
                className="input"
                autoComplete="username"
                inputMode="email"
                placeholder="voce@email.com ou (11) 99999-0000"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" block disabled={busy || identifier.trim().length < 3}>
              {busy ? 'Enviando…' : 'Receber código'}
            </Button>
            <p className="sm" style={{ margin: 0 }}>
              Primeiro acesso? Use seu e-mail. O celular é opcional e pode ser cadastrado depois: com ele,
              seus códigos chegam pelo WhatsApp.
            </p>
          </form>
          {/* No navegador: botão do Google. No APK: login nativo (o Google bloqueia WebView). */}
          {config?.googleClientId ? (
            <div className="stack" style={{ marginTop: 16 }}>
              <div className="sm" style={{ textAlign: 'center' }}>
                ou
              </div>
              {Capacitor.isNativePlatform() ? (
                <NativeGoogleButton clientId={config.googleClientId} onToken={google} />
              ) : (
                <GoogleButton clientId={config.googleClientId} onToken={google} />
              )}
            </div>
          ) : null}
        </Card>
      ) : (
        <Card>
          <form className="stack" onSubmit={verify}>
            <button
              type="button"
              className="linkbtn row"
              onClick={() => setStep('id')}
              style={{ textDecoration: 'none' }}
            >
              <ArrowLeft size={16} /> Trocar e-mail ou celular
            </button>
            <div className="row">
              <div className={`ico ${sent?.channel === 'whatsapp' ? 'g' : 'b'}`}>
                {sent?.channel === 'whatsapp' ? <MessageCircle size={20} /> : <Mail size={20} />}
              </div>
              <div className="sm">
                Enviamos um código de 6 dígitos{' '}
                {sent?.channel === 'whatsapp' ? 'pelo WhatsApp' : 'por e-mail'} para{' '}
                <b style={{ color: 'var(--text)' }}>{sent?.to}</b>. Vale por 5 minutos.
              </div>
            </div>
            <Field label="Código" error={error}>
              <input
                className="input code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
            </Field>
            <Button type="submit" block disabled={busy || code.length !== 6}>
              {busy ? 'Conferindo…' : 'Entrar'}
            </Button>
            <Button type="button" variant="ghost" block disabled={busy} onClick={() => request()}>
              Reenviar código
            </Button>
          </form>
        </Card>
      )}
      <ApkLink />
      <p className="sm" style={{ textAlign: 'center' }}>
        Para maiores de {config?.minAge ?? 18} anos.
      </p>
    </main>
  );
}
