import { Flag, Heart, ImagePlus, MessageCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { when } from '../format';
import { Button, Card, Field, Sheet, Spinner, useToast } from '../ui';

interface Post {
  id: string;
  body: string;
  hasImage: boolean;
  createdAt: string;
  author: { userId: string; nickname: string; citizenNo: string; hasAvatar: boolean };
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
export function Feed() {
  const toast = useToast();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Post | null>(null);
  const [report, setReport] = useState<{ type: 'post' | 'comment'; id: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (after?: string | null) => {
    const r = await api<{ items: Post[]; nextCursor: string | null }>(
      `/feed${after ? `?cursor=${encodeURIComponent(after)}` : ''}`,
    );
    setPosts((cur) => (after && cur ? [...cur, ...r.items] : r.items));
    setCursor(r.nextCursor);
  }, []);
  useEffect(() => {
    load().catch(() => setPosts([]));
  }, [load]);

  async function publish() {
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>('/feed/posts', { body: { body: text } });
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        await api(`/feed/posts/${id}/image`, { form: fd }).catch((e) =>
          toast(`Publicado, mas a imagem falhou: ${err(e)}`, 'danger'),
        );
      }
      setText('');
      setFile(null);
      await load();
      toast('Publicado', 'ok');
    } catch (e) {
      toast(err(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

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
      <div className="sec">Feed da nação</div>
      <Card>
        <textarea
          className="input"
          rows={2}
          maxLength={500}
          placeholder="O que está acontecendo na nação?"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {file ? <div className="sm">Imagem: {file.name}</div> : null}
        <div className="between" style={{ marginTop: 8 }}>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            hidden
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <button className="iconbtn" aria-label="Anexar imagem" onClick={() => fileRef.current?.click()}>
            <ImagePlus size={18} />
          </button>
          <span className="sm">{text.length}/500</span>
          <Button disabled={busy || !text.trim()} onClick={publish}>
            Publicar
          </Button>
        </div>
      </Card>

      {posts === null ? (
        <Spinner />
      ) : posts.length === 0 ? (
        <Card>
          <div className="empty">Ainda não há publicações. Seja o primeiro a postar.</div>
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
  target: { type: 'post' | 'comment'; id: string } | null;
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
        Denunciar {target?.type === 'comment' ? 'comentário' : 'publicação'}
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

function Round({ p, size = 36 }: { p: Post['author']; size?: number }) {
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
        <Round p={p.author} />
        <div className="grow">
          <div className="ig-name">{p.author.nickname}</div>
          <div className="sm">{when(p.createdAt)}</div>
        </div>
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
        <div className="ig-media" onClick={tap}>
          <img src={`/api/v1/media/feed/${p.id}`} alt="" loading="lazy" draggable={false} />
          {burst ? <Heart className="ig-burst" size={84} fill="currentColor" /> : null}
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
        <p className={p.hasImage ? 'ig-cap' : 'ig-cap ig-text'}>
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
