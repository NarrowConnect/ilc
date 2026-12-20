import { useEffect, useState } from 'react';
import { api } from '../api';
import { when } from '../format';
import { refreshToday } from '../today';
import { Sheet, Spinner } from '../ui';

interface Item {
  id: string;
  kind: 'curtida' | 'comentario';
  actor: string;
  excerpt: string;
  createdAt: string;
  read: boolean;
}

/** Avisos de curtida e comentário nas suas publicações. Abrir marca tudo como lido. */
export function Notifications({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => {
    if (!open) return;
    setItems(null);
    api<{ items: Item[] }>('/feed/notifications')
      .then(async (r) => {
        setItems(r.items);
        if (r.items.some((i) => !i.read)) {
          await api('/feed/notifications/read', { method: 'POST' }).catch(() => {});
          void refreshToday();
        }
      })
      .catch(() => setItems([]));
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="h" style={{ fontSize: 17, marginBottom: 8 }}>
        Avisos
      </div>
      <div style={{ maxHeight: '55vh', overflowY: 'auto' }}>
        {items === null ? (
          <Spinner />
        ) : items.length === 0 ? (
          <div className="empty">Nada por aqui ainda.</div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="it" style={{ opacity: n.read ? 0.65 : 1 }}>
              <div className="grow">
                <div>
                  <b>{n.actor}</b> {n.kind === 'curtida' ? 'curtiu' : 'comentou em'} sua publicação
                </div>
                <div className="sm">
                  “{n.excerpt}” · {when(n.createdAt)}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </Sheet>
  );
}
