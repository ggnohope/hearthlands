import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameJ, HexJ } from '../../shared/types';
import { has, t } from '../../shared/i18n';

/** What both boards (2D and 3D) know about the table without drawing it: details of a spot, and number tokens that trade places. */

export type SpotKind = 'vertex' | 'edge' | 'hex';
export interface Feature { kind: SpotKind; id: number }

export const TERRAIN_RES: Record<string, string> = { hills: 'brick', forest: 'lumber', pasture: 'wool', fields: 'grain', mountains: 'ore', gold: 'gold' };
export const pipsOf = (n: number) => 6 - Math.abs(7 - n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The tiles round each corner, by corner id. */
export const tilesAround = (board: GameJ['board']) =>
  board.vertices.map((v) => board.hexes.filter((h) => Math.hypot(h.x - v.x, h.y - v.y) < 1.1).map((h) => h.id));

/** The tiles a building on this corner would draw cards from, best number first. */
export function yields(g: GameJ, adj: number[][], v: number): { n: number; res: string }[] {
  return adj[v].map((h) => g.board.hexes[h])
    .filter((h) => h.n > 0 && TERRAIN_RES[h.t])
    .sort((a, b) => pipsOf(b.n) - pipsOf(a.n))
    .map((h) => ({ n: h.n, res: TERRAIN_RES[h.t] }));
}
/** How often any of these numbers comes up, in percent of all rolls. */
export function oddsOf(list: { n: number }[]) {
  return Math.round(([...new Set(list.map((y) => y.n))].reduce((a, n) => a + pipsOf(n), 0) / 36) * 100);
}

export const harborAt = (g: GameJ, v: number) =>
  g.board.harbors.find((h) => g.board.edges[h.edge].a === v || g.board.edges[h.edge].b === v);
export const harborText = (type: string) => t('insp.harbor', { rate: type === 'any' ? '3:1' : `2:1 ${t(`res.${type}`)}` });

export function yieldText(g: GameJ, adj: number[][], v: number) {
  const list = yields(g, adj, v);
  if (!list.length) return null;
  return t('insp.yield', { list: list.map((y) => `${y.n} ${t(`res.${y.res}`)}`).join(' · '), pips: list.reduce((a, y) => a + pipsOf(y.n), 0) });
}

/** The details card for a corner, a side or a tile; null when there is nothing to say. */
export function describe(g: GameJ, names: string[], adj: number[][], f: Feature): { title: string; lines: (string | null)[] } | null {
  const { board, pieces } = g;
  const buildingAt = (v: number) => pieces.buildings.find((b) => b.v === v);
  if (f.kind === 'vertex') {
    const b = buildingAt(f.id), k = pieces.knights.find((x) => x.v === f.id);
    const hb = harborAt(g, f.id);
    if (b) {
      const title = b.metro ? t('insp.metro', { track: t(`track.${b.metro}`) }) : cap(t(`piece.${b.t}`));
      return { title, lines: [t('insp.owner', { p: names[b.o] }), b.wall ? cap(t('piece.wall')) : null, yieldText(g, adj, f.id), hb ? harborText(hb.type) : null] };
    }
    if (k) return { title: t('insp.knight', { n: k.level }), lines: [t('insp.owner', { p: names[k.o] }), t(k.active ? 'insp.active' : 'insp.asleep')] };
    const y = yieldText(g, adj, f.id);
    return y || hb ? { title: t('insp.spot'), lines: [y, hb ? harborText(hb.type) : null] } : null;
  }
  if (f.kind === 'edge') {
    const p = pieces.edges.find((x) => x.e === f.id), pk = pieces.pathKnights?.find((x) => x.e === f.id);
    const hb = board.harbors.find((h) => h.edge === f.id);
    if (p) return { title: cap(t(`piece.${p.t}`)), lines: [t('insp.owner', { p: names[p.o] }), pk ? t('insp.pathKnight', { p: names[pk.o] }) : null] };
    if (pk) return { title: t('insp.pathKnight', { p: names[pk.o] }), lines: [] };
    return hb ? { title: harborText(hb.type), lines: [] } : null;
  }
  const h = board.hexes[f.id];
  if (h.t === 'sea') return g.pirate === h.id ? { title: cap(t('terrain.sea')), lines: [t('insp.pirate')] } : null;
  if (!has(`terrain.${h.t}`)) return null;
  const res = TERRAIN_RES[h.t];
  const built = board.vertices
    .filter((v) => adj[v.id].includes(h.id))
    .map((v) => buildingAt(v.id))
    .filter((b) => !!b)
    .map((b) => `${names[b!.o]} (${t(`piece.${b!.t}`)})`);
  return {
    title: cap(t(`terrain.${h.t}`)),
    lines: [
      res ? t('insp.produces', { res: t(`res.${res}`) }) : null,
      h.n > 0 ? t('insp.number', { n: h.n, pct: Math.round((pipsOf(h.n) / 36) * 100) }) : null,
      pieces.conquered?.includes(h.id) ? t('insp.conquered') : null,
      g.robber === h.id ? t('insp.robber') : null,
      g.merchant?.hex === h.id ? t('insp.merchant', { p: names[g.merchant.owner] }) : null,
      built.length ? t('insp.here', { list: built.join(', ') }) : null,
    ],
  };
}

/** Two number tokens that just traded places (the Inventor), each flying from the other's tile. */
export interface TokenSwap { a: number; b: number; key: number }

/**
 * Watches the number tokens: when exactly two tiles trade numbers, as the Inventor does, returns the
 * pair for the length of the animation. Runs before paint, so the tokens never show at their new
 * places first.
 */
export function useTokenSwap(hexes: HexJ[]): TokenSwap | null {
  const prev = useRef<Map<number, number> | null>(null);
  const [swap, setSwap] = useState<TokenSwap | null>(null);
  useLayoutEffect(() => {
    const before = prev.current;
    prev.current = new Map(hexes.map((h) => [h.id, h.n]));
    if (!before || before.size !== hexes.length) return;
    const changed = hexes.filter((h) => before.get(h.id) !== h.n);
    if (changed.length !== 2) return;
    const [a, b] = changed;
    if (a.n > 0 && b.n > 0 && before.get(a.id) === b.n && before.get(b.id) === a.n) setSwap({ a: a.id, b: b.id, key: Date.now() });
  }, [hexes]);
  useEffect(() => {
    if (!swap) return;
    const id = window.setTimeout(() => setSwap(null), 2200);
    return () => clearTimeout(id);
  }, [swap]);
  return swap;
}
