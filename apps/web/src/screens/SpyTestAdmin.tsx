import {
  formatDemocratas,
  TEST_LINK_DAYS,
  type SpyEndReason,
  type TestReportContext,
  type TestReport,
} from '@nd/shared';
import { Check, Copy, Link2Off, Plus, RotateCcw, Share2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, Spinner, Tabs, useToast } from '../ui';
import { Act } from '../ui/Hint';
import './Spy.css';

interface Report {
  id: string;
  author: string;
  guest: boolean;
  kind: TestReport['kind'];
  text: string;
  context: TestReportContext;
  doneAt: string | null;
  createdAt: string;
}
interface Overview {
  online: boolean;
  links: { id: string; label: string; expiresAt: string }[];
  reports: Report[];
}
const when = (d: string) =>
  new Date(d).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
const KIND = { melhoria: 'Melhoria', erro: 'Erro' };

interface Panel {
  days: number;
  sizes: { people: number; matches: number; guards: number; minutes: number }[];
  whys: { why: SpyEndReason; n: number }[];
  people: number;
  accelerators: number;
  cents: number;
  unpaid: number;
  reports: number;
}
const WHY: Record<SpyEndReason, string> = {
  tarefas: 'Tarefas feitas',
  afastados: 'Infiltrados afastados',
  maioria: 'Infiltrados em maioria',
  tempo: 'Tempo esgotado',
  alarme: 'Alarme não desligado',
  abandono: 'Abandono',
};

