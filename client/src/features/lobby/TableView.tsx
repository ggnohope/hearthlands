import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { canShow3D, smooth3D, startTier } from '../../board3d/quality';
import type { Engine } from '../../board3d/engine';
import { t } from '../../shared/i18n';
import type { BoardJ, GameJ } from '../../shared/types';
import { reducedMotion } from '../game/RollFx';
import still from './img/table.webp';

/** An empty table on this board: enough of a game for the 3D engine to draw. */
const empty = (board: BoardJ) =>
  ({
    board,
    pieces: { buildings: [], edges: [], knights: [] },
    robber: board.hexes.find((h) => h.t === 'desert')?.id ?? -1,
    pirate: -1,
  }) as unknown as GameJ;

/**
 * The table the room will play at, for the options chosen so far; drag it to look around. A still picture shows
 * until the board is drawn, and stays where the device has no graphics card for it.
 */
export default function TableView({ board, paused }: { board: BoardJ; /** Another one is shown on top: rest. */ paused?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [live, setLive] = useState(false);
  const [life, setLife] = useState(0);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const now = useRef({ board, paused });
  now.current = { board, paused };

  const show = () => {
    const e = engine.current;
    if (!e) return;
    e.paused = !!now.current.paused;
    e.clear();
    e.set({ g: empty(now.current.board), colors: [], me: 'red', mine: '#fff', targets: {}, flash: null, sum: 0, swap: null, hover: null, dice: null });
  };

  useEffect(() => {
    if (!smooth3D()) return;
    let gone = false;
    const el = document.createElement('canvas');
    let seen: ResizeObserver | null = null;
    const lost = (ev: Event) => {
      ev.preventDefault();
      setLive(false);
      setLife((n) => n + 1);
    };
    el.addEventListener('webglcontextlost', lost);
    import('../../board3d/engine')
      .then(({ Engine }) => {
        if (gone) return;
        box.current!.append(el);
        const e = new Engine(el, startTier(), reducedMotion());
        engine.current = e;
        e.onDraw = () => setLive(true);
        const measure = () => {
          const { width: w, height: h } = box.current!.getBoundingClientRect();
          if (!w || !h) return;
          e.size(w, h);
          e.setFrame(w * 0.03, h * 0.04, w * 0.94, h * 0.92);
        };
        seen = new ResizeObserver(measure);
        seen.observe(box.current!);
        measure();
        show();
        return e.start();
      })
      .catch(() => el.remove()); // the still picture is enough
    return () => {
      gone = true;
      seen?.disconnect();
      el.removeEventListener('webglcontextlost', lost);
      engine.current?.dispose();
      engine.current = null;
      el.remove();
    };
  }, [life]); // eslint-disable-line react-hooks/exhaustive-deps

  // The server sends the room again for every change; only another board is worth drawing anew.
  const key = JSON.stringify([board.hexes.map((h) => [h.t, h.n]), board.harbors]);
  useEffect(show, [key]);
  useEffect(() => {
    if (engine.current) engine.current.paused = !!paused;
  }, [paused]);

  const turn = (e: PointerEvent) => {
    if (!drag.current) return;
    engine.current?.rotate((e.clientX - drag.current.x) * 0.35, (e.clientY - drag.current.y) * 0.25);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  return (
    <div className={`table-view${live ? ' live' : ''}`}>
      <div ref={box} className="table-pic" role="img" aria-label={t('lobby.preview')}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={turn} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
        <img src={still} alt="" draggable={false} />
      </div>
      {!canShow3D() && <p className="table-warn" role="alert">{t('no3d.why')}</p>}
    </div>
  );
}
