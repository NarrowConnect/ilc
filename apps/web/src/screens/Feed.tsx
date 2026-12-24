import type { FeedAspect, FeedMention, FeedOverlay } from '@nd/shared';
import {
  Ellipsis,
  Flag,
  Heart,
  MessageCircle,
  Plus,
  SendHorizontal,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { navigate, useBack } from '../router';
import { ago } from '../format';
import { Button, Field, Sheet, Spinner, useToast } from '../ui';
import { Framed } from '../ui/Media';
import { MentionField, MentionText } from '../ui/Mention';
import { Overlays } from '../ui/Overlays';
import '../ui/skills.css';
import { MedalIcon } from '../ui/MedalIcon';

interface Post {
  id: string;
  body: string;
  hasImage: boolean;
  aspect: FeedAspect;
  createdAt: string;
  author: { userId: string; nickname: string; citizenNo: string; hasAvatar: boolean };
  ministry: string | null;
  medal: { id: string; name: string; icon: string; description: string } | null;
  mentions: FeedMention[];
  overlays: FeedOverlay[];
  likes: number;
  comments: number;
  likedByMe: boolean;
  mine: boolean;
}
interface Comment {
  id: string;
  body: string;
  createdAt: string;
  author: Post['author'];
  mentions: FeedMention[];
  mine: boolean;
}

const err = (e: unknown) => (e instanceof ApiError ? e.message : 'Não foi possível concluir');

/** Feed dos cidadãos (Fase 3, doc 28): publicar, curtir, comentar e denunciar. */
export function Feed({
  authorId,
  following = false,
  version = 0,
  onNewStory,
  tabs,
}: {
  authorId?: string;
  following?: boolean;
  version?: number;
  onNewStory?: () => void;
  tabs?: ReactNode;
} = {}) {
  const toast = useToast();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [open, setOpen] = useState<Post | null>(null);
  const [menu, setMenu] = useState<Post | null>(null);
  const [report, setReport] = useState<{ type: 'post' | 'comment' | 'story'; id: string } | null>(null);

  // Cada aba/perfil é uma leva: a resposta atrasada de outra não entra na lista atual.
  const batch = useRef(0);

  const load = useCallback(
    async (after?: string | null) => {
      const mine = after ? batch.current : ++batch.current;
      const qs = [
        after ? `cursor=${encodeURIComponent(after)}` : '',
        authorId ? `author=${authorId}` : '',
        following ? 'following=1' : '',
      ]
        .filter(Boolean)
        .join('&');
      const r = await api<{ items: Post[]; nextCursor: string | null }>(`/feed${qs ? `?${qs}` : ''}`);
      if (mine !== batch.current) return;
      setPosts((cur) => (after && cur ? [...cur, ...r.items] : r.items));
      setCursor(r.nextCursor);
    },
    [authorId, following],
  );
  useEffect(() => {
    setPosts(null);
    load().catch(() => setPosts([]));
  }, [load, version]);

  async function like(p: Post) {
    try {
      const r = await api<{ liked: boolean; likes: number }>(`/feed/posts/${p.id}/like`, { method: 'POST' });
      setPosts(
        (cur) => cur?.map((x) => (x.id === p.id ? { ...x, likedByMe: r.liked, likes: r.likes } : x)) ?? cur,
      );
    } catch (e) {
      toast(err(e), 'danger');
    }
  }

  async function remove(p: Post) {
    try {
      await api(`/feed/posts/${p.id}`, { method: 'DELETE' });
      setPosts((cur) => cur?.filter((x) => x.id !== p.id) ?? cur);
    } catch (e) {
      toast(err(e), 'danger');
    }
  }

  return (
    <>
      {authorId ? null : (
        <Stories version={version} onNew={onNewStory} onReport={(id) => setReport({ type: 'story', id })} />
      )}

      {tabs}
      {posts === null ? (
        <Spinner />
      ) : posts.length === 0 ? (
        <div>
          <div className="empty">
            {following
              ? 'As publicações de quem você segue aparecem aqui. Toque no nome de alguém para seguir.'
              : 'Ainda não há publicações. Seja a primeira pessoa a postar.'}
          </div>
        </div>
      ) : (
        posts.map((p) => <PostCard key={p.id} p={p} onLike={like} onComments={setOpen} onMenu={setMenu} />)
      )}
      {cursor ? (
        <Button block variant="ghost" onClick={() => load(cursor)}>
          Ver mais
        </Button>
      ) : null}

      <Comments
        post={open}
        onClose={() => setOpen(null)}
        onCount={(n) => {
          if (open) setPosts((cur) => cur?.map((x) => (x.id === open.id ? { ...x, comments: n } : x)) ?? cur);
        }}
        onReport={(id) => setReport({ type: 'comment', id })}
      />
      <PostMenu
        post={menu}
        onClose={() => setMenu(null)}
        onRemove={remove}
        onReport={(id) => setReport({ type: 'post', id })}
      />
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </>
  );
}

function Comments({
  post,
  onClose,
  onCount,
  onReport,
}: {
  post: Post | null;
  onClose: () => void;
  onCount: (n: number) => void;
  onReport: (id: string) => void;
}) {
  const toast = useToast();
  const [items, setItems] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const load = useCallback(async () => {
    if (!post) return;
    const r = await api<{ items: Comment[] }>(`/feed/posts/${post.id}/comments`);
    setItems(r.items);
    onCount(r.items.length);
  }, [post?.id]);
  useEffect(() => {
    setItems(null);
    setText('');
    load().catch(() => setItems([]));
  }, [load]);

  const [busy, setBusy] = useState(false);
  const reply = (nick: string) => {
    setText((t) => (t.includes(`@${nick} `) ? t : `@${nick} ${t}`));
    document.getElementById('talk-field')?.focus();
  };
  async function send() {
    if (!post) return;
    setBusy(true);
    try {
      await api(`/feed/posts/${post.id}/comments`, { body: { body: text } });
      setText('');
      await load();
    } catch (e) {
      toast(err(e), 'danger');
    } finally {
      setBusy(false);
    }
  }
  async function del(id: string) {
    try {
      await api(`/feed/comments/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      toast(err(e), 'danger');
    }
  }
  return (
    <Sheet open={!!post} onClose={onClose} title="Comentários" tall>
      <div className="talk">
        {items === null ? (
          <Spinner />
        ) : items.length === 0 ? (
          <div className="empty">Nenhum comentário ainda. Comece a conversa.</div>
        ) : (
          items.map((c) => (
            <div key={c.id} className="talk-item">
              <button
                aria-label={`Perfil de ${c.author.nickname}`}
                onClick={() => navigate(`/c/${c.author.userId}`)}
              >
                <Round p={c.author} size={34} />
              </button>
              <div className="grow">
                <div className="talk-text">
                  <b>{c.author.nickname}</b> <span className="sm">{ago(c.createdAt)}</span>
                  <div>
                    <MentionText text={c.body} mentions={c.mentions} />
                  </div>
                </div>
                <div className="talk-acts">
                  {c.mine ? (
                    <button onClick={() => void del(c.id)}>Apagar</button>
                  ) : (
                    <>
                      <button onClick={() => reply(c.author.nickname)}>Responder</button>
                      <button onClick={() => onReport(c.id)}>Denunciar</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
      <form
        className="talk-new"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void send();
        }}
      >
        <MentionField
          id="talk-field"
          maxLength={300}
          autoComplete="off"
          aria-label="Comentário"
          placeholder="Adicione um comentário…"
          value={text}
          onText={setText}
        />
        <button
          className="ghost-ico"
          type="submit"
          aria-label="Enviar comentário"
          disabled={!text.trim() || busy}
        >
          <SendHorizontal size={22} />
        </button>
      </form>
    </Sheet>
  );
}

/** Opções da publicação: o que antes eram botões soltos no cabeçalho. */
function PostMenu({
  post,
  onClose,
  onRemove,
  onReport,
}: {
  post: Post | null;
  onClose: () => void;
  onRemove: (p: Post) => Promise<void>;
  onReport: (id: string) => void;
}) {
  const [sure, setSure] = useState(false);
  useEffect(() => setSure(false), [post]);
  const run = (f: () => void) => () => {
    onClose();
    f();
  };
  return (
    <Sheet open={!!post} onClose={onClose}>
      {post ? (
        <div className="menu-list">
          <button onClick={run(() => navigate(`/c/${post.author.userId}`))}>
            <UserRound size={20} /> Ver perfil de {post.author.nickname}
          </button>
          {post.mine ? (
            <button className="danger" onClick={sure ? run(() => void onRemove(post)) : () => setSure(true)}>
              <Trash2 size={20} /> {sure ? 'Toque de novo para apagar' : 'Apagar publicação'}
            </button>
          ) : (
            <button className="danger" onClick={run(() => onReport(post.id))}>
              <Flag size={20} /> Denunciar
            </button>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

function ReportSheet({
  target,
  onClose,
}: {
  target: { type: 'post' | 'comment' | 'story'; id: string } | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  useEffect(() => setReason(''), [target]);
  async function send() {
    if (!target) return;
    try {
      await api('/feed/report', { body: { targetType: target.type, targetId: target.id, reason } });
      toast('Denúncia enviada à moderação', 'ok');
      onClose();
    } catch (e) {
      toast(err(e), 'danger');
    }
  }
  return (
    <Sheet
      open={!!target}
      onClose={onClose}
      title={`Denunciar ${target?.type === 'comment' ? 'comentário' : target?.type === 'story' ? 'story' : 'publicação'}`}
    >
      <p className="sm">
        A moderação analisa. Se for procedente, o conteúdo é removido e pode haver advertência ao autor.
      </p>
      <Field label="Motivo">
        <textarea
          className="input"
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <Button block disabled={reason.trim().length < 5} onClick={send}>
        Enviar denúncia
      </Button>
    </Sheet>
  );
}

const initial = (n: string) => n.trim().charAt(0).toUpperCase();

export function Round({ p, size = 36 }: { p: Post['author']; size?: number }) {
  const src = p.hasAvatar ? `/api/v1/media/avatar/${p.userId}` : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <div className="ig-avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src && src !== failedSrc ? (
        <img src={src} alt="" onError={() => setFailedSrc(src)} />
      ) : (
        initial(p.nickname)
      )}
    </div>
  );
}

/** Publicação no estilo de rede social: cabeçalho, imagem em largura total, ações e legenda. */
function PostCard({
  p,
  onLike,
  onComments,
  onMenu,
}: {
  p: Post;
  onLike: (p: Post) => void;
  onComments: (p: Post) => void;
  onMenu: (p: Post) => void;
}) {
  const [burst, setBurst] = useState(false);
  const last = useRef(0);
  function tap() {
    const now = Date.now();
    if (now - last.current < 320) {
      if (!p.likedByMe) onLike(p);
      setBurst(true);
      setTimeout(() => setBurst(false), 650);
    }
    last.current = now;
  }
  return (
    <article className="ig-post">
      <header className="ig-head">
        <button className="ig-who" onClick={() => navigate(`/c/${p.author.userId}`)}>
          <Round p={p.author} />
          <span>
            <span className="ig-name">{p.author.nickname}</span>
            {p.ministry ? <span className="ig-official">Oficial, {p.ministry}</span> : null}
          </span>
          <span className="ig-time">{ago(p.createdAt)}</span>
        </button>
        <span className="grow" />
        <button className="ghost-ico" aria-label="Opções da publicação" onClick={() => onMenu(p)}>
          <Ellipsis size={22} />
        </button>
      </header>
      {p.hasImage ? (
        <div onClick={tap}>
          <Framed src={`/api/v1/media/feed/${p.id}`} aspect={p.aspect}>
            <Overlays items={p.overlays} mentions={p.mentions} />
            {burst ? <Heart className="ig-burst" size={84} fill="currentColor" /> : null}
          </Framed>
        </div>
      ) : null}
      {p.medal ? (
        <div className="ig-medal" onClick={tap}>
          <span className="hint-ico won">
            <MedalIcon id={p.medal.icon} />
          </span>
          <b>{p.medal.name}</b>
          <span className="sm">{p.medal.description}</span>
        </div>
      ) : null}
      {p.hasImage || p.medal ? null : (
        <p className="ig-text" onClick={tap}>
          <MentionText text={p.body} mentions={p.mentions} />
        </p>
      )}
      <div className="ig-actions">
        <button
          className={p.likedByMe ? 'on' : ''}
          aria-label={`${p.likedByMe ? 'Descurtir' : 'Curtir'}: ${p.likes}`}
          aria-pressed={p.likedByMe}
          onClick={() => onLike(p)}
        >
          <Heart size={24} fill={p.likedByMe ? 'currentColor' : 'none'} />
          {p.likes || null}
        </button>
        <button aria-label={`Comentários: ${p.comments}`} onClick={() => onComments(p)}>
          <MessageCircle size={24} />
          {p.comments || null}
        </button>
      </div>
      {(p.hasImage || p.medal) && p.body ? (
        <p className="ig-cap">
          <b>{p.author.nickname}</b> <MentionText text={p.body} mentions={p.mentions} />
        </p>
      ) : null}
    </article>
  );
}

interface StoryGroup {
  userId: string;
  nickname: string;
  hasAvatar: boolean;
  mine: boolean;
  items: {
    id: string;
    body: string;
    hasImage: boolean;
    aspect: FeedAspect;
    mentions: FeedMention[];
    overlays: FeedOverlay[];
    createdAt: string;
    mine: boolean;
  }[];
}

/** Faixa de stories (24 h): o seu primeiro, com "+" para criar; toque abre o visualizador em tela cheia. */
function Stories({
  version,
  onNew,
  onReport,
}: {
  version: number;
  onNew?: (() => void) | undefined;
  onReport: (id: string) => void;
}) {
  const [groups, setGroups] = useState<StoryGroup[] | null>(null);
  const [view, setView] = useState<StoryGroup | null>(null);

  const load = useCallback(() => {
    api<{ items: StoryGroup[] }>('/feed/stories')
      .then((r) => setGroups(r.items))
      .catch(() => setGroups([]));
  }, []);
  useEffect(load, [load, version]);

  const mine = groups?.find((g) => g.mine);
  return (
    <>
      <div className="strip" aria-label="Stories">
        <button className="strip-item" onClick={() => (mine ? setView(mine) : onNew?.())}>
          <span className={`strip-ring ${mine ? '' : 'plus'}`}>
            {mine ? <Round p={{ ...mine, citizenNo: '' }} size={58} /> : <Plus size={26} />}
          </span>
          <span className="strip-t">Seu story</span>
        </button>
        {(groups ?? [])
          .filter((g) => !g.mine)
          .map((g) => (
            <button key={g.userId} className="strip-item" onClick={() => setView(g)}>
              <span className="strip-ring">
                <Round p={{ ...g, citizenNo: '' }} size={58} />
              </span>
              <span className="strip-t">{g.nickname}</span>
            </button>
          ))}
      </div>
      {view ? (
        <StoryViewer
          key={view.userId}
          group={view}
          onClose={() => setView(null)}
          onEnd={() => {
            // Como nas redes: acabou um, abre o da próxima pessoa. O seu não emenda nos outros.
            const list = groups ?? [];
            const at = list.findIndex((g) => g.userId === view.userId);
            setView(view.mine ? null : (list[at + 1] ?? null));
          }}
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

const STORY_MS = 5000;

/** Visualizador em tela cheia: barras de progresso, avanço automático e toque nas laterais. */
function StoryViewer({
  group,
  onClose,
  onEnd,
  onChanged,
  onNew,
  onReport,
}: {
  group: StoryGroup;
  onClose: () => void;
  onEnd: () => void;
  onChanged: () => void;
  onNew?: (() => void) | undefined;
  onReport: (id: string) => void;
}) {
  useBack(true, onClose);
  const [i, setI] = useState(0);
  const cur = group.items[i]!;
  const next = useCallback(() => (i + 1 < group.items.length ? setI(i + 1) : onEnd()), [i, group, onEnd]);
  // Segurar o dedo pausa. O fim da barra é o relógio: pausada a animação, o tempo também para.
  const [hold, setHold] = useState(false);
  const since = useRef(0);
  const press = {
    onPointerDown: () => {
      since.current = Date.now();
      setHold(true);
    },
    onPointerUp: () => setHold(false),
    onPointerLeave: () => setHold(false),
    onPointerCancel: () => setHold(false),
  };
  /** Toque curto navega; soltar depois de segurar só retoma. */
  const tapped = (go: () => void) => (e: { detail: number }) => {
    if (e.detail === 0 || Date.now() - since.current < 350) go();
  };

  async function del() {
    await api(`/feed/stories/${cur.id}`, { method: 'DELETE' }).catch(() => {});
    onChanged();
  }
  return (
    <div className="story-view" role="dialog" aria-modal="true" aria-label={`Story de ${group.nickname}`}>
      <div className="story-bars">
        {group.items.map((s, k) => (
          <span key={s.id} className="story-bar">
            <span
              className={k < i ? 'full' : k === i ? 'run' : ''}
              style={
                k === i
                  ? { animationDuration: `${STORY_MS}ms`, animationPlayState: hold ? 'paused' : 'running' }
                  : undefined
              }
              onAnimationEnd={next}
            />
          </span>
        ))}
      </div>
      <div className="story-top">
        <Round p={{ ...group, citizenNo: '' }} size={32} />
        <b>{group.mine ? 'Você' : group.nickname}</b>
        <span className="sm">{ago(cur.createdAt)}</span>
        <span className="grow" />
        {group.mine ? (
          <>
            {onNew ? (
              <button
                className="ghost-ico"
                aria-label="Adicionar outro story"
                onClick={() => {
                  onClose();
                  onNew();
                }}
              >
                <Plus size={18} />
              </button>
            ) : null}
            <button className="ghost-ico" aria-label="Apagar story" onClick={del}>
              <Trash2 size={16} />
            </button>
          </>
        ) : (
          <button className="ghost-ico" aria-label="Denunciar story" onClick={() => onReport(cur.id)}>
            <Flag size={16} />
          </button>
        )}
        <button className="ghost-ico" aria-label="Fechar" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <div className="story-stage">
        <Framed
          src={cur.hasImage ? `/api/v1/media/story/${cur.id}` : null}
          aspect="16:9"
          className={cur.hasImage ? '' : 'frame-text-bg'}
        >
          {cur.body ? <div className={`frame-text ${cur.hasImage ? 'over' : ''}`}>{cur.body}</div> : null}
          <Overlays items={cur.overlays} mentions={cur.mentions} />
        </Framed>
        <button
          className="story-hit left"
          aria-label="Story anterior"
          onClick={tapped(() => setI(Math.max(0, i - 1)))}
          {...press}
        />
        <button className="story-hit right" aria-label="Próximo story" onClick={tapped(next)} {...press} />
      </div>
    </div>
  );
}
