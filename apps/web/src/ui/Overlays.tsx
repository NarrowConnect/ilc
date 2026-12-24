import { OVERLAY_COLORS, type FeedMention, type FeedOverlay, type StoryPoll } from '@nd/shared';
import type { CSSProperties } from 'react';
import { MentionText } from './Mention';

export const overlayInk = (o: Pick<FeedOverlay, 'color' | 'box'>): CSSProperties =>
  o.box
    ? { background: OVERLAY_COLORS[o.color], color: o.color === 'preto' ? '#fff' : '#0b0b0b' }
    : { color: OVERLAY_COLORS[o.color] };
const at = (o: { x: number; y: number; scale?: number | undefined; rot?: number | undefined }) =>
  ({
    left: `${o.x * 100}%`,
    top: `${o.y * 100}%`,
    '--k': o.scale ?? 1,
    '--rot': `${o.rot ?? 0}deg`,
  }) as CSSProperties;
const cls = (o: FeedOverlay) => `ov ov-${o.size} ${o.box ? 'box' : ''} font-${o.font ?? 'forte'}`;

/** Textos por cima da mídia. O tamanho acompanha a moldura, então a prévia é igual ao resultado. */
export const Overlays = ({ items, mentions }: { items: FeedOverlay[]; mentions: FeedMention[] }) => (
  <>
    {items.map((o, i) => (
      <div key={i} className={cls(o)} style={{ ...at(o), ...overlayInk(o) }}>
        <MentionText text={o.text} mentions={mentions} />
      </div>
    ))}
  </>
);

const STEP: Record<string, [number, number]> = {
  ArrowLeft: [-0.03, 0],
  ArrowRight: [0.03, 0],
  ArrowUp: [0, -0.03],
  ArrowDown: [0, 0.03],
};
/** No editor, quem cuida do toque é a área toda (`Stage`); aqui fica o teclado: setas movem, + e - mudam o tamanho. */
export function EditableOverlays({
  items,
  onKey,
  onOpen,
}: {
  items: FeedOverlay[];
  onKey: (i: number, dx: number, dy: number, zoom: number) => void;
  onOpen: (i: number) => void;
}) {
  return (
    <>
      {items.map((o, i) => (
        <button
          key={i}
          data-t={i}
          className={`${cls(o)} edit`}
          style={{ ...at(o), ...overlayInk(o) }}
          aria-label={`${o.text}. Toque para editar, arraste para mover, use dois dedos para girar e mudar o tamanho`}
          onClick={(e) => e.detail === 0 && onOpen(i)}
          onKeyDown={(e) => {
            const zoom = e.key === '+' ? 1.15 : e.key === '-' ? 1 / 1.15 : 1;
            const step = STEP[e.key];
            if (!step && zoom === 1) return;
            e.preventDefault();
            onKey(i, step?.[0] ?? 0, step?.[1] ?? 0, zoom);
          }}
        >
          {o.text}
        </button>
      ))}
    </>
  );
}

/** Enquete do story. Sem `onVote` é só a figura (editor ou autor). */
export function PollCard({
  poll,
  votes,
  myVote,
  onVote,
  edit,
}: {
  poll: StoryPoll;
  votes?: [number, number] | null;
  myVote?: number | null;
  onVote?: ((option: 0 | 1) => void) | undefined;
  edit?: boolean;
}) {
  const total = votes ? votes[0] + votes[1] : 0;
  return (
    <div className={`poll ${edit ? 'edit' : ''}`} style={at(poll)} data-t={edit ? 'poll' : undefined}>
      <b>{poll.question}</b>
      <div>
        {poll.options.map((o, i) => {
          const pct = votes && total ? Math.round((votes[i]! / total) * 100) : 0;
          return (
            <button
              key={i}
              type="button"
              disabled={!onVote}
              className={myVote === i ? 'on' : ''}
              onClick={() => onVote?.(i as 0 | 1)}
            >
              {votes ? <i style={{ width: `${pct}%` }} /> : null}
              <span>{o}</span>
              {votes ? <em>{pct}%</em> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
