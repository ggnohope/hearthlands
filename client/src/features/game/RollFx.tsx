import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameJ, LogJ, NoteJ } from '../../shared/types';
import { t } from '../../shared/i18n';
import { play } from '../../shared/sound';
import { RES_COLORS, ResIcon } from '../../theme/art';

/**
 * After a roll: the tiles with that number flash on the board, then each card they produced flies
 * from its tile to whoever got it (your own cards land on the matching card in your hand, other
 * players' on their row). Amounts come from the server's log, so bank shortages are respected.
 * Trades fly the same way: a bank trade sends the cards given to the middle of the board and the
 * card bought back, a trade between players swaps the cards between their rows (or your hand).
 * Cards stolen, taken or given in secret fly only for the two players involved: the server tells
 * nobody else what they were (see the notes in the player's own view).
 */

/** A short line for the two players a secret card move concerns. */
export interface FxNotice { id: number; text: string; tone: 'gain' | 'loss' }

export interface RollHot { key: number; hexes: number[]; blocked: number[] }
/** mine: the card lands in your hand (it is held back from the hand until then). to: pulses on landing. */
interface Flight { id: number; batch: number; r: string; x: number; y: number; dx: number; dy: number; delay: number; to: Element | null; mine: boolean; sound: boolean }
type Counts = Record<string, number>;

