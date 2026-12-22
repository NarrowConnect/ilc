import { ACCELERATOR_LABEL, type AcceleratorKind } from '@nd/shared';
import { Award, BookOpen, Check, GraduationCap, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { TopBar } from '../shell';
import { refreshToday } from '../today';
import { Button, Card, Pill, ProgressBar, Spinner, useToast } from '../ui';

interface Promotion {
  nextRank: number | null;
  xp: { have: number; need: number; ok: boolean };
  days: { have: number; need: number; ok: boolean };
  missions: { have: number; need: number; ok: boolean };
  exam: { ok: boolean; needPct: number; lastScore: number | null };
  vacancy: { ok: boolean; taken: number; slots: number };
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

type Mode = 'quiz' | 'admissao' | 'promocao';
const MODE_LABEL: Record<Mode, string> = {
  quiz: 'Quiz Profissional',
  admissao: 'Prova de admissão',
  promocao: 'Exame de promoção',
};

/** Carreiras e XP (doc 21): ingresso por prova, Quiz Profissional, exame e promoção. */
export function Careers() {
  const toast = useToast();
  const [data, setData] = useState<{ items: Career[] } | null>(null);
  const [play, setPlay] = useState<{ career: Career; mode: Mode } | null>(null);
  const [sub, setSub] = useState<{ career: Career; view: 'library' | 'missions' } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    api<{ items: Career[] }>('/careers').then(setData);
  }, []);
  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
      load();
      void refreshToday();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    } finally {
      setBusy(false);
    }
  };

  if (sub)
    return sub.view === 'library' ? (
      <Library career={sub.career} onClose={() => setSub(null)} />
    ) : (
      <Missions
        career={sub.career}
        onClose={() => {
          setSub(null);
          load();
        }}
      />
    );
  if (play)
    return (
      <Exam
        career={play.career}
        mode={play.mode}
        onClose={() => {
          setPlay(null);
          load();
        }}
      />
    );

  return (
    <>
      <TopBar title="Carreiras" subtitle="Academia Nacional e XP" back />
      <main className="page">
        <Card>
          <p className="sm">
            A carreira é opcional. Entre por uma prova de admissão, ganhe XP com o Quiz Profissional e o
            trabalho, e suba de patente com o exame de promoção. XP não é moeda e não se compra.
          </p>
        </Card>
        {!data ? (
          <Spinner />
        ) : (
          data.items.map((c) => (
            <Card key={c.id} title={c.name}>
              <p className="sm">{c.description}</p>
              {c.member && c.member.status === 'ativo' ? (
                <>
                  <div style={{ margin: '8px 0' }}>
                    <Pill tone="gold">{c.member.rankName}</Pill>
                  </div>
                  <ProgressBar
                    value={c.member.xp}
                    max={c.member.nextXp ?? Math.max(1, c.member.xp)}
                    label="XP"
                    right={
                      c.member.nextXp
                        ? `${c.member.xp}/${c.member.nextXp}`
                        : `${c.member.xp} (patente máxima)`
                    }
                  />
                  <PromotionList p={c.member.promotion} />
                  <div className="grid2" style={{ marginTop: 8 }}>
                    <Button variant="ghost" onClick={() => setPlay({ career: c, mode: 'quiz' })}>
                      <BookOpen size={16} /> Quiz ({ACCELERATOR_LABEL[c.accelerator]})
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={c.member.promotion.nextRank === null}
                      onClick={() => setPlay({ career: c, mode: 'promocao' })}
                    >
                      <GraduationCap size={16} /> Exame
                    </Button>
                  </div>
                  <div className="grid2" style={{ marginTop: 8 }}>
                    <Button variant="ghost" onClick={() => setSub({ career: c, view: 'library' })}>
                      Biblioteca
                    </Button>
                    <Button variant="ghost" onClick={() => setSub({ career: c, view: 'missions' })}>
                      Missões
                    </Button>
                  </div>
                  <Button
                    block
                    style={{ marginTop: 8 }}
                    disabled={busy || !c.member.promotion.eligible}
                    onClick={() =>
                      act(() => api(`/careers/${c.id}/promote`, { method: 'POST' }), 'Promovido!')
                    }
                  >
                    <Award size={16} /> Promover
                  </Button>
                  <Button
                    block
                    variant="ghost"
                    style={{ marginTop: 8 }}
                    disabled={busy}
                    onClick={() =>
                      act(
                        () => api(`/careers/${c.id}/status`, { method: 'POST', body: { status: 'licenca' } }),
                        'Licença registrada',
                      )
                    }
                  >
                    Pedir licença
                  </Button>
                </>
              ) : c.member ? (
                <>
                  <p className="sm">
                    Você está {c.member.status === 'licenca' ? 'de licença' : 'fora'} ({c.member.rankName}). O
                    histórico fica guardado.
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
                  <div className="grid2" style={{ marginTop: 8 }}>
                    <Button
                      variant="ghost"
                      disabled={c.questions < 10}
                      onClick={() => setPlay({ career: c, mode: 'admissao' })}
                    >
                      Prova de admissão
                    </Button>
                    <Button
                      disabled={busy || !c.admission?.passed}
                      onClick={() =>
                        act(() => api(`/careers/${c.id}/join`, { method: 'POST' }), 'Você entrou na carreira')
                      }
                    >
                      Ingressar
                    </Button>
                  </div>
                </>
              )}
            </Card>
          ))
        )}
      </main>
    </>
  );
}

