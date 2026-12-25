import { useSyncExternalStore } from 'react';

/** Panels a player can move around. The board, the hand, the top bar and the tutorial guide stay put. */
export const PANELS = ['players', 'log', 'barbarian', 'improvements', 'note'] as const;
export type PanelId = (typeof PANELS)[number];

/** What can be pinned as a chip over the board on a phone. */
export const PINNABLE = ['barbarian', 'leader', 'log'] as const;
export type PinId = (typeof PINNABLE)[number];
/** How many are shown at once. */
export const MAX_PINS = 2;

export interface DeskLayout { left: PanelId[]; right: PanelId[] }
export interface PhoneLayout {
  pinned: PinId[];
  /** Order of the panels in the ☰ drawer and the board-side tray. */
  drawer: PanelId[];
  /** Hand folded to one row. */
  handMini: boolean;
  /** Upright phone: height in px of the panel tray under the board (0 = hidden, the board takes it all). */
  trayH: number;
  /** Upright phone: which panel the tray shows. */
  tab: PanelId;
  /** Sideways phone: width in px of the controls column (0 = default). */
  sideW: number;
}
export interface LayoutPrefs { v: 2; desk: DeskLayout; tall: PhoneLayout; wide: PhoneLayout }

const KEY = 'hl.layout';

const phone = (): PhoneLayout => ({ pinned: [], drawer: ['barbarian', 'improvements', 'players', 'log'], handMini: false, trayH: 0, tab: 'players', sideW: 0 });
export const DEFAULTS: LayoutPrefs = {
  v: 2,
  desk: { left: ['players', 'improvements', 'note'], right: ['barbarian', 'log'] },
  tall: phone(),
  wide: phone(),
};

const isPanel = (x: unknown): x is PanelId => typeof x === 'string' && (PANELS as readonly string[]).includes(x);
const isPin = (x: unknown): x is PinId => typeof x === 'string' && (PINNABLE as readonly string[]).includes(x);
const num = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(Math.min(hi, Math.max(lo, x))) : 0);

/** Repairs a stored layout: unknown ids dropped, duplicates removed, missing panels put back in their default place. */
export function clean(raw: unknown): LayoutPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof LayoutPrefs | 'desk3', unknown>>;
  const columns = (x: unknown): DeskLayout => {
    const d = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof DeskLayout, unknown>>;
    const seen = new Set<PanelId>();
    const list = (l: unknown) => (Array.isArray(l) ? l : []).filter((id): id is PanelId => isPanel(id) && !seen.has(id) && !!seen.add(id));
    const left = list(d.left), right = list(d.right);
    for (const id of [...DEFAULTS.desk.left, ...DEFAULTS.desk.right]) {
      if (seen.has(id)) continue;
      (DEFAULTS.desk.left.includes(id) ? left : right).push(id);
    }
    return { left, right };
  };
  const ph = (x: unknown): PhoneLayout => {
    const p = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof PhoneLayout, unknown>>;
    const def = phone();
    const drawer = (Array.isArray(p.drawer) ? p.drawer : []).filter((id, i, a): id is PanelId => isPanel(id) && def.drawer.includes(id) && a.indexOf(id) === i);
    for (const id of def.drawer) if (!drawer.includes(id)) drawer.push(id);
    const pinned = (Array.isArray(p.pinned) ? p.pinned : def.pinned).filter((id, i, a): id is PinId => isPin(id) && a.indexOf(id) === i).slice(0, MAX_PINS);
    return {
      pinned,
      drawer,
      handMini: p.handMini === true,
      trayH: num(p.trayH, 0, 2000),
      tab: isPanel(p.tab) && def.drawer.includes(p.tab) ? p.tab : def.tab,
      sideW: num(p.sideW, 0, 2000),
    };
  };
  // Version 1 kept these columns under another name, beside those of a board that is gone.
  return { v: 2, desk: columns(r.v === 2 ? r.desk : r.desk3), tall: ph(r.tall), wide: ph(r.wide) };
}

function load(): LayoutPrefs {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return clean(null); // private mode or a damaged value: the default layout
  }
}

let current = load();
const listeners = new Set<() => void>();

export function setLayout(next: LayoutPrefs) {
  current = clean(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode: the layout lasts until the page closes */
  }
  listeners.forEach((f) => f());
}

export function useLayoutPrefs(): LayoutPrefs {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => current,
  );
}

/** Moves a desktop panel into a column, before another panel (or to the end with null). */
export function moveDesk(prefs: LayoutPrefs, id: PanelId, col: 'left' | 'right', before: PanelId | null): LayoutPrefs {
  const left = prefs.desk.left.filter((x) => x !== id);
  const right = prefs.desk.right.filter((x) => x !== id);
  const target = col === 'left' ? left : right;
  const at = before ? target.indexOf(before) : -1;
  target.splice(at < 0 ? target.length : at, 0, id);
  return { ...prefs, desk: { left, right } };
}

export function updatePhone(prefs: LayoutPrefs, which: 'tall' | 'wide', patch: Partial<PhoneLayout>): LayoutPrefs {
  return { ...prefs, [which]: { ...prefs[which], ...patch } };
}
