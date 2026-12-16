import { useSyncExternalStore } from 'react';

/**
 * How much room the game screen has:
 *  - desk: wide screens (board in the middle, panels around it)
 *  - tall: phones and portrait tablets (board on top, hand and actions below)
 *  - wide: phones held sideways (board on the left, hand and actions on the right)
 */
export type Layout = 'desk' | 'tall' | 'wide';

const WIDE = '(orientation: landscape) and (max-height: 540px)';
const TALL = '(max-width: 760px), (orientation: portrait) and (max-width: 1100px)';
const COARSE = '(pointer: coarse)';

function read(): Layout {
  if (typeof window === 'undefined') return 'desk';
  if (window.matchMedia(WIDE).matches) return 'wide';
  if (window.matchMedia(TALL).matches) return 'tall';
  return 'desk';
}

function subscribe(cb: () => void) {
  const qs = [WIDE, TALL, COARSE].map((q) => window.matchMedia(q));
  qs.forEach((q) => q.addEventListener('change', cb));
  return () => qs.forEach((q) => q.removeEventListener('change', cb));
}

export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, read, () => 'desk');
}

/** True on touch screens, where tap targets need to be larger. */
export function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(COARSE).matches, () => false);
}
