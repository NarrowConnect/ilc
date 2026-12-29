import { PushNotifications } from '@capacitor/push-notifications';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { api } from './api';
import { detectPlatform, isStandalone } from './install';
import { signal } from './net';
import { resumeStep } from './push-resume';
import { navigate } from './router';

/** Avisos no celular (doc 36): Firebase dentro do APK, Web Push no navegador e no iPhone. */
const PushStatus = registerPlugin<{ ready(): Promise<{ ready: boolean }> }>('PushStatus');
const KEY = 'nd.push.token';
/** A pessoa desligou neste aparelho, ou dispensou o lembrete: aqui os avisos não voltam sozinhos. */
const OFF = 'nd.push.off';

export type PushSupport =
  | 'ok'
  /** APK antigo ou gerado sem o Firebase. */
  | 'atualizar'
  /** iPhone: só funciona pelo ícone na Tela de Início. */
  | 'instalar'
  | 'sem-suporte'
  /** A pessoa negou a permissão; só dá para mudar nos ajustes do aparelho. */
  | 'bloqueado';

const native = () => Capacitor.isNativePlatform();
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, v: string | null) => {
  try {
    if (v) localStorage.setItem(key, v);
    else localStorage.removeItem(key);
  } catch {
    /* sem armazenamento: só não lembra */
  }
};
const stored = () => read(KEY);
/** Ligou, desligou ou parou de funcionar neste aparelho. */
export const pushMoved = signal();
const store = (v: string | null) => {
  write(KEY, v);
  pushMoved.emit();
};
/** Este aparelho está com os avisos ligados? Sem a permissão do aparelho, nada aparece. */
export const pushOn = () => !!stored() && !lost;

async function granted() {
  return native()
    ? (await PushNotifications.checkPermissions()).receive === 'granted'
    : Notification.permission === 'granted';
}

export async function pushSupport(): Promise<PushSupport> {
  if (native()) {
    if (!Capacitor.isPluginAvailable('PushNotifications') || !Capacitor.isPluginAvailable('PushStatus'))
      return 'atualizar';
    if (!(await PushStatus.ready()).ready) return 'atualizar';
    return (await PushNotifications.checkPermissions()).receive === 'denied' ? 'bloqueado' : 'ok';
  }
  if (detectPlatform() === 'ios' && !isStandalone()) return 'instalar';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return 'sem-suporte';
  return Notification.permission === 'denied' ? 'bloqueado' : 'ok';
}

const bytes = (base64url: string) =>
  Uint8Array.from(atob(base64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const limit = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('tempo esgotado')), ms))]);

async function nativeToken(): Promise<string> {
  // O canal precisa existir antes do primeiro aviso; criar de novo não muda o que a pessoa ajustou.
  await PushNotifications.createChannel({
    id: 'avisos',
    name: 'Avisos da nação',
    description: 'Serviços, batalhas, votações e Feed',
    importance: 4,
    visibility: 1,
  });
  let done = () => {};
  const token = new Promise<string>((yes, no) => {
    const on = [
      PushNotifications.addListener('registration', (t) => yes(t.value)),
      PushNotifications.addListener('registrationError', () => no(new Error('registro recusado'))),
    ];
    done = () => on.forEach((h) => void h.then((x) => x.remove()));
  });
  try {
    await PushNotifications.register();
    return await limit(token, 20_000);
  } finally {
    done();
  }
}

async function webSubscription(publicKey: string) {
  const reg = await limit(navigator.serviceWorker.ready, 10_000);
  const key = bytes(publicKey);
  const old = await reg.pushManager.getSubscription();
  const oldKey = old?.options.applicationServerKey;
  if (old && oldKey && new Uint8Array(oldKey).join() === key.join()) return old;
  // Inscrição feita com outra chave não recebe mais nada.
  await old?.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

async function register(publicKey: string | null) {
  if (native()) {
    const token = await nativeToken();
    await api('/me/push/devices', { body: { platform: 'app', token } });
    store(token);
    return;
  }
  if (!publicKey) throw new Error('avisos desligados');
  const sub = (await webSubscription(publicKey)).toJSON();
  await api('/me/push/devices', {
    body: { platform: 'web', token: sub.endpoint, p256dh: sub.keys!.p256dh, auth: sub.keys!.auth },
  });
  store(sub.endpoint!);
}

/** Pede a permissão e liga os avisos neste aparelho. Precisa sair direto de um toque (regra do iPhone). */
export async function enablePush(publicKey: string | null): Promise<'ligado' | 'negado'> {
  const answer = native()
    ? (await PushNotifications.requestPermissions()).receive
    : await Notification.requestPermission();
  if (answer !== 'granted') return 'negado';
  await register(publicKey);
  write(OFF, null);
  setLost(false);
  return 'ligado';
}

/**
 * Desliga só neste aparelho. `leaving`: a pessoa saiu da conta, sem desligar os avisos; ao entrar de novo
 * eles voltam. Nunca trava a saída.
 */
export async function dropPush(leaving = false) {
  const token = stored();
  if (!leaving) write(OFF, '1');
  setLost(false);
  if (!token) return;
  store(null);
  await limit(api('/me/push/devices/remove', { body: { token, keep: leaving } }), 4000).catch(() => {});
  try {
    if (native()) await PushNotifications.unregister();
    else {
      const reg = await navigator.serviceWorker.getRegistration();
      await (await reg?.pushManager.getSubscription())?.unsubscribe();
    }
  } catch {
    /* o servidor já esqueceu o aparelho */
  }
}

/** Os avisos estavam ligados e pararam: o aparelho precisa de um toque para dar a permissão de novo. */
let lost = false;
export const pushLost = () => lost;
function setLost(v: boolean) {
  if (lost === v) return;
  lost = v;
  pushMoved.emit();
}

/** Ao abrir o app: o token pode ter mudado, ou o aparelho pode ter esquecido que os avisos estavam ligados. */
export async function syncPush() {
  try {
    const support = await pushSupport();
    const here = !!stored();
    const off = !!read(OFF);
    // Bloqueado nos ajustes: guarda a escolha, e volta sozinho quando a pessoa liberar.
    if (support !== 'ok' || (!here && off)) return setLost(false);
    const { channels, wanted } = await api<{
      channels: { web: string | null; app: boolean };
      wanted: boolean;
    }>('/me/push');
    if (native() ? !channels.app : !channels.web) return;
    const step = resumeStep({ support, here, off, wanted, granted: await granted() });
    setLost(step === 'lembrar');
    if (step === 'registrar') await register(channels.web);
  } catch {
    /* sem rede: tenta na próxima abertura */
  }
}

const go = (route: unknown) => {
  // Só endereços do próprio app.
  if (typeof route === 'string' && /^\/(?!\/)/.test(route)) navigate(route);
};

/** O toque num aviso abre a tela dele, com o app aberto ou fechado. */
export function listenPushTaps(): () => void {
  if (native()) {
    if (!Capacitor.isPluginAvailable('PushNotifications')) return () => {};
    const h = PushNotifications.addListener('pushNotificationActionPerformed', (a) =>
      go((a.notification.data as { route?: unknown } | undefined)?.route),
    );
    return () => void h.then((x) => x.remove());
  }
  const sw = navigator.serviceWorker;
  if (!sw) return () => {};
  const on = (e: MessageEvent) => {
    if ((e.data as { type?: string } | null)?.type === 'nd-aviso') go((e.data as { route: unknown }).route);
  };
  sw.addEventListener('message', on);
  return () => sw.removeEventListener('message', on);
}
