import type { FeedAspect } from '@nd/shared';
import { Flag, Heart, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { navigate } from '../router';
import { when } from '../format';
import { Button, Card, Field, Sheet, Spinner, useToast } from '../ui';
import { Framed } from '../ui/Media';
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
  likes: number;
  comments: number;
  likedByMe: boolean;
  mine: boolean;
}
interface Comment {
  id: string;
  body: string;
  createdAt: string;
  author: { nickname: string; citizenNo: string };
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
        <Card>
          <div className="empty">
            {following
              ? 'As publicações de quem você segue aparecem aqui. Toque no nome de alguém para seguir.'
              : 'Ainda não há publicações. Seja o primeiro a postar.'}
          </div>
        </Card>
      ) : (
        posts.map((p) => (
          <PostCard
            key={p.id}
            p={p}
            onLike={like}
            onRemove={remove}
            onComments={setOpen}
            onReport={(id) => setReport({ type: 'post', id })}
          />
        ))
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

  async function send() {
    if (!post) return;
    try {
      await api(`/feed/posts/${post.id}/comments`, { body: { body: text } });
      setText('');
      await load();
    } catch (e) {
      toast(err(e), 'danger');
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
    <Sheet open={!!post} onClose={onClose}>
      <div className="h" style={{ fontSize: 17, marginBottom: 8 }}>
        Comentários
      </div>
      <div style={{ maxHeight: '45vh', overflowY: 'auto' }}>
        {items === null ? (
          <Spinner />
        ) : items.length === 0 ? (
          <div className="empty">Nenhum comentário ainda.</div>
        ) : (
          items.map((c) => (
            <div key={c.id} className="it" style={{ alignItems: 'flex-start' }}>
              <div className="grow">
                <div className="sm">
                  <b>{c.author.nickname}</b> · {when(c.createdAt)}
                </div>
                <div style={{ overflowWrap: 'anywhere' }}>{c.body}</div>
              </div>
              {c.mine ? (
                <button className="iconbtn" aria-label="Apagar comentário" onClick={() => del(c.id)}>
                  <Trash2 size={15} />
                </button>
              ) : (
                <button className="iconbtn" aria-label="Denunciar comentário" onClick={() => onReport(c.id)}>
                  <Flag size={15} />
                </button>
              )}
            </div>
          ))
        )}
      </div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <input
          className="input grow"
          maxLength={300}
          placeholder="Escreva um comentário"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button disabled={!text.trim()} onClick={send}>
          Enviar
        </Button>
      </div>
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
    <Sheet open={!!target} onClose={onClose}>
      <div className="h" style={{ fontSize: 17 }}>
        Denunciar{' '}
        {target?.type === 'comment' ? 'comentário' : target?.type === 'story' ? 'story' : 'publicação'}
      </div>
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
  return (
    <div className="ig-avatar" style={{ width: size, height: size }}>
      {p.hasAvatar ? <img src={`/api/v1/media/avatar/${p.userId}`} alt="" /> : initial(p.nickname)}
    </div>
  );
}

/** Publicação no estilo de rede social: cabeçalho, imagem em largura total, ações e legenda. */
function PostCard({
  p,
  onLike,
  onRemove,
  onComments,
  onReport,
}: {
  p: Post;
  onLike: (p: Post) => void;
  onRemove: (p: Post) => void;
  onComments: (p: Post) => void;
  onReport: (id: string) => void;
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
            {p.ministry ? <span className="ig-official">Oficial · {p.ministry}</span> : null}
            <span className="sm" style={{ display: 'block' }}>
              {when(p.createdAt)}
            </span>
          </span>
        </button>
        <span className="grow" />
        {p.mine ? (
          <button className="iconbtn" aria-label="Apagar publicação" onClick={() => onRemove(p)}>
            <Trash2 size={16} />
          </button>
        ) : (
          <button className="iconbtn" aria-label="Denunciar publicação" onClick={() => onReport(p.id)}>
            <Flag size={16} />
          </button>
        )}
      </header>
      {p.hasImage ? (
        <div onClick={tap}>
          <Framed src={`/api/v1/media/feed/${p.id}`} aspect={p.aspect}>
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
      <div className="ig-actions">
        <button
          className={p.likedByMe ? 'on' : ''}
          aria-label={p.likedByMe ? 'Descurtir' : 'Curtir'}
          aria-pressed={p.likedByMe}
          onClick={() => onLike(p)}
        >
          <Heart size={24} fill={p.likedByMe ? 'currentColor' : 'none'} />
        </button>
        <button aria-label="Comentários" onClick={() => onComments(p)}>
          <MessageCircle size={24} />
        </button>
      </div>
      <div className="ig-body">
        <div className="ig-likes">
          {p.likes} {p.likes === 1 ? 'curtida' : 'curtidas'}
        </div>
        <p className={p.hasImage || p.medal ? 'ig-cap' : 'ig-cap ig-text'}>
          <b>{p.author.nickname}</b> {p.body}
        </p>
        {p.comments > 0 ? (
          <button className="ig-more" onClick={() => onComments(p)}>
            Ver {p.comments === 1 ? '1 comentário' : `todos os ${p.comments} comentários`}
          </button>
        ) : null}
      </div>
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
            {mine ? <Round p={{ ...mine, citizenNo: '' }} size={52} /> : <Plus size={26} />}
          </span>
          <span className="strip-t">Seu story</span>
        </button>
        {(groups ?? [])
          .filter((g) => !g.mine)
          .map((g) => (
            <button key={g.userId} className="strip-item" onClick={() => setView(g)}>
              <span className="strip-ring">
                <Round p={{ ...g, citizenNo: '' }} size={52} />
              </span>
              <span className="strip-t">{g.nickname}</span>
            </button>
          ))}
      </div>
      {view ? (
        <StoryViewer
          group={view}
          onClose={() => setView(null)}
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
  onChanged,
  onNew,
  onReport,
}: {
  group: StoryGroup;
  onClose: () => void;
  onChanged: () => void;
  onNew?: (() => void) | undefined;
  onReport: (id: string) => void;
}) {
  const [i, setI] = useState(0);
  const cur = group.items[i]!;
  const next = useCallback(() => (i + 1 < group.items.length ? setI(i + 1) : onClose()), [i, group, onClose]);
  useEffect(() => {
    const t = setTimeout(next, STORY_MS);
    return () => clearTimeout(t);
  }, [next]);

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
              style={k === i ? { animationDuration: `${STORY_MS}ms` } : undefined}
            />
          </span>
        ))}
      </div>
      <div className="story-top">
        <Round p={{ ...group, citizenNo: '' }} size={32} />
        <b>{group.mine ? 'Você' : group.nickname}</b>
        <span className="sm">{when(cur.createdAt)}</span>
        <span className="grow" />
        {group.mine ? (
          <>
            {onNew ? (
              <button
                className="iconbtn"
                aria-label="Adicionar outro story"
                onClick={() => {
                  onClose();
                  onNew();
                }}
              >
                <Plus size={18} />
              </button>
            ) : null}
            <button className="iconbtn" aria-label="Apagar story" onClick={del}>
              <Trash2 size={16} />
            </button>
          </>
        ) : (
          <button className="iconbtn" aria-label="Denunciar story" onClick={() => onReport(cur.id)}>
            <Flag size={16} />
          </button>
        )}
        <button className="iconbtn" aria-label="Fechar" onClick={onClose}>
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
        </Framed>
        <button
          className="story-hit left"
          aria-label="Story anterior"
          onClick={() => setI(Math.max(0, i - 1))}
        />
        <button className="story-hit right" aria-label="Próximo story" onClick={next} />
      </div>
    </div>
  );
}
