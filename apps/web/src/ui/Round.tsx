import { useState } from 'react';
import { useAvatarSrc } from '../session';

const initial = (n: string) => n.trim().charAt(0).toUpperCase();

/** Foto redonda da pessoa, ou a inicial do apelido. */
export function Round({
  p,
  size = 36,
}: {
  p: { userId: string; nickname: string; hasAvatar: boolean };
  size?: number;
}) {
  const src = useAvatarSrc(p);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <div className="ig-avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src && src !== failedSrc ? (
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} />
      ) : (
        initial(p.nickname)
      )}
    </div>
  );
}
