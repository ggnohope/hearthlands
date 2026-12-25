import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { GameJ, Res } from '../../shared/types';
import { t } from '../../shared/i18n';
import { act } from '../../shared/net';
import { Bridge, City, Knight, PLAYER_COLORS, RES_COLORS, ResIcon, Road, Settlement, Ship } from '../../theme/art';
import { canAfford, COSTS, COMMODITIES, RESOURCES, TRACK_COMMODITY, TRACKS } from './rules';
import GameCard from './GameCard';
import { Modal } from './Dialogs';
import { DEV_PIC, HandCard, piecePic, Tray3D } from './Hud3D';

export type BuildWhat = 'road' | 'ship' | 'bridge' | 'settlement' | 'city' | 'wall' | 'knight';

export type Mode =
  | { k: 'idle' }
  | { k: 'build'; what: BuildWhat }
  | { k: 'knight'; v: number; moving?: boolean }
  | { k: 'ship'; e: number }
  | { k: 'pathKnight'; e: number }
  | { k: 'card'; card: string; step: number; data: Record<string, unknown> };

interface Props {
  g: GameJ;
  you: number;
  color: string;
  mode: Mode;
  setMode: (m: Mode) => void;
  onCard: (card: string, src: 'dev' | 'progress') => void;
  openTrade: () => void;
  openFish: () => void;
  openBoot: () => void;
  openGoldBuy: () => void;
  setupShip: boolean;
  setSetupShip: (v: boolean) => void;
  /** Cards from the last roll still flying in (see RollFx); shown once they land. */
  held?: Record<string, number>;
  /** Development and progress cards still being shown (see CardFx), by `kind:id`; they join the hand when they land. */
  heldCards?: Record<string, number>;
  /** Phones: the hand is folded to one row (resource counts and the main button). */
  mini?: boolean;
  /** Phones: fold or unfold the hand; absent where folding is not offered. */
  onFold?: (mini: boolean) => void;
  /** The 3D table: painted pieces and tall cards; `tray` when the dice lie here too. */
  d3?: boolean;
  tray?: boolean;
  /** 3D on a phone: the development or progress cards share one tile that opens them. */
  pocket?: boolean;
}

