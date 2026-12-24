import type { FeedMention, FeedOverlay, MediaAspect, StoryBg, StoryPoll } from '@nd/shared';
import { Eye, Flag, Heart, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { api, ApiError } from '../api';
import { ago } from '../format';
import { navigate, useBack } from '../router';
import { buzz } from '../sound';
import { pop, Sheet, Spinner, useToast } from '../ui';
import { ConfirmButton } from '../ui/Hint';
import { Framed } from '../ui/Media';
import { Overlays, PollCard } from '../ui/Overlays';
import { Round } from '../ui/Round';

interface Story {
  id: string;
  body: string;
  hasImage: boolean;
  aspect: MediaAspect;
  bg: StoryBg | null;
  poll: (StoryPoll & { myVote: number | null; votes: [number, number] | null }) | null;
  mentions: FeedMention[];
  overlays: FeedOverlay[];
  seen: boolean;
  liked: boolean;
  views: number | null;
  createdAt: string;
  mine: boolean;
}
interface StoryGroup {
  userId: string;
  nickname: string;
  hasAvatar: boolean;
  mine: boolean;
  seen: boolean;
  items: Story[];
}
const err = (e: unknown) => (e instanceof ApiError ? e.message : 'Não foi possível concluir');
const srcOf = (s: Story) => `/api/v1/media/story/${s.id}`;

/** Faixa de stories (24 h): o seu primeiro, com "+" para criar; toque abre em tela cheia. */
export function Stories({
  version,
  onNew,
  onReport,
}: {
  version: number;
  onNew?: (() => void) | undefined;
  onReport: (id: string) => void;
}) {
  const [groups, setGroups] = useState<StoryGroup[] | null>(null);
  const [view, setView] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ items: StoryGroup[] }>('/feed/stories')
      .then((r) => setGroups(r.items))
      .catch(() => setGroups([]));
  }, []);
  useEffect(load, [load, version]);

  const list = groups ?? [];
  const mine = list.find((g) => g.mine);
  const at = list.findIndex((g) => g.userId === view);
  const open = list[at];
  /** Muda um story da lista em memória; o anel acompanha. */
  const patch = useCallback(
    (id: string, p: Partial<Story>) =>
      setGroups(
        (cur) =>
          cur?.map((g) => {
            if (!g.items.some((s) => s.id === id)) return g;
            const items = g.items.map((s) => (s.id === id ? { ...s, ...p } : s));
            return { ...g, items, seen: items.every((s) => s.seen) };
          }) ?? cur,
      ),
    [],
  );
  return (
    <>
      <div className="strip" aria-label="Stories">
        <div className="strip-mine">
          <button className="strip-item" onClick={() => (mine ? setView(mine.userId) : onNew?.())}>
            <span className={`strip-ring ${mine ? '' : 'plus'}`}>
              {mine ? <Round p={mine} size={58} /> : <Plus size={26} />}
            </span>
            <span className="strip-t">Seu story</span>
          </button>
          {mine && onNew ? (
            <button className="strip-add" aria-label="Adicionar outro story" onClick={onNew}>
              <i>
                <Plus size={15} strokeWidth={3} />
              </i>
            </button>
          ) : null}
        </div>
        {list
          .filter((g) => !g.mine)
          .map((g) => (
            <button
              key={g.userId}
              className="strip-item"
              aria-label={`Story de ${g.nickname}${g.seen ? ', já visto' : ''}`}
              onClick={() => setView(g.userId)}
            >
              <span className={`strip-ring ${g.seen ? 'seen' : ''}`}>
                <Round p={g} size={58} />
              </span>
              <span className="strip-t">{g.nickname}</span>
            </button>
          ))}
      </div>
      {open ? (
        <StoryViewer
          key={open.userId}
          group={open}
          upcoming={open.mine ? undefined : list[at + 1]}
          onClose={() => setView(null)}
          onPerson={(step) => {
            // Como nas redes: acabou um, abre o da próxima pessoa. O seu não emenda nos outros.
            const to = list[at + step];
            if (!open.mine && to && !to.mine) setView(to.userId);
            else if (step > 0) setView(null);
          }}
          onPatch={patch}
          onChanged={() => {
            setView(null);
            load();
          }}
          onNew={onNew}
          onReport={(id) => {
            setView(null);
            onReport(id);
          }}
        />
      ) : null}
    </>
  );
}

const STORY_MS = 6000;

interface Viewer {
  userId: string;
  nickname: string;
  hasAvatar: boolean;
  liked: boolean;
}

