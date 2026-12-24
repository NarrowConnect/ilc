import { ASPECT_RATIO, OVERLAY_SCALE, STORY_BGS, type MediaAspect, type StoryBg } from '@nd/shared';
import { Trash2 } from 'lucide-react';
import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { isTuned, matrixOf, placeOf, svgMatrix, type PhotoEdit, type Stroke, type Tune } from '../photo-edit';

export interface Photo {
  file: File;
  url: string;
  /** Miniatura, para o fundo desfocado e a faixa de filtros não pesarem. */
  thumb: string;
  w: number;
  h: number;
}
/** Posição de um elemento ou da foto: centro em fração da moldura, tamanho e giro. */
export interface Spot {
  x: number;
  y: number;
  s: number;
  r: number;
}

/** Filtro SVG com a mesma matriz do arquivo final. */
export function useTune(t: Tune) {
  const id = `t${useId().replace(/\W/g, '')}`;
  const values = useMemo(() => svgMatrix(matrixOf(t)), [t.filter, t.light, t.contrast, t.color, t.warmth]);
  const on = isTuned(t);
  return {
    css: on ? `url(#${id})` : '',
    def: on ? (
      <svg className="tune-def" aria-hidden="true">
        <filter id={id} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={values} />
        </filter>
      </svg>
    ) : null,
  };
}

export const strokePath = (s: Stroke) =>
  s.pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') +
  (s.pts.length === 1 ? `L${s.pts[0]![0] + 0.0001} ${s.pts[0]![1]}` : '');

const SNAP = 0.018;

/**
 * Área de edição da mídia, igual ao que será publicado. Um dedo arrasta; dois dedos aumentam e giram. O
 * primeiro toque escolhe o alvo (elemento com `data-t` ou a foto), então o segundo dedo pode cair em
 * qualquer lugar. `canErase` mostra a lixeira ao arrastar um elemento.
 */
