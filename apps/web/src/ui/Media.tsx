import type { ReactNode } from 'react';
import type { FeedAspect } from '@nd/shared';

const CSS: Record<FeedAspect, string> = { '1:1': '1 / 1', '4:3': '4 / 3', '16:9': '16 / 9' };

/**
 * Moldura de mídia do Feed (1:1, 4:3 ou 16:9). A imagem é encaixada inteira (contain), sem corte;
 * o espaço que sobra é preenchido com a própria imagem desfocada, como nas redes sociais.
 */
export function Framed({
  src,
  aspect,
  children,
  className = '',
}: {
  src: string | null;
  aspect: FeedAspect;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`frame ${className}`} style={{ aspectRatio: CSS[aspect] }}>
      {src ? (
        <>
          <img className="frame-bg" src={src} alt="" aria-hidden="true" draggable={false} />
          <img className="frame-fg" src={src} alt="" loading="lazy" draggable={false} />
        </>
      ) : null}
      {children}
    </div>
  );
}