/**
 * Story em tela cheia. Toque nas laterais passa, segurar pausa, deslizar para o lado troca de pessoa e para
 * baixo fecha. O tempo só corre com a foto carregada, e a próxima já vem sendo baixada.
 */
function StoryViewer({
  group,
  upcoming,
  onClose,
  onPerson,
  onPatch,
  onChanged,
  onNew,
  onReport,
}: {
  group: StoryGroup;
  upcoming?: StoryGroup | undefined;
  onClose: () => void;
  onPerson: (step: 1 | -1) => void;
  onPatch: (id: string, p: Partial<Story>) => void;
  onChanged: () => void;
  onNew?: (() => void) | undefined;
  onReport: (id: string) => void;
}) {
  useBack(true, onClose);
  const toast = useToast();
  // Começa no primeiro que a pessoa ainda não viu.
  const [i, setI] = useState(() => Math.max(0, group.mine ? 0 : group.items.findIndex((s) => !s.seen)));
  const cur = group.items[i]!;
  const [loaded, setLoaded] = useState<string | null>(null);
  const [hold, setHold] = useState(false);
  const [seenBy, setSeenBy] = useState(false);
  const ready = !cur.hasImage || loaded === cur.id;
  const paused = hold || seenBy || !ready;

  const go = (step: 1 | -1) => {
    if (group.items[i + step]) setI(i + step);
    else onPerson(step);
  };
  useEffect(() => {
    if (cur.mine || cur.seen) return;
    onPatch(cur.id, { seen: true });
    api(`/feed/stories/${cur.id}/view`, { method: 'POST' }).catch(() => {});
  }, [cur.id]);
  useEffect(() => {
    const next = group.items[i + 1] ?? upcoming?.items.find((s) => !s.seen) ?? upcoming?.items[0];
    if (next?.hasImage) new Image().src = srcOf(next);
  }, [cur.id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (seenBy) return;
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ───────────── gestos ─────────────
  const root = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; y: number; t: number } | null>(null);
  const shift = (dy: number) => {
    const el = root.current;
    if (!el) return;
    el.style.transform = dy > 8 ? `translateY(${dy}px) scale(${1 - Math.min(dy, 400) / 2500})` : '';
  };
  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    setHold(true);
  };
  const move = (e: PointerEvent) => {
    const f = from.current;
    if (!f) return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    shift(dy > Math.abs(dx) ? dy : 0);
  };
  const up = (e: PointerEvent) => {
    const f = from.current;
    from.current = null;
    setHold(false);
    shift(0);
    if (!f || e.type === 'pointercancel') return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    if (dy > 110 && dy > Math.abs(dx)) return onClose();
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) return onPerson(dx < 0 ? 1 : -1);
    // Toque curto passa; soltar depois de segurar só retoma.
    if (Math.hypot(dx, dy) < 12 && Date.now() - f.t < 350) {
      const b = e.currentTarget.getBoundingClientRect();
      go(e.clientX - b.left < b.width * 0.32 ? -1 : 1);
    }
  };

  async function like() {
    const liked = !cur.liked;
    onPatch(cur.id, { liked });
    try {
      await api(`/feed/stories/${cur.id}/like`, { method: 'PUT', body: { liked } });
    } catch (e) {
      onPatch(cur.id, { liked: !liked });
      toast(err(e), 'danger');
    }
  }
  async function vote(option: 0 | 1) {
    try {
      const r = await api<{ votes: [number, number] }>(`/feed/stories/${cur.id}/vote`, { body: { option } });
      onPatch(cur.id, { poll: { ...cur.poll!, myVote: option, votes: r.votes } });
    } catch (e) {
      toast(err(e), 'danger');
    }
  }
  async function del() {
    try {
      await api(`/feed/stories/${cur.id}`, { method: 'DELETE' });
      onChanged();
    } catch (e) {
      toast(err(e), 'danger');
    }
  }

  return (
    <div
      ref={root}
      className="story-view"
      role="dialog"
      aria-modal="true"
      aria-label={`Story de ${group.nickname}`}
    >
      <div className="fit">
        <div className="fit-in story-card">
          <div
            className="story-touch"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          />
          <Framed
            key={cur.id}
            src={cur.hasImage ? srcOf(cur) : null}
            aspect={cur.aspect}
            bg={cur.bg}
            className={cur.hasImage || cur.bg ? '' : 'frame-text-bg'}
            onReady={() => setLoaded(cur.id)}
          >
            {cur.body ? <div className={`frame-text ${cur.hasImage ? 'over' : ''}`}>{cur.body}</div> : null}
            <Overlays items={cur.overlays} mentions={cur.mentions} />
            {cur.poll ? (
              <PollCard
                poll={cur.poll}
                votes={cur.poll.votes}
                myVote={cur.poll.myVote}
                onVote={cur.mine || cur.poll.myVote !== null ? undefined : (o) => void vote(o)}
              />
            ) : null}
          </Framed>
          {ready ? null : (
            <div className="story-wait">
              <Spinner />
            </div>
          )}
          <div className={`story-over ${hold && ready ? 'off' : ''}`}>
            <div className="story-bars">
              {group.items.map((s, k) => (
                <span key={s.id} className="story-bar">
                  <span
                    key={k === i ? cur.id : 'x'}
                    className={k < i ? 'full' : k === i ? 'run' : ''}
                    style={
                      k === i
                        ? {
                            animationDuration: `${STORY_MS}ms`,
                            animationPlayState: paused ? 'paused' : 'running',
                          }
                        : undefined
                    }
                    onAnimationEnd={() => go(1)}
                  />
                </span>
              ))}
            </div>
            <div className="story-top">
              <button className="story-who" onClick={() => navigate(`/c/${group.userId}`)}>
                <Round p={group} size={34} />
                <b>{group.mine ? 'Você' : group.nickname}</b>
                <span>{ago(cur.createdAt)}</span>
              </button>
              <span className="grow" />
              <button className="ghost-ico" aria-label="Fechar" onClick={onClose}>
                <X size={26} />
              </button>
            </div>
          </div>
        </div>
      </div>
      <footer className="story-foot">
        {cur.mine ? (
          <div className="story-send">
            <button className="story-act" onClick={() => setSeenBy(true)}>
              <Eye size={22} /> Visto por {cur.views ?? 0}
            </button>
            <span className="grow" />
            {onNew ? (
              <button
                className="story-act"
                onClick={() => {
                  onClose();
                  onNew();
                }}
              >
                <Plus size={22} /> Novo
              </button>
            ) : null}
          </div>
        ) : (
          <div className="story-send">
            <button
              className={`story-act ${cur.liked ? 'liked' : ''}`}
              aria-pressed={cur.liked}
              onClick={(e) => {
                if (!cur.liked) {
                  pop(e.currentTarget);
                  buzz(12);
                }
                void like();
              }}
            >
              <Heart size={26} fill={cur.liked ? 'currentColor' : 'none'} />{' '}
              {cur.liked ? 'Curtido' : 'Curtir'}
            </button>
            <span className="grow" />
            <button className="ghost-ico" aria-label="Denunciar story" onClick={() => onReport(cur.id)}>
              <Flag size={20} />
            </button>
          </div>
        )}
      </footer>
      <SeenBy open={seenBy} storyId={cur.id} onClose={() => setSeenBy(false)} onDelete={del} />
    </div>
  );
}