export function Stage({
  aspect,
  photo,
  edit,
  bg,
  strokes = [],
  children,
  className = '',
  get,
  set,
  onTap,
  onErase,
  onDrag,
  pen,
  onStroke,
}: {
  aspect: MediaAspect;
  photo: Photo | null;
  edit: PhotoEdit;
  bg?: StoryBg;
  strokes?: Stroke[];
  children?: ReactNode;
  className?: string;
  /** Sem `get` e `set` a área é só para ver. */
  get?: (target: string) => Spot | null;
  set?: (target: string, spot: Spot) => void;
  onTap?: (target: string) => void;
  onErase?: (target: string) => void;
  onDrag?: (target: string | null) => void;
  /** Lápis na mão: o dedo desenha em vez de mover. */
  pen?: { color: string; w: number } | null;
  onStroke?: (s: Stroke) => void;
}) {
  const ratio = ASPECT_RATIO[aspect];
  const tune = useTune(edit);
  const box = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ target: string; from: Spot; cx: number; cy: number; d: number; a: number } | null>(null);
  const moved = useRef(false);
  const [active, setActive] = useState<string | null>(null);
  const [guide, setGuide] = useState({ v: false, h: false });
  const [overBin, setOverBin] = useState(false);
  const [line, setLine] = useState<Stroke | null>(null);

  const measure = () => {
    const [a, b] = [...fingers.current.values()];
    if (!a) return { cx: 0, cy: 0, d: 1, a: 0 };
    if (!b) return { cx: a.x, cy: a.y, d: 1, a: 0 };
    return {
      cx: (a.x + b.x) / 2,
      cy: (a.y + b.y) / 2,
      d: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)),
      a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
    };
  };
  /** Dedo entrou ou saiu: recomeça a conta de onde o alvo está, sem salto. */
  const rebase = (target: string) => {
    const from = get?.(target);
    g.current = from ? { target, from, ...measure() } : null;
  };
  const binHit = (cx: number, cy: number) => {
    const b = box.current!.getBoundingClientRect();
    return cy > b.bottom - b.height * 0.16 && Math.abs(cx - (b.left + b.width / 2)) < b.width * 0.2;
  };
  const point = (e: PointerEvent): [number, number] => {
    const b = box.current!.getBoundingClientRect();
    const f = (v: number) => Math.round(v * 10_000) / 10_000;
    return [f((e.clientX - b.left) / b.width), f((e.clientY - b.top) / b.width)];
  };

  const down = (e: PointerEvent) => {
    if (e.button || fingers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pen) {
      if (!fingers.current.size) setLine({ ...pen, pts: [point(e)] });
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }
    const first = !fingers.current.size;
    const target = first
      ? ((e.target as Element).closest<HTMLElement>('[data-t]')?.dataset.t ?? 'foto')
      : (g.current?.target ?? 'foto');
    if (first) moved.current = false;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    rebase(target);
  };
  const move = (e: PointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return;
    if (line) {
      if (e.pointerId === [...fingers.current.keys()][0]) {
        const p = point(e);
        const last = line.pts.at(-1)!;
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.004) setLine({ ...line, pts: [...line.pts, p] });
      }
      return;
    }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = g.current;
    if (!s || !set) return;
    const now = measure();
    const two = fingers.current.size > 1;
    if (!moved.current && !two && Math.hypot(now.cx - s.cx, now.cy - s.cy) < 6) return;
    if (!moved.current) {
      moved.current = true;
      setActive(s.target);
      onDrag?.(s.target);
    }
    const b = box.current!.getBoundingClientRect();
    const next: Spot = {
      x: s.from.x + (now.cx - s.cx) / b.width,
      y: s.from.y + (now.cy - s.cy) / b.height,
      s: two ? s.from.s * (now.d / s.d) : s.from.s,
      r: two ? ((((s.from.r + now.a - s.a + 180) % 360) + 360) % 360) - 180 : s.from.r,
    };
    if (s.target !== 'foto') {
      const v = Math.abs(next.x - 0.5) < SNAP;
      const h = Math.abs(next.y - 0.5) < SNAP;
      if (v) next.x = 0.5;
      if (h) next.y = 0.5;
      if (v !== guide.v || h !== guide.h) setGuide({ v, h });
      setOverBin(!!onErase && binHit(now.cx, now.cy));
      next.x = Math.min(0.98, Math.max(0.02, next.x));
      next.y = Math.min(0.98, Math.max(0.02, next.y));
      next.s = Math.min(OVERLAY_SCALE.max, Math.max(OVERLAY_SCALE.min, next.s));
    }
    if (two && Math.abs(next.r) < 4) next.r = 0;
    set(s.target, next);
  };
  const up = (cancel: boolean) => (e: PointerEvent) => {
    if (!fingers.current.delete(e.pointerId)) return;
    if (line) {
      if (!fingers.current.size) {
        if (!cancel) onStroke?.(line);
        setLine(null);
      }
      return;
    }
    const s = g.current;
    if (fingers.current.size) return s ? rebase(s.target) : undefined;
    g.current = null;
    setActive(null);
    setGuide({ v: false, h: false });
    setOverBin(false);
    onDrag?.(null);
    if (!s || cancel) return;
    if (!moved.current) onTap?.(s.target);
    else if (s.target !== 'foto' && onErase && binHit(e.clientX, e.clientY)) onErase(s.target);
  };

  const p = photo ? placeOf(photo.w, photo.h, ratio, edit.quarter) : null;
  const lines = line ? [...strokes, line] : strokes;
  const interactive = !!set || !!pen;
  return (
    <div
      ref={box}
      className={`frame stage ${interactive ? 'live' : ''} ${className}`}
      style={
        {
          aspectRatio: ratio,
          '--ratio': ratio,
          background: bg && !photo ? `linear-gradient(${STORY_BGS[bg].join(', ')})` : undefined,
        } as CSSProperties
      }
      {...(interactive
        ? { onPointerDown: down, onPointerMove: move, onPointerUp: up(false), onPointerCancel: up(true) }
        : {})}
    >
      {tune.def}
      {photo && p ? (
        <>
          <img
            className="frame-bg"
            src={photo.thumb}
            alt=""
            draggable={false}
            style={{ filter: `${tune.css} blur(22px) brightness(0.55)` }}
          />
          <img
            className="stage-img"
            src={photo.url}
            alt="Sua foto"
            draggable={false}
            style={{
              left: `${(0.5 + edit.x) * 100}%`,
              top: `${(0.5 + edit.y) * 100}%`,
              width: `${p.w * 100}%`,
              height: `${p.h * 100}%`,
              transform: `translate(-50%, -50%) rotate(${edit.quarter * 90 + edit.tilt}deg) scale(${edit.flip ? -edit.s : edit.s}, ${edit.s})`,
              filter: tune.css || undefined,
            }}
          />
        </>
      ) : null}
      {lines.length ? (
        <svg className="stage-ink" viewBox={`0 0 1 ${1 / ratio}`} aria-hidden="true">
          {lines.map((s, i) => (
            <path key={i} d={strokePath(s)} stroke={s.color} strokeWidth={s.w} />
          ))}
        </svg>
      ) : null}
      {children}
      {active === 'foto' && photo ? <div className="stage-grid" aria-hidden="true" /> : null}
      {guide.v ? <div className="stage-guide v" aria-hidden="true" /> : null}
      {guide.h ? <div className="stage-guide h" aria-hidden="true" /> : null}
      {active !== null && active !== 'foto' && onErase ? (
        <div className={`stage-bin ${overBin ? 'on' : ''}`} aria-hidden="true">
          <Trash2 size={22} />
        </div>
      ) : null}
    </div>
  );
}
