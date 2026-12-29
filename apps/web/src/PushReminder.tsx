import { BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError } from './api';
import { dropPush, enablePush, pushLost, pushMoved } from './push';
import { Button, useToast } from './ui';

/**
 * Início: a conta usa os avisos e este aparelho perdeu a permissão, como ao instalar de novo (doc 36, seção 7).
 * Só um toque da pessoa traz a permissão de volta.
 */
export function PushReminder() {
  const toast = useToast();
  const [lost, setLost] = useState(pushLost);
  const [busy, setBusy] = useState(false);
  // Pronto antes do toque: no iPhone, a permissão só abre se nada for esperado entre um e outro.
  const [web, setWeb] = useState<string | null>(null);
  useEffect(() => pushMoved.on(() => setLost(pushLost())), []);
  useEffect(() => {
    if (!lost) return;
    api<{ channels: { web: string | null } }>('/me/push')
      .then((r) => setWeb(r.channels.web))
      .catch(() => {});
  }, [lost]);
  if (!lost) return null;
  const turnOn = async () => {
    setBusy(true);
    try {
      const r = await enablePush(web);
      if (r === 'ligado') toast('Avisos ligados neste aparelho', 'ok');
      else toast('O aparelho não deu a permissão. Libere nos ajustes dele.', 'danger');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível ligar os avisos', 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="survey-invite">
      <BellRing size={24} />
      <div className="grow">
        <div className="h">Seus avisos pararam aqui</div>
        <div className="sm">O aparelho pede a permissão de novo.</div>
      </div>
      <Button disabled={busy} onClick={() => void turnOn()}>
        Ligar
      </Button>
      <Button variant="ghost" disabled={busy} onClick={() => void dropPush()}>
        Deixar desligado
      </Button>
    </div>
  );
}
