import {
  ALPHA_CHECKLIST,
  ALPHA_GENERAL,
  ALPHA_VERSION,
  SURVEY,
  type AlphaCheck,
  type SurveyAnswers,
} from '@nd/shared';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { date } from '../format';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { Button, Card, Field, ProgressBar, Spinner, Tabs, Toggle, useToast } from '../ui';

interface Data {
  survey: {
    total: number;
    people: number;
    averageScore: number | null;
    choices: { id: string; options: { label: string; n: number }[] }[];
    items: { id: number; day: string; usageDays: number; answers: SurveyAnswers }[];
  };
  checklist: { id: string; check: AlphaCheck }[];
  diff: { key: string; description: string; value: unknown; expected: unknown }[];
}

/** Painel da Alpha 1.0 (admin): respostas do questionário, checklist de validação e valores fora do plano. Doc 40. */
export function AlphaAdmin() {
  const toast = useToast();
  const [tab, setTab] = useState<'respostas' | 'checklist' | 'valores'>('respostas');
  const [data, setData] = useState<Data | null>(null);
  const load = useCallback(() => {
    api<Data>('/admin/alpha')
      .then(setData)
      .catch((e) => toast(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo', 'danger'));
  }, [toast]);
  useEffect(load, [load]);
  const done = data?.checklist.filter((c) => c.id !== ALPHA_GENERAL && c.check.done).length ?? 0;
  return (
    <>
      <TopBar title="Alpha 1.0" back />
      <main className="page">
        <Tabs
          tabs={[
            { id: 'respostas', label: `Respostas (${data?.survey.total ?? 0})` },
            { id: 'checklist', label: `Checklist (${done}/${ALPHA_CHECKLIST.length})` },
            { id: 'valores', label: `Valores (${data?.diff.length ?? 0})` },
          ]}
          value={tab}
          onChange={setTab}
        />
        {!data ? (
          <Spinner />
        ) : tab === 'respostas' ? (
          <Answers survey={data.survey} />
        ) : tab === 'checklist' ? (
          <Checklist data={data} done={done} onSaved={load} />
        ) : (
          <Values diff={data.diff} />
        )}
      </main>
    </>
  );
}

function Answers({ survey }: { survey: Data['survey'] }) {
  if (!survey.total)
    return <div className="empty">Ninguém respondeu este questionário enquanto ele esteve aberto.</div>;
  // O questionário saiu do jogo (doc 60): aqui ficam as respostas guardadas.
  const texts = SURVEY.questions.filter((q) => q.kind === 'text');
  return (
    <>
      <p className="sm">Este questionário foi encerrado. As respostas ficam guardadas aqui.</p>
      <div className="figures">
        <div>
          <b>{survey.averageScore?.toLocaleString('pt-BR') ?? '–'}</b>
          <span>Nota média</span>
        </div>
        <div>
          <b>{survey.total}</b>
          <span>Avaliações</span>
        </div>
        <div>
          <b>{survey.people}</b>
          <span>Pessoas</span>
        </div>
      </div>
      {survey.choices.map((c) => (
        <Card key={c.id} title={SURVEY.questions.find((q) => q.id === c.id)!.text}>
          <div className="stack" style={{ gap: 12 }}>
            {c.options.map((o) => (
              <ProgressBar key={o.label} value={o.n} max={survey.total} label={o.label} right={String(o.n)} />
            ))}
          </div>
        </Card>
      ))}
      <div className="sec">Avaliações, da mais nova para a mais antiga</div>
      {survey.items.map((it) => (
        <Card key={it.id} title={`Nota ${it.answers.nota}, em ${date(it.day)}`}>
          <div className="sm">
            {it.usageDays} {it.usageDays === 1 ? 'dia' : 'dias'} de uso. Divertiu-se: {it.answers.diversao}.
            Progressão: {it.answers.velocidade}. Continuaria: {it.answers.continuaria}.
          </div>
          {texts.map((q) =>
            it.answers[q.id] ? (
              <div key={q.id} style={{ marginTop: 8 }}>
                <div className="sm">{q.short}</div>
                <div style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{it.answers[q.id]}</div>
              </div>
            ) : null,
          )}
        </Card>
      ))}
    </>
  );
}

function Checklist({ data, done, onSaved }: { data: Data; done: number; onSaved: () => void }) {
  const toast = useToast();
  const get = (id: string) => data.checklist.find((c) => c.id === id)!.check;
  const save = async (id: string, check: AlphaCheck) => {
    try {
      await api(`/admin/alpha/checks/${id}`, { method: 'PUT', body: check });
      onSaved();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger');
      return false;
    }
  };
  return (
    <>
      <p className="sm">Marque um item só depois que a equipe testar e confirmar o funcionamento.</p>
      <ProgressBar
        value={done}
        max={ALPHA_CHECKLIST.length}
        label="Itens validados"
        right={`${done}/${ALPHA_CHECKLIST.length}`}
      />
      <Card className="list">
        {ALPHA_CHECKLIST.map((c) => (
          <div className="it" key={c.id}>
            <div className="grow" style={{ fontSize: 14 }}>
              {c.text}
            </div>
            <Toggle
              label={c.text}
              checked={get(c.id).done}
              onChange={(v) => void save(c.id, { ...get(c.id), done: v })}
            />
          </div>
        ))}
      </Card>
      <General
        initial={get(ALPHA_GENERAL)}
        onSave={async (c) => {
          if (await save(ALPHA_GENERAL, c)) toast('Informações salvas', 'ok');
        }}
      />
    </>
  );
}

function General({ initial, onSave }: { initial: AlphaCheck; onSave: (c: AlphaCheck) => Promise<void> }) {
  const [f, setF] = useState<AlphaCheck>({ ...initial, version: initial.version || ALPHA_VERSION });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<AlphaCheck>) => setF((x) => ({ ...x, ...p }));
  return (
    <Card title="Informações da avaliação">
      <Field label="Responsável pela avaliação">
        <input
          className="input"
          maxLength={80}
          value={f.responsible}
          onChange={(e) => set({ responsible: e.target.value })}
        />
      </Field>
      <Field label="Data">
        <input
          className="input"
          type="date"
          value={f.checkedOn ?? ''}
          onChange={(e) => set({ checkedOn: e.target.value || null })}
        />
      </Field>
      <Field label="Versão testada">
        <input
          className="input"
          maxLength={60}
          value={f.version}
          onChange={(e) => set({ version: e.target.value })}
        />
      </Field>
      <Field label="Observações e problemas identificados">
        <textarea
          className="input"
          rows={5}
          maxLength={4000}
          value={f.notes}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </Field>
      <Button
        block
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onSave(f);
          setBusy(false);
        }}
      >
        Salvar informações
      </Button>
    </Card>
  );
}

const show = (v: unknown) => (typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Parâmetros das etapas que alguém mudou depois: ajuda a saber se o teste usou o que foi planejado. */
function Values({ diff }: { diff: Data['diff'] }) {
  if (!diff.length)
    return <div className="empty">Todos os valores das etapas estão como nos documentos da Alpha.</div>;
  return (
    <>
      <p className="sm">
        Estes valores estão diferentes dos documentos da Alpha. Valores em Đ aparecem em centavos.
      </p>
      {diff.map((d) => (
        <Card key={d.key} title={d.description}>
          <div className="sm" style={{ overflowWrap: 'anywhere' }}>
            Agora: {show(d.value)}
          </div>
          <div className="sm" style={{ overflowWrap: 'anywhere' }}>
            No documento: {show(d.expected)}
          </div>
        </Card>
      ))}
      <Button block variant="secondary" onClick={() => navigate('/admin/config')}>
        Abrir a Configuração
      </Button>
    </>
  );
}
