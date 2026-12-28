import { CALL_SERVICES, incidentActivity, type arcade, type CallService, type TownService } from '@nd/shared';
import {
  Bike,
  Bone,
  Building2,
  BusFront,
  Cat,
  Check,
  CarTaxiFront,
  Clock,
  Coins,
  Flame,
  Footprints,
  HeartPulse,
  MapPin,
  Recycle,
  Route,
  TrafficCone,
  Trash2,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { arcadeSummary } from '../arcade/info';
import { ago, money } from '../format';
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

interface Call {
  id: string;
  kind: string;
  service: CallService;
  title: string;
  about: string;
  game: string;
  place: string;
}
interface Data {
  open: boolean;
  ready: Record<CallService, boolean>;
  items: (Call & { endsAt: string })[];
  rewardCents: number;
  /** Partidas pagas que ainda cabem hoje, somando os mini jogos. */
  paidLeft: number | null;
  perCall: number;
  today: { index: TownService; solved: number; points: number; max: number }[];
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
  practice: boolean;
  reward: { grantedCents: number };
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
  lixo: Trash2,
  separar: Recycle,
  plantao: HeartPulse,
  queda: Bone,
  linha_nova: Route,
  atraso: BusFront,
  passageiro: CarTaxiFront,
  troco: Coins,
};
/** Índice do bairro que cada serviço soma. */
const INDEX: Partial<Record<TownService, string>> = {
  seguranca: 'Segurança',
  esgoto: 'Água e esgoto',
  saude: 'Saúde',
  lazer: 'Felicidade',
};
const artOf = (c: Call): ArtId => (c.kind === 'gato' ? 'gato' : (c.game as ArtId));
/** Tempo que falta: "1 h 20", "40 min". */
export function leftText(iso: string, now = Date.now()) {
  const m = Math.max(1, Math.round((+new Date(iso) - now) / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Chamados da cidade (docs 53, etapa 3, e 57): o que está aberto, atender e o que já somou hoje. */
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
    if (!data.open || !Object.values(data.ready).some(Boolean))
      return (
        <Card>
          <h2 className="title">Ainda não há quem atenda</h2>
          <p className="muted">
            Os chamados começam quando o primeiro serviço da cidade ficar pronto, como o Posto do xerife. Os
            cidadãos escolhem e constroem juntos.
          </p>
          <Button block onClick={() => navigate('/bairro#votacao')}>
            Ver as obras do bairro
          </Button>
        </Card>
      );
    const { items } = data;
    const c = items.find((i) => i.id === pick) ?? items[0] ?? null;
    const solvedToday = data.today.reduce((n, t) => n + t.solved, 0);
    const pays = data.paidLeft !== 0 && data.rewardCents > 0;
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
            <Button block disabled={busy} onClick={() => attend(c)}>
              {pays ? `Atender agora, até ${money(data.rewardCents)}` : 'Atender agora'}
            </Button>
            <p className="sm" style={{ margin: 0 }}>
              {pays
                ? `Qualquer cidadão pode atender. ${data.paidLeft === 1 ? 'Resta 1 partida paga hoje' : `Restam ${data.paidLeft} partidas pagas hoje`}, somando os mini jogos.`
                : 'As partidas pagas de hoje acabaram. Atender ainda soma pontos para a cidade.'}
            </p>
            {items.length > 1 ? (
              <section>
                <h3 className="sec">Outros abertos</h3>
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
                        <Row call={i} text={CALL_SERVICES[i.service].name} />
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
              Um pedido novo aparece aqui ao longo do dia. Para receber no celular, ligue Chamados da cidade
              em Avisos.
            </p>
          </Card>
        )}
        <section className="stack">
          {data.today.map((t) => (
            <ProgressBar
              key={t.index}
              value={t.points}
              max={Math.max(1, t.max)}
              label={`${INDEX[t.index] ?? 'Cidade'}: +${t.points} ${t.points === 1 ? 'ponto' : 'pontos'} hoje`}
              right={`${t.points} de ${t.max}`}
            />
          ))}
          <p className="sm" style={{ margin: 0 }}>
            Cada chamado resolvido soma {data.perCall} até a meia-noite.
          </p>
        </section>
        {data.solved.length ? (
          <section>
            <h3 className="sec">Resolvidos hoje, {solvedToday}</h3>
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
      <TopBar title="Chamados" subtitle="A cidade precisa de você" back />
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
  const t = data?.today.find((x) => x.index === CALL_SERVICES[call.service].index);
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
        f={{ ...f, title: r.passed ? 'Chamado resolvido' : 'Ainda não resolveu' }}
        quiet
        art={<GameThumb id={call.kind === 'gato' ? 'gato' : call.game} />}
        score={(skip) => <Count to={r.score} show={(n) => `${n}%`} skip={skip} />}
        detail={r.feedback ? arcadeSummary(call.game as arcade.ArcadeId, r.feedback) : undefined}
        prize={r.reward.grantedCents ? () => <b>+{money(r.reward.grantedCents)}</b> : null}
      />
      {r.passed ? (
        <>
          {r.practice ? (
            <p className="sm">As partidas pagas de hoje acabaram, mas o seu ponto para a cidade vale.</p>
          ) : null}
          {t ? (
            <ProgressBar
              value={t.points}
              max={Math.max(1, t.max)}
              label={`${INDEX[t.index] ?? 'Cidade'} do bairro hoje`}
              right={`+${t.points} de ${t.max}`}
            />
          ) : null}
        </>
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
