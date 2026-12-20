import { Flag, Heart, ImagePlus, MessageCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { when } from '../format';
import { Avatar, Button, Card, Field, Sheet, Spinner, useToast } from '../ui';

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
          <Card key={p.id}>
            <div className="row" style={{ gap: 10, alignItems: 'center' }}>
              <Avatar src={p.author.hasAvatar ? `/api/v1/media/avatar/${p.author.userId}` : null} size={36} />
              <div className="grow">
                <div className="h" style={{ fontSize: 15 }}>
                  {p.author.nickname}
                </div>
                <div className="sm">
                  {p.author.citizenNo} · {when(p.createdAt)}
                </div>
              </div>
              {p.mine ? (
                <button className="iconbtn" aria-label="Apagar publicação" onClick={() => remove(p)}>
                  <Trash2 size={16} />
                </button>
              ) : (
                <button
                  className="iconbtn"
                  aria-label="Denunciar publicação"
                  onClick={() => setReport({ type: 'post', id: p.id })}
                >
                  <Flag size={16} />
                </button>
              )}
            </div>
            <p style={{ margin: '10px 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.body}</p>
            {p.hasImage ? (
              <img
                src={`/api/v1/media/feed/${p.id}`}
                alt=""
                loading="lazy"
                style={{ width: '100%', borderRadius: 12, maxHeight: 420, objectFit: 'cover' }}
              />
            ) : null}
            <div className="row" style={{ gap: 16, marginTop: 10 }}>
              <button
                className="iconbtn"
                style={{
                  width: 'auto',
                  gap: 6,
                  padding: '0 8px',
                  color: p.likedByMe ? 'var(--gold)' : undefined,
                }}
                aria-label={p.likedByMe ? 'Descurtir' : 'Curtir'}
                aria-pressed={p.likedByMe}
                onClick={() => like(p)}
              >
                <Heart size={18} fill={p.likedByMe ? 'currentColor' : 'none'} /> {p.likes}
              </button>
              <button
                className="iconbtn"
                style={{ width: 'auto', gap: 6, padding: '0 8px' }}
                aria-label="Comentários"
                onClick={() => setOpen(p)}
              >
                <MessageCircle size={18} /> {p.comments}
              </button>
            </div>
          </Card>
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
