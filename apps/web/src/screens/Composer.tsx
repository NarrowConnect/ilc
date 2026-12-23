import {
  FEED_ASPECTS,
  nearestAspect,
  OVERLAY_COLORS,
  OVERLAY_MAX,
  OVERLAY_SIZES,
  OVERLAY_TEXT_MAX,
  STORY_ASPECT,
  type FeedAspect,
  type FeedOverlay,
  type OverlayColor,
} from '@nd/shared';
import { ALargeSmall, AtSign, Camera, Check, Images, RefreshCw, Trash2, Type, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { shrinkPhoto } from '../photo';
import { useSession } from '../session';
import { useBack } from '../router';
import { Button, Sheet, useToast } from '../ui';
import { useExplain } from '../ui/Hint';
import { Framed } from '../ui/Media';
import { MentionField } from '../ui/Mention';
import { EditableOverlays } from '../ui/Overlays';
import { Round } from './Feed';

const err = (e: unknown) => (e instanceof ApiError ? e.message : 'Não foi possível concluir');
const NEW: FeedOverlay = { text: '', x: 0.5, y: 0.5, size: 'm', color: 'branco', box: false };
type Editing = { at: number | null; o: FeedOverlay };

/**
 * Criar publicação ou story em tela cheia: câmera ou galeria, textos e menções por cima da foto (arrastar
 * para posicionar), moldura e legenda. A imagem nunca é cortada; story é sempre 16:9 (doc 28).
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
  const explain = useExplain();
  const { me } = useSession();
  const isStory = kind === 'story';
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [aspect, setAspect] = useState<FeedAspect>(isStory ? STORY_ASPECT : '1:1');
  const [text, setText] = useState('');
  const [overlays, setOverlays] = useState<FeedOverlay[]>([]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [source, setSource] = useState(false);
  const [busy, setBusy] = useState(false);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    // Sugere a moldura mais próxima da foto (dá para trocar).
    const img = new Image();
    img.onload = () => {
      if (!isStory) setAspect(nearestAspect(img.naturalWidth, img.naturalHeight));
    };
    img.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file, isStory]);

  const ready = !!file || (isStory ? overlays.length > 0 : !!text.trim());
  const canWrite = isStory || !!url;

  const choose = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    // Limpa o campo: escolher a mesma foto de novo precisa valer.
    e.target.value = '';
    setSource(false);
    if (f) setFile(f);
  };
  const close = () =>
    ready
      ? explain({
          icon: <Trash2 />,
          title: 'Descartar?',
          text: 'O que você montou aqui será perdido.',
          action: { label: 'Descartar', danger: true, run: onClose },
        })
      : onClose();

  useBack(true, () => {
    if (!busy) close();
  });

  const write = (start = '') => {
    if (overlays.length >= OVERLAY_MAX) return toast(`Até ${OVERLAY_MAX} textos por imagem`);
    // Cada texto novo nasce um pouco abaixo do anterior, para não cobrir.
    setEditing({ at: null, o: { ...NEW, text: start, y: 0.5 + ((overlays.length % 4) - 1) * 0.12 } });
  };
  const finish = (e: Editing) => {
    const t = e.o.text.trim();
    setOverlays((cur) => {
      if (e.at === null) return t && t !== '@' ? [...cur, { ...e.o, text: t }] : cur;
      return t ? cur.map((o, i) => (i === e.at ? { ...e.o, text: t } : o)) : cur.filter((_, i) => i !== e.at);
    });
    setEditing(null);
  };

  async function share() {
    setBusy(true);
    const base = isStory ? '/feed/stories' : '/feed/posts';
    let id: string | null = null;
    try {
      const photo = file ? await shrinkPhoto(file) : null;
      const r = await api<{ id: string }>(base, {
        body: isStory
          ? { overlays }
          : { body: text, aspect, withImage: !!photo, overlays: photo ? overlays : [] },
      });
      id = r.id;
      if (photo) {
        const fd = new FormData();
        fd.append('file', photo);
        await api(`${base}/${id}/image`, { form: fd });
      }
      toast(isStory ? 'Story publicado por 24 h' : 'Publicado', 'ok');
      onDone();
      onClose();
    } catch (e) {
      // Se a foto falhou, desfaz para a pessoa tentar de novo sem deixar item vazio.
      if (id) await api(`${base}/${id}`, { method: 'DELETE' }).catch(() => {});
      toast(err(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  const sources = (
    <div className="pick">
      <button onClick={() => camera.current?.click()}>
        <Camera size={28} />
        Câmera
      </button>
      <button onClick={() => gallery.current?.click()}>
        <Images size={28} />
        Galeria
      </button>
    </div>
  );
  const nick = me?.profile?.nickname ?? '';
  return (
    <div
      className="modal-full"
      role="dialog"
      aria-modal="true"
      aria-label={isStory ? 'Novo story' : 'Nova publicação'}
    >
      <header className="modal-head">
        <button className="ghost-ico" aria-label="Fechar" onClick={close}>
          <X size={24} />
        </button>
        <div className="grow modal-title">{isStory ? 'Novo story' : 'Nova publicação'}</div>
        <button className="modal-ok" disabled={!ready || busy} onClick={() => void share()}>
          {busy ? 'Enviando…' : 'Compartilhar'}
        </button>
      </header>
      <input
        ref={gallery}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        hidden
        onChange={choose}
      />
      {/* `image/*` é o que o aplicativo Android reconhece para abrir a câmera. */}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={choose} />

      <div className="modal-body">
        <div className="compose-frame">
          <Framed src={url} aspect={url ? aspect : '16:9'} className={url ? '' : 'frame-empty'}>
            {url || overlays.length ? null : sources}
            <EditableOverlays
              items={overlays}
              onMove={(i, x, y) => setOverlays((c) => c.map((o, k) => (k === i ? { ...o, x, y } : o)))}
              onEdit={(i) => setEditing({ at: i, o: overlays[i]! })}
            />
          </Framed>
        </div>

        {canWrite ? (
          <div className="tools">
            <button onClick={() => write()}>
              <Type size={22} />
              Texto
            </button>
            <button onClick={() => write('@')}>
              <AtSign size={22} />
              Mencionar
            </button>
            {url || overlays.length ? (
              <button onClick={() => setSource(true)}>
                {url ? <RefreshCw size={22} /> : <Camera size={22} />}
                {url ? 'Trocar foto' : 'Foto'}
              </button>
            ) : null}
          </div>
        ) : null}
        {isStory ? (
          <p className="compose-note">
            Fica no ar por 24 horas. Arraste um texto para mover e toque para editar.
          </p>
        ) : (
          <>
            {url ? (
              <div className="ratio" role="radiogroup" aria-label="Moldura da imagem">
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
              </div>
            ) : null}
            <div className="caption">
              <Round
                p={{
                  userId: me?.user.id ?? '',
                  nickname: nick,
                  citizenNo: '',
                  hasAvatar: !!me?.profile?.avatarUrl,
                }}
                size={32}
              />
              <MentionField
                multiline
                rows={4}
                maxLength={500}
                aria-label="Legenda"
                placeholder={
                  url
                    ? 'Escreva uma legenda… use @ para citar alguém'
                    : 'No que você está pensando? Use @ para citar alguém'
                }
                value={text}
                onText={setText}
              />
            </div>
            {text.length > 400 ? <div className="compose-note">{500 - text.length} restantes</div> : null}
          </>
        )}
      </div>

      <Sheet open={source} onClose={() => setSource(false)} title="Foto">
        {sources}
        {url ? (
          <Button
            block
            variant="ghost"
            onClick={() => {
              setFile(null);
              setSource(false);
              if (!isStory) setOverlays([]);
            }}
          >
            Tirar a foto
          </Button>
        ) : null}
      </Sheet>
      {editing ? <TextEditor value={editing} onChange={setEditing} onDone={finish} /> : null}
    </div>
  );
}

