import { useEffect, useState } from 'react';
import { api } from '../api';
import { when } from '../format';
import { navigate } from '../router';
import { refreshToday } from '../today';
import { Sheet, Spinner } from '../ui';

interface Item {
  id: string;
  kind: 'curtida' | 'comentario' | 'seguidor';
  actorId: string;
  actor: string;
  excerpt: string;
  createdAt: string;
  read: boolean;
}

const TEXT = {
  curtida: 'curtiu sua publicação',
  comentario: 'comentou em sua publicação',
  seguidor: 'começou a seguir você',
} as const;

/** Avisos de curtida, comentário e novo seguidor. Abrir marca tudo como lido. */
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
      <div className="list" style={{ maxHeight: '55vh', overflowY: 'auto', padding: 0 }}>
        {items === null ? (
          <Spinner />
        ) : items.length === 0 ? (
          <div className="empty">Nada por aqui ainda.</div>
        ) : (
          items.map((n) => (
            <button
              key={n.id}
              className="it"
              style={{ width: '100%', opacity: n.read ? 0.65 : 1 }}
              onClick={() => navigate(`/c/${n.actorId}`)}
            >
              <div className="grow">
                <div>
                  <b>{n.actor}</b> {TEXT[n.kind]}
                </div>
                <div className="sm">
                  {n.excerpt ? `“${n.excerpt}” · ` : ''}
                  {when(n.createdAt)}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </Sheet>
  );
}
