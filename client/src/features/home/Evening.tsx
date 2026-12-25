import { useEffect, useRef, useState } from 'react';
import { startTier, useCan3D } from '../../board3d/quality';
import { reducedMotion } from '../game/RollFx';
import dusk from './img/dusk.webp';
import duskTall from './img/dusk-tall.webp';

/**
 * The picture behind the title: the island at dusk. A still picture shows at once; where the device can, the same
 * scene is then drawn live over it (water, smoke, gulls, a slow sway). Without 3D the still stays.
 */
export default function Evening() {
  const can = useCan3D();
  const holder = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!can || reducedMotion()) return;
    let gone = false,
      scene: { dispose(): void } | null = null;
    const el = document.createElement('canvas');
    // After the page has settled: the form must never wait for the scenery.
    const wait = window.setTimeout(() => {
      import('../../board3d/evening/scene')
        .then(({ Evening }) => {
          if (gone) return;
          holder.current!.append(el);
          const s = new Evening(el, startTier() === 'high' ? 'high' : 'mid', () => setLive(true));
          scene = s;
          return s.start();
        })
        .catch(() => el.remove()); // the still picture is enough
    }, 350);
    const lost = () => setLive(false);
    el.addEventListener('webglcontextlost', lost);
    return () => {
      gone = true;
      window.clearTimeout(wait);
      el.removeEventListener('webglcontextlost', lost);
      scene?.dispose();
      el.remove();
    };
  }, [can]);
  return (
    <div className={`home-scene${live ? ' live' : ''}`} ref={holder} aria-hidden="true">
      <picture>
        <source media="(max-aspect-ratio: 9/10)" srcSet={duskTall} />
        <img src={dusk} alt="" fetchPriority="high" />
      </picture>
    </div>
  );
}
