import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  api,
  logout as apiLogout,
  refreshSession,
  setAccessToken,
  setSessionLostHandler,
  type Me,
  type PublicConfig,
  type Session,
} from './api';

import { dropPush } from './push';

type Status = 'loading' | 'anon' | 'authed';
interface Ctx {
  status: Status;
  me: Me | null;
  config: PublicConfig | null;
  /** Recebe a resposta de login (OTP ou Google) e carrega o usuário. */
  signIn: (s: Session) => Promise<void>;
  reload: () => Promise<Me | null>;
  signOut: () => Promise<void>;
}

const SessionCtx = createContext<Ctx | null>(null);
export const useSession = () => {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('SessionProvider ausente');
  return c;
};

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
    } catch {
      setMe(null);
      setStatus('anon');
      return null;
    }
  }, []);

  useEffect(() => {
    setSessionLostHandler(() => {
      setMe(null);
      setStatus('anon');
    });
    api<PublicConfig>('/config')
      .then(setConfig)
      .catch(() => {});
    void refreshSession().then(async (ok) => {
      if (ok) await reload();
      else setStatus('anon');
    });
  }, [reload]);

  const signIn = useCallback(
    async (s: Session) => {
      setAccessToken(s.accessToken);
      await reload();
    },
    [reload],
  );

  const signOut = useCallback(async () => {
    // O aparelho para de receber avisos desta conta antes de a sessão acabar.
    await dropPush();
    await apiLogout();
    setMe(null);
    setStatus('anon');
  }, []);

  return (
    <SessionCtx.Provider value={{ status, me, config, signIn, reload, signOut }}>
      {children}
    </SessionCtx.Provider>
  );
}
