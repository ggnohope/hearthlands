/**
 * Theme registry. A theme is a folder under src/theme/ exporting a {@link Theme} (art + palette)
 * and a theme.css (interface colours and textures keyed on html[data-theme]). To add one:
 *   1. copy src/theme/flat to src/theme/<id> and redraw what you like,
 *   2. import it below and add it to THEMES.
 *
 * The look is part of a table's settings: the host picks it in the lobby (a learner picks it in the
 * lesson menu) and everyone at that table sees it until the game ends. The browser remembers the last
 * pick only to pre-select it next time.
 *
 * Diorama is the 3D table; the others are 2D. Pages outside a game always wear Diorama's interface. At a
 * table, a device that cannot show 3D gets the default 2D look instead (see playable).
 */
import { useSyncExternalStore } from 'react';
import type { Theme } from './types';
import { canShow3D } from '../board3d/quality';
import diorama from './diorama';
import fantasy from './fantasy';
import flat from './flat';
import './flat/theme.css';
import './fantasy/theme.css';
import './diorama/theme.css';

export const DIORAMA = diorama;
export const THEMES: Theme[] = [diorama, fantasy, flat];
/** Tables that never chose a look (made before there was a choice), and the stand-in where 3D cannot be shown. */
export const DEFAULT_THEME = fantasy;

const KEY = 'hl.theme';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};

/** The theme with this id, or the default for an unknown or empty id. */
export function resolveTheme(id: string | null | undefined): Theme {
  return THEMES.find((x) => x.id === id) ?? DEFAULT_THEME;
}

/** The look a table is played in on this device: the chosen one, or the default 2D look where 3D cannot be shown. */
export function playable(id: string | null | undefined): Theme {
  const th = resolveTheme(id);
  return th.dim === '3d' && !canShow3D() ? DEFAULT_THEME : th;
}

let current = DIORAMA;
let preferred = (() => {
  const first = canShow3D() ? DIORAMA : DEFAULT_THEME;
  try {
    return THEMES.find((x) => x.id === localStorage.getItem(KEY)) ?? first;
  } catch {
    return first; // private mode
  }
})();

/** Palette objects other modules import; refilled whenever the theme changes. */
export const livePalette = {
  player: {} as Record<string, string>,
  res: {} as Record<string, string>,
  track: [] as string[],
};

function apply() {
  for (const k of Object.keys(livePalette.player)) delete livePalette.player[k];
  Object.assign(livePalette.player, current.palette.player);
  for (const k of Object.keys(livePalette.res)) delete livePalette.res[k];
  Object.assign(livePalette.res, current.palette.res);
  livePalette.track.splice(0, livePalette.track.length, ...current.palette.track);
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = current.cssId;
  // The browser chrome on phones takes this colour; match the theme's page.
  const page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim();
  if (page) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page);
}
apply();

export function getTheme(): Theme {
  return current;
}

/** Shows a theme now. The app calls this from the table's settings; players don't switch it. */
export function setTheme(id: string) {
  const next = resolveTheme(id);
  if (next === current) return;
  current = next;
  apply();
  notify();
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => current);
}

/** The look this browser last picked as a host or learner, pre-selected for its next table. */
export function preferredTheme(): Theme {
  return preferred;
}

export function setPreferredTheme(id: string) {
  const next = resolveTheme(id);
  if (next === preferred) return;
  preferred = next;
  try {
    localStorage.setItem(KEY, next.id);
  } catch {
    /* private mode */
  }
  notify();
}

export function usePreferredTheme(): Theme {
  return useSyncExternalStore(subscribe, () => preferred);
}

export type { Theme } from './types';
