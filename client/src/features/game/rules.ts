import { RES, type Bag, type GameJ, type LogJ, type Res, type RoomJ, type TaskJ } from '../../shared/types';
import { t } from '../../shared/i18n';

export const COSTS: Record<string, Bag> = {
  road: { brick: 1, lumber: 1 },
  bridge: { brick: 2, lumber: 1 },
  ship: { lumber: 1, wool: 1 },
  settlement: { brick: 1, lumber: 1, wool: 1, grain: 1 },
  city: { grain: 2, ore: 3 },
  dev: { wool: 1, grain: 1, ore: 1 },
  knight: { wool: 1, ore: 1 },
  promote: { wool: 1, ore: 1 },
  activate: { grain: 1 },
  wall: { brick: 2 },
};

export const TRACKS = ['trade', 'politics', 'science'] as const;
export const TRACK_COMMODITY: Res[] = ['cloth', 'coin', 'paper'];
export const RESOURCES = RES.slice(0, 5) as Res[];
export const COMMODITIES = RES.slice(5) as Res[];

export function canAfford(hand: Bag | undefined, cost: Bag) {
  return Object.entries(cost).every(([r, n]) => (hand?.[r as Res] ?? 0) >= (n ?? 0));
}

export function bagTotal(b: Bag | undefined) {
  return Object.values(b ?? {}).reduce((s, n) => s + (n ?? 0), 0);
}

export function bagText(b: Bag | undefined) {
  return RES.filter((r) => b?.[r])
    .map((r) => `${b![r]} ${t(`res.${r}`)}`)
    .join(', ');
}

export function activeTask(g: GameJ, seat: number): TaskJ | undefined {
  return g.pending.find((p) => p.active && p.player === seat);
}

export function cardName(card: string, ck: boolean) {
  return t(`${ck ? 'prog' : 'dev'}.${card}`);
}

/** Localized log line. */
export function logText(e: LogJ, room: RoomJ, ck: boolean): string {
  const name = (s: unknown) => (typeof s === 'number' ? room.seats[s]?.name ?? '?' : '');
  const v: Record<string, unknown> = { ...e };
  v.p = name(e.player);
  if ('from' in e) v.from = name(e.from);
  if ('with' in e) v.with = name(e.with);
  if ('to' in e) v.to = name(e.to);
  if (typeof e.what === 'string') v.what = t(`piece.${e.what}`);
  if (typeof e.track === 'string') v.track = t(`track.${e.track}`);
  if (typeof e.res === 'string') v.res = t(`res.${e.res}`);
  if (typeof e.op === 'string') v.op = t(`op.${e.op}`);
  if (typeof e.terrain === 'string') v.terrain = t(`terrain.${e.terrain}`);
  if (e.cards) v.cards = bagText(e.cards as Bag);
  if (e.k === 'bankTrade') {
    v.give = t(`res.${e.give}`);
    v.get = t(`res.${e.get}`);
  }
  if (e.k === 'traded') {
    v.give = bagText(e.give as Bag);
    v.get = bagText(e.get as Bag);
  }
  if (typeof e.card === 'string') {
    if (e.k === 'event') v.card = t(`event.${e.card}`);
    else if (e.k === 'progressVP' || e.k === 'playedProgress') v.card = t(`prog.${e.card}`);
    else if (e.k === 'baCard') v.card = t(`ba.${e.card}`);
    else v.card = cardName(e.card, ck);
  }
  let s = t(`log.${(e.k === 'offered' || e.k === 'offerDeclined' || e.k === 'offerExpired') && 'to' in e ? `${e.k}To` : e.k}`, v);
  if (e.k === 'rolled') {
    const d = e.dice as number[];
    s = t('log.rolled', { ...v, sum: d[0] + d[1] });
    if (e.event) s += ` (${t(`die.${e.event}`)})`;
  }
  if (e.k === 'barbarians') s += ` ${t(e.won ? 'log.barbariansWon' : 'log.barbariansLost')}`;
  return s;
}