const TERRAIN: Record<string, [string, string?]> = {
  hills: ['brick'], forest: ['lumber', 'paper'], pasture: ['wool', 'cloth'], fields: ['grain'], mountains: ['ore', 'coin'],
};
const HOT_MS = 1700, FLY_AT = 900, FLY_MS = 820, STAGGER = 85, MAX_FLIGHTS = 20, TRADE_STAGGER = 110;

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const shown = (el: Element | null) => {
  if (!el) return false;
  const b = el.getBoundingClientRect();
  return b.width > 0 && b.height > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth;
};
const centre = (el: Element) => {
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
};
/** Where a player's cards of one type are on screen: your own hand, else that player's row. */
const seatEl = (seat: number, you: number, r: string) => {
  const own = seat === you ? document.querySelector(`.dock [data-res="${r}"]`) : null;
  return shown(own) ? own : [...document.querySelectorAll(`[data-seat="${seat}"]`)].find(shown) ?? null;
};
/** The bank has no place of its own on screen: it is the middle of the table. */
const bankEl = () => {
  const el = document.querySelector('.board-wrap');
  return shown(el) ? el : null;
};
const add = (a: Counts, b: Counts, sign: 1 | -1) => {
  const out = { ...a };
  for (const [r, n] of Object.entries(b)) {
    const v = (out[r] ?? 0) + sign * n;
    if (v > 0) out[r] = v;
    else delete out[r];
  }
  return out;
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

/** Note ids live apart from log ids: their flight batches start here. */
const NOTE_BATCH = 1_000_000;
const NOTICE_MS = 3800;

export function useRollFx(g: GameJ, you: number, names: string[] = []) {
  const [hot, setHot] = useState<RollHot | null>(null);
  const [notice, setNotice] = useState<FxNotice | null>(null);
  const seenNote = useRef(-1);
  const [flights, setFlights] = useState<Flight[]>([]);
  /** Your cards still in the air, by type: the hand shows them only once they land. */
  const [held, setHeld] = useState<Counts>({});
  /** What each batch (a roll or a trade, keyed by its log id) still holds back, so batches never clear each other. */
  const holds = useRef(new Map<number, Counts>());
  const seen = useRef(-1);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const hold = (batch: number, c: Counts) => {
    if (!Object.keys(c).length) return;
    holds.current.set(batch, add(holds.current.get(batch) ?? {}, c, 1));
    setHeld((h) => add(h, c, 1));
  };
  /** Lets go of some of a batch's cards (all it still holds when c is left out). */
  const release = (batch: number, c?: Counts) => {
    const left = holds.current.get(batch);
    if (!left) return;
    const out: Counts = {};
    for (const [r, n] of Object.entries(c ?? left)) out[r] = Math.min(n, left[r] ?? 0);
    const rest = add(left, out, -1);
    if (Object.keys(rest).length) holds.current.set(batch, rest);
    else holds.current.delete(batch);
    setHeld((h) => add(h, out, -1));
  };
  const flight = (batch: number, i: number, r: string, from: Element, to: Element, delay: number, mine: boolean, sound: boolean, pulse = true): Flight => {
    const s = centre(from), d = centre(to);
    return { id: batch * 100 + i, batch, r, x: s.x, y: s.y, dx: d.x - s.x, dy: d.y - s.y, delay, to: pulse ? to : null, mine, sound };
  };

  const rollFx = (fresh: LogJ[]) => {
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
      for (const [r, n] of Object.entries((e.cards ?? {}) as Counts)) {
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
    const need: Counts = {};
    for (const p of mine) need[p.r] = (need[p.r] ?? 0) + 1;
    hold(roll.id, need);
    // Never leave the hand short.
    later(() => release(roll.id), HOT_MS + FLY_AT + FLY_MS + STAGGER * MAX_FLIGHTS);

    later(() => {
      const list: Flight[] = [];
      let sounds = 0;
      for (const p of plan.slice(0, MAX_FLIGHTS)) {
        const tile = document.querySelector(`.roll-fx [data-hex="${p.hex}"]`);
        const to = seatEl(p.seat, you, p.r);
        if (!tile || !to || !shown(tile)) continue;
        const sound = p.seat === you && sounds++ < 4;
        list.push(flight(roll.id, list.length, p.r, tile, to, list.length * STAGGER, p.seat === you, sound));
      }
      // Cards with nowhere visible to fly (say the hand is scrolled away) land at once.
      const flying: Counts = {};
      for (const f of list) if (f.mine) flying[f.r] = (flying[f.r] ?? 0) + 1;
      release(roll.id, add(need, flying, -1));
      if (!list.some((f) => f.mine) && mine.length) play('collect');
      setFlights((fs) => [...fs, ...list]);
    }, FLY_AT);
  };

  /** Bank trade: the cards given fly to the middle of the table, then the card bought flies back. Player trade: a swap. */
  const tradeFx = (e: LogJ) => {
    const legs: { r: string; from: number | 'bank'; to: number | 'bank'; delay: number }[] = [];
    if (e.k === 'bankTrade') {
      const n = Number(e.count) || 0;
      for (let i = 0; i < n; i++) legs.push({ r: e.give as string, from: e.player as number, to: 'bank', delay: i * TRADE_STAGGER });
      legs.push({ r: e.get as string, from: 'bank', to: e.player as number, delay: n * TRADE_STAGGER + FLY_MS * 0.6 });
    } else {
      const a = e.player as number, b = e.with as number;
      const cards = (bag: unknown) => Object.entries((bag ?? {}) as Counts).flatMap(([r, n]) => Array<string>(n).fill(r));
      cards(e.give).forEach((r, i) => legs.push({ r, from: a, to: b, delay: i * TRADE_STAGGER }));
      cards(e.get).forEach((r, i) => legs.push({ r, from: b, to: a, delay: i * TRADE_STAGGER + TRADE_STAGGER / 2 }));
    }
    const at = (side: number | 'bank', r: string) => (side === 'bank' ? bankEl() : seatEl(side, you, r));
    const list: Flight[] = [];
    let sounds = 0;
    for (const l of legs.slice(0, MAX_FLIGHTS)) {
      const from = at(l.from, l.r), to = at(l.to, l.r);
      if (!from || !to) continue;
      const mine = l.to === you;
      list.push(flight(e.id, list.length, l.r, from, to, l.delay, mine, mine && sounds++ < 1, l.to !== 'bank'));
    }
    if (!list.length) return;
    const need: Counts = {};
    for (const f of list) if (f.mine) need[f.r] = (need[f.r] ?? 0) + 1;
    hold(e.id, need);
    later(() => release(e.id), Math.max(...list.map((f) => f.delay)) + FLY_MS + 500);
    setFlights((fs) => [...fs, ...list]);
  };

  /** Cards that went between you and one other player out of everyone else's sight. */
  const movedFx = (n: Extract<NoteJ, { k: 'moved' }>) => {
    const got = n.to === you;
    const cards = Object.entries(n.cards).filter(([, c]) => c > 0);
    const what = cards.map(([r, c]) => `${c} ${t(`res.${r}`)}`).join(', ');
    setNotice({ id: n.id, text: t(`fx.${n.how}.${got ? 'got' : 'lost'}`, { p: names[got ? n.from : n.to] ?? '?', cards: what }), tone: got ? 'gain' : 'loss' });
    later(() => setNotice((x) => (x?.id === n.id ? null : x)), NOTICE_MS);
    if (n.how !== 'give') play('steal');
    if (reducedMotion()) {
      if (got) play('collect');
      return;
    }
    const batch = NOTE_BATCH + n.id;
    const list: Flight[] = [];
    let sounds = 0;
    for (const [r, c] of cards) {
      for (let i = 0; i < c && list.length < MAX_FLIGHTS; i++) {
        const from = seatEl(n.from, you, r), to = seatEl(n.to, you, r);
        if (!from || !to) continue;
        list.push(flight(batch, list.length, r, from, to, 180 + list.length * TRADE_STAGGER, got, got && sounds++ < 1));
      }
    }
    if (!list.length) return;
    const need: Counts = {};
    for (const f of list) if (f.mine) need[f.r] = (need[f.r] ?? 0) + 1;
    hold(batch, need);
    later(() => release(batch), Math.max(...list.map((f) => f.delay)) + FLY_MS + 500);
    setFlights((fs) => [...fs, ...list]);
  };

  useLayoutEffect(() => {
    const notes = g.me?.notes ?? [];
    const last = notes.length ? notes[notes.length - 1].id : 0;
    if (seenNote.current < 0 || last < seenNote.current) {
      seenNote.current = last; // notes from before this page opened are history
      return;
    }
    const fresh = notes.filter((n) => n.id > seenNote.current);
    seenNote.current = last;
    for (const n of fresh) if (n.k === 'moved') movedFx(n);
  }, [g.me?.notes]); // eslint-disable-line react-hooks/exhaustive-deps

  // A layout effect, so cards flying to your hand are held back before the new count is painted.
  useLayoutEffect(() => {
    const last = g.log.length ? g.log[g.log.length - 1].id : 0;
    if (seen.current < 0 || last < seen.current) {
      seen.current = last; // the first state (or a restarted lesson) is history, not news
      return;
    }
    const fresh = g.log.filter((e) => e.id > seen.current);
    seen.current = last;
    if (!reducedMotion()) for (const e of fresh) if (e.k === 'bankTrade' || e.k === 'traded') tradeFx(e);
    rollFx(fresh);
  }, [g.log]); // eslint-disable-line react-hooks/exhaustive-deps

  const landed = (f: Flight) => {
    setFlights((fs) => fs.filter((x) => x.id !== f.id));
    if (f.mine) release(f.batch, { [f.r]: 1 });
  };
  return { hot, flights, held, landed, notice };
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
      f.to?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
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
