import type { TestReport } from '@nd/shared';
import { Gauge, MessageSquarePlus, Smartphone, UserPlus, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import { ApiError } from '../api';
import { Button, Field, Sheet, Tabs, useToast } from '../ui';
import type { RoomConnection, RoomState } from './connection';
import { debugStore, reportContext, spyLog, viewText } from './debug';

const STATE = { fora: 'Fora de sala', entrando: 'Entrando', dentro: 'Conectado', caiu: 'Reconectando' };

/** Painel de teste (doc 39, seção 0.1): administração e quem entrou por link de teste. */
export function DebugPanel({
  open,
  onClose,
  conn,
  room,
  state,
  onReport,
}: {
  open: boolean;
  onClose: () => void;
  conn: RefObject<RoomConnection | null>;
  room: RoomState | null;
  state: keyof typeof STATE;
  onReport: () => void;
}) {
  const { lines, ping, fps } = useSyncExternalStore(debugStore.subscribe, debugStore.get);
  const [view, setView] = useState(viewText);
  useEffect(() => {
    if (!open) return;
    const size = () => setView(viewText());
    size();
    window.addEventListener('resize', size);
    conn.current?.ping();
    const t = setInterval(() => conn.current?.ping(), 2000);
    return () => {
      window.removeEventListener('resize', size);
      clearInterval(t);
    };
  }, [open, conn]);
  const full = !!room && room.players.length >= room.size;
  return (
    <Sheet open={open} onClose={onClose} title="Painel de teste" tall>
      <div className="stack">
        <dl className="spy-debug">
          <div>
            <dt>
              <Wifi size={16} /> Conexão
            </dt>
            <dd>
              {STATE[state]}
              {ping !== null ? `, ${ping} ms` : ''}
            </dd>
          </div>
          <div>
            <dt>
              <Smartphone size={16} /> Tela
            </dt>
            <dd>{view}</dd>
          </div>
          {fps ? (
            <div>
              <dt>
                <Gauge size={16} /> Quadros por segundo
              </dt>
              <dd>{fps}</dd>
            </div>
          ) : null}
        </dl>
        {room ? (
          <>
            <Button
              block
              variant="secondary"
              disabled={full || state !== 'dentro'}
              onClick={() => {
                conn.current?.send({ t: 'robo' });
                spyLog('Pediu um jogador de teste');
              }}
            >
              <UserPlus size={18} /> {full ? 'Sala cheia' : 'Adicionar jogador de teste'}
            </Button>
            <Button
              block
              variant="secondary"
              disabled={state !== 'dentro'}
              onClick={() => conn.current?.drop(5000)}
            >
              <WifiOff size={18} /> Simular queda de 5 segundos
            </Button>
          </>
        ) : (
          <p className="sm">Crie uma sala para adicionar jogadores de teste e simular quedas.</p>
        )}
        <Button block onClick={onReport}>
          <MessageSquarePlus size={18} /> Relatar erro ou melhoria
        </Button>
        <div>
          <h3>Registro</h3>
          {lines.length ? (
            <ol className="spy-log">
              {[...lines].reverse().map((l, i) => (
                <li key={lines.length - i}>{l}</li>
              ))}
            </ol>
          ) : (
            <p className="sm">Nada aconteceu ainda.</p>
          )}
        </div>
      </div>
    </Sheet>
  );
}

export function ReportSheet({
  open,
  onClose,
  screen,
  send,
}: {
  open: boolean;
  onClose: () => void;
  screen: string;
  send: (r: TestReport) => Promise<unknown>;
}) {
  const toast = useToast();
  const [kind, setKind] = useState<TestReport['kind']>('melhoria');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await send({ kind, text: text.trim(), context: reportContext(screen) });
      setText('');
      toast('Relato enviado', 'ok');
      onClose();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Sem conexão. Seu texto continua aqui', 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Relatar">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Tabs
          tabs={[
            { id: 'melhoria', label: 'Melhoria' },
            { id: 'erro', label: 'Erro' },
          ]}
          value={kind}
          onChange={setKind}
        />
        <Field label={kind === 'erro' ? 'O que aconteceu?' : 'O que você mudaria?'}>
          <textarea
            className="input"
            rows={5}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <p className="sm">Vão junto o modelo do aparelho, o tamanho da tela e o registro do jogo.</p>
        <Button block type="submit" disabled={busy || text.trim().length < 3}>
          Enviar
        </Button>
      </form>
    </Sheet>
  );
}