/** Quem viu o seu story. Enquanto está aberta, o story espera. */
function SeenBy({
  open,
  storyId,
  onClose,
  onDelete,
}: {
  open: boolean;
  storyId: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
}) {
  const [items, setItems] = useState<Viewer[] | null>(null);
  const load = useCallback(() => {
    if (!open) return;
    setItems(null);
    api<{ items: Viewer[] }>(`/feed/stories/${storyId}/viewers`)
      .then((r) => setItems(r.items))
      .catch(() => {});
  }, [open, storyId]);
  useEffect(load, [load]);
  return (
    <Sheet open={open} onClose={onClose} title={items ? `Visto por ${items.length}` : 'Visto por'} tall>
      {items === null ? (
        <Spinner retry={load} />
      ) : items.length ? (
        <div className="menu-list">
          {items.map((v) => (
            <button key={v.userId} onClick={() => navigate(`/c/${v.userId}`)}>
              <Round p={v} size={36} />
              <span className="grow">{v.nickname}</span>
              {v.liked ? <Heart size={18} fill="#ff4d6d" color="#ff4d6d" aria-label="Curtiu" /> : null}
            </button>
          ))}
        </div>
      ) : (
        <div className="empty">Ninguém viu ainda.</div>
      )}
      <div className="sheet-foot">
        <ConfirmButton
          variant="ghost"
          info={{
            icon: <Trash2 size={20} />,
            title: 'Apagar story',
            text: 'Ele sai do ar agora, com as curtidas e os votos.',
            action: { label: 'Apagar', danger: true, run: onDelete },
          }}
        >
          Apagar story
        </ConfirmButton>
      </div>
    </Sheet>
  );
}
