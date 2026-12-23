import {
  normalizeRoomCode,
  ROOM_CODE_SIZE,
  ROOM_MAX_PLAYERS,
  ROOM_MIN_PLAYERS,
  SEAT_COLORS,
} from '@nd/shared';
import { Check, Copy, Crown, LogOut, Minus, Plus, Share2, UserMinus, Users, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { TopBar } from '../shell';
import { connectRoom, type RoomConnection, type RoomState } from '../spy/connection';
import { Button, Card, Field, Spinner, useToast } from '../ui';
import { Art } from '../ui/Art';
import { Act, useExplain } from '../ui/Hint';
import './Spy.css';

/** Guarda a sala enquanto a aba vive, para voltar ao mesmo lugar depois de trocar de tela ou recarregar. */
const KEEP = 'nd_sala';
const codeFromHash = () => normalizeRoomCode(location.hash.slice(1)).slice(0, ROOM_CODE_SIZE);

/** Infiltrados (doc 39). Etapa 1: criar sala, entrar com chave e esperar. A partida vem nas próximas etapas. */
export function Spy() {
  const toast = useToast();
  const explain = useExplain();
  const conn = useRef<RoomConnection | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [code, setCode] = useState(codeFromHash);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [state, setState] = useState<'fora' | 'entrando' | 'dentro' | 'caiu'>('fora');

  const enter = useCallback(
    (key?: string) => {
      conn.current?.stop();
      setState('entrando');
      conn.current = connectRoom(key, {
        onRoom: (r) => {
          sessionStorage.setItem(KEEP, r.code);
          setRoom(r);
          setState('dentro');
        },
        onLost: () => setState('caiu'),
        onEnd: (why, message) => {
          sessionStorage.removeItem(KEEP);
          conn.current = null;
          setRoom(null);
          setState('fora');
          if (why !== 'saiu') toast(message, 'danger');
        },
      });
    },
    [toast],
  );

  useEffect(() => {
    api<{ online: boolean }>('/spy')
      .then((r) => setOnline(r.online))
      .catch(() => setOnline(false));
    const kept = sessionStorage.getItem(KEEP);
    const invited = codeFromHash();
    // Convite para outra sala vale mais que a sala guardada.
    if (kept && (!invited || invited === kept)) enter(kept);
    return () => {
      conn.current?.stop();
      conn.current = null;
    };
  }, [enter]);

  if (room) {
    const leave = () =>
      explain({
        icon: <LogOut />,
        title: 'Sair da sala?',
        text: 'Seu lugar fica livre para outra pessoa.',
        action: { label: 'Sair', danger: true, run: () => conn.current?.send({ t: 'sair' }) },
      });
    return <Lobby room={room} lost={state === 'caiu'} send={(m) => conn.current?.send(m)} onLeave={leave} />;
  }

  return (
    <>
      <TopBar title="Infiltrados" back />
      <main className="page">
        {online === null || state === 'entrando' ? (
          <Spinner />
        ) : !online ? (
          <Card>
            <h2 className="title">Salas fechadas</h2>
            <p className="sm">O servidor do jogo não está no ar agora. Tente mais tarde.</p>
          </Card>
        ) : (
          <>
            <Card>
              <Art id="museu" height={170} />
              <h2 className="title">Há espiões no Arquivo</h2>
              <p className="sm">
                Junte de {ROOM_MIN_PLAYERS} a {ROOM_MAX_PLAYERS} pessoas. Por enquanto dá para montar a sala;
                a partida está em construção.
              </p>
              <Button block onClick={() => enter()}>
                <Plus size={18} /> Criar sala
              </Button>
            </Card>
            <form
              className="card stack"
              onSubmit={(e) => {
                e.preventDefault();
                enter(code);
              }}
            >
              <Field label="Chave da sala">
                <input
                  className="input spy-key-in"
                  value={code}
                  placeholder="ABC234"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  onChange={(e) => setCode(normalizeRoomCode(e.target.value).slice(0, ROOM_CODE_SIZE))}
                />
              </Field>
              <Button block variant="secondary" type="submit" disabled={code.length !== ROOM_CODE_SIZE}>
                Entrar com a chave
              </Button>
            </form>
          </>
        )}
      </main>
    </>
  );
}

function Lobby({
  room,
  lost,
  send,
  onLeave,
}: {
  room: RoomState;
  lost: boolean;
  send: RoomConnection['send'];
  onLeave: () => void;
}) {
  const toast = useToast();
  const hosting = room.you === room.host;
  const me = room.players.find((p) => p.seat === room.you);
  const ready = room.players.filter((p) => p.ready).length;
  const missing = Math.max(0, ROOM_MIN_PLAYERS - room.players.length);
  const url = `${location.origin}/infiltrados#${room.code}`;
  const copy = () =>
    navigator.clipboard
      .writeText(room.code)
      .then(() => toast('Chave copiada', 'ok'))
      .catch(() => toast('Não foi possível copiar', 'danger'));
  const invite = `Entre na minha sala de Infiltrados com a chave ${room.code}: ${url}`;
  return (
    <>
      <TopBar title="Sala de espera" back={onLeave} />
      <main className="page">
        {lost ? (
          <div className="spy-lost" role="status">
            <WifiOff size={18} /> Conexão perdida. Voltando para o seu lugar…
          </div>
        ) : null}
        <section className="spy-key">
          <div className="sm">Chave da sala</div>
          <div className="spy-code" aria-label={`Chave ${room.code.split('').join(' ')}`}>
            {room.code}
          </div>
          <div className="spy-share">
            <Button variant="secondary" onClick={copy}>
              <Copy size={18} /> Copiar
            </Button>
            <a
              className="btn btn-secondary"
              href={`https://wa.me/?text=${encodeURIComponent(invite)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Share2 size={18} /> WhatsApp
            </a>
          </div>
        </section>

        <div className="between">
          <h2 className="spy-count">
            <Users size={20} /> {room.players.length} de {room.size}
          </h2>
          {hosting ? (
            <div className="spy-size" role="group" aria-label="Lugares da sala">
              <button
                className="iconbtn"
                aria-label="Menos lugares"
                disabled={room.size <= Math.max(ROOM_MIN_PLAYERS, room.players.length)}
                onClick={() => send({ t: 'regras', size: room.size - 1 })}
              >
                <Minus size={18} />
              </button>
              <button
                className="iconbtn"
                aria-label="Mais lugares"
                disabled={room.size >= ROOM_MAX_PLAYERS}
                onClick={() => send({ t: 'regras', size: room.size + 1 })}
              >
                <Plus size={18} />
              </button>
            </div>
          ) : null}
        </div>
        <div className="list">
          {room.players.map((p) => (
            <div className={`it ${p.online ? '' : 'spy-off'}`} key={p.seat}>
              <span className="spy-seat" style={{ background: SEAT_COLORS[p.seat - 1] }}>
                {p.seat}
              </span>
              <span className="grow">
                <span className="h">
                  {p.nickname}
                  {p.seat === room.you ? ' (você)' : ''}
                </span>
                <span className="sm" style={{ display: 'block' }}>
                  {!p.online ? 'Reconectando' : p.ready ? 'Pronto' : 'Esperando'}
                </span>
              </span>
              {p.seat === room.host ? <Crown size={18} aria-label="Criou a sala" /> : null}
              {p.ready && p.online ? <Check size={20} color="var(--ok)" aria-hidden /> : null}
              {hosting && p.seat !== room.you ? (
                <Act
                  className="iconbtn"
                  info={{
                    icon: <UserMinus />,
                    title: `Retirar ${p.nickname}`,
                    text: 'A pessoa sai agora e não volta a esta sala.',
                    action: {
                      label: 'Retirar',
                      danger: true,
                      run: () => send({ t: 'retirar', seat: p.seat }),
                    },
                  }}
                >
                  <UserMinus size={16} />
                </Act>
              ) : null}
            </div>
          ))}
        </div>
        <Button
          block
          variant={me?.ready ? 'secondary' : 'primary'}
          disabled={lost}
          onClick={() => send({ t: 'pronto', on: !me?.ready })}
        >
          {me?.ready ? 'Não estou pronto' : 'Estou pronto'}
        </Button>
        <p className="sm spy-note">
          {missing
            ? `Faltam ${missing} para o mínimo de ${ROOM_MIN_PLAYERS}.`
            : `${ready} de ${room.players.length} prontos.`}{' '}
          A partida ainda está em construção.
        </p>
      </main>
    </>
  );
}
