import type { FeedAspect, FeedMention, FeedOverlay } from '@nd/shared';
import {
  Ellipsis,
  Flag,
  Grid3x3,
  Heart,
  Landmark,
  MapPin,
  MessageCircle,
  Pencil,
  Rows3,
  SendHorizontal,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { navigate } from '../router';
import { ago } from '../format';
import { Button, Field, pop, Sheet, Spinner, useToast } from '../ui';
import { Framed } from '../ui/Media';
import { MentionField, MentionText } from '../ui/Mention';
import { Overlays } from '../ui/Overlays';
import { postArt } from '../ui/post-art';
import '../ui/skills.css';
import { MedalIcon } from '../ui/MedalIcon';
import { Round } from '../ui/Round';
import { Stories } from './Stories';
import { buzz, softly } from '../sound';

interface Post {
  id: string;
  body: string;
  hasImage: boolean;
  aspect: FeedAspect;
  edited: boolean;
  createdAt: string;
  author: { userId: string; nickname: string; citizenNo: string; hasAvatar: boolean };
  ministry: string | null;
  /** Publicação automática do governo: a foto vem com o aplicativo (doc 57). */
  auto?: { art: string; route: string } | null;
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
  onNewPost,
  tabs,
  grid = false,
  isAdmin = false,
}: {
  authorId?: string;
  following?: boolean;
  version?: number;
  onNewStory?: () => void;
  onNewPost?: () => void;
  tabs?: ReactNode;
  /** Perfil: começa como mural de fotos, com a lista a um toque. */
  grid?: boolean;
  isAdmin?: boolean;
} = {}) {
  const toast = useToast();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [open, setOpen] = useState<Post | null>(null);
  const [menu, setMenu] = useState<Post | null>(null);
  const [edit, setEdit] = useState<Post | null>(null);
  const [mural, setMural] = useState(grid);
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
    load().catch(() => {});
  }, [load, version]);

  const patch = (id: string, f: (p: Post) => Partial<Post>) =>
    setPosts((cur) => cur?.map((x) => (x.id === id ? { ...x, ...f(x) } : x)) ?? cur);

  /** A curtida aparece na hora e o servidor confirma depois. Um pedido por vez em cada publicação. */
  const liking = useRef(new Set<string>());
  async function like(p: Post) {
    if (liking.current.has(p.id)) return;
    liking.current.add(p.id);
    if (!p.likedByMe) {
      softly('curtir');
      buzz(12);
    }
    patch(p.id, (x) => ({ likedByMe: !p.likedByMe, likes: x.likes + (p.likedByMe ? -1 : 1) }));
    try {
      const r = await api<{ liked: boolean; likes: number }>(`/feed/posts/${p.id}/like`, { method: 'POST' });
      patch(p.id, () => ({ likedByMe: r.liked, likes: r.likes }));
    } catch (e) {
      patch(p.id, () => ({ likedByMe: p.likedByMe, likes: p.likes }));
      toast(err(e), 'danger');
    } finally {
      liking.current.delete(p.id);
    }
  }

  // Chegando perto do fim, a próxima leva já vem. Se falhar, o botão fica para tentar de novo.
  const tail = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = tail.current;
    if (!cursor || failed || !el) return;
    let asked = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting || asked) return;
        asked = true;
        load(cursor).catch(() => setFailed(true));
      },
      { rootMargin: '900px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, failed, load, mural]);
  const openTile = (id: string) => {
    setMural(false);
    requestAnimationFrame(() => document.getElementById(`post-${id}`)?.scrollIntoView({ block: 'start' }));
  };

  async function remove(p: Post) {
    try {
      await api(p.auto ? `/admin/feed/auto/${p.id}` : `/feed/posts/${p.id}`, { method: 'DELETE' });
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
          {!following && onNewPost ? (
            <Button variant="secondary" onClick={onNewPost}>
              Criar publicação
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          {grid ? (
            <div className="mural-tabs" role="tablist">
              <button role="tab" aria-selected={mural} aria-label="Mural" onClick={() => setMural(true)}>
                <Grid3x3 size={22} />
              </button>
              <button role="tab" aria-selected={!mural} aria-label="Lista" onClick={() => setMural(false)}>
                <Rows3 size={22} />
              </button>
            </div>
          ) : null}
          {mural ? (
            <div className="mural">
              {posts.map((p) => (
                <button
                  key={p.id}
                  aria-label={p.body || p.medal?.name || 'Publicação'}
                  onClick={() => openTile(p.id)}
                >
                  {p.hasImage ? (
                    <img
                      src={`/api/v1/media/feed/${p.id}`}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  ) : p.medal ? (
                    <MedalIcon id={p.medal.icon} size={34} />
                  ) : (
                    <span>{p.body}</span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            posts.map((p) => (
              <PostCard key={p.id} p={p} onLike={like} onComments={setOpen} onMenu={setMenu} />
            ))
          )}
        </>
      )}
      {cursor ? (
        <div ref={tail}>
          {failed ? (
            <Button block variant="ghost" onClick={() => setFailed(false)}>
              Tentar carregar mais
            </Button>
          ) : (
            <Spinner quiet />
          )}
        </div>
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
        isAdmin={isAdmin}
        onClose={() => setMenu(null)}
        onRemove={remove}
        onEdit={setEdit}
        onReport={(id) => setReport({ type: 'post', id })}
      />
      <EditCaption post={edit} onClose={() => setEdit(null)} onSaved={(id, r) => patch(id, () => r)} />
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
    load().catch(() => {});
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
          <Spinner retry={() => void load().catch(() => {})} />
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
  isAdmin,
  onClose,
  onRemove,
  onEdit,
  onReport,
}: {
  post: Post | null;
  isAdmin: boolean;
  onClose: () => void;
  onRemove: (p: Post) => Promise<void>;
  onEdit: (p: Post) => void;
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
          {post.auto ? (
            <button onClick={run(() => navigate(post.auto!.route))}>
              <MapPin size={20} /> Ver no mapa
            </button>
          ) : (
            <button onClick={run(() => navigate(`/c/${post.author.userId}`))}>
              <UserRound size={20} /> Ver perfil de {post.author.nickname}
            </button>
          )}
          {post.mine && !post.ministry ? (
            <button onClick={run(() => onEdit(post))}>
              <Pencil size={20} /> Editar legenda
            </button>
          ) : null}
          {post.mine || (post.auto && isAdmin) ? (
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

/** Muda a legenda de uma publicação no ar. A foto não muda depois de publicada. */
function EditCaption({
  post,
  onClose,
  onSaved,
}: {
  post: Post | null;
  onClose: () => void;
  onSaved: (id: string, r: Pick<Post, 'body' | 'mentions' | 'edited'>) => void;
}) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(post?.body ?? ''), [post]);
  async function save() {
    if (!post) return;
    setBusy(true);
    try {
      const r = await api<Pick<Post, 'body' | 'mentions' | 'edited'>>(`/feed/posts/${post.id}`, {
        method: 'PATCH',
        body: { body: text },
      });
      onSaved(post.id, r);
      onClose();
    } catch (e) {
      toast(err(e), 'danger');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet open={!!post} onClose={onClose} title="Editar legenda" solid>
      <div className="caption">
        <MentionField multiline rows={5} maxLength={500} aria-label="Legenda" value={text} onText={setText} />
      </div>
      <Button
        block
        disabled={busy || text.trim() === post?.body || (!text.trim() && !post?.hasImage && !post?.medal)}
        onClick={() => void save()}
      >
        Salvar
      </Button>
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
  const [more, setMore] = useState(false);
  const auto = p.auto ?? null;
  const src = auto ? postArt(auto.art) : p.hasImage ? `/api/v1/media/feed/${p.id}` : null;
  const long = !auto && (p.body.length > 140 || p.body.split('\n').length > 3);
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
    <article className="ig-post" id={`post-${p.id}`}>
      <header className="ig-head">
        <button
          className="ig-who"
          aria-label={auto ? `${p.author.nickname}: ver no mapa` : undefined}
          onClick={() => navigate(auto ? auto.route : `/c/${p.author.userId}`)}
        >
          {auto ? (
            <span className="ig-avatar gov">
              <Landmark size={19} />
            </span>
          ) : (
            <Round p={p.author} />
          )}
          <span>
            <span className="ig-name">{p.author.nickname}</span>
            {auto ? (
              <span className="ig-official">Oficial, publicação automática</span>
            ) : p.ministry ? (
              <span className="ig-official">Oficial, {p.ministry}</span>
            ) : null}
          </span>
          <span className="ig-time">
            {ago(p.createdAt)}
            {p.edited ? ', editado' : ''}
          </span>
        </button>
        <span className="grow" />
        <button className="ghost-ico" aria-label="Opções da publicação" onClick={() => onMenu(p)}>
          <Ellipsis size={22} />
        </button>
      </header>
      {src ? (
        <div onClick={tap}>
          <Framed src={src} aspect={p.aspect}>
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
      {src || p.medal ? null : (
        <p className="ig-text" onClick={tap}>
          <MentionText text={p.body} mentions={p.mentions} />
        </p>
      )}
      <div className="ig-actions">
        <button
          data-som="proprio"
          className={p.likedByMe ? 'on' : ''}
          aria-label={`${p.likedByMe ? 'Descurtir' : 'Curtir'}: ${p.likes}`}
          aria-pressed={p.likedByMe}
          onClick={(e) => {
            if (!p.likedByMe) pop(e.currentTarget);
            onLike(p);
          }}
        >
          <Heart size={24} fill={p.likedByMe ? 'currentColor' : 'none'} />
          {p.likes || null}
        </button>
        <button aria-label={`Comentários: ${p.comments}`} onClick={() => onComments(p)}>
          <MessageCircle size={24} />
        </button>
        {auto ? (
          <>
            <span className="grow" />
            <button className="ig-map" onClick={() => navigate(auto.route)}>
              <MapPin size={20} /> Ver no mapa
            </button>
          </>
        ) : null}
      </div>
      {(src || p.medal) && p.body ? (
        <>
          <p className={`ig-cap ${long && !more ? 'cut' : ''}`}>
            <b>{p.author.nickname}</b> <MentionText text={p.body} mentions={p.mentions} />
          </p>
          {long && !more ? (
            <button className="ig-more" onClick={() => setMore(true)}>
              mais
            </button>
          ) : null}
        </>
      ) : null}
      {p.comments ? (
        <button className="ig-more" onClick={() => onComments(p)}>
          {p.comments === 1 ? 'Ver 1 comentário' : `Ver os ${p.comments} comentários`}
        </button>
      ) : null}
    </article>
  );
}
