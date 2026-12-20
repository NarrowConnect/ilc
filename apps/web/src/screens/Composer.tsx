import { FEED_ASPECTS, nearestAspect, STORY_ASPECT, type FeedAspect } from '@nd/shared';
import { ImagePlus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { useSession } from '../session';
import { Framed } from '../ui/Media';
import { Button, useToast } from '../ui';
import { Round } from './Feed';

const err = (e: unknown) => (e instanceof ApiError ? e.message : 'Não foi possível concluir');

/**
 * Criar publicação ou story, em tela cheia (estilo Instagram): foto, moldura, legenda e pré-visualização
 * do resultado. A imagem nunca é cortada; posts escolhem 1:1, 4:3 ou 16:9; stories são sempre 16:9.
 */
export function Composer({
  kind,
  onClose,
  onDone,
}: {
  kind: 'post' | 'story';
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const { me } = useSession();
  const isStory = kind === 'story';
  const max = isStory ? 150 : 500;
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [aspect, setAspect] = useState<FeedAspect>(isStory ? STORY_ASPECT : '1:1');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    // Sugere a moldura mais próxima da foto (o usuário pode trocar).
    const img = new Image();
    img.onload = () => {
      if (!isStory) setAspect(nearestAspect(img.naturalWidth, img.naturalHeight));
    };
    img.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file, isStory]);

  const ready = !!file || !!text.trim();

  async function share() {
    setBusy(true);
    const base = isStory ? '/feed/stories' : '/feed/posts';
    let id: string | null = null;
    try {
      const r = await api<{ id: string }>(base, {
        body: isStory ? { body: text } : { body: text, aspect, withImage: !!file },
      });
      id = r.id;
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        await api(`${base}/${id}/image`, { form: fd });
      }
      toast(isStory ? 'Story publicado por 24 h' : 'Publicado', 'ok');
      onDone();
      onClose();
    } catch (e) {
      // Se a foto falhou, desfaz para o cidadão tentar de novo sem deixar item vazio.
      if (id) await api(`${base}/${id}`, { method: 'DELETE' }).catch(() => {});
      toast(err(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  const nick = me?.profile?.nickname ?? '';
  return (
    <div
      className="modal-full"
      role="dialog"
      aria-modal="true"
      aria-label={isStory ? 'Novo story' : 'Nova publicação'}
    >
      <header className="modal-head">
        <button className="iconbtn" aria-label="Fechar" onClick={onClose}>
          <X size={20} />
        </button>
        <div className="grow modal-title">{isStory ? 'Novo story' : 'Nova publicação'}</div>
        <Button disabled={!ready || busy} onClick={share}>
          {busy ? 'Enviando…' : 'Compartilhar'}
        </Button>
      </header>

      <div className="modal-body">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          hidden
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />

        {/* Pré-visualização: igual ao que vai aparecer no Feed / no story */}
        <div className="compose-preview">
          {!isStory ? (
            <div className="ig-head" style={{ padding: '0 0 8px' }}>
              <Round
                p={{
                  userId: me?.user.id ?? '',
                  nickname: nick,
                  citizenNo: '',
                  hasAvatar: !!me?.profile?.avatarUrl,
                }}
              />
              <div className="ig-name">{nick}</div>
            </div>
          ) : null}
          <Framed src={url} aspect={aspect} className={url ? '' : 'frame-empty'}>
            {!url ? (
              <button className="frame-pick" onClick={() => fileRef.current?.click()}>
                <ImagePlus size={34} />
                <span>Escolher foto</span>
                <small>{isStory ? 'ou escreva só um texto abaixo' : 'ou publique só texto'}</small>
              </button>
            ) : null}
            {isStory && text.trim() ? <div className={`frame-text ${url ? 'over' : ''}`}>{text}</div> : null}
          </Framed>
          {url ? (
            <button className="linkbtn" onClick={() => fileRef.current?.click()}>
              Trocar foto
            </button>
          ) : null}
        </div>

        {!isStory ? (
          <div className="chips" role="radiogroup" aria-label="Proporção da imagem">
            {FEED_ASPECTS.map((a) => (
              <button
                key={a}
                role="radio"
                aria-checked={aspect === a}
                className={aspect === a ? 'on' : ''}
                onClick={() => setAspect(a)}
              >
                {a}
              </button>
            ))}
            <span className="sm">A imagem aparece inteira, sem corte.</span>
          </div>
        ) : (
          <div className="sm">
            Stories usam 16:9 e somem em 24 horas. A imagem aparece inteira, sem corte.
          </div>
        )}

        <label className="field">
          <span className="field-label">{isStory ? 'Texto (opcional com foto)' : 'Legenda'}</span>
          <textarea
            className="input"
            rows={isStory ? 2 : 3}
            maxLength={max}
            placeholder={isStory ? 'Escreva algo…' : 'Escreva uma legenda…'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="sm" style={{ textAlign: 'right' }}>
            {text.length}/{max}
          </span>
        </label>
      </div>
    </div>
  );
}
