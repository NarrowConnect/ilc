import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import type { WorldObj, WorldView } from './scene';

/** Balão preso a um lugar do mapa: diz o que há para fazer ali. */
export interface MapTag {
  obj: WorldObj;
  /** `call`: espera por você. `mine`: é seu. `play`: tem jogo. */
  tone: 'call' | 'mine' | 'play';
  icon: ReactNode;
  text: ReactNode;
  label: string;
}

/** Os balões andam com o mapa sem passar pelo React: cada quadro só muda a posição deles. */
export function MapTags({
  tags,
  hide,
  view,
  frame,
  onOpen,
}: {
  tags: MapTag[];
  /** Lugar com o popup aberto: o balão sai da frente. */
  hide: string | null;
  view: RefObject<WorldView | null>;
  frame: RefObject<(() => void) | null>;
  onOpen: (o: WorldObj) => void;
}) {
  const els = useRef(new Map<string, HTMLButtonElement>());
  useLayoutEffect(() => {
    const place = () => {
      const v = view.current;
      if (!v) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      for (const { obj } of tags) {
        const el = els.current.get(obj.id);
        if (!el) continue;
        const p = v.screenPoint(obj);
        const out = p.x < -60 || p.x > w + 60 || p.y < 0 || p.y > h + 40;
        el.style.visibility = out || obj.id === hide ? 'hidden' : 'visible';
        el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      }
    };
    frame.current = place;
    place();
    return () => {
      frame.current = null;
    };
  }, [tags, hide, view, frame]);
  return (
    <div className="map-tags">
      {tags.map((t) => (
        <button
          key={t.obj.id}
          ref={(el) => {
            if (el) els.current.set(t.obj.id, el);
            else els.current.delete(t.obj.id);
          }}
          aria-label={t.label}
          onClick={() => onOpen(t.obj)}
        >
          <span className={`map-tag ${t.tone}`}>
            {t.icon}
            {t.text ? <b>{t.text}</b> : null}
          </span>
        </button>
      ))}
    </div>
  );
}
