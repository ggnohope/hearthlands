import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type WheelEvent } from 'react';
import type { GameJ, HexJ } from '../../shared/types';
import type { RollHot } from './RollFx';
import { has, t } from '../../shared/i18n';
import {
  Backdrop, Barbarian, Bridge, Camel, City, Conquered, FishingGround, Haloed, Harbor, hexPoints, Knight, LakeTag, MerchantTent, NumberToken, PathKnight,
  Pirate, PLAYER_COLORS, R, River, Road, Robber, Settlement, Ship, TileDefs, tileHref,
} from '../../theme/art';

export type PickKind = 'vertex' | 'edge' | 'hex';

/** What a click on a target would put on the board; drawn faintly under the pointer before the click. */
export type GhostKind = 'settlement' | 'city' | 'wall' | 'metro' | 'knight' | 'knightUp' | 'road' | 'ship' | 'bridge'
  | 'robber' | 'merchant' | 'camel' | 'pathKnight' | 'barbarian' | 'danger';
export interface Ghost { kind: GhostKind; track?: string; level?: number; active?: boolean }

export interface Targets {
  vertices?: number[];
  edges?: number[];
  hexes?: number[];
  /** Own pieces that open a menu when clicked. */
  knights?: number[];
  ships?: number[];
  pathKnights?: number[];
  selected?: { kind: PickKind; id: number }[];
  ghost?: Ghost;
}

interface Props {
  g: GameJ;
  /** Tutorial highlights: drawn as glowing rings, never clickable. */
  focus?: { vertices: number[]; edges: number[]; hexes: number[] };
  /** Touch screen: bigger tap targets, pinch to zoom. */
  coarse?: boolean;
  /** Small screen: fit the land, not the whole sea. */
  tight?: boolean;
  /** Tiles to flash after a roll (see RollFx). */
  rollHot?: RollHot | null;
  colors: string[];
  /** Colour of the player at this screen: targets and previews are drawn in it. */
  mine: string;
  names: string[];
  targets: Targets;
  onPick: (kind: PickKind, id: number) => void;
  onPiece: (kind: 'knight' | 'ship' | 'pathKnight', id: number) => void;
}

interface View { k: number; tx: number; ty: number }
interface Feature { kind: PickKind; id: number }