/** Como vão as partidas de verdade: equilíbrio por tamanho, fins e prêmios. */
function Matches() {
  const toast = useToast();
  const [p, setP] = useState<Panel | null>(null);
  useEffect(() => {
    api<Panel>('/admin/spy')
      .then(setP)
      .catch((e: unknown) =>
        toast(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo', 'danger'),
      );
  }, [toast]);
  if (!p) return <Spinner />;
  const total = p.sizes.reduce((n, s) => n + s.matches, 0);
  if (!total) return <div className="empty">Nenhuma partida nos últimos {p.days} dias.</div>;
  return (
    <>
      <p className="sm">Últimos {p.days} dias, sem as partidas de teste.</p>
      <Card title="Vitórias dos guardas">
        <table className="spy-table">
          <thead>
            <tr>
              <th>Pessoas</th>
              <th>Partidas</th>
              <th>Guardas</th>
              <th>Duração</th>
            </tr>
          </thead>
          <tbody>
            {p.sizes.map((s) => (
              <tr key={s.people}>
                <td>{s.people}</td>
                <td>{s.matches}</td>
                <td>{Math.round((s.guards / s.matches) * 100)}%</td>
                <td>{s.minutes.toFixed(1).replace('.', ',')} min</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="sm">Com 30 partidas ou mais por tamanho, o equilíbrio esperado fica perto de 50%.</p>
      </Card>
      <Card title="Como terminam">
        <dl className="spy-dl">
          {p.whys.map((w) => (
            <div key={w.why}>
              <dt>{WHY[w.why]}</dt>
              <dd>{w.n}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="Pessoas e prêmios">
        <dl className="spy-dl">
          <div>
            <dt>Cidadãos que jogaram</dt>
            <dd>{p.people}</dd>
          </div>
          <div>
            <dt>Aceleradores pagos</dt>
            <dd>{p.accelerators}</dd>
          </div>
          <div>
            <dt>Democratas pagos</dt>
            <dd>{formatDemocratas(p.cents)}</dd>
          </div>
          <div>
            <dt>Participações sem prêmio pelas regras de abuso</dt>
            <dd>{p.unpaid}</dd>
          </div>
          <div>
            <dt>Denúncias abertas</dt>
            <dd>{p.reports}</dd>
          </div>
        </dl>
        {p.reports ? (
          <Button block variant="secondary" onClick={() => navigate('/moderacao')}>
            Abrir a moderação
          </Button>
        ) : null}
      </Card>
    </>
  );
}

/** Texto para colar na conversa de desenvolvimento. */
const asText = (rs: Report[]) =>
  rs
    .map((r) =>
      [
        `[${KIND[r.kind]}] ${r.text}`,
        `Tela: ${r.context.screen}, ${r.context.view}${r.context.ping !== null ? `, ${r.context.ping} ms` : ''}${r.context.fps ? `, quadros por segundo: ${r.context.fps}` : ''}`,
        `Aparelho: ${r.context.device}`,
        ...(r.context.log.length ? ['Registro:', ...r.context.log.map((l) => `  ${l}`)] : []),
      ].join('\n'),
    )
    .join('\n\n---\n\n');

/** Testes do jogo dos espiões (doc 39, seção 0.1): links sem conta e relatos recebidos. */
export function SpyTestAdmin() {
  const toast = useToast();
  const [data, setData] = useState<Overview | null>(null);
  const [label, setLabel] = useState('');
  const [days, setDays] = useState('7');
  const [url, setUrl] = useState<string | null>(null);
  const [view, setView] = useState<'partidas' | 'testes'>('partidas');
  const [tab, setTab] = useState<'abertos' | 'feitos'>('abertos');
  const [busy, setBusy] = useState(false);

  const fail = useCallback(
    (e: unknown) => toast(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo', 'danger'),
    [toast],
  );
  const load = useCallback(() => api<Overview>('/admin/spy-tests').then(setData).catch(fail), [fail]);
  useEffect(() => void load(), [load]);
  const copy = (text: string, ok: string) =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast(ok, 'ok'))
      .catch(() => toast('Não foi possível copiar', 'danger'));

  const create = async () => {
    setBusy(true);
    try {
      const l = await api<{ token: string }>('/admin/spy-tests/links', {
        body: { label: label.trim(), days: Number(days) },
      });
      setUrl(`${location.origin}/teste#${l.token}`);
      setLabel('');
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const reports = data?.reports.filter((r) => !!r.doneAt === (tab === 'feitos')) ?? [];
  return (
    <>
      <TopBar title="Infiltrados" back />
      <main className="page">
        <Tabs
          tabs={[
            { id: 'partidas', label: 'Partidas' },
            { id: 'testes', label: 'Testes' },
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'partidas' ? (
          <Matches />
        ) : !data ? (
          <Spinner />
        ) : (
          <>
            {!data.online ? (
              <p className="spy-lost" role="status">
                O serviço de salas está fora do ar. Os links só entram quando ele voltar.
              </p>
            ) : null}
            <form
              className="card stack"
              onSubmit={(e) => {
                e.preventDefault();
                void create();
              }}
            >
              <h2 className="title">Convidar para testar</h2>
              <p className="sm">
                Quem tiver o link entra nas salas sem conta, e em mais nada. No computador, cada aba é uma
                pessoa.
              </p>
              <Field label="Para quem é">
                <input
                  className="input"
                  value={label}
                  maxLength={40}
                  placeholder="Grupo de amigos"
                  onChange={(e) => setLabel(e.target.value)}
                />
              </Field>
              <Tabs
                tabs={TEST_LINK_DAYS.map((d) => ({ id: String(d), label: d === 1 ? '1 dia' : `${d} dias` }))}
                value={days}
                onChange={setDays}
              />
              <Button block type="submit" disabled={busy || !label.trim()}>
                <Plus size={18} /> Criar link de teste
              </Button>
              {url ? (
                <div className="stack" role="status">
                  <p className="spy-url">{url}</p>
                  <p className="sm">Guarde agora: por segurança, ele não aparece de novo.</p>
                  <div className="spy-share">
                    <Button variant="secondary" type="button" onClick={() => copy(url, 'Link copiado')}>
                      <Copy size={18} /> Copiar
                    </Button>
                    <a
                      className="btn btn-secondary"
                      href={`https://wa.me/?text=${encodeURIComponent(`Teste o jogo Infiltrados: ${url}`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Share2 size={18} /> WhatsApp
                    </a>
                  </div>
                </div>
              ) : null}
            </form>

            {data.links.length ? (
              <Card title="Links ativos">
                <div className="list">
                  {data.links.map((l) => (
                    <div className="it" key={l.id}>
                      <span className="grow">
                        <span className="h">{l.label}</span>
                        <span className="sm" style={{ display: 'block' }}>
                          Vale até {when(l.expiresAt)}
                        </span>
                      </span>
                      <Act
                        className="iconbtn"
                        info={{
                          icon: <Link2Off />,
                          title: `Cancelar ${l.label}`,
                          text: 'O link para de funcionar para novas entradas.',
                          action: {
                            label: 'Cancelar link',
                            danger: true,
                            run: () =>
                              api(`/admin/spy-tests/links/${l.id}`, { method: 'DELETE' }).then(load, fail),
                          },
                        }}
                      >
                        <Link2Off size={18} />
                      </Act>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            <div className="between">
              <h2 className="spy-count">Relatos</h2>
              <Button
                variant="secondary"
                disabled={!reports.length}
                onClick={() => copy(asText(reports), 'Relatos copiados')}
              >
                <Copy size={18} /> Copiar todos
              </Button>
            </div>
            <Tabs
              tabs={[
                { id: 'abertos', label: `Abertos (${data.reports.filter((r) => !r.doneAt).length})` },
                { id: 'feitos', label: 'Resolvidos' },
              ]}
              value={tab}
              onChange={setTab}
            />
            {reports.length ? (
              reports.map((r) => (
                <Card key={r.id}>
                  <div className="between">
                    <Pill tone={r.kind === 'erro' ? 'danger' : 'info'}>{KIND[r.kind]}</Pill>
                    <span className="sm">{when(r.createdAt)}</span>
                  </div>
                  <p className="spy-report">{r.text}</p>
                  <p className="sm">
                    {r.author}
                    {r.guest ? ' (teste)' : ''}, {r.context.screen}, {r.context.view}
                  </p>
                  <details className="spy-tech">
                    <summary>Detalhes técnicos</summary>
                    <p className="sm spy-report">{r.context.device}</p>
                    <ol className="spy-log">
                      {r.context.log.map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ol>
                  </details>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      api(`/admin/spy-tests/reports/${r.id}`, {
                        method: 'PATCH',
                        body: { done: !r.doneAt },
                      }).then(load, fail)
                    }
                  >
                    {r.doneAt ? <RotateCcw size={18} /> : <Check size={18} />}
                    {r.doneAt ? 'Reabrir' : 'Marcar como resolvido'}
                  </Button>
                </Card>
              ))
            ) : (
              <p className="sm">Nenhum relato aqui.</p>
            )}
          </>
        )}
      </main>
    </>
  );
}
