import { ASPECT_RATIO, STORY_BGS, type MediaAspect, type StoryBg } from '@nd/shared';
import { useState, type CSSProperties, type ReactNode } from 'react';

/**
 * Moldura de mídia. A imagem entra inteira (contain); o que sobra é preenchido com ela mesma desfocada.
 * O desfoque pesa na rolagem, então só existe quando sobra espaço de verdade.
 */
export function Framed({
  src,
  aspect,
  bg,
  children,
  className = '',
  onReady,
}: {
  src: string | null;
  aspect: MediaAspect;
  /** Fundo do story sem foto. */
  bg?: StoryBg | null;
  children?: ReactNode;
  className?: string;
  /** A imagem carregou ou falhou. */
  onReady?: () => void;
}) {
  const ratio = ASPECT_RATIO[aspect];
  const [bars, setBars] = useState(false);
  return (
    <div
      className={`frame ${className}`}
      style={
        {
          aspectRatio: ratio,
          '--ratio': ratio,
          background: bg && !src ? `linear-gradient(${STORY_BGS[bg].join(', ')})` : undefined,
        } as CSSProperties
      }
    >
      {src ? (
        <>
          {bars ? <img className="frame-bg" src={src} alt="" aria-hidden="true" draggable={false} /> : null}
          <img
            className="frame-fg"
            src={src}
            alt=""
            loading={onReady ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            onLoad={(e) => {
              const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
              setBars(Math.abs(w / h / ratio - 1) > 0.02);
              onReady?.();
            }}
            onError={onReady}
          />
        </>
      ) : null}
      {children}
    </div>
  );
}
