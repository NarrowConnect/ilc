import { SURVEY_TABS, type SurveyOption, type TabSurveySummary } from '@nd/shared';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { date } from '../format';
import { TopBar } from '../shell';
import { Card, LoadFail, ProgressBar, Spinner, Tabs } from '../ui';

interface Data extends TabSurveySummary {
  alpha: { score: number | null; total: number };
  ideasTotal: number;
  ideas: { tab: string | null; text: string; day: string }[];
}

const num = (v: number | null) => v?.toLocaleString('pt-BR') ?? '–';
const labelOf = (id: string | null) => SURVEY_TABS.find((t) => t.id === id)?.label ?? 'Jogo inteiro';

/** Resultado da pesquisa por aba (admin, doc 60): notas ao lado da nota da Alpha, motivos e ideias. */
export function SurveyAdmin() {
  const [tab, setTab] = useState<'notas' | 'ideias'>('notas');
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    api<Data>('/admin/survey')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);
  return (
    <>
      <TopBar title="Pesquisa por aba" back />
      <main className="page">
        <Tabs
          tabs={[
            { id: 'notas', label: 'Notas' },
            { id: 'ideias', label: `Ideias (${data?.ideasTotal ?? 0})` },
          ]}
          value={tab}
          onChange={setTab}
        />
        {failed ? (
          <LoadFail retry={load} />
        ) : !data ? (
          <Spinner />
        ) : tab === 'notas' ? (
          <Scores data={data} />
        ) : (
          <Ideas data={data} />
        )}
      </main>
    </>
  );
}

function Scores({ data }: { data: Data }) {
  return (
    <>
      <div className="figures">
        <div>
          <b>{num(data.score)}</b>
          <span>Nota geral</span>
        </div>
        <div>
          <b>{num(data.alpha.score)}</b>
          <span>Nota da Alpha</span>
        </div>
        <div>
          <b>{data.people}</b>
          <span>{data.people === 1 ? 'Pessoa' : 'Pessoas'}</span>
        </div>
      </div>
      {!data.people ? (
        <div className="empty">
          Ninguém respondeu ainda. O convite aparece no Início de quem já jogou os dias marcados na
          Configuração.
        </div>
      ) : (
        <>
          {data.tabs.map((t) => {
            const def = SURVEY_TABS.find((x) => x.id === t.id)!;
            return (
              <Card key={t.id}>
                <ProgressBar
                  value={t.score ?? 0}
                  max={10}
                  label={<b>{def.label}</b>}
                  right={<b>{num(t.score)}</b>}
                />
                <div className="sm" style={{ marginTop: 8 }}>
                  {t.rated} {t.rated === 1 ? 'nota' : 'notas'}
                  {t.unused ? `, ${t.unused} quase não ${t.unused === 1 ? 'usa' : 'usam'}` : ''}
                </div>
                <Reasons title="Gostaram" options={def.likes} rows={t.likes} />
                <Reasons title="Não gostaram" options={def.dislikes} rows={t.dislikes} />
              </Card>
            );
          })}
          {data.first.length ? (
            <Card title="Melhorar primeiro">
              <div className="stack" style={{ gap: 12 }}>
                {data.first.map((f) => (
                  <ProgressBar
                    key={f.id}
                    value={f.n}
                    max={data.people}
                    label={labelOf(f.id)}
                    right={String(f.n)}
                  />
                ))}
              </div>
            </Card>
          ) : null}
        </>
      )}
    </>
  );
}

function Reasons({
  title,
  options,
  rows,
}: {
  title: string;
  options: readonly SurveyOption[];
  rows: { id: string; n: number }[];
}) {
  if (!rows.length) return null;
  return (
    <div style={{ marginTop: 10 }}>
      <div className="sm">{title}</div>
      {rows.map((r) => (
        <div key={r.id} style={{ display: 'flex', gap: 12, justifyContent: 'space-between' }}>
          <span>{options.find((o) => o.id === r.id)?.label ?? r.id}</span>
          <b>{r.n}</b>
        </div>
      ))}
    </div>
  );
}

function Ideas({ data }: { data: Data }) {
  if (!data.ideas.length)
    return <div className="empty">As ideias escritas na pesquisa aparecem aqui, sem o nome da pessoa.</div>;
  return (
    <>
      {data.ideasTotal > data.ideas.length ? (
        <p className="sm">
          Mostrando as {data.ideas.length} mais novas de {data.ideasTotal}.
        </p>
      ) : null}
      {data.ideas.map((i, n) => (
        <Card key={n} title={labelOf(i.tab)}>
          <div style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{i.text}</div>
          <div className="sm" style={{ marginTop: 6 }}>
            {date(i.day)}
          </div>
        </Card>
      ))}
    </>
  );
}