const COLOR_NAME: Record<OverlayColor, string> = {
  branco: 'Branco',
  preto: 'Preto',
  dourado: 'Dourado',
  vermelho: 'Vermelho',
  verde: 'Verde',
  azul: 'Azul',
};

/** Escrever por cima da imagem: texto, cor, tamanho e fundo. */
function TextEditor({
  value,
  onChange,
  onDone,
}: {
  value: Editing;
  onChange: (e: Editing) => void;
  onDone: (e: Editing) => void;
}) {
  const { o } = value;
  useBack(true, () => onDone(value));
  const set = (p: Partial<FeedOverlay>) => onChange({ ...value, o: { ...o, ...p } });
  const solid = OVERLAY_COLORS[o.color];
  return (
    <div className="write" role="dialog" aria-modal="true" aria-label="Texto na imagem">
      <header>
        {value.at === null ? null : (
          <button
            className="ghost-ico"
            aria-label="Apagar texto"
            onClick={() => onDone({ ...value, o: { ...o, text: '' } })}
          >
            <Trash2 size={22} />
          </button>
        )}
        <span className="grow" />
        <button
          className="ghost-ico"
          aria-label="Tamanho do texto"
          onClick={() =>
            set({ size: OVERLAY_SIZES[(OVERLAY_SIZES.indexOf(o.size) + 1) % OVERLAY_SIZES.length]! })
          }
        >
          <ALargeSmall size={24} />
        </button>
        <button
          className={`write-box ${o.box ? 'on' : ''}`}
          aria-pressed={o.box}
          onClick={() => set({ box: !o.box })}
        >
          Fundo
        </button>
        <button className="ghost-ico" aria-label="Concluir texto" onClick={() => onDone(value)}>
          <Check size={26} />
        </button>
      </header>
      <div
        className={`write-area ov-w-${o.size}`}
        style={
          o.box
            ? ({ '--ink': o.color === 'preto' ? '#fff' : '#0b0b0b', '--fill': solid } as never)
            : ({ '--ink': solid } as never)
        }
      >
        <MentionField
          multiline
          autoFocus
          rows={2}
          maxLength={OVERLAY_TEXT_MAX}
          aria-label="Texto"
          placeholder="Escreva algo"
          value={o.text}
          onText={(t) => set({ text: t })}
        />
      </div>
      <div className="write-colors" role="radiogroup" aria-label="Cor do texto">
        {(Object.keys(OVERLAY_COLORS) as OverlayColor[]).map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={o.color === c}
            aria-label={COLOR_NAME[c]}
            className={o.color === c ? 'on' : ''}
            style={{ background: OVERLAY_COLORS[c] }}
            onClick={() => set({ color: c })}
          />
        ))}
      </div>
    </div>
  );
}
