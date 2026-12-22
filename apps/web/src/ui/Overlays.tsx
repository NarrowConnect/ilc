import { OVERLAY_COLORS, type FeedMention, type FeedOverlay } from '@nd/shared';
import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { MentionText } from './Mention';

const look = (o: FeedOverlay): CSSProperties => ({
  left: `${o.x * 100}%`,
  top: `${o.y * 100}%`,
  ...(o.box
    ? { background: OVERLAY_COLORS[o.color], color: o.color === 'preto' ? '#fff' : '#0b0b0b' }
    : { color: OVERLAY_COLORS[o.color] }),
});
const cls = (o: FeedOverlay) => `ov ov-${o.size} ${o.box ? 'box' : ''}`;

/** Textos por cima da mídia. O tamanho acompanha a moldura, então a prévia é igual ao resultado. */
export const Overlays = ({ items, mentions }: { items: FeedOverlay[]; mentions: FeedMention[] }) => (
  <>
    {items.map((o, i) => (
      <div key={i} className={cls(o)} style={look(o)}>
        <MentionText text={o.text} mentions={mentions} />
      </div>
    ))}
  </>
);

const clamp = (v: number) => Math.round(Math.min(0.95, Math.max(0.05, v)) * 1000) / 1000;

/** Versão do editor: arrastar move, tocar edita, setas movem pelo teclado. */
export function EditableOverlays({
  items,
  onMove,
  onEdit,
}: {
  items: FeedOverlay[];
  onMove: (i: number, x: number, y: number) => void;
  onEdit: (i: number) => void;
}) {
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);
  const down = (o: FeedOverlay) => (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: o.x, oy: o.y, moved: false };
  };
  const move = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    onMove(i, clamp(d.ox + dx / box.width), clamp(d.oy + dy / box.height));
  };
  const keys = (i: number, o: FeedOverlay) => (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    onMove(i, clamp(o.x + step[0]! * 0.03), clamp(o.y + step[1]! * 0.03));
  };
  return (
    <>
      {items.map((o, i) => (
        <button
          key={i}
          className={`${cls(o)} edit`}
          style={look(o)}
          aria-label={`Texto: ${o.text}. Toque para editar, arraste para mover`}
          onPointerDown={down(o)}
          onPointerMove={move(i)}
          onPointerCancel={() => (drag.current = null)}
          onClick={() => {
            const moved = drag.current?.moved;
            drag.current = null;
            if (!moved) onEdit(i);
          }}
          onKeyDown={keys(i, o)}
        >
          {o.text}
        </button>
      ))}
    </>
  );
}
