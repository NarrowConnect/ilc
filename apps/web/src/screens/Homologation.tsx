import { CIVIC_CATEGORIES } from '@nd/shared';
import { Check, ExternalLink, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { when } from '../format';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, Spinner, useToast } from '../ui';

interface Item {
  kind: 'despesa' | 'indicacao' | 'merito' | 'copa' | 'recurso';
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  link: string | null;
}
const KIND = {
  despesa: { label: 'Despesa', tone: 'gold' },
  indicacao: { label: 'Pesquisa (SRMC)', tone: 'info' },
  merito: { label: 'Mérito (SRMC)', tone: 'info' },
  copa: { label: 'Copa', tone: 'gold' },
  recurso: { label: 'Recurso (SRR)', tone: 'warn' },
} as const;

/** Homologação: a fila única do que espera uma decisão humana (admins). Doc 25. */
export function Homologation() {
  const toast = useToast();
  const [items, setItems] = useState<Item[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [cats, setCats] = useState<Record<string, number>>({});
  const load = useCallback(() => {
    api<{ items: Item[] }>('/admin/homologation').then((r) => setItems(r.items));
  }, []);
  useEffect(load, [load]);
  if (!items) return <Spinner />;
  const decide = async (it: Item, approve: boolean) => {
    try {
      await api(`/admin/homologation/${it.kind}/${it.id}/decide`, {
        method: 'POST',
        body: {
          approve,
          note: notes[it.id] ?? '',
          category: it.kind === 'despesa' || it.kind === 'copa' ? undefined : (cats[it.id] ?? 1),
        },
      });
      toast(approve ? 'Homologado' : 'Rejeitado', 'ok');
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    }
  };
  return (
    <>
      <TopBar title="Homologação" back />
      <main className="page">
        {items.length ? (
          <p className="sm" style={{ margin: 0 }}>
            Toda decisão vai para a auditoria. Homologar um mérito registra o reconhecimento; o PMC é
            concedido pelo SRMC. Na Copa, homologar paga os prêmios e rejeitar anula a edição.
          </p>
        ) : (
          <div className="empty">Nada pendente.</div>
        )}
        {items.map((it) => (
          <Card
            key={`${it.kind}-${it.id}`}
            title={
              <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                {it.title} <Pill tone={KIND[it.kind].tone}>{KIND[it.kind].label}</Pill>
              </span>
            }
          >
            <p className="sm">{it.detail}</p>
            <div className="sm">Desde {when(it.createdAt)}</div>
            {it.link ? (
              <Button variant="ghost" onClick={() => navigate(it.link!)}>
                <ExternalLink size={16} /> Abrir
              </Button>
            ) : (
              <>
                {it.kind !== 'despesa' && it.kind !== 'copa' && (
                  <Field label="Categoria do mérito (define o PMC)">
                    <select
                      className="input"
                      value={cats[it.id] ?? 1}
                      onChange={(e) => setCats({ ...cats, [it.id]: Number(e.target.value) })}
                    >
                      {CIVIC_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                {it.kind !== 'despesa' && (
                  <Field label="Motivo da decisão">
                    <input
                      className="input"
                      maxLength={500}
                      value={notes[it.id] ?? ''}
                      onChange={(e) => setNotes({ ...notes, [it.id]: e.target.value })}
                    />
                  </Field>
                )}
                <div className="row" style={{ gap: 10, marginTop: 14 }}>
                  <Button
                    block
                    disabled={it.kind !== 'despesa' && (notes[it.id] ?? '').trim().length < 5}
                    onClick={() => decide(it, true)}
                  >
                    <Check size={16} /> {it.kind === 'despesa' ? 'Aprovar' : 'Homologar'}
                  </Button>
                  <Button
                    block
                    variant="secondary"
                    disabled={it.kind !== 'despesa' && (notes[it.id] ?? '').trim().length < 5}
                    onClick={() => decide(it, false)}
                  >
                    <X size={16} /> Rejeitar
                  </Button>
                </div>
              </>
            )}
          </Card>
        ))}
      </main>
    </>
  );
}
