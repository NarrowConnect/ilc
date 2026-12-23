import { Capacitor } from '@capacitor/core';
import { Bell, BellOff, Moon, Send, Share, SquarePlus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { PushTopic } from '@nd/shared';
import { api, ApiError } from '../api';
import { useApkUpdate } from '../InstallBanner';
import { dropPush, enablePush, pushOn, pushSupport, type PushSupport } from '../push';
import { TopBar } from '../shell';
import { Button, Spinner, Toggle, useToast } from '../ui';

interface Data {
  off: PushTopic[];
  channels: { web: string | null; app: boolean };
  topics: { id: PushTopic; title: string; about: string }[];
  rules: { quietFrom: number; quietTo: number };
}

/** Avisos no celular (doc 36): ligar neste aparelho e escolher os assuntos. */
export function Alerts() {
  const toast = useToast();
  const update = useApkUpdate();
  const [data, setData] = useState<Data | null>(null);
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [on, setOn] = useState(pushOn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<Data>('/me/push')
      .then(setData)
      .catch((e: Error) => setError(e.message));
    pushSupport()
      .then(setSupport)
      .catch(() => setSupport('sem-suporte'));
  }, []);
  useEffect(load, [load]);

  const fail = (e: unknown, text: string) => toast(e instanceof ApiError ? e.message : text, 'danger');

  async function turnOn() {
    setBusy(true);
    try {
      const r = await enablePush(data!.channels.web);
      if (r === 'ligado') {
        setOn(true);
        toast('Avisos ligados neste aparelho', 'ok');
      } else setSupport(await pushSupport());
    } catch (e) {
      fail(e, 'Não foi possível ligar os avisos');
    } finally {
      setBusy(false);
    }
  }
  async function turnOff() {
    setBusy(true);
    await dropPush();
    setOn(false);
    setBusy(false);
  }
  async function toggle(id: PushTopic, want: boolean) {
    const before = data!.off;
    const off = want ? before.filter((x) => x !== id) : [...before, id];
    setData({ ...data!, off });
    try {
      await api('/me/push/topics', { method: 'PUT', body: { off } });
    } catch (e) {
      setData((d) => d && { ...d, off: before });
      fail(e, 'Falha ao salvar');
    }
  }
  async function test() {
    try {
      await api('/me/push/test', { method: 'POST' });
      toast('O teste chega em até 1 minuto', 'ok');
    } catch (e) {
      fail(e, 'Falha no envio');
    }
  }

  const app = Capacitor.isNativePlatform();
  const live = !!data && (app ? data.channels.app : !!data.channels.web);

  return (
    <>
      <TopBar title="Avisos no celular" back />
      <main className="page">
        {error ? <p className="err">{error}</p> : null}
        {!(data && support) && !error ? <Spinner /> : null}
        {data && support ? (
          <>
            {on && support === 'ok' ? (
              <div className="list">
                <div className="it">
                  <Bell size={22} color="var(--gold)" />
                  <span className="grow h">Ligados neste aparelho</span>
                  <Toggle label="Avisos neste aparelho" checked={on} onChange={() => !busy && turnOff()} />
                </div>
              </div>
            ) : support === 'instalar' ? (
              <>
                <h2 className="title">Coloque o app na Tela de Início</h2>
                <p className="sm" style={{ margin: 0 }}>
                  No iPhone, os avisos só funcionam pelo ícone do app, com o iOS 16.4 ou mais novo.
                </p>
                <div className="list">
                  <div className="it">
                    <Share size={22} color="var(--muted)" />
                    <span className="grow">No Safari, toque em Compartilhar.</span>
                  </div>
                  <div className="it">
                    <SquarePlus size={22} color="var(--muted)" />
                    <span className="grow">Escolha Adicionar à Tela de Início.</span>
                  </div>
                  <div className="it">
                    <Bell size={22} color="var(--muted)" />
                    <span className="grow">Abra pelo ícone novo e volte aqui para ligar.</span>
                  </div>
                </div>
              </>
            ) : support === 'bloqueado' ? (
              <>
                <h2 className="title">Os avisos estão bloqueados</h2>
                <p className="sm" style={{ margin: 0 }}>
                  Libere as notificações da Nação Digital nos ajustes do aparelho ou do navegador e volte
                  aqui.
                </p>
              </>
            ) : support === 'atualizar' ? (
              <>
                <h2 className="title">Este app ainda não recebe avisos</h2>
                <p className="sm" style={{ margin: 0 }}>
                  {update
                    ? `Atualize para a versão ${update.versionName} em Mais e volte aqui.`
                    : 'Eles chegam na próxima versão do aplicativo.'}
                </p>
              </>
            ) : support === 'sem-suporte' || !live ? (
              <div className="empty">
                <BellOff size={28} />
                <div>
                  {support === 'sem-suporte'
                    ? 'Este navegador não recebe avisos.'
                    : 'Os avisos ainda não estão disponíveis.'}
                </div>
              </div>
            ) : (
              <>
                <h2 className="title">A nação chama você na hora certa</h2>
                <p className="sm" style={{ margin: 0 }}>
                  Um toque no aviso abre a tela certa. Você escolhe os assuntos.
                </p>
                <Button block disabled={busy} onClick={turnOn}>
                  <Bell size={18} /> {busy ? 'Ligando…' : 'Ligar avisos'}
                </Button>
              </>
            )}

            {live ? (
              <>
                <div className="sec">Assuntos</div>
                <div className="list">
                  {data.topics.map((t) => (
                    <div className="it" key={t.id}>
                      <div className="grow">
                        <div className="h">{t.title}</div>
                        <div className="sm">{t.about}</div>
                      </div>
                      <Toggle
                        label={t.title}
                        checked={!data.off.includes(t.id)}
                        onChange={(v) => void toggle(t.id, v)}
                      />
                    </div>
                  ))}
                </div>
                {data.rules.quietFrom !== data.rules.quietTo ? (
                  <div className="row sm" style={{ gap: 8 }}>
                    <Moon size={18} /> Das {data.rules.quietFrom}h às {data.rules.quietTo}h, os avisos esperam
                    a manhã.
                  </div>
                ) : null}
              </>
            ) : null}
            {on && support === 'ok' ? (
              <Button block variant="secondary" onClick={test}>
                <Send size={18} /> Enviar um teste
              </Button>
            ) : null}
          </>
        ) : null}
      </main>
    </>
  );
}
