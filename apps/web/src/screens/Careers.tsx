import { buzz, play } from '../sound';
import { celebrate } from '../ui/celebrate';
import { Count } from '../ui/Finale';
import {
  ACCELERATOR_LABEL,
  careerSkillPoints,
  MISSIONS,
  salaryFor,
  rankTimeLeft,
  type AcceleratorKind,
  type CareerSkillRules,
  type Salaries,
} from '@nd/shared';
import {
  Award,
  Banknote,
  BookOpen,
  ChevronRight,
  Check,
  Clock,
  DoorOpen,
  Gamepad2,
  Gauge,
  GraduationCap,
  LibraryBig,
  Medal,
  Pause,
  Sparkles,
  Star,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { navigate, takeHash } from '../router';
import { money } from '../format';
import { TopBar } from '../shell';
import { refreshToday, useToday } from '../today';
import { Button, Card, Pill, ProgressBar, Spinner, useToast } from '../ui';
import { Act, ConfirmButton, Stat, useExplain } from '../ui/Hint';
import { SiteCard } from '../ui/WorkDay';
import { RankClock, type RankDays } from '../ui/RankClock';
import { CAREER_ART } from './career-art';
import { CareerMove, type CareerChangeInfo } from './CareerMove';
import { CareerSkills } from './CareerSkills';
import { MinigamePage, QuizPlay, type MinigameInfo, type QuizSession } from './Minigame';
import { waitMinimum } from './rounds';
import { GameThumb, Thumb } from '../ui/Art';

interface Promotion {
  nextRank: number | null;
  xp: { have: number; need: number; ok: boolean };
  days: RankDays;
  joinedAt: string | null;
  missions: { have: number; need: number; ok: boolean };
  exam: { ok: boolean; needPct: number; lastScore: number | null };
  vacancy: { ok: boolean; taken: number; slots: number; ahead: number };
  waiting: boolean;
  queued: boolean;
  eligible: boolean;
}
interface Career {
  id: string;
  name: string;
  description: string;
  accelerator: AcceleratorKind;
  ranks: string[];
  questions: number;
  member: {
    status: 'ativo' | 'licenca' | 'saiu';
    rank: number;
    rankName: string;
    xp: number;
    xpToday: Record<string, number>;
    nextXp: number | null;
    promotion: Promotion;
  } | null;
  admission: { score: number; passed: boolean } | null;
}
interface Round {
  question: string;
  options: string[];
}
interface Played {
  score: number;
  practice: boolean;
  accelerators: { kind: AcceleratorKind; units: number } | null;
  feedback: { chosen: number | null; correct: number; right: boolean; explanation: string }[];
}

interface Data {
  items: Career[];
  skills: string[];
  skillRules: CareerSkillRules;
  exam?: ExamInfo;
  /** A API antiga não manda. */
  salary?: SalaryInfo;
  change?: CareerChangeInfo;
}
interface SalaryInfo {
  table: Salaries;
  idleDays: number;
  /** Carreira que paga esta pessoa: o maior salário entre as ativas. */
  career: string | null;
  /** Salário guardado de uma carreira encerrada, enquanto a patente atual paga menos. */
  keptCents?: number | null;
}
interface ExamInfo {
  questions: number;
  admissionPct: number;
  retryHours: number;
  seconds: number;
}

type Mode = 'quiz' | 'admissao' | 'promocao';
const MODE_LABEL: Record<Mode, string> = {
  quiz: 'Quiz Profissional',
  admissao: 'Prova de admissão',
  promocao: 'Exame de promoção',
};

/** Carreiras e XP (doc 21): ingresso por prova, Quiz Profissional, exame e promoção. */
export function Careers() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [play, setPlay] = useState<{ career: Career; mode: Mode } | null>(null);
  const [sub, setSub] = useState<{ career: Career; view: 'library' | 'missions' | 'skills' } | null>(null);
  const [busy, setBusy] = useState(false);
  const explain = useExplain();
  const today = useToday();
  const [games, setGames] = useState<MinigameInfo[]>([]);
  const [game, setGame] = useState<MinigameInfo | null>(null);
  const loadGames = useCallback(
    () =>
      api<{ items: MinigameInfo[] }>('/minigames').then(({ items }) => {
        setGames(items);
        return items;
      }),
    [],
  );
  // `#missoes` ou `#missoes/<carreira>`: abre as missões de hoje da carreira pedida, ou da primeira ativa.
  const [wanted, setWanted] = useState(takeHash);
  useEffect(() => {
    if (!data || !wanted.startsWith('missoes')) return;
    setWanted('');
    const mine = data.items.filter((c) => c.member?.status === 'ativo');
    const c = mine.find((x) => x.id === wanted.split('/')[1]) ?? mine[0];
    if (c) setSub({ career: c, view: 'missions' });
  }, [data, wanted]);
  const load = useCallback(() => {
    api<Data>('/careers').then(setData);
    void loadGames().catch(() => setGames([]));
  }, [loadGames]);
  const gamesOf = (id: string, list = games) => list.filter((g) => g.career?.id === id && !g.locked);
  /** Entrou na carreira: mostra os jogos que acabaram de abrir. */
  const joined = async (c: Career) => {
    const list = gamesOf(c.id, await loadGames().catch(() => []));
    const g = list[0];
    if (g)
      explain({
        icon: <Gamepad2 />,
        title: `Você liberou ${list.map((x) => x.title).join(' e ')}`,
        text: `${list.length > 1 ? 'Os jogos' : 'O jogo'} da carreira ${c.name}. A primeira vitória do dia em cada um rende ${g.xp} XP, e ganhar cumpre a missão da carreira.`,
        action: { label: `Jogar ${g.title}`, run: () => setGame(g) },
      });
  };
  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
      load();
      void refreshToday();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (game)
    return (
      <MinigamePage
        game={game}
        onClose={() => {
          setGame(null);
          load();
          void refreshToday();
        }}
      />
    );
  if (sub?.view === 'skills' && data)
    return (
      <CareerSkills
        career={sub.career}
        xp={sub.career.member?.xp ?? 0}
        owned={data.skills}
        rules={data.skillRules}
        onLearned={load}
        onClose={() => setSub(null)}
      />
    );
  if (sub)
    return sub.view === 'library' ? (
      <Library career={sub.career} onClose={() => setSub(null)} />
    ) : (
      <Missions
        career={sub.career}
        onGame={(id) => setGame(games.find((g) => g.id === id) ?? null)}
        onQuiz={() => {
          setSub(null);
          setPlay({ career: sub.career, mode: 'quiz' });
        }}
        onClose={() => {
          setSub(null);
          load();
        }}
      />
    );
  const join = async (c: Career) => {
    const ok = await act(() => api(`/careers/${c.id}/join`, { method: 'POST' }), 'Você entrou na carreira');
    if (ok) void joined(c);
    return ok;
  };
  if (play)
    return (
      <Exam
        career={play.career}
        mode={play.mode}
        passPct={
          play.mode === 'admissao'
            ? data?.exam?.admissionPct
            : play.mode === 'promocao'
              ? play.career.member?.promotion.exam.needPct
              : undefined
        }
        retryHours={data?.exam?.retryHours}
        onJoin={async () => {
          if (await join(play.career)) setPlay(null);
        }}
        onClose={() => {
          setPlay(null);
          load();
        }}
      />
    );

  /** Missões prontas para resgatar: a mesma conta do número no menu. */
  const readyMissions = (id: string) =>
    MISSIONS.filter((m) => m.career === id && today?.items.some((i) => i.id === `missao:${m.id}`)).length;
  const freePoints = (c: Career) =>
    careerSkillPoints(c.member?.xp ?? 0, data?.skills ?? [], c.id, data!.skillRules).free;
  return (
    <>
      <TopBar title="Carreiras" back />
      <main className="page">
        {data ? (
          <p className="sm">
            {data.items.some((c) => c.member)
              ? 'Dá para ter mais de uma carreira. Entrar em outra não tira você da atual.'
              : 'Escolha uma carreira e faça a prova. É opcional, e XP não se compra.'}
          </p>
        ) : null}
        {data?.change?.served.length ? (
          <CareerMove
            change={data.change}
            careers={data.items.map((c) => ({
              id: c.id,
              name: c.name,
              xp: c.member?.status === 'ativo' ? c.member.xp : null,
            }))}
            busy={busy}
            onMove={(id, name) =>
              act(() => api(`/careers/${id}/move`, { method: 'POST' }), `Seu XP agora é de ${name}`)
            }
          />
        ) : null}
        {!data ? (
          <Spinner />
        ) : (
          [...data.items]
            // As suas carreiras primeiro.
            .sort((a, b) => Number(b.member?.status === 'ativo') - Number(a.member?.status === 'ativo'))
            .map((c) => (
              <Card key={c.id}>
                <div className="row" style={{ marginBottom: 12, alignItems: 'flex-start' }}>
                  <div className="grow">
                    <h2 style={{ fontSize: 20 }}>{c.name}</h2>
                    <div className="sm" style={{ marginTop: 4 }}>
                      {c.member?.status === 'ativo' ? c.member.rankName : c.description}
                    </div>
                    {data.salary && c.member?.status !== 'ativo' && salaryFor(data.salary.table, c.id, 4) ? (
                      <div className="sm" style={{ marginTop: 4 }}>
                        Salário de {money(salaryFor(data.salary.table, c.id, 0))} a{' '}
                        {money(salaryFor(data.salary.table, c.id, 4))} por dia
                      </div>
                    ) : null}
                  </div>
                  <Thumb id={CAREER_ART[c.id] ?? 'escola'} size={64} />
                </div>
                {c.member && c.member.status === 'ativo' ? (
                  <>
                    <ProgressBar
                      value={c.member.xp}
                      max={c.member.nextXp ?? Math.max(1, c.member.xp)}
                      label="XP"
                      right={c.member.nextXp ? `${c.member.xp} de ${c.member.nextXp}` : c.member.xp}
                    />
                    <RankClock
                      days={c.member.promotion.days}
                      joinedAt={c.member.promotion.joinedAt}
                      onReady={load}
                    />
                    <PromotionStats p={c.member.promotion} />
                    {data.salary ? (
                      <div className="list" style={{ marginTop: 8 }}>
                        <SalaryLine c={c} pay={data.salary} />
                      </div>
                    ) : null}
                    {gamesOf(c.id).length ? (
                      <div className="list" style={{ marginTop: 8 }}>
                        {gamesOf(c.id).map((g) => (
                          <button className="it" key={g.id} onClick={() => setGame(g)}>
                            <GameThumb id={g.id} size={60} />
                            <span className="grow">
                              <span className="h">{g.title}</span>
                              <span className="sm" style={{ display: 'block' }}>
                                {g.paidLeft ? `${g.xp} XP e a missão de hoje` : 'XP de hoje garantido'}
                              </span>
                            </span>
                            <Gamepad2 size={20} color="var(--muted)" />
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <div className="tiles" style={{ margin: '12px 0' }}>
                      <Act
                        className="tile"
                        direct
                        info={{
                          icon: <BookOpen />,
                          title: 'Quiz Profissional',
                          text: 'Perguntas da carreira. A primeira partida do dia dá XP e acelerador; as outras são treino.',
                          rows: [
                            { icon: <Gauge />, label: 'Prêmio', value: ACCELERATOR_LABEL[c.accelerator] },
                          ],
                          action: { label: 'Jogar', run: () => setPlay({ career: c, mode: 'quiz' }) },
                        }}
                      >
                        <BookOpen /> Quiz
                      </Act>
                      <Act
                        className="tile"
                        direct
                        info={{
                          icon: <Target />,
                          title: 'Missões do dia',
                          text: 'Tarefas da carreira que o servidor confere no que você fez no jogo. Dão XP e contam para a promoção.',
                          action: { label: 'Abrir', run: () => setSub({ career: c, view: 'missions' }) },
                        }}
                      >
                        <Target />
                        <span>
                          Missões
                          {readyMissions(c.id) ? <b className="tile-n">{readyMissions(c.id)}</b> : null}
                        </span>
                      </Act>
                      <Act
                        className="tile"
                        direct
                        info={{
                          icon: <LibraryBig />,
                          title: 'Biblioteca',
                          text: 'Leia, responda uma pergunta e ganhe XP uma vez por conteúdo.',
                          action: { label: 'Abrir', run: () => setSub({ career: c, view: 'library' }) },
                        }}
                      >
                        <LibraryBig /> Ler
                      </Act>
                      <Act
                        className="tile"
                        direct
                        info={{
                          icon: <Sparkles />,
                          title: 'Habilidades',
                          text:
                            c.id === 'militar'
                              ? 'A árvore militar fica no Conflito, na aba Evolução.'
                              : 'Use os pontos do seu XP para melhorar empresas, obras, pesquisa e estudo.',
                          action: {
                            label: 'Abrir',
                            run: () =>
                              c.id === 'militar'
                                ? navigate('/conflito')
                                : setSub({ career: c, view: 'skills' }),
                          },
                        }}
                      >
                        <Sparkles />
                        <span>
                          Árvore
                          {c.id !== 'militar' && freePoints(c) ? (
                            <b className="tile-n">{freePoints(c)}</b>
                          ) : null}
                        </span>
                      </Act>
                    </div>
                    <div className="row" style={{ gap: 8 }}>
                      <div className="grow">
                        <PromoteButton
                          c={c}
                          info={data.exam}
                          busy={busy}
                          exam={() => setPlay({ career: c, mode: 'promocao' })}
                          promote={() =>
                            act(() => api(`/careers/${c.id}/promote`, { method: 'POST' }), 'Promovido!')
                          }
                        />
                      </div>
                      <Act
                        className="act quiet"
                        disabled={busy}
                        info={{
                          icon: <Pause />,
                          title: 'Pedir licença',
                          text: 'Você para de ganhar XP e as habilidades desta carreira deixam de valer. O histórico fica guardado e dá para voltar sem nova prova.',
                          action: {
                            label: 'Pedir licença',
                            danger: true,
                            run: () =>
                              act(
                                () =>
                                  api(`/careers/${c.id}/status`, {
                                    method: 'POST',
                                    body: { status: 'licenca' },
                                  }),
                                'Licença registrada',
                              ),
                          },
                        }}
                      />
                    </div>
                  </>
                ) : c.member ? (
                  <>
                    <p className="sm">
                      Você está {c.member.status === 'licenca' ? 'de licença' : 'fora'} ({c.member.rankName}).
                      O histórico fica guardado.
                    </p>
                    <Button
                      block
                      disabled={busy}
                      onClick={() =>
                        act(() => api(`/careers/${c.id}/join`, { method: 'POST' }), 'Bem-vindo de volta')
                      }
                    >
                      Retornar à carreira
                    </Button>
                  </>
                ) : (
                  <>
                    {c.admission ? (
                      <p className="sm">
                        Última prova: {c.admission.score}% ({c.admission.passed ? 'aprovado' : 'reprovado'}).
                      </p>
                    ) : null}
                    <ConfirmButton
                      disabled={busy}
                      variant={c.admission?.passed ? 'primary' : 'secondary'}
                      info={
                        c.admission?.passed
                          ? {
                              icon: <DoorOpen />,
                              title: `Entrar em ${c.name}`,
                              text: 'Você começa na primeira patente e continua nas carreiras que já tem. Dá para pedir licença quando quiser.',
                              rows: [{ icon: <Medal />, label: 'Primeira patente', value: c.ranks[0] }],
                              action: {
                                label: 'Entrar',
                                run: () => void join(c),
                              },
                            }
                          : {
                              icon: <GraduationCap />,
                              title: 'Prova de admissão',
                              text: 'Perguntas sobre a carreira. Fazer a prova não custa nada e não tira você de outra carreira.',
                              rows: data.exam ? examRows(data.exam, data.exam.admissionPct) : undefined,
                              blocked:
                                c.questions < 10
                                  ? 'Esta carreira ainda não tem perguntas suficientes.'
                                  : null,
                              action: {
                                label: 'Começar',
                                run: () => setPlay({ career: c, mode: 'admissao' }),
                              },
                            }
                      }
                    >
                      {c.admission?.passed ? 'Entrar na carreira' : 'Fazer a prova'}
                    </ConfirmButton>
                  </>
                )}
              </Card>
            ))
        )}
      </main>
    </>
  );
}

/** O que falta para a próxima patente, em ícones: verde é cumprido. */
function PromotionStats({ p }: { p: Promotion }) {
  if (p.nextRank === null) return null;
  return (
    <div className="stats" style={{ marginTop: 12 }}>
      <Stat
        icon={<Target />}
        label="Missões na patente"
        value={`${p.missions.have}/${p.missions.need}`}
        tone={p.missions.ok ? 'ok' : undefined}
        text="Missões diárias cumpridas desde que você chegou a esta patente."
      />
      <Stat
        icon={<GraduationCap />}
        label="Exame de promoção"
        value={p.exam.ok ? 'Feito' : `${p.exam.needPct}%`}
        tone={p.exam.ok ? 'ok' : undefined}
        text={
          p.exam.lastScore === null
            ? 'Nota mínima para subir de patente.'
            : `Nota mínima para subir. Sua última nota: ${p.exam.lastScore}%.`
        }
      />
      <Stat
        icon={<Users />}
        label="Vaga"
        value={p.vacancy.slots ? `${p.vacancy.taken}/${p.vacancy.slots}` : 'Livre'}
        tone={p.vacancy.ok ? 'ok' : 'danger'}
        text="As patentes mais altas têm um número limitado de vagas. Quem cumpre tudo entra na fila, por ordem de chegada, sem perder XP nem a aprovação no exame."
      />
    </div>
  );
}

/** Salário de hoje e o da próxima patente. Quem tem duas carreiras recebe só o maior. */
function SalaryLine({ c, pay }: { c: Career; pay: SalaryInfo }) {
  const explain = useExplain();
  const rank = c.member!.rank;
  const now = salaryFor(pay.table, c.id, rank);
  const next = salaryFor(pay.table, c.id, rank + 1);
  if (!now && !next) return null;
  const mine = pay.career === c.id;
  const kept = mine ? pay.keptCents : null;
  return (
    <button
      className="it salary"
      onClick={() =>
        explain({
          icon: <Banknote />,
          title: 'Salário da carreira',
          text: `Cai na carteira todo dia, logo depois da meia-noite, mesmo sem jogar.${
            pay.idleDays ? ` Pausa depois de ${pay.idleDays} dias sem abrir o jogo.` : ''
          }${kept ? ` O valor da sua carreira anterior continua até a nova patente pagar mais.` : ''} Quem tem mais de uma carreira recebe só o maior salário. Conta para o Imposto de Renda.`,
          rows: c.ranks.map((name, i) => ({
            icon: i === rank ? <Star /> : <Banknote />,
            label: name,
            value: money(salaryFor(pay.table, c.id, i)),
          })),
        })
      }
    >
      <Banknote size={22} color="var(--muted)" />
      <span className="grow">
        <span className="h">
          {mine ? `${money(kept ?? now)} por dia` : 'Você recebe pela outra carreira'}
        </span>
        <span className="sm" style={{ display: 'block' }}>
          {!mine
            ? `Esta paga ${money(now)} por dia. Vale o maior salário`
            : kept
              ? 'Salário mantido até a nova patente pagar mais'
              : next
                ? `Na próxima patente, ${money(next)}`
                : 'O maior salário desta carreira'}
        </span>
      </span>
      <ChevronRight size={18} color="var(--muted)" />
    </button>
  );
}

/** Um botão só: exame enquanto ele falta, depois a promoção com o que ainda falta explicado. */
function PromoteButton({
  c,
  info,
  busy,
  exam,
  promote,
}: {
  c: Career;
  info?: ExamInfo;
  busy: boolean;
  exam: () => void;
  promote: () => Promise<boolean>;
}) {
  const p = c.member!.promotion;
  if (p.nextRank === null)
    return (
      <span className="sm">
        <Star size={14} /> Patente máxima
      </span>
    );
  const name = c.ranks[p.nextRank]!;
  if (!p.exam.ok)
    return (
      <ConfirmButton
        variant="secondary"
        disabled={busy}
        info={{
          icon: <GraduationCap />,
          title: 'Exame de promoção',
          text: `Para chegar a ${name}.`,
          rows: info ? examRows(info, p.exam.needPct) : undefined,
          action: { label: 'Começar exame', run: exam },
        }}
      >
        Exame
      </ConfirmButton>
    );
  const missing = [
    p.xp.ok ? null : `${p.xp.need - p.xp.have} XP`,
    p.missions.ok ? null : `${p.missions.need - p.missions.have} missão(ões)`,
    p.days.ok ? null : `${rankTimeLeft(Date.parse(p.days.readyAt!) - Date.now())} na patente`,
  ].filter(Boolean);
  if (p.waiting && p.queued)
    return (
      <span className="sm">
        <Users size={14} /> Habilitado, aguardando vaga
        {p.vacancy.ahead ? ` (${p.vacancy.ahead} na frente)` : ''}
      </span>
    );
  if (p.waiting)
    return (
      <ConfirmButton
        disabled={busy}
        info={{
          icon: <Users />,
          title: `Fila para ${name}`,
          text: 'Você cumpriu tudo, mas não há vaga agora. Na fila, a promoção sai sozinha quando a vaga abrir. Seu XP e sua aprovação continuam valendo.',
          action: { label: 'Entrar na fila', run: promote },
        }}
      >
        Entrar na fila
      </ConfirmButton>
    );
  return (
    <ConfirmButton
      disabled={busy}
      info={{
        icon: <Award />,
        title: `Promoção a ${name}`,
        text: 'A nova patente fica registrada na sua carreira.',
        blocked: missing.length ? `Falta: ${missing.join(', ')}.` : null,
        action: { label: 'Promover', run: promote },
      }}
    >
      Promover
    </ConfirmButton>
  );
}

/** O tamanho da prova antes de começar. */
const examRows = (e: ExamInfo, pct: number) => [
  { icon: <BookOpen />, label: 'Perguntas', value: e.questions },
  { icon: <Clock />, label: 'Tempo total', value: `${Math.round(e.seconds / 60)} min` },
  { icon: <Target />, label: 'Para passar', value: `${pct}%` },
  { icon: <Pause />, label: 'Se não passar', value: `Espera ${e.retryHours} h` },
];

function Exam({
  career,
  mode,
  passPct,
  retryHours,
  onJoin,
  onClose,
}: {
  career: Career;
  mode: Mode;
  /** Nota mínima da prova; o Quiz Profissional não tem. */
  passPct?: number;
  retryHours?: number;
  onJoin: () => Promise<void>;
  onClose: () => void;
}) {
  const toast = useToast();
  const [game, setGame] = useState<{
    id: string;
    rounds: Round[];
    session: QuizSession;
  } | null>(null);
  const answered = useRef(false);
  const explain = useExplain();
  const [result, setResult] = useState<Played | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<QuizSession>(`/activities/carreira.${mode}.${career.id}/sessions`, {
      method: 'POST',
    })
      .then((s) =>
        setGame({
          id: s.sessionId,
          rounds: s.public.rounds,
          session: s,
        }),
      )
      .catch((e) => {
        toast(e instanceof ApiError ? e.message : 'Não foi possível começar', 'danger');
        onClose();
      });
  }, []);

  const send = async (how: 'finish' | 'leave', body: object) => {
    if (!game) return;
    setBusy(true);
    try {
      if (how === 'finish') await waitMinimum(game.session);
      const r = await api<Played>(`/sessions/${game.id}/${how}`, { body });
      setResult(r);
      const passed = passPct === undefined ? r.score === 100 : r.score >= passPct;
      play(passed ? 'conquista' : passPct === undefined ? 'certo' : 'aviso');
      if (passed) celebrate(passPct === undefined ? 'pequeno' : undefined);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const playing = !!game && !result && !busy;
  const leave = () => {
    if (!playing || !answered.current) return onClose();
    explain({
      icon: <DoorOpen />,
      title: mode === 'quiz' ? 'Parar o quiz?' : mode === 'admissao' ? 'Parar a prova?' : 'Parar o exame?',
      text: `Vale o que você já respondeu. As perguntas que faltam ficam em branco${mode === 'quiz' ? '' : ' e contam na nota'}.`,
      action: { label: 'Parar', danger: true, run: () => void send('leave', {}) },
    });
  };
  return (
    <>
      <TopBar title={MODE_LABEL[mode]} subtitle={career.name} back={leave} />
      <main className="page">
        {!game || busy ? (
          <Spinner />
        ) : result ? (
          <Card
            title={
              <>
                {passPct === undefined
                  ? ''
                  : result.score >= passPct
                    ? 'Você passou! '
                    : 'Ainda não foi desta vez. '}
                Nota <Count to={result.score} show={(n) => `${n}%`} />
              </>
            }
          >
            {passPct === undefined ? null : (
              <p className="sm">
                {result.score < passPct
                  ? `A nota mínima é ${passPct}%. Dá para tentar de novo${retryHours ? ` em ${retryHours} horas` : ' mais tarde'}. Veja abaixo o que errou.`
                  : mode === 'admissao'
                    ? `Falta só entrar. Você começa como ${career.ranks[0]} e continua nas carreiras que já tem.`
                    : 'Exame cumprido. Ele fica guardado até você completar o resto da promoção.'}
              </p>
            )}
            {mode === 'admissao' && passPct !== undefined && result.score >= passPct ? (
              <Button block style={{ margin: '4px 0 12px' }} onClick={() => void onJoin()}>
                Entrar na carreira
              </Button>
            ) : null}
            {result.practice ? <p className="sm">Partida de treino: sem XP e sem acelerador.</p> : null}
            {result.accelerators ? (
              <p className="sm">
                +{result.accelerators.units} acelerador(es) de {ACCELERATOR_LABEL[result.accelerators.kind]}
              </p>
            ) : null}
            {result.feedback.map((f, i) => (
              <div className="sm" key={i} style={{ margin: '6px 0' }}>
                {f.right ? '✓' : '✗'} {game.rounds[i]!.question}
                <br />
                <span style={{ color: 'var(--muted)' }}>{f.explanation}</span>
              </div>
            ))}
            <Button
              block
              variant={mode === 'admissao' && result.score >= (passPct ?? 101) ? 'ghost' : 'primary'}
              onClick={onClose}
            >
              Voltar às carreiras
            </Button>
          </Card>
        ) : (
          <div className="stack" style={{ gap: 20 }}>
            <QuizPlay
              session={game.session}
              onAnswered={() => (answered.current = true)}
              onDone={(submission) => void send('finish', { submission })}
            />
          </div>
        )}
      </main>
    </>
  );
}

interface LibItem {
  id: string;
  kind: string;
  title: string;
  done: boolean;
  xp: number;
}
interface LibOpen {
  id: string;
  title: string;
  body: string;
  question: string;
  options: string[];
  done: boolean;
  readSeconds: number;
}

/** Biblioteca: leia, responda a pergunta de compreensão e ganhe XP uma vez por conteúdo. */
function Library({ career, onClose }: { career: Career; onClose: () => void }) {
  const toast = useToast();
  const [items, setItems] = useState<LibItem[] | null>(null);
  const [open, setOpen] = useState<LibOpen | null>(null);
  const [msg, setMsg] = useState('');
  const [mark, setMark] = useState<{ option: string; right: boolean; text: string } | null>(null);
  const load = useCallback(() => {
    api<{ items: LibItem[] }>(`/careers/${career.id}/library`).then((r) => setItems(r.items));
  }, [career.id]);
  useEffect(load, [load]);

  const choose = async (o: string) => {
    if (!open || mark?.right) return;
    try {
      const r = await api<{ right: boolean; xpGranted: number; capped: boolean; explanation: string }>(
        `/library/${open.id}/complete`,
        { method: 'POST', body: { answer: o } },
      );
      play(r.right ? 'certo' : 'erro');
      buzz(r.right ? 12 : [30, 40, 30]);
      setMsg(
        !r.right
          ? 'Releia o texto e tente de novo.'
          : r.capped
            ? 'O teto de XP da Biblioteca de hoje acabou: conclua amanhã para receber o XP.'
            : '',
      );
      setMark({ option: o, right: r.right, text: r.right ? r.explanation : '' });
      if (r.right && !r.capped) toast(`+${r.xpGranted} XP`, 'ok');
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'Não foi possível concluir');
    }
  };

  return (
    <>
      <TopBar title="Biblioteca" subtitle={career.name} back={onClose} />
      <main className="page">
        {open ? (
          <Card title={open.title}>
            <p style={{ whiteSpace: 'pre-line' }}>{open.body}</p>
            <p className="lbl" style={{ marginTop: 12 }}>
              {open.question}
            </p>
            {open.done ? null : (
              <p className="sm">
                Leia com calma: a resposta vale a partir de {open.readSeconds} s de leitura.
              </p>
            )}
            <div className="mg-options">
              {open.options.map((o, k) => {
                const state =
                  mark?.option === o ? (mark.right ? 'right' : 'wrong') : mark?.right ? 'off' : '';
                return (
                  <button
                    key={o}
                    data-som="proprio"
                    className={`mg-opt ${state}`}
                    aria-disabled={mark?.right || undefined}
                    onClick={() => void choose(o)}
                  >
                    <span className="mg-letter">{'ABCD'[k]}</span>
                    <span className="grow">{o}</span>
                    {state === 'right' ? (
                      <Check size={20} aria-label="Certa" />
                    ) : state === 'wrong' ? (
                      <X size={20} aria-label="Errada" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            {mark ? (
              <div
                className={`mg-verdict ${mark.right ? 'ok' : 'bad'}`}
                style={{ marginTop: 14 }}
                role="status"
              >
                <b>
                  {mark.right ? <Check size={22} /> : <X size={22} />}
                  {mark.right ? 'Você acertou!' : 'Você errou'}
                </b>
                {mark.text ? <p style={{ margin: 0 }}>{mark.text}</p> : null}
              </div>
            ) : null}
            {msg ? <p className="sm">{msg}</p> : null}
            <Button
              block
              variant="ghost"
              style={{ marginTop: 8 }}
              onClick={() => {
                setOpen(null);
                setMsg('');
                setMark(null);
                load();
              }}
            >
              Voltar
            </Button>
          </Card>
        ) : !items ? (
          <Spinner />
        ) : (
          <>
            <Card className="list">
              {items.map((i) => (
                <button
                  key={i.id}
                  className="it"
                  style={{ width: '100%' }}
                  onClick={() => api<LibOpen>(`/library/${i.id}`).then(setOpen)}
                >
                  <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
                    {i.title}
                    <div className="sm">{i.kind}</div>
                  </div>
                  {i.done ? <Pill tone="ok">Concluído</Pill> : <Pill tone="gold">+{i.xp} XP</Pill>}
                </button>
              ))}
            </Card>
          </>
        )}
      </main>
    </>
  );
}

interface MissionItem {
  id: string;
  title: string;
  description: string;
  target: number;
  have: number;
  ready: boolean;
  claimed: boolean;
  /** Onde se cumpre; null é o Quiz Profissional desta tela. */
  route: string | null;
  /** Jogos da carreira, que também cumprem a missão. */
  games?: { id: string; title: string }[];
  blocked: string | null;
  xp: number;
  rewardCents: number;
}

/** Missões profissionais do dia: o servidor confere o que você fez no jogo. */
function Missions({
  career,
  onQuiz,
  onGame,
  onClose,
}: {
  career: Career;
  onQuiz: () => void;
  onGame: (id: string) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const today = useToday();
  const [items, setItems] = useState<MissionItem[] | null>(null);
  const load = useCallback(() => {
    api<{ items: MissionItem[] }>(`/careers/${career.id}/missions`).then((r) => setItems(r.items));
  }, [career.id]);
  useEffect(load, [load]);
  const claim = async (id: string) => {
    try {
      const r = await api<{ xpGranted: number; capped: boolean; rewardCents: number }>(
        `/missions/${id}/claim`,
        {
          method: 'POST',
        },
      );
      const got = [r.xpGranted ? `+${r.xpGranted} XP` : '', r.rewardCents ? `+${money(r.rewardCents)}` : ''];
      toast(got.filter(Boolean).join(' e ') || 'Missão cumprida (tetos do dia atingidos)', 'ok');
      load();
      void refreshToday();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    }
  };
  return (
    <>
      <TopBar title="Missões" subtitle={career.name} back={onClose} />
      <main className="page">
        {!items ? (
          <Spinner />
        ) : (
          <>
            {today?.site && today.site.done < today.site.need ? (
              <SiteCard site={today.site} waiting={items.some((m) => m.ready && !m.claimed)} />
            ) : null}
            <Card className="list">
              {items.map((m) => (
                <div className="it" key={m.id} style={{ alignItems: 'flex-start' }}>
                  <div className="grow">
                    <div className="h">{m.title}</div>
                    <div className="sm">{m.description}</div>
                    <ProgressBar
                      value={m.have}
                      max={m.target}
                      label="Progresso"
                      right={`${m.have}/${m.target}`}
                    />
                    <div className="sm" style={{ marginTop: 6 }}>
                      {m.blocked ??
                        ([m.xp ? `+${m.xp} XP` : '', m.rewardCents ? money(m.rewardCents) : '']
                          .filter(Boolean)
                          .join(' e ') ||
                          'Conta para a promoção')}
                    </div>
                    {m.games?.length && !m.ready && !m.claimed ? (
                      <div className="sm">
                        Ou ganhe uma partida de{' '}
                        {m.games.map((g, i) => (
                          <span key={g.id}>
                            {i ? ' ou ' : ''}
                            <button className="linkish" onClick={() => onGame(g.id)}>
                              {g.title}
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  {m.claimed ? (
                    <Pill tone="ok">Cumprida</Pill>
                  ) : (
                    <Button
                      variant={m.ready ? 'primary' : 'secondary'}
                      onClick={() => (m.ready ? claim(m.id) : m.route ? navigate(m.route) : onQuiz())}
                    >
                      {m.ready ? 'Resgatar' : m.route ? 'Ir' : 'Jogar'}
                    </Button>
                  )}
                </div>
              ))}
            </Card>
          </>
        )}
      </main>
    </>
  );
}
