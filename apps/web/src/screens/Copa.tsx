import { copaTitle, type CopaPrize } from '@nd/shared';
import { Check, Clock, Medal, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { date, money, when } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { refreshToday } from '../today';
import { Button, Card, Sheet, Spinner, useToast } from '../ui';
import { QuizPlay, type QuizSession } from './Minigame';
import { waitMinimum } from './rounds';
import './Minigame.css';
import { Art } from '../ui/Art';

interface Edition {
  id: string;
  number: number;
  status: 'aberta' | 'apuracao' | 'encerrada' | 'anulada';
  accepting: boolean;
  startsAt: string;
  endsAt: string;
  prizes: CopaPrize[];
  minHitsPct: number;
  participants: number;
  note: string;
  mine: {
    finished: boolean;
    hits: number | null;
    durationMs: number | null;
    eligible: boolean;
    rank: number | null;
    hasReview: boolean;
  } | null;
  top: {
    userId: string;
    nickname: string;
    rank: number;
    hits: number;
    durationMs: number;
    prizeCents: number;
    prizePmc: number;
  }[];
}
interface Overview {
  rounds: number;
  secondsPerRound: number;
  nextPrizes: CopaPrize[];
  nextAt: string | null;
  editions: Edition[];
}
interface ReviewItem {
  question: string;
  options: string[];
  correct: number;
  chosen: number | null;
  explanation: string;
}

const STATUS = {
  aberta: { label: 'Aberta', tone: 'ok' },
  apuracao: { label: 'Em homologação', tone: 'warn' },
  encerrada: { label: 'Encerrada', tone: 'muted' },
  anulada: { label: 'Anulada', tone: 'danger' },
} as const;
const MEDAL_COLOR = ['var(--gold)', '#c3ccd8', '#c98a55'];
const secs = (ms: number | null) =>
  `${Math.floor((ms ?? 0) / 60_000)}min ${Math.round(((ms ?? 0) % 60_000) / 1000)}s`;
const message = (e: unknown, or: string) => (e instanceof ApiError ? e.message : or);

/** Copa Nacional de Inteligência (doc 31): edição atual, prova única, pódio e Hall da Inteligência. */
export function Copa() {
  const toast = useToast();
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<QuizSession | null>(null);
  const [review, setReview] = useState<ReviewItem[] | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    api<Overview>('/copa')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const start = async () => {
    setBusy(true);
    try {
      setSession(await api<QuizSession>('/activities/copa.prova/sessions', { body: {} }));
      setConfirming(false);
    } catch (e) {
      toast(message(e, 'Não foi possível começar a prova'), 'danger');
      setConfirming(false);
      load();
    } finally {
      setBusy(false);
    }
  };
  const finish = async (submission: unknown) => {
    const s = session!;
    setBusy(true);
    await waitMinimum(s);
    try {
      await api(`/sessions/${s.sessionId}/finish`, { body: { submission } });
      toast('Prova entregue', 'ok');
    } catch (e) {
      toast(message(e, 'Não foi possível entregar a prova'), 'danger');
    } finally {
      setBusy(false);
      setSession(null);
      load();
      void refreshToday();
    }
  };
  const openEdition = async () => {
    setBusy(true);
    try {
      const r = await api<{ number: number }>('/admin/copa/editions', { body: {} });
      toast(`${r.number}ª Copa aberta`, 'ok');
      load();
    } catch (e) {
      toast(message(e, 'Não foi possível abrir a edição'), 'danger');
    } finally {
      setBusy(false);
    }
  };
  const openReview = async (id: string) => {
    try {
      setReview((await api<{ items: ReviewItem[] }>(`/copa/${id}/review`)).items);
    } catch (e) {
      toast(message(e, 'Não foi possível abrir a correção'), 'danger');
    }
  };

  if (session)
    return (
      <>
        <TopBar title="Copa Nacional de Inteligência" subtitle="Prova única: não feche o aplicativo" />
        <main className="page">
          {busy ? (
            <Card className="mg-center">
              <Spinner />
              <div className="sm">Entregando a prova…</div>
            </Card>
          ) : (
            <QuizPlay timed session={session} onDone={(s) => void finish(s)} />
          )}
        </main>
      </>
    );

  const cur = data?.editions[0];
  const open = cur?.status === 'aberta' ? cur : undefined;
  const hall = data?.editions.filter(
    (e) => e.status === 'encerrada' && e.top.some((t) => t.prizePmc || t.prizeCents),
  );
  return (
    <>
      <TopBar title="Copa Nacional de Inteligência" back />
      <main className="page">
        {failed ? (
          <Card>
            <p className="sm">Não foi possível carregar a Copa.</p>
            <Button variant="ghost" onClick={load}>
              Tentar de novo
            </Button>
          </Card>
        ) : !data ? (
          <Spinner />
        ) : (
          <>
            <Art id="ciencia" bleed height={190} />
            <div>
              <h2 className="title">
                {cur ? `${cur.number}ª edição` : 'A primeira edição ainda não começou'}
              </h2>
              {cur ? (
                <p className="muted" style={{ margin: '6px 0 0' }}>
                  {open
                    ? cur.accepting
                      ? `Prova aberta até ${when(cur.endsAt)}`
                      : 'Prazo encerrado, apurando o resultado'
                    : `${STATUS[cur.status].label}. De ${date(cur.startsAt)} a ${date(cur.endsAt)}`}
                  {`, ${cur.participants} participante${cur.participants === 1 ? '' : 's'}`}
                </p>
              ) : null}
              {cur?.status === 'apuracao' ? (
                <p className="sm" style={{ marginTop: 10 }}>
                  O pódio aparece aqui depois que o resultado for homologado.
                </p>
              ) : null}
              {cur?.status === 'anulada' ? (
                <p className="sm" style={{ marginTop: 10 }}>
                  Resultado anulado: {cur.note}
                </p>
              ) : null}
              {!open && data.nextAt ? (
                <p className="sm" style={{ marginTop: 10 }}>
                  Próxima edição prevista para {date(data.nextAt)}.
                </p>
              ) : null}
              {cur?.mine ? (
                <Mine ed={cur} rounds={data.rounds} onReview={() => void openReview(cur.id)} />
              ) : null}
              {open?.accepting && !open.mine ? (
                <Button block style={{ marginTop: 12 }} onClick={() => setConfirming(true)}>
                  Fazer a prova
                </Button>
              ) : null}
            </div>

            <Card title="Como funciona">
              <ul className="mg-rules">
                <li>
                  {data.rounds} perguntas de conhecimentos gerais, {data.secondsPerRound} segundos cada. A
                  dificuldade é a mesma para todos.
                </li>
                <li>Uma prova por cidadão em cada edição. Começou, valeu.</li>
                <li>
                  Ganha quem acertar mais. No empate, vale o menor tempo, sem contar a leitura das correções.
                </li>
                <li>Cada resposta mostra na hora se você acertou, com a explicação.</li>
                <li>
                  É preciso acertar pelo menos {open?.minHitsPct ?? cur?.minHitsPct ?? 50}% para receber
                  prêmio.
                </li>
              </ul>
            </Card>

            <section>
              <h2 style={{ fontSize: 18, marginBottom: 12 }}>Prêmios</h2>
              <div className="podium">
                {(open?.prizes ?? data.nextPrizes).slice(0, 3).map((p, i) => (
                  <div key={i} className={`p${i + 1}`}>
                    <Medal size={26} color={MEDAL_COLOR[i] ?? 'var(--muted)'} />
                    <b>{money(p.cents).replace(',00', '')}</b>
                    <span className="sm">{p.pmc} PMC</span>
                    <i>{i + 1}º</i>
                  </div>
                ))}
              </div>
              {(open?.prizes ?? data.nextPrizes).slice(3).map((p, i) => (
                <div className="between" key={i} style={{ minHeight: 44 }}>
                  <span>{i + 4}º lugar</span>
                  <span className="sm">
                    {money(p.cents)}, {p.pmc} PMC
                  </span>
                </div>
              ))}
            </section>

            {isAdmin && !open ? (
              <Card title="Administração">
                <p className="sm">
                  Abrir uma edição agora usa o prazo e os prêmios da Configuração. Admins jogam fora da
                  classificação, porque têm acesso às perguntas.
                </p>
                <div className="mg-decide">
                  <Button variant="secondary" onClick={() => navigate('/admin/jogos')}>
                    Perguntas
                  </Button>
                  <Button disabled={busy} onClick={() => void openEdition()}>
                    Abrir edição
                  </Button>
                </div>
              </Card>
            ) : null}

            <div className="sec">Hall da Inteligência Nacional</div>
            {hall?.length ? (
              hall.map((e) => (
                <Card key={e.id} title={`${e.number}ª Copa, ${date(e.endsAt)}`} className="list">
                  {e.top.map((t) => (
                    <button
                      className="it"
                      style={{ width: '100%' }}
                      key={t.userId}
                      aria-label={`${t.nickname}, ${copaTitle(t.rank, e.number)}`}
                      onClick={() => navigate(`/c/${t.userId}`)}
                    >
                      {t.rank <= 3 ? (
                        <Medal size={20} color={MEDAL_COLOR[t.rank - 1]} />
                      ) : (
                        <span className="num sm" style={{ width: 20, textAlign: 'center' }}>
                          {t.rank}
                        </span>
                      )}
                      <div className="grow" style={{ textAlign: 'left' }}>
                        <div className="h">{t.nickname}</div>
                        <div className="sm">
                          {t.hits} de {data.rounds}, {secs(t.durationMs)}
                        </div>
                      </div>
                      {t.prizePmc ? <span className="num sm">{t.prizePmc} PMC</span> : null}
                    </button>
                  ))}
                </Card>
              ))
            ) : (
              <p className="sm" style={{ margin: 0 }}>
                Os campeões de cada edição ficam registrados aqui para sempre.
              </p>
            )}
          </>
        )}
      </main>

      <Sheet open={confirming} onClose={() => setConfirming(false)}>
        <div className="mga-form">
          <div className="h" style={{ fontSize: 18 }}>
            Começar a prova agora?
          </div>
          <p className="sm">
            <Clock size={13} /> São até{' '}
            {Math.ceil(((data?.rounds ?? 15) * (data?.secondsPerRound ?? 20)) / 60)} minutos seguidos. Você só
            tem uma chance nesta edição: se sair no meio, vale só o que já respondeu.
          </p>
          <Button block disabled={busy} onClick={() => void start()}>
            {busy ? 'Preparando…' : 'Começar'}
          </Button>
          <Button block variant="ghost" onClick={() => setConfirming(false)}>
            Agora não
          </Button>
        </div>
      </Sheet>

      <Sheet open={!!review} onClose={() => setReview(null)}>
        <div className="mga-form">
          <div className="h" style={{ fontSize: 18 }}>
            Minha prova
          </div>
          {review?.map((r, i) => {
            const right = r.chosen === r.correct;
            return (
              <div key={i} className={`mg-rev ${right ? 'ok' : 'bad'}`}>
                <div className="mg-rev-h">
                  {right ? <Check size={16} /> : <X size={16} />} {r.question}
                </div>
                <div className="sm">
                  Certa: {r.options[r.correct]}
                  {right ? '' : `, Sua: ${r.chosen === null ? 'sem resposta' : r.options[r.chosen]}`}
                </div>
                <div className="sm">{r.explanation}</div>
              </div>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}

function Mine({ ed, rounds, onReview }: { ed: Edition; rounds: number; onReview: () => void }) {
  const m = ed.mine!;
  return (
    <div style={{ marginTop: 12 }}>
      <div className="lbl">Minha prova</div>
      {m.finished ? (
        <div>
          {m.hits} de {rounds} acertos em {secs(m.durationMs)}
          {m.rank ? `, ${m.rank}º lugar` : ''}
        </div>
      ) : (
        <div className="sm">Prova iniciada e não entregue.</div>
      )}
      {m.eligible ? null : <div className="sm">Fora da classificação (administração).</div>}
      {m.finished && ed.status === 'aberta' ? (
        <div className="sm">A classificação e a prova comentada saem quando a edição terminar.</div>
      ) : null}
      {m.hasReview ? (
        <Button variant="ghost" style={{ marginTop: 8 }} onClick={onReview}>
          Ver correção
        </Button>
      ) : null}
    </div>
  );
}
