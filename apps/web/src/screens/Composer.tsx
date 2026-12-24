import {
  ASPECT_RATIO,
  FEED_ASPECTS,
  nearestAspect,
  OVERLAY_COLORS,
  OVERLAY_FONTS,
  OVERLAY_MAX,
  OVERLAY_SCALE,
  OVERLAY_SIZES,
  OVERLAY_TEXT_MAX,
  STORY_ASPECT,
  STORY_BG_IDS,
  STORY_BGS,
  type FeedAspect,
  type FeedOverlay,
  type OverlayColor,
  type OverlayFont,
  type StoryBg,
  type StoryPoll,
} from '@nd/shared';
import {
  ALargeSmall,
  ArrowLeft,
  AtSign,
  CalendarDays,
  Camera,
  Check,
  Clock,
  Crop,
  Image as ImageIcon,
  Images,
  Maximize2,
  Pencil,
  SlidersHorizontal,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Vote,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { shrinkPhoto } from '../photo';
import {
  isTuned,
  keepInside,
  NO_EDIT,
  placeOf,
  renderPhoto,
  type PhotoEdit,
  type Stroke,
} from '../photo-edit';
import { useSession } from '../session';
import { useBack } from '../router';
import { Button, Field, Sheet, useToast } from '../ui';
import { useExplain } from '../ui/Hint';
import { MentionField } from '../ui/Mention';
import { EditableOverlays, PollCard } from '../ui/Overlays';
import { ColorTools, CropTools } from '../ui/PhotoTools';
import { Round } from '../ui/Round';
import { Stage, type Photo, type Spot } from '../ui/Stage';
import { play } from '../sound';

const err = (e: unknown) => (e instanceof ApiError ? e.message : 'Não foi possível concluir');
const NEW: FeedOverlay = { text: '', x: 0.5, y: 0.5, size: 'm', color: 'branco', box: false };
type Editing = { at: number | null; o: FeedOverlay };
type Tool = 'cortar' | 'cor' | 'texto' | 'lapis' | null;

const EMOJI =
  '😀 😂 🥹 😍 😎 🤔 😴 🥳 👏 🙌 💪 🤝 👍 ❤️ 💛 💚 💙 🔥 ✨ ⭐ 🎉 🏆 🥇 🎯 📚 🧠 💡 🔬 🏛️ 🏗️ 🏠 🌳 🌾 🚜 ⚙️ 🛡️ 🗳️ ⚖️ 📣 📍 ☕ 🌞 🌙 🌧️ 🐶 🐱 🦜 🌻'.split(
    ' ',
  );
const PEN_WIDTHS = [0.008, 0.018, 0.04];

/** Abre a foto já no tamanho de trabalho, com uma miniatura para o que não precisa de detalhe. */
async function openPhoto(raw: File): Promise<Photo> {
  const file = await shrinkPhoto(raw);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const [w, h] = [img.naturalWidth, img.naturalHeight];
    const c = document.createElement('canvas');
    const k = Math.min(1, 200 / Math.max(w, h));
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return { file, url, w, h, thumb: c.toDataURL('image/jpeg', 0.8) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/**
 * Criar publicação ou story em tela cheia (doc 28, seção 9). O story é montado na tela em pé, com textos,
 * figurinhas, enquete, desenho e filtros. A publicação passa por dois passos: editar a foto (cortar, cor e
 * texto) e escrever a legenda. A foto começa inteira; cortar é opção. Textos seguem como dado, nunca
 * queimados na imagem, para o filtro de termos, a moderação e as menções funcionarem.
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
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [edit, setEdit] = useState<PhotoEdit>(NO_EDIT);
  const [aspect, setAspect] = useState<FeedAspect>('1:1');
  const [bg, setBg] = useState<StoryBg>('noite');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [poll, setPoll] = useState<StoryPoll | null>(null);
  const [text, setText] = useState('');
  const [overlays, setOverlays] = useState<FeedOverlay[]>([]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [tool, setTool] = useState<Tool>(null);
  /** Publicação: ajustando a foto (antes da legenda). */
  const [step, setStep] = useState<'foto' | 'legenda'>('legenda');
  const [sheet, setSheet] = useState<'foto' | 'figurinha' | 'enquete' | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pen, setPen] = useState({ color: OVERLAY_COLORS.branco as string, w: PEN_WIDTHS[1]! });
  const [busy, setBusy] = useState(false);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const url = photo?.url;
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);

  const frame = isStory ? STORY_ASPECT : aspect;
  const ratio = ASPECT_RATIO[frame];
  const ready = isStory
    ? !!photo || overlays.length > 0 || strokes.length > 0 || !!poll
    : !!photo || !!text.trim();
  const inFoto = !isStory && step === 'foto' && !!photo;

  /** Na publicação a foto fica presa à moldura; no story ela é livre. */
  const applyEdit = (e: PhotoEdit) => setEdit(isStory || !photo ? e : keepInside(e, photo.w, photo.h, ratio));

  const choose = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    // Limpa o campo: escolher a mesma foto de novo precisa valer.
    e.target.value = '';
    setSheet(null);
    if (!f) return;
    try {
      const p = await openPhoto(f);
      setPhoto(p);
      setEdit(NO_EDIT);
      if (!isStory) {
        setAspect(nearestAspect(p.w, p.h));
        setStep('foto');
        setTool('cortar');
      }
    } catch {
      toast('Não deu para abrir esta foto. Escolha uma em JPG, PNG ou WebP.', 'danger');
    }
  };
  const dropPhoto = () => {
    setPhoto(null);
    setEdit(NO_EDIT);
    setSheet(null);
    setTool(null);
    setStep('legenda');
    if (!isStory) setOverlays([]);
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
  const back = () => {
    if (busy) return;
    if (isStory && tool) setTool(null);
    else if (!isStory && photo && step === 'legenda') setStep('foto');
    else close();
  };
  useBack(true, back);

  const write = (start = '') => {
    if (overlays.length >= OVERLAY_MAX) return toast(`Até ${OVERLAY_MAX} elementos por imagem`);
    // Cada texto novo nasce um pouco abaixo do anterior, para não cobrir.
    setEditing({ at: null, o: { ...NEW, text: start, y: 0.45 + ((overlays.length % 4) - 1) * 0.1 } });
  };
  const addSticker = (o: Partial<FeedOverlay>) => {
    setSheet(null);
    if (overlays.length >= OVERLAY_MAX) return toast(`Até ${OVERLAY_MAX} elementos por imagem`);
    setOverlays((c) => [...c, { ...NEW, y: 0.4 + (c.length % 4) * 0.08, ...o }]);
  };
  const finish = (e: Editing) => {
    const t = e.o.text.trim();
    setOverlays((cur) => {
      if (e.at === null) return t && t !== '@' ? [...cur, { ...e.o, text: t }] : cur;
      return t ? cur.map((o, i) => (i === e.at ? { ...e.o, text: t } : o)) : cur.filter((_, i) => i !== e.at);
    });
    setEditing(null);
  };

  // ───────────── elementos na área de edição ─────────────
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  const get = (t: string): Spot | null => {
    if (t === 'foto') return photo ? { x: edit.x, y: edit.y, s: edit.s, r: edit.tilt } : null;
    const o = t === 'poll' ? poll : overlays[+t];
    return o ? { x: o.x, y: o.y, s: o.scale ?? 1, r: o.rot ?? 0 } : null;
  };
  const set = (t: string, p: Spot) => {
    if (t === 'foto')
      applyEdit({ ...edit, x: p.x, y: p.y, s: clamp(p.s, 0.3, 6), tilt: isStory ? p.r : edit.tilt });
    else if (t === 'poll')
      setPoll((c) => c && { ...c, x: p.x, y: p.y, scale: clamp(p.s, 0.6, 1.4), rot: p.r });
    else setOverlays((c) => c.map((o, i) => (i === +t ? { ...o, x: p.x, y: p.y, scale: p.s, rot: p.r } : o)));
  };
  const tapped = (t: string) => {
    if (t === 'poll') setSheet('enquete');
    else if (t !== 'foto') setEditing({ at: +t, o: overlays[+t]! });
    else if (isStory || tool === 'texto') write();
  };
  const erase = (t: string) =>
    t === 'poll' ? setPoll(null) : setOverlays((c) => c.filter((_, i) => i !== +t));

  const stage = (live: boolean) => (
    <Stage
      aspect={frame}
      photo={photo}
      edit={edit}
      bg={bg}
      strokes={strokes}
      {...(live
        ? {
            get,
            set,
            onTap: tapped,
            onErase: erase,
            onDrag: (t) => setDragging(t !== null),
            pen: tool === 'lapis' ? pen : null,
            onStroke: (s) => setStrokes((c) => [...c, s]),
          }
        : {})}
    >
      <EditableOverlays
        items={overlays}
        onOpen={(i) => live && setEditing({ at: i, o: overlays[i]! })}
        onKey={(i, dx, dy, zoom) =>
          setOverlays((c) =>
            c.map((o, k) =>
              k === i
                ? {
                    ...o,
                    x: clamp(o.x + dx, 0.02, 0.98),
                    y: clamp(o.y + dy, 0.02, 0.98),
                    scale: clamp((o.scale ?? 1) * zoom, OVERLAY_SCALE.min, OVERLAY_SCALE.max),
                  }
                : o,
            ),
          )
        }
      />
      {poll ? <PollCard poll={poll} edit /> : null}
    </Stage>
  );

  async function share() {
    setBusy(true);
    const base = isStory ? '/feed/stories' : '/feed/posts';
    let id: string | null = null;
    try {
      const image = await renderPhoto({ photo, edit, ratio, strokes, bg });
      const r = await api<{ id: string }>(base, {
        body: isStory
          ? { overlays, bg, ...(poll ? { poll } : {}) }
          : { body: text, aspect, withImage: !!image, overlays: image ? overlays : [] },
      });
      id = r.id;
      if (image) {
        const fd = new FormData();
        fd.append('file', image);
        await api(`${base}/${id}/image`, { form: fd });
      }
      play('publicado');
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
  const common = (
    <>
      <input
        ref={gallery}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        hidden
        onChange={(e) => void choose(e)}
      />
      {/* `image/*` é o que o aplicativo Android reconhece para abrir a câmera. */}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => void choose(e)}
      />
      <Sheet open={sheet === 'foto'} onClose={() => setSheet(null)} title="Foto">
        {sources}
        {photo ? (
          <Button block variant="ghost" onClick={dropPhoto}>
            Tirar a foto
          </Button>
        ) : null}
      </Sheet>
      <StickerSheet
        open={sheet === 'figurinha'}
        story={isStory}
        onClose={() => setSheet(null)}
        onPick={addSticker}
        onMention={() => {
          setSheet(null);
          write('@');
        }}
        onPoll={() => setSheet('enquete')}
      />
      <PollSheet
        open={sheet === 'enquete'}
        poll={poll}
        onClose={() => setSheet(null)}
        onSave={(p) => {
          setPoll(p);
          setSheet(null);
        }}
      />
      {editing ? <TextEditor value={editing} onChange={setEditing} onDone={finish} /> : null}
    </>
  );

  if (isStory) {
    const side: [string, ReactNode, () => void, boolean?][] = [
      ['Texto', <Type key="i" size={23} />, () => write()],
      ['Figurinhas', <Sticker key="i" size={23} />, () => setSheet('figurinha')],
      ['Desenhar', <Pencil key="i" size={22} />, () => setTool('lapis'), strokes.length > 0],
      ...(photo
        ? ([
            [
              'Filtros e ajustes',
              <SlidersHorizontal key="i" size={22} />,
              () => setTool('cor'),
              isTuned(edit),
            ],
            [
              'Preencher a tela ou mostrar a foto inteira',
              <Maximize2 key="i" size={21} />,
              () => {
                const { cover } = placeOf(photo.w, photo.h, ratio, edit.quarter);
                applyEdit({ ...edit, s: Math.abs(edit.s - cover) < 0.01 ? 1 : cover, x: 0, y: 0, tilt: 0 });
              },
            ],
          ] as [string, ReactNode, () => void, boolean?][])
        : []),
      ['Foto', <ImageIcon key="i" size={22} />, () => setSheet('foto')],
    ];
    return (
      <div className="modal-full story-make" role="dialog" aria-modal="true" aria-label="Novo story">
        <div className="fit">
          <div className="fit-in">
            {stage(true)}
            {dragging ? null : tool === 'lapis' ? (
              <header className="story-head">
                <button
                  className="glass"
                  aria-label="Desfazer traço"
                  disabled={!strokes.length}
                  onClick={() => setStrokes((c) => c.slice(0, -1))}
                >
                  <Undo2 size={22} />
                </button>
                <span className="grow" />
                {PEN_WIDTHS.map((w, i) => (
                  <button
                    key={w}
                    className={`glass ${pen.w === w ? 'on' : ''}`}
                    aria-label={`Traço ${['fino', 'médio', 'grosso'][i]}`}
                    aria-pressed={pen.w === w}
                    onClick={() => setPen({ ...pen, w })}
                  >
                    <i className="dot" style={{ width: 6 + i * 6, height: 6 + i * 6 }} />
                  </button>
                ))}
                <button className="glass" aria-label="Concluir desenho" onClick={() => setTool(null)}>
                  <Check size={24} />
                </button>
              </header>
            ) : (
              <>
                <header className="story-head">
                  <button className="glass" aria-label="Fechar" onClick={close}>
                    <X size={24} />
                  </button>
                </header>
                <div className="story-side">
                  {side.map(([label, icon, run, on]) => (
                    <button
                      key={label}
                      className={`glass ${on ? 'dotted' : ''}`}
                      aria-label={label}
                      title={label}
                      onClick={run}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
                {ready ? null : (
                  <button className="story-hint" onClick={() => write()}>
                    Toque para escrever
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <footer className="story-foot">
          {tool === 'lapis' ? (
            <div className="swatches" role="radiogroup" aria-label="Cor do traço">
              {(Object.keys(OVERLAY_COLORS) as OverlayColor[]).map((c) => (
                <button
                  key={c}
                  role="radio"
                  aria-checked={pen.color === OVERLAY_COLORS[c]}
                  aria-label={COLOR_NAME[c]}
                  className={pen.color === OVERLAY_COLORS[c] ? 'on' : ''}
                  style={{ background: OVERLAY_COLORS[c] }}
                  onClick={() => setPen({ ...pen, color: OVERLAY_COLORS[c] })}
                />
              ))}
            </div>
          ) : tool === 'cor' && photo ? (
            <>
              <ColorTools photo={photo} edit={edit} onChange={applyEdit} />
              <Button block variant="secondary" onClick={() => setTool(null)}>
                Pronto
              </Button>
            </>
          ) : (
            <div className="story-send">
              {photo ? (
                <span className="grow" />
              ) : (
                <div className="swatches grow" role="radiogroup" aria-label="Fundo">
                  {STORY_BG_IDS.map((id) => (
                    <button
                      key={id}
                      role="radio"
                      aria-checked={bg === id}
                      aria-label={`Fundo ${id}`}
                      className={bg === id ? 'on' : ''}
                      style={{ background: `linear-gradient(${STORY_BGS[id].join(', ')})` }}
                      onClick={() => setBg(id)}
                    />
                  ))}
                </div>
              )}
              <button className="modal-ok" disabled={!ready || busy} onClick={() => void share()}>
                {busy ? 'Enviando…' : 'Publicar'}
              </button>
            </div>
          )}
        </footer>
        {common}
      </div>
    );
  }

  return (
    <div className="modal-full" role="dialog" aria-modal="true" aria-label="Nova publicação">
      <header className="modal-head">
        <button
          className="ghost-ico"
          aria-label={photo && !inFoto ? 'Voltar para a foto' : 'Fechar'}
          onClick={() => (photo && !inFoto ? setStep('foto') : close())}
        >
          {photo && !inFoto ? <ArrowLeft size={24} /> : <X size={24} />}
        </button>
        <div className="grow modal-title">{inFoto ? 'Editar foto' : 'Nova publicação'}</div>
        {inFoto ? (
          <button className="modal-ok" onClick={() => setStep('legenda')}>
            Avançar
          </button>
        ) : (
          <button className="modal-ok" disabled={!ready || busy} onClick={() => void share()}>
            {busy ? 'Enviando…' : 'Publicar'}
          </button>
        )}
      </header>
      {inFoto ? (
        <>
          <div className="fit">
            <div className="fit-in">{stage(true)}</div>
          </div>
          <div className="photo-panel">
            {tool === 'cor' ? (
              <ColorTools photo={photo} edit={edit} onChange={applyEdit} />
            ) : tool === 'texto' ? (
              <div className="ptools">
                <div className="tools">
                  <button onClick={() => write()}>
                    <Type size={20} />
                    Escrever
                  </button>
                  <button onClick={() => write('@')}>
                    <AtSign size={20} />
                    Mencionar
                  </button>
                  <button onClick={() => setSheet('figurinha')}>
                    <Sticker size={20} />
                    Figurinha
                  </button>
                </div>
                <p className="compose-note">Arraste para mover. Dois dedos giram e mudam o tamanho.</p>
              </div>
            ) : (
              <>
                <div className="ratio" role="radiogroup" aria-label="Moldura da foto">
                  {FEED_ASPECTS.map((a) => (
                    <button
                      key={a}
                      role="radio"
                      aria-checked={aspect === a}
                      className={aspect === a ? 'on' : ''}
                      onClick={() => {
                        setAspect(a);
                        setEdit({ ...edit, s: 1, x: 0, y: 0, tilt: 0 });
                      }}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <CropTools
                  edit={edit}
                  cover={placeOf(photo.w, photo.h, ratio, edit.quarter).cover}
                  ratio={ratio}
                  onChange={applyEdit}
                />
              </>
            )}
            <nav className="photo-tabs">
              {(
                [
                  ['cortar', 'Cortar', Crop],
                  ['cor', 'Cor', SlidersHorizontal],
                  ['texto', 'Texto', Type],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  aria-pressed={tool === id}
                  className={tool === id ? 'on' : ''}
                  onClick={() => setTool(id)}
                >
                  <Icon size={22} />
                  {label}
                </button>
              ))}
              <button onClick={() => setSheet('foto')}>
                <ImageIcon size={22} />
                Trocar
              </button>
            </nav>
          </div>
        </>
      ) : (
        <div className="modal-body">
          {photo ? (
            <div className="compose-frame">
              <div className="compose-photo">
                <div inert>{stage(false)}</div>
                <button onClick={() => setStep('foto')}>
                  <Pencil size={16} /> Editar foto
                </button>
              </div>
            </div>
          ) : (
            sources
          )}
          <div className="caption">
            <Round
              p={{
                userId: me?.user.id ?? '',
                nickname: me?.profile?.nickname ?? '',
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
                photo
                  ? 'Escreva uma legenda… use @ para citar alguém'
                  : 'No que você está pensando? Use @ para citar alguém'
              }
              value={text}
              onText={setText}
            />
          </div>
          {text.length > 400 ? <div className="compose-note">{500 - text.length} restantes</div> : null}
        </div>
      )}
      {common}
    </div>
  );
}

/** Elementos prontos para pôr na mídia. */
function StickerSheet({
  open,
  story,
  onClose,
  onPick,
  onMention,
  onPoll,
}: {
  open: boolean;
  story: boolean;
  onClose: () => void;
  onPick: (o: Partial<FeedOverlay>) => void;
  onMention: () => void;
  onPoll: () => void;
}) {
  const now = new Date();
  const tag = (text: string, color: OverlayColor) => () => onPick({ text, color, box: true });
  return (
    <Sheet open={open} onClose={onClose} title="Figurinhas" tall>
      <div className="stick-tags">
        <button onClick={onMention}>
          <AtSign size={18} /> Menção
        </button>
        {story ? (
          <button onClick={onPoll}>
            <Vote size={18} /> Enquete
          </button>
        ) : null}
        <button
          onClick={tag(now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), 'branco')}
        >
          <Clock size={18} /> Hora
        </button>
        <button onClick={tag(now.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }), 'dourado')}>
          <CalendarDays size={18} /> Data
        </button>
      </div>
      <div className="stick-grid">
        {EMOJI.map((e) => (
          <button
            key={e}
            aria-label={`Figurinha ${e}`}
            onClick={() => onPick({ text: e, size: 'g', scale: 1.8 })}
          >
            {e}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function PollSheet({
  open,
  poll,
  onClose,
  onSave,
}: {
  open: boolean;
  poll: StoryPoll | null;
  onClose: () => void;
  onSave: (p: StoryPoll | null) => void;
}) {
  const [q, setQ] = useState('');
  const [a, setA] = useState('Sim');
  const [b, setB] = useState('Não');
  useEffect(() => {
    if (!open) return;
    setQ(poll?.question ?? '');
    setA(poll?.options[0] ?? 'Sim');
    setB(poll?.options[1] ?? 'Não');
  }, [open]);
  const ok = q.trim() && a.trim() && b.trim();
  return (
    <Sheet open={open} onClose={onClose} title="Enquete" solid>
      <Field label="Pergunta">
        <input className="input" maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} />
      </Field>
      <div className="poll-opts">
        <Field label="Resposta 1">
          <input className="input" maxLength={24} value={a} onChange={(e) => setA(e.target.value)} />
        </Field>
        <Field label="Resposta 2">
          <input className="input" maxLength={24} value={b} onChange={(e) => setB(e.target.value)} />
        </Field>
      </div>
      <Button
        block
        disabled={!ok}
        onClick={() =>
          onSave({ x: 0.5, y: 0.68, ...poll, question: q.trim(), options: [a.trim(), b.trim()] })
        }
      >
        Pôr no story
      </Button>
      {poll ? (
        <Button block variant="ghost" onClick={() => onSave(null)}>
          Tirar a enquete
        </Button>
      ) : null}
    </Sheet>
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
const FONT_NAME: Record<OverlayFont, string> = {
  forte: 'Forte',
  classica: 'Clássica',
  maquina: 'Máquina',
  mao: 'À mão',
};

/** Escrever por cima da imagem: texto, fonte, cor, tamanho e fundo. */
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
  const font = o.font ?? 'forte';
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
        className={`write-area ov-w-${o.size} font-${font}`}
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
      <div className="chips write-fonts" role="radiogroup" aria-label="Fonte">
        {OVERLAY_FONTS.map((f) => (
          <button
            key={f}
            role="radio"
            aria-checked={font === f}
            className={`font-${f} ${font === f ? 'on' : ''}`}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => set({ font: f })}
          >
            {FONT_NAME[f]}
          </button>
        ))}
      </div>
      <div className="swatches write-colors" role="radiogroup" aria-label="Cor do texto">
        {(Object.keys(OVERLAY_COLORS) as OverlayColor[]).map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={o.color === c}
            aria-label={COLOR_NAME[c]}
            className={o.color === c ? 'on' : ''}
            style={{ background: OVERLAY_COLORS[c] }}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => set({ color: c })}
          />
        ))}
      </div>
    </div>
  );
}
