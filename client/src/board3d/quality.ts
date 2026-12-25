import { useSyncExternalStore } from 'react';
import type { Quality } from './renderer';

/** How much the 3D board may ask of this device. Auto starts from a guess and steps down when frames come too slowly. */
export type Tier = 'high' | 'mid' | 'low';
export type QualityChoice = 'auto' | Tier;

export const TIERS: Record<Tier, Quality & { scale: number; lite: boolean; idle: number }> = {
  high: { shadow: 4096, taps: 16, ao: 20, dof: 40, bloom: true, scale: 2, lite: false, idle: 33 },
  mid: { shadow: 2048, taps: 8, ao: 10, dof: 0, bloom: true, scale: 1.5, lite: false, idle: 40 },
  low: { shadow: 1024, taps: 4, ao: 0, dof: 0, bloom: false, scale: 1, lite: true, idle: 66 },
};

const KEY = 'hl.3d.quality',
  AUTO = 'hl.3d.auto';
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode
  }
};
const write = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* private mode: lasts until the page closes */
  }
};
const isTier = (x: string | null): x is Tier => x === 'high' || x === 'mid' || x === 'low';

let choice: QualityChoice = (() => {
  const v = read(KEY);
  return isTier(v) ? v : 'auto';
})();
const listeners = new Set<() => void>();

export function setQuality(q: QualityChoice) {
  choice = q;
  write(KEY, q);
  listeners.forEach((f) => f());
}
export function useQuality(): QualityChoice {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => choice,
  );
}

export function startTier(): Tier {
  if (choice !== 'auto') return choice;
  const seen = read(AUTO);
  if (isTier(seen)) return seen;
  if (support() === 'slow') return 'low';
  const touch = matchMedia('(pointer: coarse)').matches;
  return touch || (navigator.hardwareConcurrency || 8) <= 4 ? 'mid' : 'high';
}
/** Auto found this device too slow for a tier: start lower next time. */
export function rememberTier(t: Tier) {
  if (choice === 'auto') write(AUTO, t);
}

/** What the browser offers: the board on a graphics card, the board without one (slow, so drawn light), or none. */
type Support = 'fast' | 'slow' | 'none';
let answer: Support | null = null;
const refused = new Set<() => void>();
function support(): Support {
  if (answer) return answer;
  const probe = (failIfMajorPerformanceCaveat: boolean) => {
    const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat });
    const ok = !!g && !!(g.getExtension('EXT_color_buffer_float') ?? g.getExtension('EXT_color_buffer_half_float'));
    g?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  };
  try {
    answer = probe(true) ? 'fast' : probe(false) ? 'slow' : 'none';
  } catch {
    answer = 'none';
  }
  return answer;
}

/** The board could not start after all: for the rest of this visit say so instead of trying again. */
export function refuse3D() {
  answer = 'none';
  refused.forEach((f) => f());
}
/** Whether this browser can show the board at all: it needs WebGL2 with float targets. Turns false if the board fails to start. */
export const canShow3D = () => support() !== 'none';
/** Whether it runs on a graphics card, so that scenery outside a game may move too. */
export const smooth3D = () => support() === 'fast';
/** canShow3D() as React state. */
export function useCan3D(): boolean {
  return useSyncExternalStore((f) => {
    refused.add(f);
    return () => refused.delete(f);
  }, canShow3D);
}
