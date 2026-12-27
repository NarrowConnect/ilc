import { ChevronRight, GraduationCap, Plus, Users, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { date } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, ProgressBar, Sheet, Spinner, useToast } from '../ui';
import { useExplain } from '../ui/Hint';
import { Art } from '../ui/Art';
import './Minigame.css';

interface Project {
  id: string;
  title: string;
  description: string;
  career: string | null;
  careerName: string | null;
  goal: number;
  done: number;
  status: 'aberto' | 'concluido' | 'cancelado';
  fromSnpp: boolean;
  people: number;
  mine: number;
  canContribute: boolean;
  closedAt: string | null;
}
interface Overview {
  contributedToday: string | null;
  workedInTown: boolean;
  readyCareers: string[];
  xp: number;
  minContributions: number;
  careers: { id: string; name: string }[];
  proposals: { id: string; title: string; summary: string }[];
  items: Project[];
}
interface Draft {
  title: string;
  description: string;
  career: string;
  goal: string;
  proposalId: string;
}
const EMPTY: Draft = { title: '', description: '', career: '', goal: '30', proposalId: '' };

/** Projetos nacionais (doc 32): metas coletivas feitas com o trabalho diário das carreiras. */
export function Projects() {
  const toast = useToast();
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    api<Overview>('/projects')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try {
      toast(await fn(), 'ok');
      setDraft(null);
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    } finally {
      setBusy(false);
    }
  };
  const contribute = (p: Project) =>
    run(async () => {
      const r = await api<{ completed: boolean }>(`/projects/${p.id}/contribute`, { body: {} });
      return r.completed ? 'Projeto concluído!' : 'Contribuição registrada';
    });
  const create = (d: Draft) =>
    run(async () => {
      await api('/admin/projects', {
        body: {
          title: d.title,
          description: d.description,
          career: d.career || null,
          goal: Number(d.goal),
          proposalId: d.proposalId || null,
        },
      });
      return 'Projeto criado';
    });
  const explain = useExplain();
  const cancel = (p: Project) => {
    explain({
      icon: <X />,
      title: `Cancelar "${p.title}"?`,
      text: 'O projeto termina agora e ninguém recebe XP por ele.',
      action: {
        label: 'Cancelar projeto',
        danger: true,
        run: () =>
          run(async () => {
            await api(`/admin/projects/${p.id}/cancel`, { body: {} });
            return 'Projeto cancelado';
          }),
      },
    });
  };

  const why = (p: Project) => {
    if (data!.contributedToday)
      return data!.contributedToday === p.id
        ? 'Você já contribuiu hoje. Volte amanhã.'
        : 'Você já contribuiu com outro projeto hoje.';
    if (data!.workedInTown) return 'Seu dia de hoje foi para a obra do bairro.';
    return p.careerName
      ? `Cumpra hoje uma missão de ${p.careerName} para contribuir.`
      : 'Cumpra hoje uma missão da sua carreira para contribuir.';
  };
  const open = data?.items.filter((p) => p.status === 'aberto') ?? [];
  const closed = data?.items.filter((p) => p.status !== 'aberto') ?? [];
  const goal = Number(draft?.goal);
  return (
    <>
      <TopBar title="Projetos nacionais" back />
      <main className="page">
        {failed ? (
          <Card>
            <p className="sm">Não foi possível carregar os projetos.</p>
            <Button variant="ghost" onClick={load}>
              Tentar de novo
            </Button>
          </Card>
        ) : !data ? (
          <Spinner />
        ) : (
          <>
            <Art id="orla" bleed height={210} />
            {isAdmin ? (
              <Button block variant="secondary" onClick={() => setDraft({ ...EMPTY })}>
                <Plus size={16} /> Novo projeto
              </Button>
            ) : null}
            {open.length === 0 ? (
              <Card>
                <h2 style={{ fontSize: 18 }}>Nenhum projeto aberto agora</h2>
                <p className="sm" style={{ margin: '6px 0 12px' }}>
                  Num projeto, todos somam trabalho para uma meta do país. Contribui quem cumpriu uma missão
                  da carreira no dia.
                </p>
                <Button block variant="secondary" onClick={() => navigate('/carreiras')}>
                  Ver carreiras
                </Button>
              </Card>
            ) : null}
            {open.map((p) => (
              <section key={p.id} className="stack" style={{ gap: 14 }}>
                <div>
                  <h2 className="title">{p.title}</h2>
                  {p.description ? (
                    <p className="muted" style={{ margin: '6px 0 0' }}>
                      {p.description}
                    </p>
                  ) : null}
                </div>
                <div>
                  <div className="between" style={{ marginBottom: 8 }}>
                    <span className="mid" style={{ fontSize: 26 }}>
                      {p.done} de {p.goal}
                    </span>
                    <span className="sm">dias de trabalho</span>
                  </div>
                  <ProgressBar value={p.done} max={p.goal} />
                </div>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <Users size={22} color="var(--muted)" style={{ flex: 'none' }} />
                  <span>
                    {p.people} {p.people === 1 ? 'pessoa' : 'pessoas'}. Você doou {p.mine}{' '}
                    {p.mine === 1 ? 'dia' : 'dias'}
                    {p.mine < data.minContributions
                      ? `, ${data.minContributions - p.mine === 1 ? 'falta' : 'faltam'} ${data.minContributions - p.mine} para ganhar ${data.xp} XP no fim.`
                      : ` e já garantiu ${data.xp} XP no fim.`}
                  </span>
                </div>
                <div className="sm">
                  {p.careerName ? `Para ${p.careerName}` : 'Para todas as carreiras'}
                  {p.fromSnpp ? ', aprovado em votação' : ''}
                </div>
                {p.canContribute ? (
                  <Button block disabled={busy} onClick={() => void contribute(p)}>
                    Doar o dia de hoje
                  </Button>
                ) : (
                  <div className="list">
                    <button className="it" onClick={() => navigate('/carreiras')}>
                      <GraduationCap size={22} color="var(--muted)" />
                      <span className="grow">{why(p)}</span>
                      <ChevronRight size={18} color="var(--muted)" />
                    </button>
                  </div>
                )}
                {isAdmin ? (
                  <Button block variant="danger" disabled={busy} onClick={() => cancel(p)}>
                    Cancelar projeto
                  </Button>
                ) : null}
              </section>
            ))}
            {closed.length ? (
              <>
                <div className="sec">Encerrados</div>
                <Card className="list">
                  {closed.map((p) => (
                    <div className="it" key={p.id}>
                      <div className="grow">
                        <div className="h">{p.title}</div>
                        <div className="sm">
                          {p.done} de {p.goal} dias, {p.people} {p.people === 1 ? 'pessoa' : 'pessoas'}
                          {p.closedAt ? `. ${date(p.closedAt)}` : ''}
                        </div>
                      </div>
                      <Pill tone={p.status === 'concluido' ? 'ok' : 'muted'}>
                        {p.status === 'concluido' ? 'Concluído' : 'Cancelado'}
                      </Pill>
                    </div>
                  ))}
                </Card>
              </>
            ) : null}
          </>
        )}
      </main>

      <Sheet open={!!draft} onClose={() => setDraft(null)}>
        {draft && data ? (
          <div className="mga-form">
            <div className="h" style={{ fontSize: 18 }}>
              Novo projeto nacional
            </div>
            {data.proposals.length ? (
              <Field label="Proposta aprovada no SNPP (opcional)">
                <select
                  className="input"
                  value={draft.proposalId}
                  onChange={(e) => {
                    const p = data.proposals.find((x) => x.id === e.target.value);
                    setDraft({
                      ...draft,
                      proposalId: e.target.value,
                      ...(p ? { title: p.title, description: p.summary } : {}),
                    });
                  }}
                >
                  <option value="">Nenhuma</option>
                  {data.proposals.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Título">
              <input
                className="input"
                maxLength={140}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </Field>
            <Field label="Descrição">
              <textarea
                className="input"
                maxLength={1000}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
            <Field label="Carreira">
              <select
                className="input"
                value={draft.career}
                onChange={(e) => setDraft({ ...draft, career: e.target.value })}
              >
                <option value="">Todas as carreiras</option>
                {data.careers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Meta (dias de trabalho somados)">
              <input
                className="input"
                type="number"
                min={1}
                value={draft.goal}
                onChange={(e) => setDraft({ ...draft, goal: e.target.value })}
              />
            </Field>
            <Button
              block
              disabled={busy || draft.title.trim().length < 3 || !Number.isInteger(goal) || goal < 1}
              onClick={() => void create(draft)}
            >
              Criar projeto
            </Button>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
