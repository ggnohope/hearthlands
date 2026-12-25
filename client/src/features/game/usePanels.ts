import { useState, type CSSProperties, type PointerEvent } from 'react';

type Key = 'side' | 'left' | 'players';
type Sizes = Partial<Record<Key, number>>;
const KEY = 'hl.panels';

function load(key: string): Sizes {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Sizes;
  } catch {
    return {}; // private mode or a damaged value: fall back to the default layout
  }
}
function store(key: string, s: Sizes) {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

/** How each handle measures and limits its panel, in pixels. */
const RULES: Record<Key, { axis: 'x' | 'y'; dir: 1 | -1; panel: string; min: number; max: (game: Element) => number }> = {
  side: { axis: 'x', dir: -1, panel: '.side', min: 260, max: () => Math.min(760, window.innerWidth * 0.45) },
  left: { axis: 'x', dir: 1, panel: '.left', min: 180, max: () => Math.min(480, window.innerWidth * 0.3) },
  players: { axis: 'y', dir: 1, panel: '.players', min: 110, max: (game) => (game.querySelector('.side')?.clientHeight ?? 600) - 170 },
};

/**
 * Desktop panel sizes the player sets by dragging the handles; remembered on this device.
 * Double-clicking a handle goes back to the default size, which already scales with the window.
 */
export function usePanels(d3 = false) {
  const saved = d3 ? `${KEY}.3d` : KEY;
  const [sizes, setSizes] = useState<Sizes>(() => load(saved));

  const handle = (key: Key) => ({
    role: 'separator',
    'aria-orientation': RULES[key].axis === 'x' ? ('vertical' as const) : ('horizontal' as const),
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      const r = RULES[key];
      const el = e.currentTarget;
      const game = el.closest('.game');
      const panel = game?.querySelector(r.panel);
      if (!game || !panel) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
      const start = r.axis === 'x' ? e.clientX : e.clientY;
      const box = panel.getBoundingClientRect();
      const from = r.axis === 'x' ? box.width : box.height;
      let size = from;
      const move = (ev: globalThis.PointerEvent) => {
        const delta = (r.axis === 'x' ? ev.clientX : ev.clientY) - start;
        size = Math.round(Math.min(r.max(game), Math.max(r.min, from + r.dir * delta)));
        setSizes((s) => ({ ...s, [key]: size }));
      };
      const up = () => {
        el.classList.remove('dragging');
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        store(saved, { ...load(saved), [key]: size });
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    },
    onDoubleClick: () => {
      const s = { ...load(saved) };
      delete s[key];
      store(saved, s);
      setSizes(s);
    },
  });

  // A width saved on a big screen must still leave room for the board on a smaller window.
  const style: CSSProperties & Record<string, string | undefined> = {
    '--side-w': sizes.side ? `min(${sizes.side}px, 45vw)` : undefined,
    '--left-w': sizes.left ? `min(${sizes.left}px, 30vw)` : undefined,
    '--players-h': sizes.players ? `${sizes.players}px` : undefined,
    '--players-max': sizes.players ? 'calc(100% - 170px)' : undefined,
  };
  return { style, handle };
}
