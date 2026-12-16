import { useEffect, useRef, useState } from 'react';
import type { GameJ } from '../../shared/types';
import { play } from '../../shared/sound';
import { RES_COLORS, ResIcon } from '../../theme/art';

/**
 * After a roll: the tiles with that number flash on the board, then each card they produced flies
 * from its tile to whoever got it (your own cards land on the matching card in your hand, other
 * players' on their row). Amounts come from the server's log, so bank shortages are respected.
 */

export interface RollHot { key: number; hexes: number[]; blocked: number[] }
interface Flight { id: number; r: string; x: number; y: number; dx: number; dy: number; delay: number; to: Element; mine: boolean; sound: boolean }

const TERRAIN: Record<string, [string, string?]> = {
  hills: ['brick'], forest: ['lumber', 'paper'], pasture: ['wool', 'cloth'], fields: ['grain'], mountains: ['ore', 'coin'],
};
const HOT_MS = 1700, FLY_AT = 900, FLY_MS = 820, STAGGER = 85, MAX_FLIGHTS = 20;

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const shown = (el: Element | null) => {
  if (!el) return false;
  const b = el.getBoundingClientRect();
  return b.width > 0 && b.height > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth;
};
const centre = (el: Element) => {
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
};

/** The tile from which each card a player got came: one entry per card the rules give. */
function sources(g: GameJ, hexes: number[], seat: number, r: string) {
  const ck = !!g.ck;
  const owner = new Map(g.pieces.buildings.map((b) => [b.v, b]));
  const out: number[] = [];
  for (const id of hexes) {
    const h = g.board.hexes[id];
    const [res, com] = TERRAIN[h.t] ?? [];
    if (r !== res && r !== com) continue;
    for (const v of g.board.vertices) {
      if (Math.hypot(v.x - h.x, v.y - h.y) > 1.1) continue;
      const b = owner.get(v.id);
      if (!b || b.o !== seat) continue;
      const city = b.t === 'city';
      const n = r === com ? (city && ck ? 1 : 0) : city ? (ck && com ? 1 : 2) : 1;
      for (let i = 0; i < n; i++) out.push(id);
    }
  }
  return out;
}

export function useRollFx(g: GameJ, you: number) {
  const [hot, setHot] = useState<RollHot | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  /** Your cards still in the air, by type: the hand shows them only once they land. */
  const [held, setHeld] = useState<Record<string, number>>({});
  const seen = useRef(-1);
  const heldFor = useRef(0);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const last = g.log.length ? g.log[g.log.length - 1].id : 0;
    if (seen.current < 0 || last < seen.current) {
      seen.current = last; // the first state (or a restarted lesson) is history, not news
      return;
    }
    const fresh = g.log.filter((e) => e.id > seen.current);
    seen.current = last;
    const roll = [...fresh].reverse().find((e) => e.k === 'rolled' && Array.isArray(e.dice));
    if (!roll) return;
    const [a, b] = roll.dice as number[];
    if (a + b === 7) return;
    const conquered = new Set(g.pieces.conquered ?? []);
    const all = g.board.hexes.filter((h) => h.n === a + b).map((h) => h.id);
    if (!all.length) return;
    const blocked = all.filter((id) => id === g.robber || conquered.has(id));
    const live = all.filter((id) => !blocked.includes(id));
    setHot({ key: roll.id, hexes: all, blocked });
    later(() => setHot((h) => (h?.key === roll.id ? null : h)), HOT_MS);

    // What each player received from this roll, and the tile each card came from.
    const plan: { seat: number; r: string; hex: number }[] = [];
    for (const e of fresh) {
      if (e.k !== 'produced' || e.id < roll.id) continue;
      const seat = e.player as number;
      for (const [r, n] of Object.entries((e.cards ?? {}) as Record<string, number>)) {
        const from = sources(g, live, seat, r);
        for (let i = 0; i < n && from.length; i++) plan.push({ seat, r, hex: from[i % from.length] });
      }
    }
    const mine = plan.filter((p) => p.seat === you);
    if (!plan.length) return;
    if (reducedMotion()) {
      if (mine.length) play('collect');
      return;
    }
    const hold: Record<string, number> = {};
    for (const p of mine) hold[p.r] = (hold[p.r] ?? 0) + 1;
    heldFor.current = roll.id;
    setHeld(hold);
    // Never leave the hand short, but only clear what this roll held back.
    later(() => heldFor.current === roll.id && setHeld({}), HOT_MS + FLY_AT + FLY_MS + STAGGER * MAX_FLIGHTS);

    later(() => {
      const list: Flight[] = [];
      let sounds = 0;
      for (const p of plan.slice(0, MAX_FLIGHTS)) {
        const tile = document.querySelector(`.roll-fx [data-hex="${p.hex}"]`);
        const own = p.seat === you ? document.querySelector(`.dock [data-res="${p.r}"]`) : null;
        const to = shown(own) ? own! : [...document.querySelectorAll(`[data-seat="${p.seat}"]`)].find(shown);
        if (!tile || !to || !shown(tile)) continue;
        const s = centre(tile), d = centre(to);
        const id = roll.id * 100 + list.length;
        const sound = p.seat === you && sounds++ < 4;
        list.push({ id, r: p.r, x: s.x, y: s.y, dx: d.x - s.x, dy: d.y - s.y, delay: list.length * STAGGER, to, mine: p.seat === you, sound });
      }
      // Cards with nowhere visible to fly (say the hand is scrolled away) land at once.
      const flying: Record<string, number> = {};
      for (const f of list) if (f.mine) flying[f.r] = (flying[f.r] ?? 0) + 1;
      if (heldFor.current === roll.id) setHeld(flying);
      if (!list.some((f) => f.mine) && mine.length) play('collect');
      setFlights((fs) => [...fs, ...list]);
    }, FLY_AT);
  }, [g.log]); // eslint-disable-line react-hooks/exhaustive-deps

  const landed = (f: Flight) => {
    setFlights((fs) => fs.filter((x) => x.id !== f.id));
    if (f.mine) setHeld((h) => ({ ...h, [f.r]: Math.max(0, (h[f.r] ?? 0) - 1) }));
  };
  return { hot, flights, held, landed };
}

export function FlyLayer({ flights, onLand }: { flights: Flight[]; onLand: (f: Flight) => void }) {
  if (!flights.length) return null;
  return (
    <div className="fly-layer" aria-hidden="true">
      {flights.map((f) => <Fly key={f.id} f={f} onLand={onLand} />)}
    </div>
  );
}

function Fly({ f, onLand }: { f: Flight; onLand: (f: Flight) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const lift = Math.min(110, 40 + Math.hypot(f.dx, f.dy) * 0.18);
    const at = (k: number, up: number, s: number) => `translate(-50%, -50%) translate(${f.dx * k}px, ${f.dy * k - up}px) scale(${s})`;
    const anim = el.animate(
      [
        { transform: at(0, 0, 0.3), opacity: 0 },
        { transform: at(0.04, lift * 0.55, 1.15), opacity: 1, offset: 0.22 },
        { transform: at(0.5, lift, 1), opacity: 1, offset: 0.58 },
        { transform: at(1, 0, 0.6), opacity: 0.95 },
      ],
      { duration: FLY_MS, delay: f.delay, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' },
    );
    anim.onfinish = () => {
      f.to.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
      if (f.sound) play('collect');
      onLand(f);
    };
    return () => anim.cancel();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className="fly" style={{ left: f.x, top: f.y, background: RES_COLORS[f.r] }}>
      <ResIcon r={f.r} size={26} />
    </div>
  );
}
