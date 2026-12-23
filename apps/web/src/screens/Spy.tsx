import {
  normalizeRoomCode,
  ROOM_CODE_SIZE,
  ROOM_MAX_PLAYERS,
  ROOM_MIN_PLAYERS,
  SEAT_COLORS,
  startBlock,
  type SpyFrame,
  type SpyTalk,
  type SpyView,
  type TestReport,
} from '@nd/shared';
import {
  Bug,
  Check,
  Copy,
  Crown,
  MessageSquarePlus,
  LogOut,
  Minus,
  Plus,
  Share2,
  UserMinus,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import { money } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { connectRoom, type RoomConnection, type RoomState } from '../spy/connection';
import { watchErrors } from '../spy/debug';
import { DebugPanel, ReportSheet } from '../spy/DebugPanel';
import { Button, Card, Field, Pill, Spinner, useToast } from '../ui';
import { Art } from '../ui/Art';
import { Act, useExplain } from '../ui/Hint';
import './Spy.css';

// O 3D só é baixado quando a ronda começa.
const Match = lazy(() => import('../spy/Match'));

/** Guarda a sala enquanto a aba vive, para voltar ao mesmo lugar depois de trocar de tela ou recarregar. */
const KEEP = 'nd_sala';
/** O link de teste leva o próprio código antes da chave: `#LINK.CHAVE`. */
const codeFromHash = (guest: boolean) => {
  const raw = location.hash.slice(1);
  return normalizeRoomCode(guest ? (raw.split('.')[1] ?? '') : raw).slice(0, ROOM_CODE_SIZE);
};

interface SpyPrizeRules {
  units: number;
  cap: number;
  today: number;
  cents: number;
}

/** Como a pessoa entra: pela conta de cidadão ou por um link de teste, sem conta. */
export interface SpyAccess {
  ticket: () => Promise<{ ticket: string }>;
  report: (body: TestReport) => Promise<unknown>;
  invite: (code: string) => string;
  guest?: { name: string; rename: () => void };
}
const CITIZEN: SpyAccess = {
  ticket: () => api<{ ticket: string }>('/spy/ticket', { body: {} }),
  report: (body) => api('/spy/reports', { body }),
  invite: (code) => `${location.origin}/infiltrados#${code}`,
};

/** Infiltrados (doc 39). Criar sala, entrar com chave, esperar e jogar. */
export function Spy({ access = CITIZEN }: { access?: SpyAccess }) {
  const guest = access.guest;
  const { me } = useSession();
  const isAdmin = !guest && !!me?.user.roles.includes('admin');
  const [debug, setDebug] = useState(false);
  const [reporting, setReporting] = useState(false);
  const toast = useToast();
  const explain = useExplain();
  const conn = useRef<RoomConnection | null>(null);
  const frames = useRef<((f: SpyFrame) => void) | null>(null);
  const [game, setGame] = useState<{ view: SpyView; at: number } | null>(null);
  const [talks, setTalks] = useState<SpyTalk[]>([]);
  const [prize, setPrize] = useState<SpyPrizeRules | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [code, setCode] = useState(() => codeFromHash(!!guest));
  const [room, setRoom] = useState<RoomState | null>(null);
  const [state, setState] = useState<'fora' | 'entrando' | 'dentro' | 'caiu'>('fora');

  const enter = useCallback(
    (key?: string) => {
      conn.current?.stop();
      setState('entrando');
      conn.current = connectRoom(key, access.ticket, {
        onRoom: (r) => {
          sessionStorage.setItem(KEEP, r.code);
          setRoom(r);
          if (r.phase === 'espera') setGame(null);
          setState('dentro');
        },
        onFrame: (f) => frames.current?.(f),
        onView: (view) => {
          if (view.stage === 'ronda' || view.stage === 'papel') setTalks([]);
          setGame({ view, at: performance.now() });
        },
        onTalk: (t) => setTalks((all) => [...all.slice(-60), t]),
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
    [toast, access],
  );

  useEffect(watchErrors, []);
  useEffect(() => {
    // Quem entra pelo link já teve essa resposta na tela anterior.
    if (guest) setOnline(true);
    else
      api<{ online: boolean; prize: SpyPrizeRules }>('/spy')
        .then((r) => {
          setOnline(r.online);
          setPrize(r.prize);
        })
        .catch(() => setOnline(false));
    const kept = sessionStorage.getItem(KEEP);
    const invited = codeFromHash(!!guest);
    // Convite para outra sala vale mais que a sala guardada.
    if (kept && (!invited || invited === kept)) enter(kept);
    return () => {
      conn.current?.stop();
      conn.current = null;
    };
  }, [enter, guest]);

  const tools = room ? room.tools : isAdmin || !!guest;
  const panel = tools ? (
    <DebugPanel
      open={debug}
      onClose={() => setDebug(false)}
      conn={conn}
      room={room}
      state={state}
      onReport={() => {
        setDebug(false);
        setReporting(true);
      }}
    />
  ) : null;
  const report = (
    <ReportSheet
      open={reporting}
      onClose={() => setReporting(false)}
      screen={!room ? 'Entrada' : room.phase === 'ronda' ? 'Ronda' : 'Sala de espera'}
      send={access.report}
    />
  );
  const extras = (
    <>
      <Button block variant="ghost" onClick={() => setReporting(true)}>
        <MessageSquarePlus size={18} /> Relatar erro ou melhoria
      </Button>
      {panel}
      {report}
    </>
  );
  const bug = tools ? (
    <button className="iconbtn" aria-label="Painel de teste" onClick={() => setDebug(true)}>
      <Bug size={20} />
    </button>
  ) : undefined;

  if (room?.phase === 'ronda')
    return (
      <>
        <Suspense
          fallback={
            <main className="center-page">
              <Spinner />
            </main>
          }
        >
          <Match
            room={room}
            game={game}
            talks={talks}
            lost={state === 'caiu'}
            conn={conn}
            frames={frames}
            bug={bug}
            panel={panel}
          />
        </Suspense>
        {/* Fora do desenho girado: quem escreve usa o teclado com o celular em pé. */}
        {report}
      </>
    );
  if (room) {
    const leave = () =>
      explain({
        icon: <LogOut />,
        title: 'Sair da sala?',
        text: 'Seu lugar fica livre para outra pessoa.',
        action: { label: 'Sair', danger: true, run: () => conn.current?.send({ t: 'sair' }) },
      });
    return (
      <Lobby
        room={room}
        lost={state === 'caiu'}
        send={(m) => conn.current?.send(m)}
        onLeave={leave}
        url={access.invite(room.code)}
        right={bug}
        extras={extras}
      />
    );
  }

  return (
    <>
      <TopBar
        title="Infiltrados"
        subtitle={guest ? `Teste como ${guest.name}` : undefined}
        back={!guest}
        right={bug}
      />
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
                Junte de {ROOM_MIN_PLAYERS} a {ROOM_MAX_PLAYERS} pessoas. Os guardas fazem as tarefas do
                Arquivo; os infiltrados prendem os guardas sem serem vistos. Na assembleia, todos votam em
                quem sai.
              </p>
              {prize && prize.units > 0 ? (
                <p className="spy-prize">
                  <Zap size={18} aria-hidden />
                  <span>
                    Cada partida terminada dá {prize.units} {prize.units > 1 ? 'aceleradores' : 'acelerador'}
                    {prize.cents ? ` e ${money(prize.cents)}` : ''}. Hoje: {prize.today} de {prize.cap}.
                  </span>
                </p>
              ) : null}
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
        {guest ? (
          <Button block variant="ghost" onClick={guest.rename}>
            Trocar o nome
          </Button>
        ) : null}
        {isAdmin ? (
          <Button block variant="secondary" onClick={() => navigate('/admin/testes')}>
            Convidar para testar e ver relatos
          </Button>
        ) : null}
        {extras}
      </main>
    </>
  );
}

function Lobby({
  room,
  lost,
  send,
  onLeave,
  url,
  right,
  extras,
}: {
  room: RoomState;
  lost: boolean;
  send: RoomConnection['send'];
  onLeave: () => void;
  url: string;
  right: ReactNode;
  extras: ReactNode;
}) {
  const toast = useToast();
  const hosting = room.you === room.host;
  const me = room.players.find((p) => p.seat === room.you);
  const blocked = startBlock(room.players, room.host);
  const copy = () =>
    navigator.clipboard
      .writeText(room.code)
      .then(() => toast('Chave copiada', 'ok'))
      .catch(() => toast('Não foi possível copiar', 'danger'));
  const invite = `Entre na minha sala de Infiltrados com a chave ${room.code}: ${url}`;
  return (
    <>
      <TopBar title="Sala de espera" back={onLeave} right={right} />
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
                  {!p.online
                    ? 'Reconectando'
                    : p.seat === room.host
                      ? 'Criou a sala'
                      : p.ready
                        ? 'Pronto'
                        : 'Esperando'}
                </span>
              </span>
              {p.test ? <Pill tone="muted">Teste</Pill> : null}
              {p.seat === room.host ? <Crown size={18} aria-label="Criou a sala" /> : null}
              {p.ready && p.online && p.seat !== room.host ? (
                <Check size={20} color="var(--ok)" aria-hidden />
              ) : null}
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
        {hosting ? (
          <Button block disabled={lost || !!blocked} onClick={() => send({ t: 'comecar' })}>
            Começar a partida
          </Button>
        ) : (
          <Button
            block
            variant={me?.ready ? 'secondary' : 'primary'}
            disabled={lost}
            onClick={() => send({ t: 'pronto', on: !me?.ready })}
          >
            {me?.ready ? 'Não estou pronto' : 'Estou pronto'}
          </Button>
        )}
        <p className="sm spy-note">
          {hosting && blocked ? `${blocked}. ` : ''}A partida é na horizontal e dura uns 5 minutos.{' '}
          {room.players.some((p) => p.test) ? 'Com jogador de teste, não há prêmio.' : ''}
        </p>
        {extras}
      </main>
    </>
  );
}
