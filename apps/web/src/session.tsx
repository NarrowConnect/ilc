import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  api,
  ApiError,
  logout as apiLogout,
  refreshSession,
  sessionEnded,
  setAccessToken,
  setSessionLostHandler,
  type Me,
  type PublicConfig,
  type Session,
} from './api';

import { noteStatus, type MaintenanceStatus } from './maintenance';
import { dropPush } from './push';
import { resetToday } from './today';

/** `offline`: há conta neste aparelho, mas o servidor não respondeu. Não é o mesmo que ter saído. */
type Status = 'loading' | 'anon' | 'authed' | 'offline';
interface Ctx {
  status: Status;
  me: Me | null;
  config: PublicConfig | null;
  /** Recebe a resposta de login (OTP ou Google) e carrega o usuário. */
  signIn: (s: Session) => Promise<void>;
  reload: () => Promise<Me | null>;
  signOut: () => Promise<void>;
  /** Tenta abrir a sessão de novo, depois de ficar sem conexão. */
  start: () => Promise<void>;
}

const SessionCtx = createContext<Ctx | null>(null);
export const useSession = () => {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('SessionProvider ausente');
  return c;
};

/** Foto de uma pessoa. A própria usa o endereço da sessão, que muda a cada troca: nunca mostra a anterior. */
export function useAvatarSrc(p: { userId: string; hasAvatar: boolean }) {
  const me = useContext(SessionCtx)?.me;
  if (me?.user.id === p.userId) return me.profile?.avatarUrl ?? null;
  return p.hasAvatar ? `/api/v1/media/avatar/${p.userId}` : null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [config, setConfig] = useState<PublicConfig | null>(null);

  const reload = useCallback(async () => {
    try {
      const m = await api<Me>('/me');
      setMe(m);
      setStatus('authed');
      return m;
    } catch (e) {
      if (e instanceof ApiError && !sessionEnded(e.status)) {
        setStatus((s) => (s === 'authed' ? s : 'offline'));
        return null;
      }
      setMe(null);
      setStatus('anon');
      return null;
    }
  }, []);

  const start = useCallback(async () => {
    setStatus('loading');
    const r = await refreshSession();
    if (r === 'ok') await reload();
    else setStatus(r === 'offline' ? 'offline' : 'anon');
  }, [reload]);

  useEffect(() => {
    setSessionLostHandler(() => {
      resetToday();
      setMe(null);
      setStatus('anon');
    });
    // Quem ainda não entrou só descobre a manutenção perguntando.
    api<MaintenanceStatus>('/maintenance').then(noteStatus, () => {});
    api<PublicConfig>('/config')
      .then(setConfig)
      .catch(() => {});
    void start();
  }, [start]);

  const signIn = useCallback(
    async (s: Session) => {
      setAccessToken(s.accessToken);
      await reload();
    },
    [reload],
  );

  const signOut = useCallback(async () => {
    // O aparelho para de receber avisos desta conta antes de a sessão acabar.
    await dropPush(true);
    await apiLogout();
    resetToday();
    setMe(null);
    setStatus('anon');
  }, []);

  return (
    <SessionCtx.Provider value={{ status, me, config, signIn, reload, signOut, start }}>
      {children}
    </SessionCtx.Provider>
  );
}
