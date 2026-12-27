import { DoorOpen, Wrench } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { when } from '../format';
import { noteStatus, type MaintenanceStatus } from '../maintenance';
import { TopBar } from '../shell';
import { Button, Card, Field, Spinner, useToast } from '../ui';
import { ConfirmButton } from '../ui/Hint';

/** Liga e desliga a manutenção do jogo (admin). Doc 51. */
export function MaintenanceAdmin() {
  const toast = useToast();
  const [now, setNow] = useState<MaintenanceStatus | null>(null);
  const [message, setMessage] = useState('');
  const take = useCallback((m: MaintenanceStatus) => {
    setNow(m);
    setMessage(m.message);
    noteStatus(m);
  }, []);
  useEffect(() => {
    api<MaintenanceStatus>('/maintenance')
      .then(take)
      .catch(() => {});
  }, [take]);

  const save = async (on: boolean, text: string, done: string) => {
    try {
      take(
        await api<MaintenanceStatus>('/admin/maintenance', { method: 'PUT', body: { on, message: text } }),
      );
      toast(done, 'ok');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger');
      return false;
    }
  };

  return (
    <>
      <TopBar title="Manutenção" back />
      <main className="page">
        {!now ? (
          <Spinner />
        ) : (
          <>
            <Card title={now.on ? 'O jogo está fechado' : 'O jogo está aberto'}>
              <p className="sm" style={{ margin: 0 }}>
                {now.on
                  ? `Desde: ${now.at ? when(now.at) : 'agora'}. Só a administração entra; os jogadores veem a tela de manutenção.`
                  : 'Feche antes de publicar uma versão. Você continua entrando para conferir.'}
              </p>
            </Card>
            <Field label="Recado para os jogadores (opcional)">
              <input
                className="input"
                maxLength={140}
                placeholder="Ex.: Voltamos às 15h"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </Field>
            {now.on ? (
              <>
                <Button block onClick={() => save(false, '', 'Jogo aberto de novo')}>
                  <DoorOpen size={18} /> Reabrir o jogo
                </Button>
                <Button
                  block
                  variant="secondary"
                  disabled={message.trim() === now.message}
                  onClick={() => save(true, message.trim(), 'Recado atualizado')}
                >
                  Atualizar o recado
                </Button>
              </>
            ) : (
              <ConfirmButton
                info={{
                  icon: <Wrench />,
                  title: 'Fechar o jogo?',
                  text: 'Os jogadores saem para a tela de manutenção na próxima ação, e partidas de mini jogos abertas podem se perder. Ele só reabre quando você tocar em Reabrir.',
                  action: {
                    label: 'Fechar',
                    danger: true,
                    run: () => save(true, message.trim(), 'Jogo em manutenção'),
                  },
                }}
              >
                Fechar para manutenção
              </ConfirmButton>
            )}
            <Card title="O que continua funcionando">
              <p className="sm" style={{ margin: 0 }}>
                Produções, obras, prazos dos anúncios, guerra e renda diária seguem no horário. Os avisos no
                celular esperam a reabertura.
              </p>
            </Card>
          </>
        )}
      </main>
    </>
  );
}
