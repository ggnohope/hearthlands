import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Bag, GameJ, Res, RoomJ, TaskJ } from '../../shared/types';
import { t } from '../../shared/i18n';
import { act, send } from '../../shared/net';
import { play } from '../../shared/sound';
import { Die } from './Panels';
import { PLAYER_COLORS, RES_COLORS, ResIcon, TrackGlyph, TRACK_COLORS } from '../../theme/art';
import { getTheme } from '../../theme';
import { Crest } from './Hud3D';
import GameCard from './GameCard';
import { bagTotal, COMMODITIES, RESOURCES, TRACKS } from './rules';

export function Modal({ title, children, onClose, wide, className = '' }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Focus moves into the dialog (for screen readers and the keyboard) and back to where it was when it
  // closes; Escape closes a dialog that can be closed. A dialog that must be answered ignores Escape.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && close.current) {
        e.stopPropagation();
        close.current();
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      // Not back into a text field: on a phone that would pop the keyboard up again.
      if (before?.isConnected && !before.matches('input, textarea, select')) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="modal-back" onClick={onClose}>
      <div ref={box} tabIndex={-1} className={`modal${wide ? ' wide' : ''} ${className}`.trim()} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Steppers for choosing a multiset of cards. */
export function CardPicker({ types, value, onChange, max, total }: {
  types: Res[];
  value: Bag;
  onChange: (b: Bag) => void;
  max: (r: Res) => number;
  total?: number;
}) {
  const sum = bagTotal(value);
  return (
    <div className="picker">
      {types.map((r) => {
        const n = value[r] ?? 0;
        const canAdd = n < max(r) && (total === undefined || sum < total);
        return (
          <div key={r} className="pick-col" style={{ background: RES_COLORS[r] }}>
            <ResIcon r={r} size={26} />
            <small>{t(`res.${r}`)}</small>
            <div className="stepper">
              <button disabled={n === 0} onClick={() => onChange({ ...value, [r]: n - 1 })} aria-label="−">−</button>
              <b>{n}</b>
              <button disabled={!canAdd} onClick={() => onChange({ ...value, [r]: n + 1 })} aria-label="+">+</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const clean = (b: Bag) => Object.fromEntries(Object.entries(b).filter(([, n]) => n));

/**
 * Your own cards, inside a dialog. On phones a dialog covers the hand, so any dialog about cards
 * shows them here; `delta` marks what the choice in progress would add (+) or take away (−).
 */
export function HandRow({ g, delta = {} }: { g: GameJ; delta?: Bag }) {
  const hand = g.me?.hand ?? {};
  const types = g.ck ? [...RESOURCES, ...COMMODITIES] : RESOURCES;
  return (
    <div className="hand-row" role="group" aria-label={t('ui.hand')}>
      <small className="hand-row-label">{t('ui.hand')}</small>
      <div className="hand-row-cards">
        {types.map((r) => {
          const n = hand[r] ?? 0, d = delta[r] ?? 0;
          return (
            <span key={r} className={`hand-row-item${n || d ? '' : ' empty'}${d ? ' changed' : ''}`} style={{ background: RES_COLORS[r] }}
              data-tip={t(`res.${r}`)} aria-label={`${t(`res.${r}`)}: ${n}${d ? ` → ${n + d}` : ''}`}>
              <ResIcon r={r} size={18} />
              <b>{n}</b>
              {d !== 0 && <em className={d > 0 ? 'up' : 'down'}>{d > 0 ? `+${d}` : `−${-d}`}</em>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const neg = (b: Bag): Bag => Object.fromEntries(Object.entries(b).map(([r, n]) => [r, -(n ?? 0)]));
const sumBags = (a: Bag, b: Bag): Bag => {
  const out: Bag = { ...a };
  for (const [r, n] of Object.entries(b)) out[r as Res] = (out[r as Res] ?? 0) + (n ?? 0);
  return out;
};

export function DiscardDialog({ g, count }: { g: GameJ; count: number }) {
  const hand = g.me!.hand;
  const [sel, setSel] = useState<Bag>({});
  const types = (g.ck ? [...RESOURCES, ...COMMODITIES] : RESOURCES).filter((r) => hand[r]);
  return (
    <Modal title={t('dlg.discard', { n: count })}>
      <p>{t('dlg.discardHint', { n: count })}</p>
      <HandRow g={g} delta={neg(sel)} />
      <CardPicker types={types} value={sel} onChange={setSel} max={(r) => hand[r] ?? 0} total={count} />
      <div className="modal-actions">
        <button className="primary" disabled={bagTotal(sel) !== count} onClick={() => act({ type: 'discard', cards: clean(sel) })}>
          {t('act.confirm')} ({bagTotal(sel)}/{count})
        </button>
      </div>
    </Modal>
  );
}

export function PickDialog({ g, count, reason }: { g: GameJ; count: number; reason?: string }) {
  const [sel, setSel] = useState<Bag>({});
  const bankRes = RESOURCES.reduce((s, r) => s + (g.bank[r] ?? 0), 0);
  const want = Math.min(count, bankRes);
  return (
    <Modal title={t('dlg.pick', { n: want })}>
      {reason && <p>{t(`dlg.pick.${reason}`)}</p>}
      <HandRow g={g} delta={sel} />
      <CardPicker types={RESOURCES} value={sel} onChange={setSel} max={(r) => g.bank[r] ?? 0} total={want} />
      <div className="modal-actions">
        <button className="primary" disabled={bagTotal(sel) !== want} onClick={() => act({ type: 'pick', cards: clean(sel) })}>
          {t('act.confirm')}
        </button>
      </div>
    </Modal>
  );
}

export interface ChoiceOption { id: number | string; label: string; icon?: ReactNode; color?: string; disabled?: boolean; hint?: string }

export function Chooser({ title, hint, options, onPick, onClose, top }: {
  title: string;
  hint?: string;
  options: ChoiceOption[];
  onPick: (id: number | string) => void;
  onClose?: () => void;
  /** Shown above the choices, e.g. your own cards (HandRow) when choosing a resource. */
  top?: ReactNode;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      {hint && <p>{hint}</p>}
      {top}
      <div className="choices">
        {options.map((o) => (
          <button key={o.id} className="choice" disabled={o.disabled} onClick={() => onPick(o.id)} style={o.color ? { ['--cc' as string]: o.color } : undefined}>
            {o.icon}
            <span>{o.label}</span>
            {o.hint && <small>{o.hint}</small>}
          </button>
        ))}
      </div>
      {onClose && (
        <div className="modal-actions">
          <button onClick={onClose}>{t('act.cancel')}</button>
        </div>
      )}
    </Modal>
  );
}

export const resOptions = (types: Res[]): ChoiceOption[] =>
  types.map((r) => ({ id: r, label: t(`res.${r}`), icon: <ResIcon r={r} size={30} />, color: RES_COLORS[r] }));

export const playerOptions = (room: RoomJ, seats: number[]): ChoiceOption[] =>
  seats.map((s) => {
    const { name, color } = room.seats[s];
    // The 3D look's player colours are deep: the mark carries them, the name stays on paper.
    return getTheme().dim === '3d' ? { id: s, label: name, icon: <Crest color={color} size={44} /> } : { id: s, label: name, color: PLAYER_COLORS[color], icon: <span className="chip big" /> };
  });

/** The 3D look keeps dark words on light cards. */
const trackTint = (i: number) => (getTheme().dim === '3d' ? `color-mix(in srgb, ${TRACK_COLORS[i]} 52%, #fff6e2)` : TRACK_COLORS[i]);

export function ProgressPickDialog({ g }: { g: GameJ }) {
  return (
    <Chooser
      title={t('dlg.progressPick')}
      options={TRACKS.map((tr, i) => ({
        id: i, label: t(`track.${tr}`), color: trackTint(i), disabled: !g.ck?.decks[i],
        icon: <TrackGlyph track={tr} size={34} fill="var(--paper-hi)" />, hint: t('ui.deckLeft', { n: g.ck?.decks[i] ?? 0 }),
      }))}
      onPick={(id) => act({ type: 'progressPick', track: id })}
    />
  );
}

/** A grid of progress cards to pick one from (discarding over the limit). */
function CardChooser({ title, hint, cards, onPick }: { title: string; hint?: string; cards: string[]; onPick: (card: string) => void }) {
  return (
    <Modal title={title} wide>
      {hint && <p>{hint}</p>}
      <div className="gcard-grid">
        {cards.map((c, i) => <GameCard key={`${i}:${c}`} id={c} kind="progress" full onClick={() => onPick(c)} />)}
      </div>
    </Modal>
  );
}

export function ProgressDiscardDialog({ g }: { g: GameJ }) {
  return (
    <CardChooser title={t('dlg.progressDiscard')} cards={g.me!.progress}
      onPick={(card) => act({ type: 'progressDiscard', card })} />
  );
}

export function GiveDialog({ g, room, task }: { g: GameJ; room: RoomJ; task: TaskJ }) {
  const hand = g.me!.hand;
  const [sel, setSel] = useState<Bag>({});
  const count = task.count ?? 0;
  const pool = task.commodities ? COMMODITIES : g.ck ? [...RESOURCES, ...COMMODITIES] : RESOURCES;
  const to = room.seats[task.to ?? 0]?.name;
  return (
    <Modal title={task.commodities ? t('dlg.giveCom', { p: to }) : t('dlg.giveTo', { n: count, p: to })}>
      <HandRow g={g} delta={neg(sel)} />
      <CardPicker types={pool.filter((r) => hand[r])} value={sel} onChange={setSel} max={(r) => hand[r] ?? 0} total={count} />
      <div className="modal-actions">
        <button className="primary" disabled={bagTotal(sel) !== count} onClick={() => act({ type: 'give', cards: clean(sel) })}>
          {t('act.confirm')}
        </button>
      </div>
    </Modal>
  );
}

export function TakeDialog({ g, room, task }: { g: GameJ; room: RoomJ; task: TaskJ }) {
  const hand = task.hand ?? {};
  const [sel, setSel] = useState<Bag>({});
  const count = Math.min(task.count ?? 0, bagTotal(hand));
  const from = room.seats[task.from ?? 0]?.name;
  const types = (g.ck ? [...RESOURCES, ...COMMODITIES] : RESOURCES).filter((r) => hand[r]);
  return (
    <Modal title={t('dlg.take', { n: count, p: from })}>
      <p>{t('dlg.takeHint', { p: from })}</p>
      <HandRow g={g} delta={sel} />
      <CardPicker types={types} value={sel} onChange={setSel} max={(r) => hand[r] ?? 0} total={count} />
      <div className="modal-actions">
        <button className="primary" disabled={bagTotal(sel) !== count} onClick={() => act({ type: 'take', cards: clean(sel) })}>
          {t('act.confirm')}
        </button>
      </div>
    </Modal>
  );
}

export function TakeProgressDialog({ room, task }: { room: RoomJ; task: TaskJ }) {
  const from = room.seats[task.from ?? 0]?.name;
  return (
    <CardChooser title={t('dlg.takeProgress', { p: from })} hint={t('dlg.takeHint', { p: from })} cards={task.cards ?? []}
      onPick={(card) => act({ type: 'takeProgress', card })} />
  );
}

export function CaravanBidDialog({ g, room }: { g: GameJ; room: RoomJ }) {
  const hand = g.me!.hand;
  const [sel, setSel] = useState<Bag>({});
  const bids = g.turn.bids ?? {};
  const n = bagTotal(sel);
  return (
    <Modal title={t('dlg.caravanBid')}>
      <p>{t('dlg.caravanBidHint')}</p>
      {Object.keys(bids).length > 0 && (
        <p className="hint">
          {t('dlg.bidsSoFar')}: {Object.entries(bids).map(([seat, v]) => `${room.seats[Number(seat)].name} ${v}`).join(', ')}
        </p>
      )}
      <HandRow g={g} delta={neg(sel)} />
      <CardPicker types={['wool', 'grain']} value={sel} onChange={setSel} max={(r) => hand[r] ?? 0} />
      <div className="modal-actions">
        <button className="primary" onClick={() => act({ type: 'caravanBid', cards: clean(sel) })}>
          {n ? t('dlg.bid', { n }) : t('dlg.noBid')}
        </button>
      </div>
    </Modal>
  );
}

export function TwoResDialog({ g, onDone, onClose }: { g: GameJ; onDone: (res: number[]) => void; onClose: () => void }) {
  const [sel, setSel] = useState<Bag>({});
  return (
    <Modal title={t('dlg.chooseTwo')} onClose={onClose}>
      <HandRow g={g} delta={sel} />
      <CardPicker types={RESOURCES} value={sel} onChange={setSel} max={() => 2} total={2} />
      <div className="modal-actions">
        <button onClick={onClose}>{t('act.cancel')}</button>
        <button
          className="primary"
          disabled={bagTotal(sel) !== 2}
          onClick={() => onDone(RESOURCES.flatMap((r, i) => Array.from({ length: sel[r] ?? 0 }, () => i)))}
        >
          {t('act.confirm')}
        </button>
      </div>
    </Modal>
  );
}

export function AlchemistDialog({ onDone, onClose }: { onDone: (red: number, yellow: number) => void; onClose: () => void }) {
  const [red, setRed] = useState(3);
  const [yellow, setYellow] = useState(4);
  const row = (v: number, set: (n: number) => void, fill: string, pip?: string) => (
    <div className="die-row">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <button key={n} className={`die-btn${n === v ? ' on' : ''}`} onClick={() => set(n)} aria-pressed={n === v}>
          <Die n={n} fill={fill} pip={pip} />
        </button>
      ))}
    </div>
  );
  return (
    <Modal title={t('dlg.alchemist')} onClose={onClose}>
      <h4>{t('dlg.red')}</h4>
      {row(red, setRed, '#d9654b', '#fbf3e4')}
      <h4>{t('dlg.yellow')}</h4>
      {row(yellow, setYellow, '#f3d98a')}
      <div className="modal-actions">
        <button onClick={onClose}>{t('act.cancel')}</button>
        <button className="primary" onClick={() => onDone(red, yellow)}>{t('act.confirm')} ({red + yellow})</button>
      </div>
    </Modal>
  );
}

export interface TradeInit { give?: Bag; get?: Bag; to?: number; replyTo?: number }

export function TradeDialog({ g, room, you, init, onClose }: { g: GameJ; room: RoomJ; you: number; init?: TradeInit; onClose: () => void }) {
  const me = g.me!;
  const types = g.ck ? [...RESOURCES, ...COMMODITIES] : RESOURCES;
  const myTurn = g.turn.current === you;
  const [tab, setTab] = useState<'bank' | 'players'>(myTurn && !init ? 'bank' : 'players');
  const [give, setGive] = useState<Res | null>(null);
  const [offerGive, setOfferGive] = useState<Bag>(init?.give ?? {});
  const [offerGet, setOfferGet] = useState<Bag>(init?.get ?? {});
  const [to, setTo] = useState<number>(init?.to ?? -1);
  const rate = (r: Res) => me.rates[types.indexOf(r)];
  const others = g.players.filter((p) => p.seat !== you).map((p) => p.seat);
  // A counter answers one open offer: once it closes or times out, there is nothing left to counter.
  const answered = init?.replyTo ? g.offers.find((o) => o.id === init.replyTo) : undefined;
  const gone = !!init?.replyTo && (!answered || !!answered.expired);
  const answeredLeft = answered ? room.offerTimers?.[String(answered.id)] : undefined;
  return (
    <Modal title={init?.replyTo ? t('act.counter') : t('act.trade')} onClose={onClose} wide className="trade">
      {myTurn && (
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'bank'} onClick={() => setTab('bank')}>{t('dlg.bank')}</button>
          <button role="tab" aria-selected={tab === 'players'} onClick={() => setTab('players')}>{t('dlg.players')}</button>
        </div>
      )}
      <HandRow g={g} delta={tab === 'bank' ? (give ? { [give]: -rate(give) } : {}) : sumBags(neg(offerGive), offerGet)} />
      {tab === 'bank' ? (
        <div className="bank-trade">
          <h4>{t('dlg.give')}</h4>
          <div className="choices row">
            {types.map((r) => (
              <button key={r} className={`choice small${give === r ? ' on' : ''}`} style={{ ['--cc' as string]: RES_COLORS[r] }}
                disabled={(me.hand[r] ?? 0) < rate(r)} onClick={() => setGive(r)} aria-pressed={give === r}>
                <ResIcon r={r} size={24} />
                <span>{t(`res.${r}`)}</span>
                <small>{t('dlg.rate', { n: rate(r) })}</small>
              </button>
            ))}
          </div>
          <h4>{t('dlg.get')}</h4>
          <div className="choices row">
            {types.map((r) => (
              <button key={r} className="choice small" style={{ ['--cc' as string]: RES_COLORS[r] }}
                disabled={!give || give === r || !(g.bank[r] ?? 0)}
                onClick={() => {
                  act({ type: 'bankTrade', give: types.indexOf(give!), get: types.indexOf(r) });
                  setGive(null);
                }}>
                <ResIcon r={r} size={24} />
                <span>{t(`res.${r}`)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="player-trade">
          {myTurn ? (
            <div className="send-to">
              <h4>{t('dlg.sendTo')}</h4>
              <div className="seg">
                <button aria-pressed={to === -1} onClick={() => setTo(-1)}>{t('dlg.everyone')}</button>
                {others.map((s) => (
                  <button key={s} aria-pressed={to === s} onClick={() => setTo(s)}>{room.seats[s].name}</button>
                ))}
              </div>
            </div>
          ) : (
            <p className="hint">{t('dlg.youCanOnly', { p: room.seats[g.turn.current].name })}</p>
          )}
          {gone && <p className="hint warn" role="alert">{t('dlg.offerGone')}</p>}
          {!gone && answeredLeft !== undefined && (room.settings.offerTimeout ?? 0) > 0 && (
            <OfferTimer left={answeredLeft} total={room.settings.offerTimeout!} live={false} />
          )}
          <h4>{t('dlg.give')}</h4>
          <CardPicker types={types} value={offerGive} onChange={setOfferGive} max={(r) => me.hand[r] ?? 0} />
          <h4>{t('dlg.get')}</h4>
          <CardPicker types={types} value={offerGet} onChange={setOfferGet} max={() => 9} />
          <div className="modal-actions">
            <button className="primary" disabled={!bagTotal(offerGive) || !bagTotal(offerGet) || gone}
              onClick={() => {
                act({ type: 'offer', give: clean(offerGive), get: clean(offerGet), to: myTurn && to >= 0 ? to : undefined, replyTo: init?.replyTo });
                onClose();
              }}>
              {t('act.sendOffer')}
            </button>
          </div>
        </div>
      )}
      <div className="modal-actions">
        <button onClick={onClose}>{t('act.close')}</button>
      </div>
    </Modal>
  );
}

function BagView({ b }: { b: Bag }) {
  return (
    <span className="bag">
      {Object.entries(b).map(([r, n]) => (
        <span key={r} className="bag-item" style={{ background: RES_COLORS[r] }}>
          <ResIcon r={r} size={18} /> {n}
        </span>
      ))}
    </span>
  );
}

/** Every open offer; you can accept, decline, counter or close the ones that concern you. */
export function OffersPanel({ g, room, you, onCounter }: { g: GameJ; room: RoomJ; you: number; onCounter: (init: TradeInit) => void }) {
  const name = (s: number) => room.seats[s]?.name ?? '?';
  return (
    <div className="offers" aria-label={t('ui.offers')} data-tut="offers">
      {g.offers.map((o) => {
        const mine = o.from === you;
        const canRespond = !mine && (o.to === -1 || o.to === you);
        const myResp = o.responses[String(you)];
        const affordable = Object.entries(o.get).every(([r, n]) => (g.me?.hand[r as Res] ?? 0) >= (n ?? 0));
        const left = room.offerTimers?.[String(o.id)];
        const total = room.settings.offerTimeout ?? 0;
        return (
          <div key={o.id} className={`panel offer${canRespond || mine ? '' : ' muted'}`} style={{ ['--pc' as string]: PLAYER_COLORS[room.seats[o.from].color] }}>
            <p className="offer-title">
              {t('dlg.offerTo', { p: mine ? t('dlg.youSubject') : name(o.from), to: o.to === -1 ? t('dlg.everyone') : o.to === you ? t('lobby.you') : name(o.to) })}
              {o.replyTo >= 0 && <span className="tag">{t('dlg.counterTag')}</span>}
              {!o.ok && <span className="tag warn">{t('dlg.stale')}</span>}
              {o.expired && <span className="tag">{t('dlg.expired')}</span>}
            </p>
            <div className="offer-body">
              <div><small>{mine ? t('dlg.give') : t('dlg.theyGive', { p: name(o.from) })}</small><BagView b={o.give} /></div>
              <span className="swap" aria-hidden="true">⇄</span>
              <div><small>{mine ? t('dlg.get') : canRespond ? t('dlg.give') : t('dlg.theyGive', { p: o.to === -1 ? t('dlg.everyone') : name(o.to) })}</small><BagView b={o.get} /></div>
            </div>
            {mine && (
              <div className="offer-resp">
                {Object.entries(o.responses).map(([seat, yes]) =>
                  yes ? (
                    <button key={seat} className="primary" onClick={() => act({ type: 'confirm', id: o.id, with: Number(seat) })}>
                      {t('act.tradeWith', { p: name(Number(seat)) })}
                    </button>
                  ) : (
                    <span key={seat} className="resp-note">{name(Number(seat))}: {t('dlg.declined')}</span>
                  ),
                )}
                <button onClick={() => act({ type: 'cancelOffer', id: o.id })}>{t('act.cancel')}</button>
              </div>
            )}
            {canRespond && (
              <div className="offer-resp">
                <button className="primary" disabled={!affordable || !o.ok || myResp === true || o.expired} onClick={() => act({ type: 'respond', id: o.id, accept: true })}>
                  {myResp === true ? t('dlg.accepted') : t('act.accept')}
                </button>
                <button disabled={myResp === false || o.expired} onClick={() => act({ type: 'respond', id: o.id, accept: false })}>{t('act.decline')}</button>
                <button disabled={o.expired} onClick={() => onCounter({ give: o.get, get: o.give, to: o.from, replyTo: o.id })}>{t('act.counter')}</button>
              </div>
            )}
            {left !== undefined && total > 0 && <OfferTimer left={left} total={total} live={canRespond && myResp === undefined} />}
          </div>
        );
      })}
    </div>
  );
}

/**
 * An offer's clock: a bar that drains, with the seconds beside it; orange under 10 seconds, red under 5.
 * In the last 5 seconds its card pulses and, for a player who can still answer, a soft tick plays each
 * second. The time comes from the server with every update; between updates it counts down here.
 */
function OfferTimer({ left, total, live }: { left: number; total: number; live: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const deadline = useMemo(() => Date.now() + left, [left]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);
  const ms = Math.max(0, deadline - now);
  const secs = Math.ceil(ms / 1000);
  const urgent = secs > 0 && secs <= 5;
  const lastSecs = useRef(secs);
  useEffect(() => {
    if (secs === lastSecs.current) return;
    lastSecs.current = secs;
    if (live && urgent) play('tick');
  }, [secs, live, urgent]);
  useEffect(() => {
    const card = ref.current?.closest('.offer');
    card?.classList.toggle('urgent', urgent);
    return () => card?.classList.remove('urgent');
  }, [urgent]);
  return (
    <div ref={ref} className={`offer-timer${urgent ? ' urgent' : secs <= 10 ? ' warn' : ''}`} role="timer" aria-label={t('dlg.timeLeft', { n: secs })}>
      <span className="offer-timer-bar"><i style={{ width: `${Math.min(100, (ms / (total * 1000)) * 100)}%` }} /></span>
      <b>{secs}s</b>
    </div>
  );
}

export function FishDialog({ g, room, onClose, onRoad }: { g: GameJ; room: RoomJ; onClose: () => void; onRoad: () => void }) {
  const me = g.me!;
  const total = me.fish.reduce((a, b) => a + b, 0);
  const [cost, setCost] = useState<number | null>(null);
  const others = g.players.filter((p) => p.seat !== me.seat).map((p) => p.seat);
  if (cost === 3)
    return <Chooser title={t('fish.3')} options={playerOptions(room, others)} onPick={(id) => { act({ type: 'fish', cost: 3, player: id }); onClose(); }} onClose={onClose} />;
  if (cost === 4)
    return <Chooser title={t('fish.4')} top={<HandRow g={g} />} options={resOptions(RESOURCES)} onPick={(id) => { act({ type: 'fish', cost: 4, res: RESOURCES.indexOf(id as Res) }); onClose(); }} onClose={onClose} />;
  if (cost === 7 && g.ck)
    return (
      <Chooser title={t('fish.7')} options={TRACKS.map((tr, i) => ({ id: i, label: t(`track.${tr}`), color: trackTint(i) }))}
        onPick={(id) => { act({ type: 'fish', cost: 7, track: id }); onClose(); }} onClose={onClose} />
    );
  return (
    <Chooser
      title={t('dlg.fish')}
      hint={t('dlg.fishHave', { n: total, k: me.fish.length })}
      options={[2, 3, 4, 5, 7].map((c) => ({ id: c, label: t(`fish.${c}`), hint: `${c}`, disabled: total < c || (c === 2 && g.robber < 0) }))}
      onPick={(id) => {
        const c = Number(id);
        if (c === 3 || c === 4 || (c === 7 && g.ck)) setCost(c);
        else {
          act({ type: 'fish', cost: c });
          if (c === 5) onRoad();
          onClose();
        }
      }}
      onClose={onClose}
    />
  );
}

export function GameOver({ g, room, you }: { g: GameJ; room: RoomJ; you: number }) {
  const w = room.seats[g.winner];
  const order = [...g.players].sort((a, b) => (b.totalVP ?? b.vp) - (a.totalVP ?? a.vp));
  return (
    <Modal title={t('st.over', { p: w.name })}>
      <ol className="final">
        {order.map((p) => (
          <li key={p.seat} style={{ ['--pc' as string]: PLAYER_COLORS[room.seats[p.seat].color] }}>
            <span className="chip" /> {room.seats[p.seat].name} <b>{p.totalVP ?? p.vp}</b>
          </li>
        ))}
      </ol>
      {room.host === you && (
        <div className="modal-actions">
          <button className="primary" onClick={() => send({ t: 'restart' })}>{t('act.backToLobby')}</button>
        </div>
      )}
    </Modal>
  );
}
