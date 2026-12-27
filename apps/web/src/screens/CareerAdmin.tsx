import { CAREERS, LIBRARY_KINDS, type LibraryKind } from '@nd/shared';
import { FileUp, Pencil, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, Sheet, Spinner, Tabs, useToast } from '../ui';
import { QuizForm, type QuizPayload } from './MinigameAdmin';
import './Minigame.css';

interface Content extends QuizPayload {
  kind?: LibraryKind;
  title?: string;
  body?: string;
}
interface Item extends Content {
  id: string;
  active: boolean;
}
type Tab = 'questions' | 'library';
const blank = (tab: Tab): Content => ({
  question: '',
  options: ['', '', '', ''],
  correct: 0,
  explanation: '',
  ...(tab === 'library' ? { kind: 'leitura', title: '', body: '' } : {}),
});
const pick = (i: Content, tab: Tab): Content => ({
  question: i.question,
  options: [...i.options],
  correct: i.correct,
  explanation: i.explanation,
  ...(tab === 'library' ? { kind: i.kind, title: i.title, body: i.body } : {}),
});

/** Admin: perguntas das provas e conteúdos da Biblioteca de cada carreira (doc 21). */
export function CareerAdmin() {
  const toast = useToast();
  const [career, setCareer] = useState<string>(CAREERS[0]!.id);
  const [tab, setTab] = useState<Tab>('questions');
  const [items, setItems] = useState<Item[] | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; v: Content } | null>(null);
  const [busy, setBusy] = useState(false);
  const fail = useCallback(
    (e: unknown) => toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger'),
    [toast],
  );
  const load = useCallback(() => {
    let live = true;
    setItems(null);
    api<{ items: Item[] }>(`/admin/careers/${career}/${tab}`)
      .then((r) => live && setItems(r.items))
      .catch((e) => {
        if (!live) return;
        fail(e);
        setItems([]);
      });
    return () => {
      live = false;
    };
  }, [career, tab, fail]);
  useEffect(load, [load]);

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    const { id, v } = editing;
    try {
      if (tab === 'questions')
        await (id
          ? api(`/admin/careers/questions/${id}`, { method: 'PUT', body: v })
          : api('/admin/careers/questions', { body: { ...v, career } }));
      else
        await (id
          ? api(`/admin/library/${id}`, { method: 'PATCH', body: { content: v } })
          : api('/admin/library', { body: { ...v, career } }));
      toast('Salvo', 'ok');
      setEditing(null);
      load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (it: Item) => {
    const path = tab === 'questions' ? `/admin/careers/questions/${it.id}` : `/admin/library/${it.id}`;
    try {
      await api(path, { method: 'PATCH', body: { active: !it.active } });
      setItems((l) => l?.map((x) => (x.id === it.id ? { ...x, active: !it.active } : x)) ?? null);
    } catch (e) {
      fail(e);
    }
  };
  /** Arquivo com perguntas e conteúdos de uma ou mais carreiras; o que já existe não entra de novo. */
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const body = JSON.parse(await file.text()) as Record<string, unknown>;
      const r = await api<{ questions: number; library: number; repeated: number }>('/admin/careers/import', {
        body,
      });
      toast(
        r.questions + r.library
          ? `Entraram ${r.questions} perguntas e ${r.library} conteúdos`
          : 'Tudo deste arquivo já estava no jogo',
        'ok',
      );
      load();
    } catch (e) {
      if (e instanceof SyntaxError) toast('Este arquivo não é de perguntas do jogo', 'danger');
      else fail(e);
    } finally {
      setBusy(false);
    }
  };
  const set = (patch: Partial<Content>) => setEditing((e) => e && { ...e, v: { ...e.v, ...patch } });
  const active = items?.filter((i) => i.active).length ?? 0;

  return (
    <>
      <TopBar title="Conteúdo das carreiras" back />
      <main className="page">
        <Field label="Carreira">
          <select className="input" value={career} onChange={(e) => setCareer(e.target.value)}>
            {CAREERS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Tabs
          tabs={[
            { id: 'questions', label: 'Perguntas' },
            { id: 'library', label: 'Biblioteca' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Card className="list">
          <div className="it">
            <div className="grow sm">
              {tab === 'questions' ? 'Perguntas ativas (as provas precisam de 10)' : 'Conteúdos ativos'}
            </div>
            <Pill tone={tab === 'library' || active >= 10 ? 'ok' : 'warn'}>{active}</Pill>
          </div>
        </Card>
        <Button block onClick={() => setEditing({ id: null, v: blank(tab) })}>
          <Plus size={16} /> {tab === 'questions' ? 'Nova pergunta' : 'Novo conteúdo'}
        </Button>
        <label className="btn btn-secondary btn-block" aria-disabled={busy}>
          <FileUp size={16} /> Importar arquivo
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              void importFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {!items ? <Spinner /> : null}
        {items?.map((it) => (
          <Card key={it.id} className={it.active ? '' : 'mga-off'}>
            <div className="between" style={{ gap: 8, alignItems: 'flex-start' }}>
              <div className="grow">
                <div className="h" style={{ fontSize: 15, lineHeight: 1.3 }}>
                  {it.title ?? it.question}
                </div>
                <div className="sm" style={{ marginTop: 4 }}>
                  {it.kind ? LIBRARY_KINDS[it.kind] : `Certa: ${it.options[it.correct]}`}
                </div>
              </div>
              <Pill tone={it.active ? 'ok' : 'muted'}>{it.active ? 'Ativo' : 'Inativo'}</Pill>
            </div>
            <div className="mg-decide" style={{ marginTop: 10 }}>
              <Button variant="ghost" onClick={() => void toggle(it)}>
                {it.active ? 'Desativar' : 'Ativar'}
              </Button>
              <Button variant="secondary" onClick={() => setEditing({ id: it.id, v: pick(it, tab) })}>
                <Pencil size={14} /> Editar
              </Button>
            </div>
          </Card>
        ))}
      </main>
      <Sheet open={!!editing} onClose={() => setEditing(null)}>
        {editing ? (
          <div className="mga-form">
            <div className="h" style={{ fontSize: 18 }}>
              {editing.id ? 'Editar' : tab === 'questions' ? 'Nova pergunta' : 'Novo conteúdo'}
            </div>
            {tab === 'library' ? (
              <>
                <Field label="Tipo (define o XP)">
                  <select
                    className="input"
                    value={editing.v.kind}
                    onChange={(e) => set({ kind: e.target.value as LibraryKind })}
                  >
                    {Object.entries(LIBRARY_KINDS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Título">
                  <input
                    className="input"
                    value={editing.v.title}
                    onChange={(e) => set({ title: e.target.value })}
                  />
                </Field>
                <Field label="Texto">
                  <textarea
                    className="input"
                    rows={8}
                    value={editing.v.body}
                    onChange={(e) => set({ body: e.target.value })}
                  />
                </Field>
              </>
            ) : null}
            <QuizForm value={editing.v} onChange={set} />
            <Button block disabled={busy} onClick={() => void save()}>
              {busy ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
