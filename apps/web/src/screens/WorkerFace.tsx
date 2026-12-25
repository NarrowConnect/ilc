import type { ReactNode } from 'react';

const SKIN = ['#f1c9a5', '#d9a066', '#b97a4b', '#8a5433', '#5f3a24'];
const HAT = ['#93a0b4', '#5f94e0', '#4fbd84', '#e5bc4b'];
const SHADE = ['#6d7a8f', '#3f6fb5', '#35925f', '#b98f2a'];

/** Cada pessoa mantém o mesmo rosto sempre: o tom sai do código do funcionário. */
const toneOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % SKIN.length;

/**
 * Trabalhador desenhado em código. O capacete conta o nível: cinza, azul com faixa, verde com lanterna e
 * dourado com estrela.
 */
export function WorkerFace({ id, level, children }: { id: string; level: number; children?: ReactNode }) {
  const l = Math.min(level, HAT.length - 1);
  const skin = SKIN[toneOf(id)]!;
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="worker">
      <path d="M7 48c0-9 7-13.5 17-13.5S41 39 41 48z" fill="#2f3d55" />
      <path d="M15.5 36.2 19 48h-4.6l-2-9.6zM32.5 36.2 29 48h4.6l2-9.6z" fill={HAT[l]} />
      <path d="M19.5 29h9v6.5a4.5 4.5 0 0 1-9 0z" fill={skin} style={{ filter: 'brightness(0.86)' }} />
      <ellipse cx="24" cy="23.5" rx="9.5" ry="10.5" fill={skin} />
      <circle cx="20.3" cy="24.4" r="1.3" fill="#1b2230" />
      <circle cx="27.7" cy="24.4" r="1.3" fill="#1b2230" />
      <path
        d="M20.6 28.6c2 1.9 4.8 1.9 6.8 0"
        fill="none"
        stroke="#1b2230"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <g className="worker-hat">
        <path d="M12.8 19.5C12.8 11 17 6.5 24 6.5S35.2 11 35.2 19.5z" fill={HAT[l]} />
        <path d="M10 18.4h28a1.6 1.6 0 0 1 0 3.3H10a1.6 1.6 0 0 1 0-3.3z" fill={SHADE[l]} />
        {l === 0 ? <path d="M22.6 6.6h2.8v11.8h-2.8z" fill={SHADE[l]} /> : null}
        {l === 1 ? <path d="M13.4 14.6h21.2l.4 2.6H13z" fill="#f2f4f7" /> : null}
        {l === 2 ? (
          <>
            <path d="M21.8 6.6h4.4v11.8h-4.4z" fill={SHADE[l]} />
            <circle cx="24" cy="13.4" r="3.4" fill="#fff6cf" stroke={SHADE[l]} strokeWidth="1.4" />
          </>
        ) : null}
        {l === 3 ? (
          <path
            d="m24 8.2 1.7 3.4 3.8.6-2.8 2.6.7 3.7-3.4-1.7-3.4 1.7.7-3.7-2.8-2.6 3.8-.6z"
            fill="#fff8e0"
          />
        ) : null}
      </g>
      {children}
    </svg>
  );
}

const R = 47;
const AROUND = 2 * Math.PI * R;
/** Rosto com o anel do nível em volta. `from` faz o anel andar de onde estava na última visita. */
export function WorkerBadge({
  id,
  level,
  progress,
  from,
  ready,
  big,
}: {
  id: string;
  level: number;
  progress: number;
  from?: number | undefined;
  ready?: boolean;
  big?: boolean;
}) {
  const off = (p: number) => AROUND * (1 - p);
  return (
    <span className={`badge-face ${ready ? 'ready' : ''} ${big ? 'big' : ''}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="badge-ring">
        <circle cx="50" cy="50" r={R} />
        <circle
          className="on"
          cx="50"
          cy="50"
          r={R}
          strokeDasharray={AROUND}
          strokeDashoffset={off(progress)}
          style={{ '--from': off(from ?? progress), opacity: progress > 0 ? 1 : 0 } as React.CSSProperties}
        />
      </svg>
      <WorkerFace id={id} level={level} />
    </span>
  );
}

/** Um ponto por nível possível; os conquistados acendem. */
export function Pips({ on, of, fresh }: { on: number; of: number; fresh?: boolean }) {
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < on ? (fresh && i === on - 1 ? 'on fresh' : 'on') : ''} />
      ))}
    </span>
  );
}