const TERRAIN_RES: Record<string, string> = { hills: 'brick', forest: 'lumber', pasture: 'wool', fields: 'grain', mountains: 'ore', gold: 'gold' };
const pipsOf = (n: number) => 6 - Math.abs(7 - n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Two number tokens that just traded places (the Inventor), each flying from the other's tile. */
interface TokenSwap { a: number; b: number; key: number }

/**
 * Watches the number tokens: when exactly two tiles trade numbers, as the Inventor does, returns the
 * pair for the length of the animation. Runs before paint, so the tokens never show at their new
 * places first.
 */
function useTokenSwap(hexes: HexJ[]): TokenSwap | null {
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

/** CSS variables for a token flying along an arc from (dx, dy) back to its own place; side picks the arc's side. */
function swapPath(dx: number, dy: number, side: number): CSSProperties {
  const len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(70, len * 0.35) * side;
  const cx = dx / 2 - (dy / len) * bend, cy = dy / 2 + (dx / len) * bend;
  const vars: Record<string, string> = {};
  [0, 0.25, 0.5, 0.75].forEach((tt, i) => {
    const u = 1 - tt;
    vars[`--x${i}`] = `${(u * u * dx + 2 * u * tt * cx).toFixed(1)}px`;
    vars[`--y${i}`] = `${(u * u * dy + 2 * u * tt * cy).toFixed(1)}px`;
  });
  return vars as CSSProperties;
}

function distToSeg(x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (a.x + k * dx), y - (a.y + k * dy));
}

export default function Board({ g, colors, mine, names, targets, onPick, onPiece, focus, coarse, tight, rollHot }: Props) {
  const { board, pieces } = g;
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ k: 1, tx: 0, ty: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean; id: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const suppressClick = useRef(false);
  const longPressed = useRef(false);
  const maxZoom = coarse ? 4 : 3;
  // Tap targets in board units: about a fingertip once zoomed in a little.
  const hitV = coarse ? 40 : 22, hitE = coarse ? 40 : 30, hitP = coarse ? 32 : 24;

  const box = useMemo(() => {
    // On small screens frame the land (and its harbors) rather than the whole sea around it.
    const land = board.hexes.filter((h) => h.t !== 'sea');
    const hexes = tight && land.length ? land : board.hexes;
    const mx = tight && land.length ? R * 1.62 : R, my = tight && land.length ? R * 1.5 : R * 1.05;
    const xs = hexes.map((h) => h.x * R), ys = hexes.map((h) => h.y * R);
    const x0 = Math.min(...xs) - mx, x1 = Math.max(...xs) + mx;
    const y0 = Math.min(...ys) - my, y1 = Math.max(...ys) + my;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }, [board, tight]);

  const V = (id: number) => board.vertices[id];
  const px = (id: number) => V(id).x * R;
  const py = (id: number) => V(id).y * R;
  const color = (seat: number) => PLAYER_COLORS[colors[seat]] ?? '#999';
  const sum = g.turn.dice && g.turn.phase === 'main' ? g.turn.dice[0] + g.turn.dice[1] : 0;
  const conquered = new Set(pieces.conquered ?? []);
  const mid = (e: number) => {
    const ed = board.edges[e];
    return [(px(ed.a) + px(ed.b)) / 2, (py(ed.a) + py(ed.b)) / 2];
  };
  const riverPath = (chain: number[]) => {
    const pts = chain.map((h) => [board.hexes[h].x * R, board.hexes[h].y * R]);
    if (pts.length > 1) pts.unshift([pts[0][0] + (pts[0][0] - pts[1][0]) * 0.55, pts[0][1] + (pts[0][1] - pts[1][1]) * 0.55]);
    return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  };

  const unitsPerPx = () => {
    const el = svgRef.current;
    if (!el) return 1;
    return Math.max(box.w / el.clientWidth, box.h / el.clientHeight);
  };

  /** A screen point in viewBox units. */
  const toView = (cx: number, cy: number) => {
    const el = svgRef.current!;
    const rect = el.getBoundingClientRect();
    const u = unitsPerPx();
    return [box.x + (cx - rect.left) * u - (rect.width * u - box.w) / 2, box.y + (cy - rect.top) * u - (rect.height * u - box.h) / 2];
  };

  /** Zooms by factor f around a viewBox point, then pans by (px, py) viewBox units. */
  const zoomAt = (f: number, vx: number, vy: number, px = 0, py = 0) =>
    setView((v) => {
      const k = Math.min(maxZoom, Math.max(0.6, v.k * f));
      const r = k / v.k;
      return { k, tx: vx - (vx - v.tx) * r + px, ty: vy - (vy - v.ty) * r + py };
    });

  const onWheel = (e: WheelEvent) => {
    if (!svgRef.current) return;
    hideInfo();
    const [vx, vy] = toView(e.clientX, e.clientY);
    zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, vx, vy);
  };

  const onPointerDown = (e: PointerEvent) => {
    hideInfo();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'touch' && pointers.current.size === 1) {
      // Long press: show what is under the finger instead of acting on it.
      const cx = e.clientX, cy = e.clientY;
      infoTimer.current = window.setTimeout(() => {
        if (drag.current && !drag.current.moved && pointers.current.size === 1) {
          const f = featureAt(cx, cy);
          if (f) { longPressed.current = true; drag.current = null; setInfo({ x: cx, y: cy, f }); }
        }
      }, 450);
    }
    if (pointers.current.size === 2) {
      // Second finger: switch from panning to pinching.
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      drag.current = null;
      suppressClick.current = true;
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType !== 'touch' && !drag.current?.moved) peek(e.clientX, e.clientY, 380);
    const pz = pinch.current;
    if (pz && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pz.d > 0 && d > 0) {
        const u = unitsPerPx();
        const [vx, vy] = toView(pz.mx, pz.my);
        zoomAt(d / pz.d, vx, vy, (mx - pz.mx) * u, (my - pz.my) * u);
      }
      pinch.current = { d, mx, my };
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) { svgRef.current?.setPointerCapture(e.pointerId); hideInfo(); }
    d.moved = true;
    const u = unitsPerPx();
    d.x = e.clientX;
    d.y = e.clientY;
    setView((v) => ({ ...v, tx: v.tx + dx * u, ty: v.ty + dy * u }));
  };
  const onPointerUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pinch.current) {
      if (pointers.current.size < 2) pinch.current = null;
      drag.current = null;
      return;
    }
    suppressClick.current = !!drag.current?.moved || longPressed.current;
    longPressed.current = false;
    drag.current = null;
  };
  const click = (fn: () => void) => () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    fn();
  };

  const zoom = (f: number) => zoomAt(f, box.x + box.w / 2, box.y + box.h / 2);

  const isSel = (kind: PickKind, id: number) => targets.selected?.some((s) => s.kind === kind && s.id === id);
  const swap = useTokenSwap(board.hexes);

  // Pointer over a target (mouse or pen only: a tap acts at once, so touch gets no preview).
  const [hot, setHot] = useState<{ kind: PickKind; id: number } | null>(null);
  const hover = (kind: PickKind, id: number) => ({
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType !== 'touch') setHot({ kind, id }); },
    onPointerLeave: () => setHot((h) => (h && h.kind === kind && h.id === id ? null : h)),
  });
  const buildingAt = (v: number) => pieces.buildings.find((b) => b.v === v);
  const knightAt = (v: number) => pieces.knights.find((k) => k.v === v);
  const roadEnds = (e: number) => {
    const ed = board.edges[e];
    return {
      x1: px(ed.a) + (px(ed.b) - px(ed.a)) * 0.17, y1: py(ed.a) + (py(ed.b) - py(ed.a)) * 0.17,
      x2: px(ed.a) + (px(ed.b) - px(ed.a)) * 0.83, y2: py(ed.a) + (py(ed.b) - py(ed.a)) * 0.83,
    };
  };
  const angle = (e: number) => {
    const ed = board.edges[e];
    return (Math.atan2(py(ed.b) - py(ed.a), px(ed.b) - px(ed.a)) * 180) / Math.PI;
  };

  /** The piece a click on the hovered target would leave behind. */
  const ghostPiece = () => {
    const gh = targets.ghost;
    if (!gh || !hot || gh.kind === 'danger') return null;
    const c = mine;
    if (hot.kind === 'vertex') {
      const b = buildingAt(hot.id), k = knightAt(hot.id);
      const piece = (() => {
        switch (gh.kind) {
          case 'settlement': return <Settlement c={c} />;
          case 'city': return <City c={c} wall={b?.wall} metro={b?.metro} />;
          case 'wall': return <City c={c} wall metro={b?.metro} />;
          case 'metro': return <City c={c} wall={b?.wall} metro={gh.track} />;
          case 'knight': return <g transform="scale(1.15)"><Knight c={c} level={gh.level ?? 1} active={gh.active ?? false} /></g>;
          case 'knightUp': return k ? <g transform="scale(1.15)"><Knight c={c} level={Math.min(3, k.level + 1)} active={k.active} /></g> : null;
          default: return null;
        }
      })();
      return piece && <g transform={`translate(${px(hot.id)} ${py(hot.id)})`}>{piece}</g>;
    }
    if (hot.kind === 'edge') {
      const [mx, my] = mid(hot.id);
      switch (gh.kind) {
        case 'road': return <Road c={c} {...roadEnds(hot.id)} />;
        case 'ship': return <g transform={`translate(${mx} ${my})`}><Ship c={c} /></g>;
        case 'bridge': return <g transform={`translate(${mx} ${my}) rotate(${angle(hot.id)})`}><Bridge c={c} /></g>;
        case 'pathKnight': return <g transform={`translate(${mx} ${my})`}><PathKnight c={c} moved={false} /></g>;
        case 'camel': return <g transform={`translate(${mx} ${my - 4})`}><Camel /></g>;
        default: return null;
      }
    }
    const h = board.hexes[hot.id];
    switch (gh.kind) {
      case 'robber':
        return h.t === 'sea'
          ? <g transform={`translate(${h.x * R} ${h.y * R})`}><Pirate /></g>
          : <g transform={`translate(${h.x * R + 38} ${h.y * R + 8})`}><Robber /></g>;
      case 'merchant': return <g transform={`translate(${h.x * R - 40} ${h.y * R - 6})`}><MerchantTent c={c} /></g>;
      case 'barbarian': return <g transform={`translate(${h.x * R} ${h.y * R - 54})`}><Barbarian /></g>;
      default: return null;
    }
  };
  const danger = targets.ghost?.kind === 'danger';

  // ---------------------------------------------------------- inspector: what is under the pointer
  const [info, setInfo] = useState<{ x: number; y: number; f: Feature } | null>(null);
  const infoTimer = useRef(0);
  const adj = useMemo(
    () => board.vertices.map((v) => board.hexes.filter((h) => Math.hypot(h.x - v.x, h.y - v.y) < 1.1).map((h) => h.id)),
    [board],
  );
  /** The board feature at a screen point: a corner first, then a side, then a tile. */
  const featureAt = (cx: number, cy: number): Feature | null => {
    const [vx, vy] = toView(cx, cy);
    const bx = (vx - view.tx) / view.k / R, by = (vy - view.ty) / view.k / R;
    const near = <T,>(items: T[], d: (x: T) => number, max: number) => {
      let best: T | null = null, bd = max;
      for (const it of items) { const di = d(it); if (di < bd) { bd = di; best = it; } }
      return best;
    };
    const v = near(board.vertices, (p) => Math.hypot(p.x - bx, p.y - by), 0.3);
    if (v) return { kind: 'vertex', id: v.id };
    const e = near(board.edges, (p) => distToSeg(bx, by, board.vertices[p.a], board.vertices[p.b]), 0.17);
    if (e) return { kind: 'edge', id: e.id };
    const h = near(board.hexes, (p) => Math.hypot(p.x - bx, p.y - by), 0.9);
    return h ? { kind: 'hex', id: h.id } : null;
  };
  const sameF = (a: Feature | null | undefined, b: Feature | null | undefined) => !!a && !!b && a.kind === b.kind && a.id === b.id;
  const hideInfo = () => { window.clearTimeout(infoTimer.current); setInfo(null); };
  const peek = (cx: number, cy: number, delay: number) => {
    const f = featureAt(cx, cy);
    if (sameF(f, info?.f)) return;
    window.clearTimeout(infoTimer.current);
    if (info) setInfo(null);
    if (f) infoTimer.current = window.setTimeout(() => setInfo({ x: cx, y: cy, f }), delay);
  };

  const harborOf = (pred: (h: GameJ['board']['harbors'][number]) => boolean) => board.harbors.find(pred);
  const harborText = (type: string) => t('insp.harbor', { rate: type === 'any' ? '3:1' : `2:1 ${t(`res.${type}`)}` });
  const yieldText = (v: number) => {
    const hs = adj[v].map((h) => board.hexes[h]).filter((h) => h.n > 0 && TERRAIN_RES[h.t]);
    if (!hs.length) return null;
    const list = hs.sort((a, b) => pipsOf(b.n) - pipsOf(a.n)).map((h) => `${h.n} ${t(`res.${TERRAIN_RES[h.t]}`)}`).join(' · ');
    return t('insp.yield', { list, pips: hs.reduce((a, h) => a + pipsOf(h.n), 0) });
  };
  const describe = (f: Feature): { title: string; lines: (string | null)[] } | null => {
    if (f.kind === 'vertex') {
      const b = buildingAt(f.id), k = knightAt(f.id);
      const hb = harborOf((h) => board.edges[h.edge].a === f.id || board.edges[h.edge].b === f.id);
      if (b) {
        const title = b.metro ? t('insp.metro', { track: t(`track.${b.metro}`) }) : cap(t(`piece.${b.t}`));
        return { title, lines: [t('insp.owner', { p: names[b.o] }), b.wall ? cap(t('piece.wall')) : null, yieldText(f.id), hb ? harborText(hb.type) : null] };
      }
      if (k) return { title: t('insp.knight', { n: k.level }), lines: [t('insp.owner', { p: names[k.o] }), t(k.active ? 'insp.active' : 'insp.asleep')] };
      const y = yieldText(f.id);
      return y || hb ? { title: t('insp.spot'), lines: [y, hb ? harborText(hb.type) : null] } : null;
    }
    if (f.kind === 'edge') {
      const p = pieces.edges.find((x) => x.e === f.id), pk = pieces.pathKnights?.find((x) => x.e === f.id);
      const hb = harborOf((h) => h.edge === f.id);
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
        conquered.has(h.id) ? t('insp.conquered') : null,
        g.robber === h.id ? t('insp.robber') : null,
        g.merchant?.hex === h.id ? t('insp.merchant', { p: names[g.merchant.owner] }) : null,
        built.length ? t('insp.here', { list: built.join(', ') }) : null,
      ],
    };
  };
  const infoCard = (() => {
    if (!info || !wrapRef.current) return null;
    const d = describe(info.f);
    if (!d) return null;
    const rect = wrapRef.current.getBoundingClientRect();
    const left = info.x - rect.left, top = info.y - rect.top;
    const flipX = left > rect.width - 250, flipY = top > rect.height - 140;
    return (
      <div className="tip board-tip" role="tooltip"
        style={{ left, top, transform: `translate(${flipX ? 'calc(-100% - 14px)' : '14px'}, ${flipY ? 'calc(-100% - 14px)' : '14px'})` }}>
        <b>{d.title}</b>
        {d.lines.filter(Boolean).map((l, i) => <span key={i}>{l}</span>)}
      </div>
    );
  })();

  return (
    <div className="board-wrap" ref={wrapRef}>
      <svg
        ref={svgRef}
        className="board"
        style={{ ['--mine' as string]: mine }}
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        onWheel={onWheel}
        // A long press shows the spot's details, not the browser's own menu.
        onContextMenu={(e) => { if (coarse) e.preventDefault(); }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={(e) => { if (e.pointerType !== 'touch') hideInfo(); }}
        role="img"
        aria-label="board"
      >
        <TileDefs />
        <defs>
          <filter id="ghost-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx={0} dy={0} stdDeviation={3.5} floodColor="#fffbe8" floodOpacity={0.95} />
          </filter>
          <filter id="spot-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={14} />
          </filter>
        </defs>
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
          <Backdrop {...box} />
          {board.hexes.map((h) => (
            <use key={h.id} href={tileHref(h.t, h.id)} x={h.x * R} y={h.y * R} />
          ))}
          {board.rivers?.map((chain, i) => <River key={`r${i}`} d={riverPath(chain)} />)}
          {rollHot && (
            <g className="roll-fx" key={rollHot.key} pointerEvents="none">
              {rollHot.hexes.map((id) => {
                const h = board.hexes[id];
                const off = rollHot.blocked.includes(id);
                return (
                  <g key={id} className={off ? 'blocked' : 'live'}>
                    <polygon data-hex={id} points={hexPoints(R - 7, h.x * R, h.y * R)} />
                    {!off && <circle className="ring" cx={h.x * R} cy={h.y * R} r={34} />}
                  </g>
                );
              })}
            </g>
          )}
          {board.hexes.map((h) =>
            h.n > 0 ? (
              conquered.has(h.id) ? (
                <g key={`n${h.id}`} transform={`translate(${h.x * R} ${h.y * R})`}>
                  <Conquered />
                </g>
              ) : swap && (h.id === swap.a || h.id === swap.b) ? null : (
                <NumberToken key={`n${h.id}`} n={h.n} x={h.x * R} y={h.y * R} hot={h.n === sum} />
              )
            ) : null,
          )}
          {/* The Inventor's two tokens fly over the others to their new tiles, then ring once. */}
          {swap && (
            <g key={`sw${swap.key}`} pointerEvents="none">
              {[swap.a, swap.b].map((id) => {
                const h = board.hexes[id], o = board.hexes[id === swap.a ? swap.b : swap.a];
                return (
                  <g key={id} className="token-swap" style={swapPath((o.x - h.x) * R, (o.y - h.y) * R, id === swap.a ? 1 : -1)}>
                    <NumberToken n={h.n} x={h.x * R} y={h.y * R} hot={h.n === sum} />
                  </g>
                );
              })}
              {[swap.a, swap.b].map((id) => (
                <circle key={`r${id}`} className="swap-ring" cx={board.hexes[id].x * R} cy={board.hexes[id].y * R} r={30} />
              ))}
            </g>
          )}
          {board.hexes
            .filter((h) => h.t === 'lake')
            .map((h) => (
              <g key={`l${h.id}`} transform={`translate(${h.x * R} ${h.y * R})`}>
                <LakeTag />
              </g>
            ))}

          {board.harbors.map((hb, i) => {
            const e = board.edges[hb.edge];
            const hx = board.hexes[hb.hex];
            const mx = (px(e.a) + px(e.b)) / 2, my = (py(e.a) + py(e.b)) / 2;
            const cx = mx + (hx.x * R - mx) * 0.58, cy = my + (hx.y * R - my) * 0.58;
            return <Harbor key={`h${i}`} cx={cx} cy={cy} a={{ x: px(e.a), y: py(e.a) }} b={{ x: px(e.b), y: py(e.b) }} type={hb.type} />;
          })}

          {board.fishing.map((f, i) => {
            const e = board.edges[f.edge];
            const hx = board.hexes[f.hex];
            const mx = (px(e.a) + px(e.b)) / 2, my = (py(e.a) + py(e.b)) / 2;
            const cx = mx + (hx.x * R - mx) * 0.5, cy = my + (hx.y * R - my) * 0.5;
            return <FishingGround key={`f${i}`} cx={cx} cy={cy} n={f.n} />;
          })}

          {pieces.edges.map((p) => {
            const e = board.edges[p.e];
            const c = color(p.o);
            if (p.t === 'bridge') {
              const [mx, my] = mid(p.e);
              const ang = (Math.atan2(py(e.b) - py(e.a), px(e.b) - px(e.a)) * 180) / Math.PI;
              return (
                <g key={`e${p.e}`} className="bridge-piece" transform={`translate(${mx} ${my}) rotate(${ang})`}>
                  <Bridge c={c} />
                </g>
              );
            }
            if (p.t === 'ship') {
              return (
                <g key={`e${p.e}`} transform={`translate(${(px(e.a) + px(e.b)) / 2} ${(py(e.a) + py(e.b)) / 2})`}>
                  <Haloed><Ship c={c} /></Haloed>
                </g>
              );
            }
            return <Road key={`e${p.e}`} c={c} {...roadEnds(p.e)} />;
          })}

          {pieces.camels?.map((e) => {
            const [mx, my] = mid(e);
            return (
              <g key={`c${e}`} transform={`translate(${mx} ${my - 4})`}>
                <Camel />
              </g>
            );
          })}
          {Object.entries(pieces.barbarians ?? {}).map(([h, count]) => {
            const hx = board.hexes[Number(h)];
            return (
              <g key={`bb${h}`} transform={`translate(${hx.x * R} ${hx.y * R - 54})`}>
                {Array.from({ length: count }, (_, i) => (
                  <g key={i} transform={`translate(${(i - (count - 1) / 2) * 18} 0)`}>
                    <Barbarian />
                  </g>
                ))}
              </g>
            );
          })}
          {pieces.pathKnights?.map((k) => {
            const [mx, my] = mid(k.e);
            return (
              <g key={`pk${k.e}`} transform={`translate(${mx} ${my})`}>
                <Haloed><PathKnight c={color(k.o)} moved={k.moved} /></Haloed>
              </g>
            );
          })}
          {pieces.buildings.map((b) => (
            <g key={`b${b.v}`} transform={`translate(${px(b.v)} ${py(b.v)})`}>
              <Haloed>{b.t === 'city' ? <City c={color(b.o)} wall={b.wall} metro={b.metro} /> : <Settlement c={color(b.o)} />}</Haloed>
            </g>
          ))}
          {pieces.knights.map((k) => (
            <g key={`k${k.v}`} transform={`translate(${px(k.v)} ${py(k.v)}) scale(1.15)`}>
              <Haloed><Knight c={color(k.o)} level={k.level} active={k.active} /></Haloed>
            </g>
          ))}

          {g.merchant && (
            <g transform={`translate(${board.hexes[g.merchant.hex].x * R - 40} ${board.hexes[g.merchant.hex].y * R - 6})`}>
              <Haloed><MerchantTent c={color(g.merchant.owner)} /></Haloed>
            </g>
          )}
          {g.robber >= 0 && (
            <g transform={`translate(${board.hexes[g.robber].x * R + 38} ${board.hexes[g.robber].y * R + 8})`}>
              <Robber />
            </g>
          )}
          {g.pirate >= 0 && (
            <g transform={`translate(${board.hexes[g.pirate].x * R} ${board.hexes[g.pirate].y * R})`}>
              <Pirate />
            </g>
          )}

          {focus && focus.hexes.length + focus.edges.length + focus.vertices.length > 0 && (
            <g className="tut-rings" pointerEvents="none">
              <defs>
                <mask id="tut-spot" maskUnits="userSpaceOnUse" x={box.x - box.w} y={box.y - box.h} width={box.w * 3} height={box.h * 3}>
                  <rect x={box.x - box.w} y={box.y - box.h} width={box.w * 3} height={box.h * 3} fill="#fff" />
                  <g fill="#000" stroke="#000" strokeWidth={60} strokeLinecap="round" filter="url(#spot-soft)">
                    {focus.hexes.map((id) => board.hexes[id] && <polygon key={id} points={hexPoints(R - 20, board.hexes[id].x * R, board.hexes[id].y * R)} />)}
                    {focus.edges.map((id) => board.edges[id] && <line key={id} x1={px(board.edges[id].a)} y1={py(board.edges[id].a)} x2={px(board.edges[id].b)} y2={py(board.edges[id].b)} />)}
                    {focus.vertices.map((id) => board.vertices[id] && <circle key={id} cx={px(id)} cy={py(id)} r={22} />)}
                  </g>
                </mask>
              </defs>
              <rect className="tut-dim" x={box.x - box.w} y={box.y - box.h} width={box.w * 3} height={box.h * 3} mask="url(#tut-spot)" />
              {(['tut-under', 'tut-ring'] as const).map((cls) => (
                <g key={cls} className={cls}>
                  {focus.hexes.map((id) => {
                    const h = board.hexes[id];
                    return h ? <polygon key={`fh${id}`} points={hexPoints(R - 8, h.x * R, h.y * R)} /> : null;
                  })}
                  {focus.edges.map((id) => {
                    const e = board.edges[id];
                    return e ? <line key={`fe${id}`} x1={px(e.a)} y1={py(e.a)} x2={px(e.b)} y2={py(e.b)} className="edge" /> : null;
                  })}
                  {focus.vertices.map((id) => (board.vertices[id] ? <circle key={`fv${id}`} cx={px(id)} cy={py(id)} r={30} /> : null))}
                </g>
              ))}
            </g>
          )}

          {/* ---------- interactive layer ---------- */}
          {targets.hexes?.map((id) => {
            const h = board.hexes[id];
            return (
              <g key={`th${id}`} className={`target-hex${isSel('hex', id) ? ' selected' : ''}`} onClick={click(() => onPick('hex', id))} {...hover('hex', id)}>
                <polygon points={hexPoints(R - 9, h.x * R, h.y * R)} className="hex-fill" />
                <polygon points={hexPoints(R - 15, h.x * R, h.y * R)} className="hex-line" />
              </g>
            );
          })}
          {targets.edges?.map((id) => {
            const [cx, cy] = mid(id);
            const { x1, y1, x2, y2 } = roadEnds(id);
            return (
              <g key={`te${id}`} className={`target-edge${isSel('edge', id) ? ' selected' : ''}${danger ? ' danger' : ''}`}
                onClick={click(() => onPick('edge', id))} {...hover('edge', id)}>
                <rect x={-44} y={-hitE / 2} width={88} height={hitE} rx={hitE / 2} className="hit" transform={`translate(${cx} ${cy}) rotate(${angle(id)})`} />
                <line x1={x1} y1={y1} x2={x2} y2={y2} className="glow" />
                <line x1={x1} y1={y1} x2={x2} y2={y2} className="base" />
                <line x1={x1} y1={y1} x2={x2} y2={y2} className="path" />
              </g>
            );
          })}
          {targets.vertices?.map((id) => {
            const taken = !!(buildingAt(id) || knightAt(id));
            const cls = `target-vertex ${taken ? 'up' : 'plot'}${isSel('vertex', id) ? ' selected' : ''}${danger ? ' danger' : ''}`;
            return (
              <g key={`tv${id}`} className={cls} transform={`translate(${px(id)} ${py(id)})`} onClick={click(() => onPick('vertex', id))} {...hover('vertex', id)}>
                {/* An upgrade target covers the whole piece, not just its corner. */}
                <circle r={taken ? Math.max(hitV, 40) : hitV} cy={taken ? -12 : 0} className="hit" />
                {taken ? (
                  <>
                    <ellipse cy={17} rx={36} ry={11} className="aura" />
                    <g transform="translate(0 -60)">
                      <g className="badge">
                        <circle r={10} />
                        <path d={danger ? 'M-4 -4 L4 4 M4 -4 L-4 4' : 'M-4.5 2.5 L0 -2.5 L4.5 2.5'} />
                      </g>
                    </g>
                  </>
                ) : (
                  <>
                    <circle r={coarse ? 24 : 21} className="halo" />
                    <circle r={coarse ? 14 : 12} className="ring" />
                    <circle r={4.5} className="dot" />
                  </>
                )}
              </g>
            );
          })}
          {targets.knights?.map((id) => (
            <g key={`tk${id}`} className={`target-piece${isSel('vertex', id) ? ' selected' : ''}`}
              transform={`translate(${px(id)} ${py(id)})`} onClick={click(() => onPiece('knight', id))}>
              <circle r={hitP} />
            </g>
          ))}
          {targets.pathKnights?.map((id) => {
            const [mx, my] = mid(id);
            return (
              <g key={`tpk${id}`} className={`target-piece${isSel('edge', id) ? ' selected' : ''}`}
                transform={`translate(${mx} ${my})`} onClick={click(() => onPiece('pathKnight', id))}>
                <circle r={hitP} />
              </g>
            );
          })}
          {targets.ships?.map((id) => {
            const [mx, my] = mid(id);
            return (
              <g key={`ts${id}`} className={`target-piece${isSel('edge', id) ? ' selected' : ''}`}
                transform={`translate(${mx} ${my})`} onClick={click(() => onPiece('ship', id))}>
                <circle r={hitP} />
              </g>
            );
          })}
          {hot && (
            <g key={`${hot.kind}${hot.id}`} className="ghost" pointerEvents="none" filter="url(#ghost-glow)">
              {ghostPiece()}
            </g>
          )}
        </g>
      </svg>
      {infoCard}
      <div className="zoom">
        <button onClick={() => zoom(1.2)} aria-label={t('act.zoomIn')} data-tip={t('act.zoomIn')}>+</button>
        <button onClick={() => zoom(1 / 1.2)} aria-label={t('act.zoomOut')} data-tip={t('act.zoomOut')}>−</button>
        <button onClick={() => setView({ k: 1, tx: 0, ty: 0 })} aria-label={t('act.fit')} data-tip={t('act.fit')}>
          <svg viewBox="0 0 16 16" width={14} height={14}><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" strokeWidth={1.8} fill="none" /></svg>
        </button>
      </div>
    </div>
  );
}
