import {
  normalizeRoomCode,
  ROOM_CODE_SIZE,
  ROOM_MAX_PLAYERS,
  ROOM_MIN_PLAYERS,
  type OpenRoom,
  type SpyFrame,
  type SpyTalk,
  type SpyView,
  type TestReport,
} from '@nd/shared';
import { Bug, CircleHelp, LogOut, MessageSquarePlus, Plus, Shirt, Users, Zap } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { money } from '../format';
import { holdMaintenance } from '../maintenance';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { connectRoom, type RoomConnection, type RoomState } from '../spy/connection';
import { watchErrors } from '../spy/debug';
import { DebugPanel, ReportSheet } from '../spy/DebugPanel';
import { Lobby } from '../spy/Lobby';
import { syncMuted } from '../spy/people';
import { HowToSheet, LookSheet, PersonSheet, WriteSheet } from '../spy/sheets';
import { wakeSound } from '../spy/sound';
import { Button, Card, Field, Spinner, useToast } from '../ui';
import { Art } from '../ui/Art';
import { useExplain } from '../ui/Hint';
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
  const [rooms, setRooms] = useState<OpenRoom[]>([]);
  const [person, setPerson] = useState<number | null>(null);
  const [writing, setWriting] = useState(false);
  const [dressing, setDressing] = useState(false);
  const [help, setHelp] = useState(false);
  /** Por que não conectou, em termos de serviço: só para a administração. */
  const [fault, setFault] = useState<string | null>(null);
  const [state, setState] = useState<'fora' | 'entrando' | 'dentro' | 'caiu'>('fora');

  const enter = useCallback(
    (key?: string) => {
      conn.current?.stop();
      setState('entrando');
      setFault(null);
      conn.current = connectRoom(key, access.ticket, {
        onRoom: (r) => {
          sessionStorage.setItem(KEEP, r.code);
          setRoom(r);
          syncMuted(r.code, r.players);
          if (r.phase === 'espera') setGame(null);
          setState('dentro');
        },
        onFrame: (f) => frames.current?.(f),
        onView: (view) => {
          if (view.stage === 'ronda' || view.stage === 'papel') setTalks([]);
          setGame({ view, at: performance.now() });
        },
        onNotice: (m, ok) => toast(m, ok ? 'ok' : 'danger'),
        onTalk: (t) => setTalks((all) => [...all.slice(-60), t]),
        onLost: () => setState('caiu'),
        onEnd: (why, message, detail) => {
          sessionStorage.removeItem(KEEP);
          conn.current = null;
          setRoom(null);
          setPerson(null);
          setWriting(false);
          setState('fora');
          setFault(detail ?? null);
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
    const kept = sessionStorage.getItem(KEEP);
    const invited = codeFromHash(!!guest);
    // Convite para outra sala vale mais que a sala guardada.
    if (kept && (!invited || invited === kept)) enter(kept);
    return () => {
      conn.current?.stop();
      conn.current = null;
    };
  }, [enter, guest]);

  // Fora de sala, a lista de salas abertas se renova sozinha.
  const outside = !guest && state === 'fora';
  useEffect(() => {
    if (!outside) return;
    const load = () =>
      document.hidden
        ? undefined
        : void api<{ online: boolean; prize: SpyPrizeRules; rooms: OpenRoom[] }>('/spy')
            .then((r) => {
              setOnline(r.online);
              setPrize(r.prize);
              setRooms(r.rooms);
            })
            // Uma falha passageira não fecha a tela de quem já via as salas.
            .catch(() => setOnline((o) => o ?? false));
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [outside]);
  // O som do navegador só é liberado por um toque, e a partida começa sozinha para quem espera.
  useEffect(() => {
    window.addEventListener('pointerdown', wakeSound);
    return () => window.removeEventListener('pointerdown', wakeSound);
  }, []);
  const stage = game?.view.stage;
  useEffect(() => {
    if (stage && stage !== 'assembleia') setWriting(false);
  }, [stage]);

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

  const around = room ? (
    <>
      <PersonSheet
        room={room}
        seat={person}
        onClose={() => setPerson(null)}
        onReport={(seat, reason) => conn.current?.send({ t: 'denunciar', seat, reason })}
      />
      <WriteSheet
        open={writing}
        onClose={() => setWriting(false)}
        onSend={(text) => conn.current?.send({ t: 'texto', text })}
      />
    </>
  ) : null;
  const dress = guest ? null : (
    <LookSheet open={dressing} onClose={() => setDressing(false)} onSaved={() => conn.current?.refresh()} />
  );

  // Partida em andamento termina antes de a tela de manutenção aparecer (doc 51).
  const playing = room?.phase === 'ronda';
  useEffect(() => {
    if (!playing) return;
    holdMaintenance(true);
    return () => holdMaintenance(false);
  }, [playing]);

  if (playing)
    return (
      <>
        <Suspense
          fallback={
            <main className="center-page">
              <Spinner quiet />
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
            onWrite={() => setWriting(true)}
            onPerson={setPerson}
          />
        </Suspense>
        {/* Fora do desenho girado: quem escreve usa o teclado com o celular em pé. */}
        {report}
        {around}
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
      <>
        <Lobby
          room={room}
          lost={state === 'caiu'}
          send={(m) => conn.current?.send(m)}
          onLeave={leave}
          url={access.invite(room.code)}
          right={bug}
          extras={extras}
          onPerson={setPerson}
          onLook={guest ? undefined : () => setDressing(true)}
          canCall={isAdmin}
        />
        {around}
        {dress}
      </>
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
          <Spinner quiet />
        ) : !online ? (
          <Card>
            <h2 className="title">Salas fechadas</h2>
            <p className="sm">O servidor do jogo não está no ar agora. Tente mais tarde.</p>
          </Card>
        ) : (
          <>
            {fault && isAdmin ? (
              <Card>
                <h2 className="title">Por que a sala não abriu</h2>
                <p className="sm">{fault}</p>
              </Card>
            ) : null}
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
            {rooms.length ? (
              <section>
                <h2 className="title">Salas abertas</h2>
                <div className="list">
                  {rooms.map((r) => (
                    <button className="it" key={r.code} onClick={() => enter(r.code)}>
                      <Users size={20} aria-hidden />
                      <span className="grow">
                        <span className="h">Sala de {r.host}</span>
                        <span className="sm" style={{ display: 'block' }}>
                          {r.players} de {r.size} pessoas
                        </span>
                      </span>
                      <span className="btn btn-secondary">Entrar</span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
            <div className="spy-tools">
              <button onClick={() => setHelp(true)}>
                <CircleHelp size={20} /> Como jogar
              </button>
              {guest ? null : (
                <button onClick={() => setDressing(true)}>
                  <Shirt size={20} /> Meu soldado
                </button>
              )}
            </div>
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
      <HowToSheet open={help} onClose={() => setHelp(false)} />
      {dress}
    </>
  );
}
