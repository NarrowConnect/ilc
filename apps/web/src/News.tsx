import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isNewcomer, openNews, unseenNews, type NewsItem } from './changelog';
import { navigate } from './router';
import { canInstallIos } from './install';
import { useSession } from './session';
import { useToday } from './today';
import { Button, Sheet } from './ui';
import { Thumb } from './ui/Art';

const KEY = 'nd.novidades';
/** Nulo = nunca viu nada; `undefined` = sem armazenamento, então não insiste. */
function readSeen(): string[] | null | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch {
    return undefined;
  }
}
function markSeen(items: readonly NewsItem[]) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([...new Set([...(readSeen() ?? []), ...items.map((n) => n.id)])]),
    );
  } catch {
    /* sem armazenamento, a janela nem aparece */
  }
}

/** Novidade do iPhone só para quem ainda pode instalar nele. */
const here = (open: readonly string[]) => (canInstallIos() ? [...open, 'iphone'] : open);

/** O que mostrar agora: decidido uma vez, quando a pessoa chega a uma tela calma com o jogo já de volta. */
export function useNews(calm: boolean): [NewsItem[], () => void] {
  const { me } = useSession();
  const open = useToday()?.open;
  const [items, setItems] = useState<NewsItem[]>([]);
  useEffect(() => {
    if (!calm || !open || !me) return;
    const seen = readSeen();
    if (seen === undefined) return;
    if (isNewcomer(me.user.createdAt, seen, Date.now())) return markSeen(openNews(here(open)));
    const list = unseenNews(here(open), seen ?? []);
    if (list.length) setItems((now) => (now.length ? now : list));
  }, [calm, open, me]);
  const close = () => {
    markSeen(items);
    setItems([]);
  };
  return [items, close];
}

/** Janela das novidades: resumo do que mudou, com atalho para cada coisa. */
export function NewsSheet({ items, onClose }: { items: NewsItem[]; onClose: () => void }) {
  return (
    <Sheet open={items.length > 0} onClose={onClose} title="Novidades no jogo" tall>
      <div className="list news-list">
        {items.map((n) => (
          <button
            key={n.id}
            className="it"
            onClick={() => {
              onClose();
              navigate(n.route);
            }}
          >
            <Thumb id={n.art} size={56} />
            <span className="grow">
              <span className="h">{n.title}</span>
              <span className="sm">{n.text}</span>
            </span>
            <ChevronRight size={18} color="var(--muted)" />
          </button>
        ))}
      </div>
      <p className="sm" style={{ margin: '12px 0 16px' }}>
        Para rever, abra Mais e toque em Novidades.
      </p>
      <div className="sheet-foot">
        <Button block onClick={onClose}>
          Continuar
        </Button>
      </div>
    </Sheet>
  );
}

/** A lista inteira, aberta pela folha Mais. */
export function AllNews({ open, onClose }: { open: boolean; onClose: () => void }) {
  const areas = useToday()?.open ?? [];
  return <NewsSheet items={open ? openNews(here(areas)) : []} onClose={onClose} />;
}