function PromotionList({ p }: { p: Promotion }) {
  if (p.nextRank === null) return <p className="sm">Você está na patente mais alta.</p>;
  const row = (ok: boolean, text: string) => (
    <div className="sm" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      {ok ? <Check size={14} color="var(--ok, #4ade80)" /> : <X size={14} color="var(--muted)" />} {text}
    </div>
  );
  return (
    <div style={{ marginTop: 8 }}>
      <div className="lbl">Para a próxima patente</div>
      {row(p.xp.ok, `XP ${p.xp.have}/${p.xp.need}`)}
      {row(p.missions.ok, `Missões na patente ${p.missions.have}/${p.missions.need}`)}
      {row(p.days.ok, `Tempo na patente ${p.days.have}/${p.days.need} dia(s)`)}
      {row(p.exam.ok, `Exame de promoção (mínimo ${p.exam.needPct}%)`)}
      {row(p.vacancy.ok, p.vacancy.slots ? `Vaga ${p.vacancy.taken}/${p.vacancy.slots}` : 'Vagas sem limite')}
    </div>
  );
}

function Exam({ career, mode, onClose }: { career: Career; mode: Mode; onClose: () => void }) {
  const toast = useToast();
  const [game, setGame] = useState<{ id: string; rounds: Round[] } | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [result, setResult] = useState<Played | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ sessionId: string; public: { rounds: Round[] } }>(
      `/activities/carreira.${mode}.${career.id}/sessions`,
      {
        method: 'POST',
      },
    )
      .then((s) => setGame({ id: s.sessionId, rounds: s.public.rounds }))
      .catch((e) => {
        toast(e instanceof ApiError ? e.message : 'Não foi possível começar', 'danger');
        onClose();
      });
  }, []);

  const answer = async (i: number) => {
    if (!game) return;
    const next = [...answers, i];
    setAnswers(next);
    if (next.length < game.rounds.length) return;
    setBusy(true);
    try {
      setResult(
        await api<Played>(`/sessions/${game.id}/finish`, {
          method: 'POST',
          body: { submission: { answers: next } },
        }),
      );
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const round = game && !result ? game.rounds[answers.length] : null;
  return (
    <>
      <TopBar title={MODE_LABEL[mode]} subtitle={career.name} />
      <main className="page">
        {!game ? (
          <Spinner />
        ) : result ? (
          <Card title={`Nota ${result.score}%`}>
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
            <Button block onClick={onClose}>
              Voltar às carreiras
            </Button>
          </Card>
        ) : round ? (
          <Card>
            <ProgressBar
              value={answers.length}
              max={game.rounds.length}
              label={`Questão ${answers.length + 1}`}
            />
            <p style={{ margin: '12px 0' }}>{round.question}</p>
            <div className="stack">
              {round.options.map((o, i) => (
                <Button
                  key={i}
                  variant="ghost"
                  disabled={busy}
                  onClick={() => answer(i)}
                  style={{ textAlign: 'left' }}
                >
                  {o}
                </Button>
              ))}
            </div>
          </Card>
        ) : null}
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
}

/** Biblioteca: leia, responda a pergunta de compreensão e ganhe XP uma vez por conteúdo. */
function Library({ career, onClose }: { career: Career; onClose: () => void }) {
  const toast = useToast();
  const [items, setItems] = useState<LibItem[] | null>(null);
  const [open, setOpen] = useState<LibOpen | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => {
    api<{ items: LibItem[] }>(`/careers/${career.id}/library`).then((r) => setItems(r.items));
  }, [career.id]);
  useEffect(load, [load]);

  const choose = async (o: string) => {
    if (!open) return;
    try {
      const r = await api<{ right: boolean; xpGranted: number; capped: boolean; explanation: string }>(
        `/library/${open.id}/complete`,
        { method: 'POST', body: { answer: o } },
      );
      if (!r.right) setMsg('Resposta incorreta. Releia o texto e tente de novo.');
      else if (r.capped)
        setMsg('Certo! O teto de XP da Biblioteca de hoje acabou: conclua amanhã para receber o XP.');
      else {
        toast(`+${r.xpGranted} XP`, 'ok');
        setOpen(null);
        setMsg('');
        load();
      }
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'Não foi possível concluir');
    }
  };

  return (
    <>
      <TopBar title="Biblioteca" subtitle={career.name} />
      <main className="page">
        {open ? (
          <Card title={open.title}>
            <p style={{ whiteSpace: 'pre-line' }}>{open.body}</p>
            <p className="lbl" style={{ marginTop: 12 }}>
              {open.question}
            </p>
            {msg ? <p className="sm">{msg}</p> : null}
            <div className="stack">
              {open.options.map((o) => (
                <Button key={o} variant="ghost" onClick={() => choose(o)} style={{ textAlign: 'left' }}>
                  {o}
                </Button>
              ))}
            </div>
            <Button
              block
              variant="ghost"
              style={{ marginTop: 8 }}
              onClick={() => {
                setOpen(null);
                setMsg('');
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
            <Button block variant="ghost" onClick={onClose}>
              Voltar às carreiras
            </Button>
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
  xp: number;
}

/** Missões profissionais do dia: o servidor confere o que você fez no jogo. */
function Missions({ career, onClose }: { career: Career; onClose: () => void }) {
  const toast = useToast();
  const [items, setItems] = useState<MissionItem[] | null>(null);
  const load = useCallback(() => {
    api<{ items: MissionItem[] }>(`/careers/${career.id}/missions`).then((r) => setItems(r.items));
  }, [career.id]);
  useEffect(load, [load]);
  const claim = async (id: string) => {
    try {
      const r = await api<{ xpGranted: number; capped: boolean }>(`/missions/${id}/claim`, {
        method: 'POST',
      });
      toast(r.capped ? 'Missão cumprida (teto de XP do dia atingido)' : `+${r.xpGranted} XP`, 'ok');
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    }
  };
  return (
    <>
      <TopBar title="Missões" subtitle={career.name} />
      <main className="page">
        {!items ? (
          <Spinner />
        ) : (
          <Card className="list">
            {items.map((m) => (
              <div className="it" key={m.id} style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <div className="h" style={{ fontSize: 15 }}>
                    {m.title}
                  </div>
                  <div className="sm">{m.description}</div>
                  <ProgressBar
                    value={m.have}
                    max={m.target}
                    label="Progresso"
                    right={`${m.have}/${m.target}`}
                  />
                </div>
                {m.claimed ? (
                  <Pill tone="ok">Cumprida</Pill>
                ) : (
                  <Button disabled={!m.ready} onClick={() => claim(m.id)}>
                    +{m.xp} XP
                  </Button>
                )}
              </div>
            ))}
          </Card>
        )}
        <Button block variant="ghost" onClick={onClose}>
          Voltar às carreiras
        </Button>
      </main>
    </>
  );
}
