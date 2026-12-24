import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { ago } from '../format';
import { pushOn } from '../push';
import { navigate } from '../router';
import { refreshToday } from '../today';
import { Sheet, Spinner } from '../ui';
import { Round } from '../ui/Round';

interface Item {
  id: string;
  kind: 'curtida' | 'comentario' | 'seguidor' | 'mencao';
  story: boolean;
  hasAvatar: boolean;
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
  mencao: 'citou você',
} as const;

/** Avisos de curtida, comentário e novo seguidor. Abrir marca tudo como lido. */
export function Notifications({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const load = useCallback(() => {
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
      .catch(() => {});
  }, [open]);
  useEffect(load, [load]);
  return (
    <Sheet open={open} onClose={onClose} title="Avisos" tall>
      <div className="talk">
        {!pushOn() ? (
          <button className="linkish" onClick={() => navigate('/avisos')}>
            Receber no celular
          </button>
        ) : null}
        {items === null ? (
          <Spinner retry={load} />
        ) : items.length === 0 ? (
          <div className="empty">Nada por aqui ainda.</div>
        ) : (
          items.map((n) => (
            <button
              key={n.id}
              className="ig-who"
              style={{ width: '100%', padding: '8px 0', opacity: n.read ? 0.65 : 1 }}
              onClick={() => navigate(`/c/${n.actorId}`)}
            >
              <Round size={42} p={{ userId: n.actorId, nickname: n.actor, hasAvatar: n.hasAvatar }} />
              <span className="grow talk-text">
                <b>{n.actor}</b> {TEXT[n.kind]}
                {n.story ? ' num story' : ''}
                {n.excerpt ? `: “${n.excerpt}”` : ''} <span className="sm">{ago(n.createdAt)}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </Sheet>
  );
}
