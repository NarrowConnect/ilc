import { arcade, incidentActivity } from '@nd/shared';
import { Bike, Building2, Cat, Check, Clock, Flame, Footprints, MapPin, TrafficCone } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { arcadeSummary } from '../arcade/info';
import { ago } from '../format';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { GAME_SCENES, useAmbient } from '../sound';
import { refreshToday } from '../today';
import { Button, Card, LoadFail, ProgressBar, Spinner, useToast } from '../ui';
import { Art, GameThumb, type ArtId } from '../ui/Art';
import { Count, FinaleView } from '../ui/Finale';
import { finaleOf } from '../ui/finale-rules';
import './Minigame.css';
import './Town.css';
const ArcadePlay = lazy(() => import('../arcade/Shell'));

type Team = 'policia' | 'bombeiro';
interface Call {
  id: string;
  kind: string;
  career: Team;
  title: string;
  about: string;
  game: string;
  place: string;
}
interface Data {
  open: boolean;
  mine: Team[];
  ready: Record<Team, boolean>;
  items: (Call & { endsAt: string; mine: boolean })[];
  xp: number;
  today: { solved: number; points: number; maxPoints: number; perCall: number };
  solved: (Call & { at: string; mine: boolean })[];
}
interface Session {
  sessionId: string;
  startedAt: string;
  minSeconds: number;
  public: { level: number; board: unknown };
}
interface Finish {
  score: number;
  passed: boolean;
  previousBest: number | null;
  feedback?: Record<string, number>;
}
type Phase =
  | { step: 'list' }
  | { step: 'play'; call: Call; session: Session }
  | { step: 'sending'; call: Call }
  | { step: 'result'; call: Call; result: Finish };

