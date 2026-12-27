import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ServiceStage } from './scenes';

const PHOTOS = import.meta.glob<string>('../../art/servicos/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});
export const servicePhoto = (id: string) => PHOTOS[`../../art/servicos/${id}.webp`];

/** O soldado trabalhando. A foto fica até a cena 3D chegar, e no lugar dela com movimento reduzido. */
export function ServiceScene({ id, stage }: { id: string; stage: RefObject<ServiceStage | null> }) {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let gone = false;
    let own: ServiceStage | null = null;
    const size = new ResizeObserver(() => own?.resize());
    import('./scenes')
      .then((m) => m.mountService(el, id, () => gone))
      .then((s) => {
        if (!s) return;
        if (gone) return s.dispose();
        own = stage.current = s;
        s.play();
        size.observe(el);
        setLive(true);
      })
      .catch(() => {
        /* sem 3D ou sem rede: fica a foto */
      });
    return () => {
      gone = true;
      size.disconnect();
      own?.dispose();
      stage.current = null;
      setLive(false);
    };
  }, [id]);
  return (
    <div className={`sv-scene ${live ? 'live' : ''}`} ref={host}>
      <img src={servicePhoto(id)} alt="" />
    </div>
  );
}
