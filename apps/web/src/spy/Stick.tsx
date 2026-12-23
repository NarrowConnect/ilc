import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { follow } from './stick-math';
import { toLocal } from './turned';

/**
 * Direcional que nasce onde o polegar encosta. Desenha direto na tela, sem passar pelo React:
 * o dedo manda até 120 avisos por segundo e a partida inteira não pode ser refeita a cada um.
 */
export function Stick({
  turned,
  still,
  steer,
  onStart,
}: {
  turned: boolean;
  /** Janela aberta ou conexão caída: solta o direcional. */
  still: boolean;
  steer: (x: number, y: number) => void;
  onStart: () => void;
}) {
  const base = useRef<HTMLSpanElement>(null);
  const knob = useRef<HTMLElement>(null);
  const held = useRef<{ id: number; box: DOMRect; x: number; y: number } | null>(null);

  const release = useCallback(() => {
    if (!held.current) return;
    held.current = null;
    base.current?.classList.remove('on');
    base.current?.style.removeProperty('transform');
    knob.current?.style.removeProperty('transform');
    steer(0, 0);
  }, [steer]);
  useEffect(() => {
    if (still) release();
  }, [still, turned, release]);
  useEffect(() => {
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [release]);

  const local = (e: PointerEvent, box: DOMRect) =>
    toLocal(turned, e.clientX - (turned ? box.right : box.left), e.clientY - box.top);
  const draw = (dx: number, dy: number) => {
    const h = held.current!;
    base.current!.style.transform = `translate(${h.x}px, ${h.y}px)`;
    knob.current!.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const drop = (e: PointerEvent) => {
    if (held.current?.id === e.pointerId) release();
  };
  return (
    <div
      className="match-pad"
      onPointerDown={(e) => {
        if (held.current || still || e.button) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const box = e.currentTarget.getBoundingClientRect();
        held.current = { id: e.pointerId, box, ...local(e, box) };
        base.current!.classList.add('on');
        draw(0, 0);
        onStart();
      }}
      onPointerMove={(e) => {
        const h = held.current;
        if (h?.id !== e.pointerId) return;
        const m = follow(h, local(e, h.box));
        h.x = m.x;
        h.y = m.y;
        draw(m.dx, m.dy);
        steer(m.sx, m.sy);
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onLostPointerCapture={drop}
    >
      <span ref={base} className="match-stick">
        <i ref={knob} />
      </span>
    </div>
  );
}