export default function Dock({ g, you, color, mode, setMode, onCard, openTrade, openFish, openBoot, openGoldBuy, setupShip, setSetupShip, held = {}, heldCards = {}, mini, onFold, d3, tray, pocket }: Props) {
  const me = g.me!;
  const L = g.legal ?? {};
  const turn = g.turn;
  const [cardsOpen, setCardsOpen] = useState(false);
  const ck = !!g.ck;
  const noTasks = g.pending.length === 0;
  const myTurn = turn.current === you;
  const mainTurn = turn.phase === 'main' && myTurn && noTasks;
  const sbTurn = turn.phase === 'specialBuild' && turn.sbCurrent === you && noTasks;
  const canBuild = mainTurn || sbTurn;
  const pc = PLAYER_COLORS[color];
  const free = mainTurn && turn.freeRoads > 0;
  const types = ck ? [...RESOURCES, ...COMMODITIES] : RESOURCES;
  const setupToggle = turn.phase === 'setup' && myTurn && turn.setupStep === 'road' && (L.ships?.length ?? 0) > 0;
  const showActions = setupToggle || (turn.phase === 'roll' && myTurn && noTasks) || canBuild || mode.k !== 'idle';

  const minus = (groups: [string, number][], kind: string) =>
    groups.map(([c, n]): [string, number] => [c, n - (heldCards[`${kind}:${c}`] ?? 0)]).filter(([, n]) => n > 0);
  const devGroups = groupCards(me.dev);
  const newGroups = minus(groupCards(me.devNew), 'dev');
  const progressGroups = minus(groupCards(me.progress), 'progress');
  const incoming = Object.values(heldCards).reduce((a, b) => a + b, 0);
  const devPlayable = (c: string) =>
    c !== 'vp' && myTurn && noTasks && !turn.devPlayed && (turn.phase === 'main' || (turn.phase === 'roll' && c === 'knight'));
  const progressPlayable = (c: string) =>
    myTurn && noTasks && (c === 'alchemist' ? turn.phase === 'roll' : turn.phase === 'main') && !L.progressBlocked?.[c];
  /** Why a progress card would do nothing, shown only when it could otherwise be played now. */
  const progressWhy = (c: string) => {
    const why = L.progressBlocked?.[c];
    return why && myTurn && noTasks && turn.phase === 'main' ? t(`err.${why}`) : undefined;
  };

  const bagText = (bag: Partial<Record<string, number>>) =>
    Object.entries(bag).filter(([, n]) => n).map(([r, n]) => `${n} ${t(`res.${r}`)}`).join(', ');
  const builds = ['road', ...(L.ships ? ['ship'] : []), 'settlement', 'city', ...(ck ? ['knight', 'wall'] : ['dev'])];
  const resTip = (r: string, n: number) => {
    const track = TRACK_COMMODITY.indexOf(r as Res);
    const use = track >= 0
      ? t('tip.commodity', { track: t(`track.${TRACKS[track]}`) })
      : t('tip.usedFor', { list: builds.filter((b) => COSTS[b][r as Res]).map((b) => t(`build.${b}`)).join(', ') });
    return `${t(`res.${r}`)}: ${n}\n${use}`;
  };
  const buildTip = (what: BuildWhat | 'dev', isFree: boolean, spots: number[] | undefined) => {
    const cost = COSTS[what];
    const missing = Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.max(0, (n ?? 0) - (me.hand[r as Res] ?? 0))]));
    return [
      t(`build.${what}`),
      isFree ? t('tip.free') : t('tip.cost', { list: bagText(cost) }),
      !isFree && bagText(missing) ? t('tip.missing', { list: bagText(missing) }) : '',
      what !== 'dev' && canBuild && !(spots?.length) ? t('tip.noSpot') : '',
      what === 'knight' ? t('knight.costs', { promote: bagText(COSTS.promote), activate: bagText(COSTS.activate) }) : '',
    ].filter(Boolean).join('\n');
  };

  /** 3D: a tile that cannot be used says what is in the way, in place of its price. */
  const lack = (what: BuildWhat | 'dev', spots: number[] | undefined) => {
    const short = Object.entries(COSTS[what]).filter(([r, n]) => (me.hand[r as Res] ?? 0) < (n ?? 0));
    if (short.length === 1) {
      const [r, n] = short[0];
      return <><span className="lack-word">{t('b3.miss')}</span> {(n ?? 0) - (me.hand[r as Res] ?? 0)} <ResIcon r={r} size={20} /></>;
    }
    return !short.length && what !== 'dev' && !spots?.length ? t('b3.noSpot') : null;
  };

  const buildBtn = (what: BuildWhat | 'dev', spots: number[] | undefined, icon: JSX.Element) => {
    const cost = COSTS[what];
    const isFree = free && (what === 'road' || what === 'ship');
    const ok = canBuild && (isFree || canAfford(me.hand, cost)) && (what === 'dev' || (spots?.length ?? 0) > 0);
    const active = mode.k === 'build' && mode.what === what;
    const why = d3 && !ok && !isFree ? lack(what, spots) : null;
    return (
      <button
        key={what}
        className={`build${active ? ' active' : ''}`}
        data-tut={`build-${what}`}
        disabled={!ok}
        aria-pressed={active}
        data-tip={buildTip(what, isFree, spots)}
        onClick={() => {
          if (what === 'dev') act({ type: 'buyDev' });
          else setMode(active ? { k: 'idle' } : { k: 'build', what });
        }}
      >
        {/* The inner box lets phones rearrange icon, name and cost by the tile's own width. */}
        <span className="build-in">
          {d3 ? <img className="build-pic" src={what === 'dev' ? DEV_PIC : piecePic(what, color)} alt="" /> : <svg viewBox="-30 -30 60 60" width={34} height={34} aria-hidden="true">{icon}</svg>}
          <span className="build-label">{t(d3 && what === 'dev' ? 'b3.dev' : `build.${what}`)}</span>
          {/* One icon per card; phones show one icon per resource with its count instead (.cost-n). */}
          {why ? <span className="lack">{why}</span> : <span className="cost">
            {isFree ? <em>0</em> : Object.entries(cost).map(([r, n]) => (
              <span key={r} className="cost-item">
                {Array.from({ length: n ?? 0 }, (_, i) => <ResIcon key={i} r={r} size={13} />)}
                {(n ?? 0) > 1 && <b className="cost-n">{n}</b>}
              </span>
            ))}
          </span>}
        </span>
      </button>
    );
  };

  const foldBtn = onFold && (
    <button className="fold-btn mini" aria-expanded={!mini} aria-label={t(mini ? 'lay.unfold' : 'lay.fold')} data-tip={t(mini ? 'lay.unfold' : 'lay.fold')}
      onClick={() => onFold(!mini)}>
      <svg viewBox="0 0 16 10" width={14} height={9} aria-hidden="true">
        <path d={mini ? 'M2 8 L8 2 L14 8' : 'M2 2 L8 8 L14 2'} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );

  if (mini) {
    return (
      <div className="dock mini">
        <section className="panel hand-mini" aria-label={t('ui.hand')} data-tut="hand">
          {foldBtn}
          <div className="mini-res">
            {types.map((r) => {
              const n = Math.max(0, (me.hand[r as Res] ?? 0) - (held[r] ?? 0));
              return (
                <span key={r} data-res={r} className={n ? '' : 'empty'} data-tip={resTip(r, n)}>
                  <ResIcon r={r} size={16} /><b>{n}</b>
                </span>
              );
            })}
          </div>
          <div className="mini-act">
            {turn.phase === 'roll' && myTurn && noTasks && <button className="primary" data-tut="roll" onClick={() => act({ type: 'roll' })}>{t('act.roll')}</button>}
            {mainTurn && <button className="primary" data-tut="end" onClick={() => act({ type: 'endTurn' })}>{t('act.end')}</button>}
            {sbTurn && <button className="primary" data-tut="pass" onClick={() => act({ type: 'sbPass' })}>{t('act.pass')}</button>}
          </div>
        </section>
      </div>
    );
  }

  /** Every card with its text, as buttons (the 2D hand, and the list behind the phone's tile). */
  const pick = (c: string, src: 'dev' | 'progress') => {
    setCardsOpen(false);
    onCard(c, src);
  };
  const wideCards = (full?: boolean) => (
    <>
      {devGroups.map(([c, n]) => (
        <GameCard key={c} id={c} kind="dev" count={n} full={full} tut={`card-${c}`} disabled={!devPlayable(c)} onClick={() => pick(c, 'dev')} />
      ))}
      {newGroups.map(([c, n]) => (
        <GameCard key={`new-${c}`} id={c} kind="dev" count={n} full={full} fresh disabled />
      ))}
      {progressGroups.map(([c, n]) => (
        <GameCard key={`p-${c}`} id={c} kind="progress" count={n} full={full} tut={`card-${c}`} disabled={!progressPlayable(c)} why={progressWhy(c)}
          onClick={() => pick(c, 'progress')} />
      ))}
    </>
  );
  const cardCount = [...devGroups, ...newGroups, ...progressGroups].reduce((a, [, n]) => a + n, 0);
  const playable = devGroups.some(([c]) => devPlayable(c)) || progressGroups.some(([c]) => progressPlayable(c));

  return (
    <div className="dock">
      {tray && <Tray3D g={g} />}
      <section className="panel hand" aria-label={t('ui.hand')} data-tut="hand">
        {foldBtn}
        <div className="res-cards">
          {types.map((r) => {
            const n = Math.max(0, (me.hand[r as Res] ?? 0) - (held[r] ?? 0));
            return (
              <div key={r} data-res={r} data-n={d3 ? Math.min(n, 3) : undefined} className={`res-card${n ? '' : ' empty'}`} style={{ background: RES_COLORS[r] }} data-tip={resTip(r, n)}>
                <ResIcon r={r} size={28} />
                <b>{n}</b>
                <small>{t(`res.${r}`)}</small>
              </div>
            );
          })}
          {g.players[you].gold !== undefined && (
            <button className="res-card goldcard" data-tut="gold" onClick={openGoldBuy}
              disabled={!mainTurn || (g.players[you].gold ?? 0) < 2 || turn.goldBuys >= 2} data-tip={`${t('res.gold')}\n${t('ui.goldBuysLeft', { n: 2 - turn.goldBuys })}`}>
              <ResIcon r="gold" size={28} />
              <b>{g.players[you].gold}</b>
              <small>{t('res.gold')}</small>
            </button>
          )}
          {g.me!.fish.length > 0 && (
            <button className="res-card fish" data-tut="fish" onClick={openFish} disabled={!mainTurn}
              data-tip={`${t('dlg.fish')}\n${t('ui.fishMine', { n: me.fish.length, total: me.fish.reduce((a, b) => a + b, 0) })}`}>
              <ResIcon r="fish" size={28} />
              <b>{me.fish.reduce((a, b) => a + b, 0)}</b>
              <small>{t('ui.fishCard', { n: me.fish.length })}</small>
            </button>
          )}
          {pocket && cardCount > 0 && (
            <button className={`res-card cards-tile${playable ? ' ready' : ''}`} data-tut="cards" data-fx="card-slot" onClick={() => setCardsOpen(true)}>
              <img src={ck ? piecePic('knight', color) : DEV_PIC} alt="" />
              <b>{cardCount}</b>
              <small>{t('hud.dev', { n: '' }).trim()}</small>
            </button>
          )}
        </div>
        {!pocket && (devGroups.length > 0 || me.devNew.length > 0 || me.progress.length > 0) && (
          <div className="play-cards" data-tut="cards">
            {d3 && devGroups.map(([c, n]) => (
              <HandCard key={c} id={c} kind="dev" color={color} count={n} tut={`card-${c}`} disabled={!devPlayable(c)} onClick={() => onCard(c, 'dev')} />
            ))}
            {d3 && newGroups.map(([c, n]) => <HandCard key={`new-${c}`} id={c} kind="dev" color={color} count={n} fresh disabled />)}
            {d3 && progressGroups.map(([c, n]) => (
              <HandCard key={`p-${c}`} id={c} kind="progress" color={color} count={n} tut={`card-${c}`} disabled={!progressPlayable(c)} why={progressWhy(c)}
                onClick={() => onCard(c, 'progress')} />
            ))}
            {!d3 && wideCards()}
            {incoming > 0 && <span className="card-slot" data-fx="card-slot" aria-hidden="true" />}
          </div>
        )}
      </section>

      {showActions && <section className="panel actions">
        {setupToggle && (
          <div className="seg">
            <button aria-pressed={!setupShip} onClick={() => setSetupShip(false)}>{t('act.road')}</button>
            <button aria-pressed={setupShip} onClick={() => setSetupShip(true)}>{t('act.shipToggle')}</button>
          </div>
        )}
        {turn.phase === 'roll' && myTurn && noTasks && (
          <button className="primary big" data-tut="roll" onClick={() => act({ type: 'roll' })}>{t('act.roll')}</button>
        )}
        {canBuild && (
          <div className="builds" data-tut="builds">
            {buildBtn('road', L.roads, <g transform="rotate(-30)"><Road c={pc} x1={-20} y1={0} x2={20} y2={0} /></g>)}
            {L.ships && buildBtn('ship', L.ships, <g transform="scale(1.3)"><Ship c={pc} /></g>)}
            {L.bridges && buildBtn('bridge', L.bridges, <g transform="rotate(-20) scale(0.55)"><Bridge c={pc} /></g>)}
            {buildBtn('settlement', L.settlements, <g transform="scale(1.4)"><Settlement c={pc} /></g>)}
            {buildBtn('city', L.cities, <g transform="scale(1.05)"><City c={pc} /></g>)}
            {ck && buildBtn('knight', L.knights, <g transform="scale(1.2) translate(0 4)"><Knight c={pc} level={1} active /></g>)}
            {ck && buildBtn('wall', L.walls, (
              <g transform="scale(1.3)">
                <path d="M-18 9 V-4 H-13 V-9 H-7 V-4 H-3 V-9 H3 V-4 H7 V-9 H13 V-4 H18 V9 Z" fill="#b7ae9e" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" />
                <path d="M-18 2.5 H18 M-6 2.5 V9 M6 2.5 V9 M0 -4 V2.5" fill="none" stroke="var(--ink)" strokeWidth={1.4} opacity={0.55} />
              </g>
            ))}
            {!ck && buildBtn('dev', undefined, (
              <g>
                <rect x={-14} y={-19} width={28} height={38} rx={5} fill="#8f6bb3" stroke="var(--ink)" strokeWidth={3} />
                <text y={8} textAnchor="middle" fontSize={24} fontWeight={800} fill="#fff" fontFamily="var(--display)">?</text>
              </g>
            ))}
          </div>
        )}
        <div className="turn-buttons">
          {/* Off-turn players don't open trades: they counter an offer from its card on the trading table. */}
          {mainTurn && <button data-tut="trade" onClick={openTrade}>{t('act.trade')}</button>}
          {mainTurn && g.players[you].boot && <button data-tut="boot" onClick={openBoot}>{t('act.giveBoot')}</button>}
          {mode.k !== 'idle' && <button data-act="cancel" onClick={() => setMode({ k: 'idle' })}>{t('act.cancel')}</button>}
          {mainTurn && <button className="primary" data-tut="end" onClick={() => act({ type: 'endTurn' })}>{t('act.end')}</button>}
          {sbTurn && <button className="primary" data-tut="pass" onClick={() => act({ type: 'sbPass' })}>{t('act.pass')}</button>}
        </div>
      </section>}
      {/* Outside the dock, whose own layer would put the board's buttons over it. */}
      {pocket && cardsOpen && cardCount > 0 && createPortal(
        <Modal title={t(ck ? 'hud.progressCards' : 'hud.devCards')} onClose={() => setCardsOpen(false)}>
          <div className="gcard-grid">{wideCards(true)}</div>
          <div className="modal-actions"><button onClick={() => setCardsOpen(false)}>{t('ui.close')}</button></div>
        </Modal>,
        document.body,
      )}
    </div>
  );
}

/** A price as resource icons, with a count beside any resource needed more than once. */
export function CostIcons({ cost, size = 16 }: { cost: Partial<Record<string, number>>; size?: number }) {
  return (
    <span className="cost-icons" aria-label={Object.entries(cost).map(([r, n]) => `${n} ${t(`res.${r}`)}`).join(', ')}>
      {Object.entries(cost).map(([r, n]) => (
        <span key={r} className="cost-icon">
          <ResIcon r={r} size={size} />
          {(n ?? 0) > 1 && <b>{n}</b>}
        </span>
      ))}
    </span>
  );
}

function groupCards(cards: string[]): [string, number][] {
  const m = new Map<string, number>();
  cards.forEach((c) => m.set(c, (m.get(c) ?? 0) + 1));
  return [...m.entries()];
}