const ICONS: Record<string, typeof Flame> = {
  ronda: Footprints,
  bicicleta: Bike,
  transito: TrafficCone,
  fumaca: Flame,
  gato: Cat,
  vistoria: Building2,
};
const TEAM: Record<Team, string> = { policia: 'Polícia', bombeiro: 'Bombeiros' };
const artOf = (c: Call): ArtId => (c.kind === 'gato' ? 'gato' : (c.game as ArtId));
/** Tempo que falta: "1 h 20", "40 min". */
export function leftText(iso: string, now = Date.now()) {
  const m = Math.max(1, Math.round((+new Date(iso) - now) / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ocorrências do bairro (doc 53, etapa 3): o que está aberto, atender e o que já somou hoje. */
export default function Incidents() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [pick, setPick] = useState(() => location.hash.slice(1));
  const [phase, setPhase] = useState<Phase>({ step: 'list' });
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Data>('/town/incidents'));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);
  // O tempo que falta anda sozinho; ao voltar para o aplicativo, a lista é outra.
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    const back = () => !document.hidden && void load();
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', back);
    };
  }, [load]);
  useAmbient(
    phase.step === 'play'
      ? GAME_SCENES[phase.call.game as arcade.ArcadeId]
      : phase.step === 'list'
        ? 'cidadeDia'
        : null,
  );

  const attend = async (call: Call) => {
    setBusy(true);
    try {
      const session = await api<Session>(`/activities/${incidentActivity(call.kind)}/sessions`, { body: {} });
      setPhase({ step: 'play', call, session });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível atender agora', 'danger');
      void load();
    } finally {
      setBusy(false);
    }
  };
  const finish = async (call: Call, s: Session, moves: unknown[]) => {
    setPhase({ step: 'sending', call });
    // Terminou antes do tempo mínimo: espera, porque o servidor recusa partidas rápidas demais.
    const wait = +new Date(s.startedAt) + s.minSeconds * 1000 + 300 - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      const result = await api<Finish>(`/sessions/${s.sessionId}/finish`, {
        body: { submission: { moves } },
      });
      setPhase({ step: 'result', call, result });
      void refreshToday();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível enviar o atendimento', 'danger');
      setPhase({ step: 'list' });
    }
    void load();
  };

  if (phase.step === 'play')
    return (
      <Suspense
        fallback={
          <main className="center-page">
            <Spinner quiet />
          </main>
        }
      >
        <ArcadePlay
          key={phase.session.sessionId}
          id={phase.call.game}
          {...phase.session.public}
          onDone={(m) => void finish(phase.call, phase.session, m)}
          onQuit={() => setPhase({ step: 'list' })}
        />
      </Suspense>
    );
  if (phase.step === 'sending' || phase.step === 'result')
    return (
      <>
        <TopBar title={phase.call.title} back={() => setPhase({ step: 'list' })} />
        <main className="page">
          {phase.step === 'sending' ? (
            <Card className="mg-center">
              <Spinner quiet />
              <div className="sm">Conferindo o atendimento…</div>
            </Card>
          ) : (
            <Done
              call={phase.call}
              r={phase.result}
              data={data}
              onAgain={() => void attend(phase.call)}
              onClose={() => setPhase({ step: 'list' })}
            />
          )}
        </main>
      </>
    );

  const body = () => {
    if (!data) return failed ? <LoadFail retry={() => void load()} /> : <Spinner retry={() => void load()} />;
    if (!data.open || !(data.ready.policia || data.ready.bombeiro))
      return (
        <Card>
          <h2 className="title">Ainda não há quem atenda</h2>
          <p className="muted">
            Os chamados começam quando o Posto do Xerife ou o Corpo de Bombeiros ficar pronto. Os cidadãos
            escolhem e constroem os dois juntos.
          </p>
          <Button block onClick={() => navigate('/bairro#votacao')}>
            Ver as obras do bairro
          </Button>
        </Card>
      );
    const items = [...data.items].sort((a, b) => Number(b.mine) - Number(a.mine));
    const c = items.find((i) => i.id === pick) ?? items[0] ?? null;
    const { today } = data;
    return (
      <>
        {c ? (
          <>
            <div className="oc-pic">
              <Art id={artOf(c)} height={236} />
              <span className="pill-over">
                <MapPin size={17} /> Perto de: {c.place}
              </span>
            </div>
            <Row call={c} text={c.about} />
            {c.mine ? (
              <Button block disabled={busy} onClick={() => attend(c)}>
                Atender agora, {data.xp} XP
              </Button>
            ) : (
              <div className="oc-join">
                <p className="sm">
                  Quem atende este chamado é {c.career === 'policia' ? 'a Polícia' : 'o Corpo de Bombeiros'}.{' '}
                  Qualquer cidadão pode entrar nesta carreira.
                </p>
                <Button block variant="secondary" onClick={() => navigate('/carreiras')}>
                  Conhecer a carreira {TEAM[c.career]}
                </Button>
              </div>
            )}
            {items.length > 1 ? (
              <section>
                <h3 className="sec">Outras abertas</h3>
                <div className="oc-list">
                  {items
                    .filter((i) => i.id !== c.id)
                    .map((i) => (
                      <button
                        key={i.id}
                        className="town-opt"
                        onClick={() => {
                          setPick(i.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <Row call={i} text={TEAM[i.career]} />
                      </button>
                    ))}
                </div>
              </section>
            ) : null}
          </>
        ) : (
          <Card>
            <h2 className="title">Tudo calmo agora</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              Um chamado novo aparece aqui a cada hora para cada equipe.
              {data.mine.length ? ' Se você ligar os avisos, chega no celular.' : ''}
            </p>
          </Card>
        )}
        <section>
          <ProgressBar
            value={today.points}
            max={Math.max(1, today.maxPoints)}
            label={`Segurança: +${today.points} ${today.points === 1 ? 'ponto' : 'pontos'} hoje`}
            right={`${today.points} de ${today.maxPoints}`}
          />
          <p className="sm" style={{ margin: '8px 0 0' }}>
            Cada ocorrência resolvida soma {today.perCall} até a meia-noite.
          </p>
        </section>
        {data.solved.length ? (
          <section>
            <h3 className="sec">Resolvidas hoje, {today.solved}</h3>
            <div className="list">
              {data.solved.map((s) => (
                <div className="it" key={s.id}>
                  <Check size={20} className="pos" aria-hidden />
                  <span className="grow">
                    <span className="h">{s.title}</span>
                    <br />
                    <span className="sm">
                      Perto de: {s.place}, {ago(s.at)}
                    </span>
                  </span>
                  {s.mine ? <span className="sm">Você</span> : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </>
    );
  };
  return (
    <>
      <TopBar title="Ocorrências" subtitle="Segurança do bairro" back />
      <main className="page">{body()}</main>
    </>
  );
}

function Row({ call, text }: { call: Data['items'][number]; text: string }) {
  const Icon = ICONS[call.kind] ?? Flame;
  return (
    <span className="oc-row">
      <span className="oc-ic">
        <Icon size={24} />
      </span>
      <span className="grow">
        <span className="h">{call.title}</span>
        <br />
        <span className="sm">{text}</span>
      </span>
      <span className="oc-left">
        <Clock size={17} aria-label="Termina em" /> {leftText(call.endsAt)}
      </span>
    </span>
  );
}

function Done({
  call,
  r,
  data,
  onAgain,
  onClose,
}: {
  call: Call;
  r: Finish;
  data: Data | null;
  onAgain: () => void;
  onClose: () => void;
}) {
  const f = finaleOf({
    score: r.score,
    passed: r.passed,
    passScore: 60,
    previousBest: r.previousBest,
    rounds: undefined,
  });
  return (
    <>
      <FinaleView
        f={{ ...f, title: r.passed ? 'Ocorrência resolvida' : 'Ainda não resolveu' }}
        quiet
        art={<GameThumb id={call.kind === 'gato' ? 'gato' : call.game} />}
        score={(skip) => <Count to={r.score} show={(n) => `${n}%`} skip={skip} />}
        detail={r.feedback ? arcadeSummary(call.game as arcade.ArcadeId, r.feedback) : undefined}
        prize={r.passed && data ? () => <b>até +{data.xp} XP</b> : null}
      />
      {r.passed ? (
        data ? (
          <ProgressBar
            value={data.today.points}
            max={Math.max(1, data.today.maxPoints)}
            label="Segurança do bairro hoje"
            right={`+${data.today.points} de ${data.today.maxPoints}`}
          />
        ) : null
      ) : (
        <p className="sm">O chamado continua aberto. Você pode tentar de novo.</p>
      )}
      <div className="mg-decide">
        <Button block={r.passed} variant={r.passed ? 'primary' : 'secondary'} onClick={onClose}>
          {r.passed ? 'Concluir' : 'Voltar'}
        </Button>
        {r.passed ? null : <Button onClick={onAgain}>Tentar de novo</Button>}
      </div>
    </>
  );
}
