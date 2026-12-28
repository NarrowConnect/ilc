import { Check, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { SpyAbuse } from '@nd/shared';
import { api, ApiError } from '../api';
import { when } from '../format';
import { TopBar } from '../shell';
import { MINISTRIES } from '@nd/shared';
import { Button, Card, Field, Pill, Spinner, Tabs, useToast } from '../ui';

interface Item {
  targetType: 'post' | 'comment' | 'story';
  targetId: string;
  content: { body: string; hasImage: boolean; status: string };
  author: { nickname: string; citizenNo: string; email: string } | null;
  reports: { id: string; reason: string; createdAt: string }[];
  since: string;
}
interface TypeRow {
  id: string;
  name: string;
  category: number;
  system: string;
  active: boolean;
}

/** Moderação do Feed (admin): decide as denúncias; procedente remove e pode abrir caso no SARC. Doc 28. */
export function Moderation() {
  const [tab, setTab] = useState<'feed' | 'jogo'>('feed');
  const toast = useToast();
  const [items, setItems] = useState<Item[] | null>(null);
  const [types, setTypes] = useState<TypeRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [typeSel, setTypeSel] = useState<Record<string, string>>({});

  const [spy, setSpy] = useState<SpyItem[]>([]);

  const load = useCallback(async () => {
    const [r, s] = await Promise.all([
      api<{ items: Item[] }>('/admin/feed/reports'),
      api<{ items: SpyItem[] }>('/admin/spy/reports'),
    ]);
    setItems(r.items);
    setSpy(s.items);
    const o = await api<{ types: TypeRow[] }>('/admin/civic');
    setTypes(o.types.filter((t) => t.active && t.system === 'sarc'));
  }, []);
  useEffect(() => {
    load().catch((e: unknown) => {
      // Falha não pode parecer fila vazia.
      toast(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo', 'danger');
    });
  }, [load, toast]);

  async function decide(it: Item, decision: 'procedente' | 'improcedente') {
    const k = `${it.targetType}:${it.targetId}`;
    try {
      await api('/admin/feed/reports/decide', {
        body: {
          targetType: it.targetType,
          targetId: it.targetId,
          decision,
          note: notes[k] ?? '',
          infractionTypeId: decision === 'procedente' && typeSel[k] ? typeSel[k] : undefined,
        },
      });
      toast(decision === 'procedente' ? 'Conteúdo removido' : 'Denúncia arquivada', 'ok');
      await load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    }
  }

  return (
    <>
      <TopBar title="Moderação" back />
      <main className="page">
        <Tabs
          tabs={[
            { id: 'feed', label: `Feed (${items?.length ?? 0})` },
            { id: 'jogo', label: `Infiltrados (${spy.length})` },
          ]}
          value={tab}
          onChange={setTab}
        />
        {items === null ? (
          <Spinner />
        ) : tab === 'jogo' ? (
          spy.length ? (
            spy.map((it) => <SpyReport key={it.id} it={it} types={types} onDone={load} />)
          ) : (
            <div className="empty">Nenhuma denúncia do jogo.</div>
          )
        ) : items.length === 0 ? (
          <div className="empty">Nenhuma denúncia aberta.</div>
        ) : (
          items.map((it) => {
            const k = `${it.targetType}:${it.targetId}`;
            return (
              <Card key={k}>
                <div className="between">
                  <Pill tone="warn">
                    {it.targetType === 'post'
                      ? 'Publicação'
                      : it.targetType === 'story'
                        ? 'Story'
                        : 'Comentário'}
                  </Pill>
                  <span className="sm">
                    {it.reports.length} denúncia(s), desde {when(it.since)}
                  </span>
                </div>
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{it.content.body}</p>
                {it.content.hasImage ? (
                  <img
                    src={`/api/v1/media/${it.targetType === 'story' ? 'story' : 'feed'}/${it.targetId}`}
                    alt=""
                    style={{ width: '100%', borderRadius: 12, maxHeight: 280, objectFit: 'cover' }}
                  />
                ) : null}
                <div className="sm">
                  {it.author
                    ? `Autor: ${it.author.nickname} (${it.author.citizenNo})`
                    : 'Publicação automática do governo'}
                </div>
                <ul className="sm">
                  {it.reports.map((r) => (
                    <li key={r.id}>{r.reason}</li>
                  ))}
                </ul>
                <Field label="Decisão fundamentada">
                  <textarea
                    className="input"
                    rows={2}
                    maxLength={500}
                    value={notes[k] ?? ''}
                    onChange={(e) => setNotes({ ...notes, [k]: e.target.value })}
                  />
                </Field>
                <Field label="Se procedente, abrir caso no SARC (opcional)">
                  <select
                    className="input"
                    value={typeSel[k] ?? ''}
                    onChange={(e) => setTypeSel({ ...typeSel, [k]: e.target.value })}
                  >
                    <option value="">Só remover o conteúdo</option>
                    {types.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (cat. {t.category})
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="mod-acts">
                  <Button
                    disabled={(notes[k] ?? '').trim().length < 5}
                    onClick={() => decide(it, 'procedente')}
                  >
                    <Check size={16} /> Procedente
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={(notes[k] ?? '').trim().length < 5}
                    onClick={() => decide(it, 'improcedente')}
                  >
                    <X size={16} /> Improcedente
                  </Button>
                </div>
              </Card>
            );
          })
        )}
        {tab === 'feed' ? <Official /> : null}
      </main>
    </>
  );
}

interface SpyItem {
  id: string;
  reason: string;
  excerpt: SpyAbuse['excerpt'];
  createdAt: string;
  target: { nickname: string; citizenNo: string };
}

/** Denúncia de uma partida dos Infiltrados: o trecho é só o que quem denunciou ouviu (doc 39, seção 7). */
function SpyReport({ it, types, onDone }: { it: SpyItem; types: TypeRow[]; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [type, setType] = useState('');
  const [busy, setBusy] = useState(false);
  const decide = async (decision: 'procedente' | 'improcedente') => {
    setBusy(true);
    try {
      await api(`/admin/spy/reports/${it.id}/decide`, {
        body: { decision, note, infractionTypeId: decision === 'procedente' && type ? type : undefined },
      });
      toast(decision === 'procedente' ? 'Denúncia aceita' : 'Denúncia arquivada', 'ok');
      await onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <div className="between">
        <Pill tone="warn">{it.reason}</Pill>
        <span className="sm">{when(it.createdAt)}</span>
      </div>
      <p>
        <strong>{it.target.nickname}</strong> <span className="sm">({it.target.citizenNo})</span>
      </p>
      {it.excerpt.length ? (
        <ul style={{ listStyle: 'none', margin: '0 0 12px', padding: 0, overflowWrap: 'anywhere' }}>
          {it.excerpt.map((l, i) => (
            <li key={i} className={l.target ? undefined : 'sm'}>
              <strong>{l.who}:</strong> {l.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="sm">Quem denunciou não leu nenhuma mensagem na sala.</p>
      )}
      <Field label="Decisão fundamentada">
        <textarea
          className="input"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Field label="Se procedente, abrir caso no SARC (opcional)">
        <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Só tirar o texto livre no jogo</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} (cat. {t.category})
            </option>
          ))}
        </select>
      </Field>
      <div className="mod-acts">
        <Button disabled={busy || note.trim().length < 5} onClick={() => void decide('procedente')}>
          <Check size={16} /> Procedente
        </Button>
        <Button
          variant="ghost"
          disabled={busy || note.trim().length < 5}
          onClick={() => void decide('improcedente')}
        >
          <X size={16} /> Improcedente
        </Button>
      </div>
    </Card>
  );
}

/** Publicação oficial em nome de um ministério (aparece no Feed com o selo "Oficial"). */
function Official() {
  const toast = useToast();
  const [ministry, setMinistry] = useState<string>(MINISTRIES[0].id);
  const [body, setBody] = useState('');
  async function send() {
    try {
      await api('/admin/feed/official', { body: { ministry, body } });
      setBody('');
      toast('Publicação oficial enviada ao Feed', 'ok');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível publicar', 'danger');
    }
  }
  return (
    <Card title="Publicar como ministério">
      <Field label="Ministério">
        <select className="input" value={ministry} onChange={(e) => setMinistry(e.target.value)}>
          {MINISTRIES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Comunicado">
        <textarea
          className="input"
          rows={3}
          maxLength={500}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      <Button block disabled={!body.trim()} onClick={send}>
        Publicar no Feed
      </Button>
    </Card>
  );
}
