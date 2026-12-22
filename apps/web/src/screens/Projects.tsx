import { Hammer, Plus, Vote, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { date } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, ProgressBar, Sheet, Spinner, useToast } from '../ui';
import { useExplain } from '../ui/Hint';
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
    return p.careerName
      ? `Cumpra hoje uma missão de ${p.careerName} para contribuir.`
      : 'Cumpra hoje uma missão da sua carreira para contribuir.';
  };
  const open = data?.items.filter((p) => p.status === 'aberto') ?? [];
  const closed = data?.items.filter((p) => p.status !== 'aberto') ?? [];
  const goal = Number(draft?.goal);
  return (
    <>
      <TopBar title="Projetos nacionais" subtitle="Metas coletivas das carreiras" back />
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
            <Card>
              <p className="sm">
                Cumpra uma missão da sua carreira e doe o dia de trabalho a um projeto. É uma contribuição por
                dia. Quando a meta é atingida, quem contribuiu pelo menos {data.minContributions} vezes ganha{' '}
                {data.xp} XP.
              </p>
            </Card>
            {isAdmin ? (
              <Button block variant="secondary" onClick={() => setDraft({ ...EMPTY })}>
                <Plus size={16} /> Novo projeto
              </Button>
            ) : null}
            {open.length === 0 ? (
              <Card>
                <p className="sm">Nenhum projeto aberto agora.</p>
              </Card>
            ) : null}
            {open.map((p) => (
              <Card key={p.id} title={p.title}>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  <Pill tone="info">{p.careerName ?? 'Todas as carreiras'}</Pill>
                  {p.fromSnpp ? (
                    <Pill>
                      <Vote size={12} /> Aprovado no SNPP
                    </Pill>
                  ) : null}
                </div>
                {p.description ? <p className="sm">{p.description}</p> : null}
                <ProgressBar
                  value={p.done}
                  max={p.goal}
                  label="Dias de trabalho"
                  right={`${p.done}/${p.goal}`}
                />
                <div className="sm" style={{ margin: '8px 0' }}>
                  {p.people} participante{p.people === 1 ? '' : 's'} · você contribuiu {p.mine} vez
                  {p.mine === 1 ? '' : 'es'}
                </div>
                {p.canContribute ? (
                  <Button block disabled={busy} onClick={() => void contribute(p)}>
                    <Hammer size={16} /> Contribuir hoje
                  </Button>
                ) : (
                  <>
                    <p className="sm">{why(p)}</p>
                    {data.contributedToday ? null : (
                      <Button block variant="ghost" onClick={() => navigate('/carreiras')}>
                        Ver missões
                      </Button>
                    )}
                  </>
                )}
                {isAdmin ? (
                  <Button block variant="ghost" disabled={busy} onClick={() => cancel(p)}>
                    Cancelar projeto
                  </Button>
                ) : null}
              </Card>
            ))}
            {closed.length ? (
              <>
                <div className="sec">Encerrados</div>
                <Card className="list">
                  {closed.map((p) => (
                    <div className="it" key={p.id}>
                      <div className="grow">
                        <div className="h" style={{ fontSize: 15 }}>
                          {p.title}
                        </div>
                        <div className="sm">
                          {p.done}/{p.goal} dias · {p.people} participante{p.people === 1 ? '' : 's'}
                          {p.closedAt ? ` · ${date(p.closedAt)}` : ''}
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
