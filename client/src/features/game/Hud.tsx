import type { ReactNode } from 'react';
import type { ChatJ, GameJ, LogJ, RoomJ, SeatJ } from '../../shared/types';
import { t } from '../../shared/i18n';
import { CardArt, PLAYER_COLORS, ResIcon, TRACK_COLORS, TrackGlyph } from '../../art';
import { PIECE_SPRITES, SPRITES, type PieceSprite } from '../../art/sprites';
import { progTrack } from './cards';
import { logText, TRACK_COMMODITY, TRACKS } from './rules';

/**
 * What floats around the table, laid out for a picture that fills the window: sea-dark plaques, big painted cards,
 * one marigold button. Lessons and tests find things by data-tut, data-seat and data-res.
 */

const MARK: Record<string, JSX.Element> = {
  red: (
    <g fill="currentColor" stroke="none">
      <circle cx={8.5} cy={15} r={2.6} />
      <circle cx={15} cy={15} r={2.6} />
      <circle cx={21.5} cy={15} r={2.6} />
    </g>
  ),
  blue: <path d="M8 10 L13 15 L8 20 M16 10 L21 15 L16 20" />,
  orange: <path d="M9 9.5 V20.5 M15 9.5 V20.5 M21 9.5 V20.5" />,
  green: <path d="M15 8 L22 15 L15 22 L8 15 Z" />,
  purple: <path d="M15 8.5 V21.5 M8.5 15 H21.5" />,
  brown: <path d="M7.5 15 H22.5" />,
};

/** A player's mark: the same pattern as on their roads, so no one has to go by colour alone. */
export function Crest({ color, size = 26, inverse }: { color: string; size?: number; inverse?: boolean }) {
  const c = PLAYER_COLORS[color] ?? '#888';
  return (
    <svg className="crest" viewBox="0 0 30 30" width={size} height={size} aria-hidden="true" style={{ color: inverse ? c : '#fbeed2' }}>
      <rect x={1} y={1} width={28} height={28} rx={9} fill={inverse ? '#fbeed2' : c} stroke={inverse ? 'none' : '#fbeed2'} strokeWidth={2} />
      <g fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
        {MARK[color]}
      </g>
    </svg>
  );
}

/** The mark of a computer player. */
export function Robot({ size = 15 }: { size?: number }) {
  return (
    <svg className="robot" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" role="img" aria-label={t('bot.player')}>
      <path
        fillRule="evenodd"
        d="M12 2.2 a1.7 1.7 0 0 1 .9 3.1 V6.6 H17 a3.6 3.6 0 0 1 3.6 3.6 v5.6 a3.6 3.6 0 0 1 -3.6 3.6 H7 a3.6 3.6 0 0 1 -3.6 -3.6 v-5.6 A3.6 3.6 0 0 1 7 6.6 h4.1 V5.3 A1.7 1.7 0 0 1 12 2.2 Z M8.7 10.7 a1.9 1.9 0 1 0 .01 0 Z M15.3 10.7 a1.9 1.9 0 1 0 .01 0 Z"
      />
    </svg>
  );
}

/** A seat's mark: a player's crest, with a robot on its corner when the computer plays it. */
export function SeatCrest({ seat, size = 26, inverse }: { seat: SeatJ; size?: number; inverse?: boolean }) {
  const crest = <Crest color={seat.color} size={size} inverse={inverse} />;
  if (!seat.bot) return crest;
  return (
    <span className="bot-crest">
      {crest}
      <i>
        <Robot size={Math.round(size * 0.55)} />
      </i>
    </span>
  );
}

/** A piece in a player's colour, as painted for buttons and cards. */
export const piecePic = (what: PieceSprite, color: string) => PIECE_SPRITES[what][color] ?? PIECE_SPRITES[what].red;

const turnSeatOf = (g: GameJ) => (g.turn.phase === 'specialBuild' ? g.turn.sbCurrent : g.turn.current);

function handTip(p: GameJ['players'][number], ck: boolean) {
  if (p.handLimit === undefined) return `${t('ui.cards')}: ${p.cards}`;
  return [t('ui.handLimit', { n: p.cards, max: p.handLimit }), ck ? t('ui.handLimitCk') : ''].filter(Boolean).join('\n');
}

function Crown({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 12" width={size} height={size * 0.75} aria-hidden="true" className="crown">
      <path d="M1 11 V3 L5 6.5 L8 1 L11 6.5 L15 3 V11 Z" fill="#f2c443" stroke="#3e3326" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
}

interface PlaquesProps {
  g: GameJ;
  room: RoomJ;
  you: number;
  /** What is going on, told on the plaque of the player it is about. */
  say?: { seat: number; node: ReactNode };
  onKick?: (seat: number) => void;
}

/** Every player's plaque; the one whose move it is takes their colour and says what to do. */
export function Plaques({ g, room, you, say, onKick }: PlaquesProps) {
  const ck = !!g.ck;
  const busy = new Set(g.pending.filter((p) => p.active).map((p) => p.player));
  const turnSeat = turnSeatOf(g);
  return (
    <section className={`panel players plaques${ck || g.players.length > 4 ? ' dense' : ''}`} data-tut="players" aria-label={t('ui.players')}>
      {g.players.map((p) => {
        const seat = room.seats[p.seat];
        const lit = say ? say.seat === p.seat : p.seat === turnSeat;
        const over = p.handLimit !== undefined && p.cards > p.handLimit;
        const vp = p.seat === you && g.me ? g.me.vp : p.vp;
        const stat = (key: string, text: string, tip: string, cls = '') => (
          <span key={key} className={`stat ${cls}`} data-tip={tip}>
            {text}
          </span>
        );
        return (
          <article
            key={p.seat}
            data-seat={p.seat}
            className={`player plaque${lit ? ' lit' : ''}${p.seat === turnSeat ? ' turn' : ''}${seat.out ? ' out' : ''}`}
            style={{ ['--pc' as string]: PLAYER_COLORS[seat.color] }}
          >
            <div className="player-head">
              <SeatCrest seat={seat} size={lit ? 30 : 26} inverse={lit} />
              {seat.bot ? (
                <span className="bot-name">
                  <span className="pname">{seat.name}</span>
                  <em className="pyou">({t('bot.tag')})</em>
                </span>
              ) : (
                <span className="pname">{seat.name}</span>
              )}
              {p.seat === you && <em className="pyou">({t('lobby.you')})</em>}
              {seat.out ? <span className="offline out">{t('ui.out')}</span> : !seat.online && <span className="offline">{t('ui.offline')}</span>}
              {busy.has(p.seat) && (
                <span className="thinking" aria-hidden="true">
                  …
                </span>
              )}
              {onKick && p.seat !== you && !seat.out && !seat.bot && (
                <button
                  className="kick-btn"
                  onClick={() => onKick(p.seat)}
                  aria-label={t('ui.kickOf', { p: seat.name })}
                  data-tip={t('ui.kickOf', { p: seat.name })}
                >
                  <Icon d="M6 6 L18 18 M18 6 L6 18" size={15} />
                </button>
              )}
              <span className="vp" data-tip={`${t('ui.vp')}: ${vp}/${p.target}`}>
                <b>{vp}</b>
                <small>/{p.target}</small>
              </span>
            </div>
            {say && lit && <div className="plaque-say">{say.node}</div>}
            <div className="stats">
              {stat(
                'hand',
                p.handLimit !== undefined ? t('hud.hand', { n: p.cards, max: p.handLimit }) : t('hud.cards', { n: p.cards }),
                handTip(p, ck) + (over ? `\n${t('ui.overLimit')}` : ''),
                over ? 'over' : '',
              )}
              {stat(
                'dev',
                t('hud.dev', { n: (ck ? p.progress : p.dev) ?? 0 }),
                ck ? `${t('ui.progress')}: ${p.progress ?? 0}` : `${t('build.dev')}: ${p.dev}`,
              )}
              {ck
                ? stat('str', t('hud.strength', { n: p.strength ?? 0 }), `${t('ui.strength')}: ${p.strength ?? 0}`)
                : stat('kn', t('hud.knights', { n: p.knights }), `${t('ui.knightsPlayed')}: ${p.knights}`)}
              {stat('road', t('hud.road', { n: p.roadLen }), `${t('ui.road')}: ${p.roadLen}`)}
              {p.prisoners !== undefined && stat('pris', `${p.prisoners} ${t('ui.prisoners')}`, t('ui.prisoners'))}
              {p.fish > 0 && (
                <span
                  className="stat"
                  data-tip={
                    p.seat === you && g.me
                      ? t('ui.fishMine', { n: p.fish, total: g.me.fish.reduce((a, b) => a + b, 0) })
                      : t('ui.fishTokens', { n: p.fish })
                  }
                >
                  <ResIcon r="fish" size={20} />
                  {p.fish}
                </span>
              )}
              {p.gold !== undefined && (
                <span className="stat" data-tip={`${t('ui.gold')}: ${p.gold}`}>
                  <ResIcon r="gold" size={20} />
                  {p.gold}
                </span>
              )}
            </div>
            {ck && p.impr && p.impr.some(Boolean) && (
              <div className="tracks">
                {p.impr.map((lvl, i) => {
                  const metro = g.ck?.metro[i] === p.seat;
                  const tip = [
                    t('tip.level', { track: t(`track.${TRACKS[i]}`), n: lvl }),
                    lvl ? t(`bld.${TRACKS[i]}.${lvl}`) : t('ui.notBuilt'),
                    metro ? t('insp.metro', { track: t(`track.${TRACKS[i]}`) }) : '',
                  ]
                    .filter(Boolean)
                    .join('\n');
                  return (
                    <span key={i} className={`tbadge${lvl ? '' : ' zero'}`} style={{ ['--tc' as string]: TRACK_COLORS[i] }} data-tip={tip}>
                      <TrackGlyph track={TRACKS[i]} size={16} fill="var(--paper-hi)" />
                      <b>{lvl}</b>
                      {metro && <Crown />}
                    </span>
                  );
                })}
              </div>
            )}
            <div className="badges">
              {p.longest && (
                <span className="badge">
                  {t('ui.longest')}: {p.roadLen}
                </span>
              )}
              {p.largest && (
                <span className="badge">
                  {t('ui.largest')}: {p.knights}
                </span>
              )}
              {p.harbormaster && <span className="badge">{t('ui.harbormaster')}</span>}
              {!!p.defender && (
                <span className="badge">
                  {t('ui.defender')} ×{p.defender}
                </span>
              )}
              {p.boot && <span className="badge muted">{t('ui.boot')}</span>}
              {p.wealthiest && <span className="badge">{t('ui.wealthiest')}</span>}
              {p.poor && <span className="badge muted">{t('ui.poor')}</span>}
            </div>
          </article>
        );
      })}
    </section>
  );
}

const Pips = ({ n }: { n: number }) => (
  <span className="pips" aria-hidden="true">
    {[1, 2, 3, 4, 5].map((i) => (
      <i key={i} className={i <= n ? 'on' : ''} />
    ))}
  </span>
);

/** Phones: every player in one row; tapping opens the full panel. */
export function PlaqueStrip({ g, room, you, lit, onOpen }: { g: GameJ; room: RoomJ; you: number; lit?: number; onOpen: () => void }) {
  const busy = new Set(g.pending.filter((p) => p.active).map((p) => p.player));
  const turnSeat = lit ?? turnSeatOf(g);
  return (
    <div className="strip" data-tut="players" role="list" aria-label={t('ui.players')}>
      {g.players.map((p) => {
        const seat = room.seats[p.seat];
        const vp = p.seat === you && g.me ? g.me.vp : p.vp;
        const titles = [p.longest, p.largest, p.harbormaster, p.wealthiest].filter(Boolean).length;
        return (
          <button
            key={p.seat}
            data-seat={p.seat}
            role="listitem"
            className={`pchip${p.seat === turnSeat ? ' turn' : ''}${seat.out ? ' out' : seat.online ? '' : ' away'}`}
            style={{ ['--pc' as string]: PLAYER_COLORS[seat.color] }}
            onClick={onOpen}
            aria-label={`${seat.name}${seat.bot ? ` (${t('bot.tag')})` : ''}: ${vp}/${p.target}, ${t('hud.cards', { n: p.cards })}`}
          >
            <SeatCrest seat={seat} size={24} inverse={p.seat === turnSeat} />
            <span className="pchip-col">
              <span className="pchip-vp">
                <b>{vp}</b>
                {titles > 0 && <span className="pchip-star">★{titles > 1 ? titles : ''}</span>}
                {busy.has(p.seat) && <span className="thinking">…</span>}
              </span>
              <span className={`pchip-cards${p.handLimit !== undefined && p.cards > p.handLimit ? ' over' : ''}`}>
                {t('hud.cards', { n: p.cards })}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The dice tray: the board's own picture draws the dice into the marked box; this adds the sum and the event. */
export function DiceTray({ g }: { g: GameJ }) {
  const d = g.turn.dice;
  const say = d
    ? [`${d[0]} + ${d[1]} = ${d[0] + d[1]}`, g.turn.eventDie ? t(`die.${g.turn.eventDie}`) : ''].filter(Boolean).join(', ')
    : t('panel.dice');
  return (
    <div className={`tray3${g.ck ? ' three' : ''}`} data-tut="dice" role="img" aria-label={say}>
      {g.turn.event && <p className="event-note">{t(`event.${g.turn.event}`)}</p>}
      <span className="tray3-box" data-tray="" />
      <b className="dice-sum">{d ? d[0] + d[1] : ''}</b>
    </div>
  );
}

export function BarbarianHud({ g }: { g: GameJ }) {
  const ck = g.ck!;
  const knights = g.players.reduce((s, p) => s + (p.strength ?? 0), 0);
  const left = ck.steps - ck.barbarian,
    lack = ck.cityStrength - knights;
  return (
    <section className="panel barb" data-tut="barbarian">
      <h3>{t('hud.barbIn', { n: left })}</h3>
      <div className="barb-track" aria-hidden="true">
        {Array.from({ length: ck.steps }, (_, i) => (
          <span key={i} className={i < ck.barbarian ? 'passed' : ''} />
        ))}
      </div>
      <p>{t('hud.forces', { a: ck.cityStrength, b: knights })}</p>
      <span className={`verdict ${lack > 0 ? 'warn' : 'ok'}`}>{lack > 0 ? t('hud.short', { n: lack }) : t('hud.enough')}</span>
      {ck.attacks === 0 && <p className="hint">{t('ui.robberAsleep')}</p>}
    </section>
  );
}

export function ImprovementsHud({
  g,
  colors,
  names,
  canBuild,
  onImprove,
}: {
  g: GameJ;
  colors: string[];
  names: string[];
  canBuild: boolean;
  onImprove: (track: number) => void;
}) {
  const me = g.me;
  if (!me) return null;
  const mine = g.players[me.seat].impr ?? [0, 0, 0];
  return (
    <section className="panel impr" data-tut="improve">
      <h3>{t('ui.improvements')}</h3>
      {TRACKS.map((tr, i) => {
        const lvl = mine[i];
        const cost = lvl + 1 - (g.turn.crane && g.turn.current === me.seat ? 1 : 0);
        const com = TRACK_COMMODITY[i];
        const ok = canBuild && lvl < 5 && (me.hand[com] ?? 0) >= cost;
        const metro = g.ck?.metro[i] ?? -1;
        const next = lvl < 5 ? lvl + 1 : 0;
        const nextName = next ? t(`bld.${tr}.${next}`) : '';
        const tip = [
          t('tip.level', { track: t(`track.${tr}`), n: lvl }),
          lvl ? t(`bld.${tr}.${lvl}`) : t('ui.notBuilt'),
          next === 3 ? t(`track.${tr}.ab`) : next >= 4 ? t('impr.metroTip') : '',
          lvl ? t('impr.drawTip', { track: t(`track.${tr}`), n: lvl + 1 }) : '',
        ]
          .filter(Boolean)
          .join('\n');
        return (
          <div key={tr} className="impr-track" style={{ ['--tc' as string]: TRACK_COLORS[i] }}>
            <div className="impr-name" data-tip={tip}>
              <b>
                {t(`track.${tr}`)}
                {metro >= 0 && (
                  <span
                    className="metro-dot"
                    data-tip={`${t('insp.metro', { track: t(`track.${tr}`) })}\n${t('insp.owner', { p: names[metro] ?? '?' })}`}
                  >
                    <Crest color={colors[metro]} size={16} />
                  </span>
                )}
              </b>
              <Pips n={lvl} />
              {next > 0 && <small>{next === 3 ? t(`track.${tr}.ab`).split(':')[0] : nextName}</small>}
            </div>
            {lvl < 5 ? (
              <button
                className="impr-up"
                data-tut={`improve-${tr}`}
                disabled={!ok}
                onClick={() => onImprove(i)}
                aria-label={`${t('impr.raise', { name: nextName })}, ${cost} ${t(`res.${com}`)}`}
                data-tip={`${t('impr.raise', { name: nextName })}\n${t('tip.cost', { list: `${cost} ${t(`res.${com}`)}` })}`}
              >
                {cost} <ResIcon r={com} size={24} />
              </button>
            ) : (
              <span className="impr-max">{t('impr.max')}</span>
            )}
          </div>
        );
      })}
    </section>
  );
}

/** One line of the log; a robot stands before what a computer player did. */
export function LogLine({ e, room, ck }: { e: LogJ; room: RoomJ; ck: boolean }) {
  const bot = typeof e.player === 'number' && room.seats[e.player]?.bot;
  return (
    <>
      {bot && <Robot size={14} />}
      {logText(e, room, ck)}
    </>
  );
}

/** The last few lines; the button above opens the whole log and the chat. */
export function LogBrief({ g, room, chat, you, onOpen }: { g: GameJ; room: RoomJ; chat: ChatJ[]; you: number; onOpen: () => void }) {
  const lines = g.log.slice(-3);
  const said = chat[chat.length - 1];
  return (
    <button className="panel log-brief" data-tut="log" onClick={onOpen} aria-label={t('hud.openLog')}>
      {lines.map((e) => (
        <span key={e.id} className={e.player === you ? 'me' : ''}>
          <LogLine e={e} room={room} ck={!!g.ck} />
        </span>
      ))}
      {said && (
        <span className="said">
          <b>{room.seats[said.seat]?.name}:</b> {said.text}
        </span>
      )}
    </button>
  );
}

interface CardProps {
  id: string;
  kind: 'dev' | 'progress';
  color: string;
  count?: number;
  fresh?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  tut?: string;
  why?: string;
}
const CARD_BG: Record<string, [string, string]> = {
  dev: ['#70509a', '#46306a'],
  trade: ['#9a5f0e', '#64390a'],
  politics: ['#2d579c', '#1b3767'],
  science: ['#3b7a42', '#224c28'],
};

/** A development or progress card in the hand: tall like the resource cards, in the colour of its deck. */
export function HandCard({ id, kind, color, count = 1, fresh, disabled, onClick, tut, why }: CardProps) {
  const track = kind === 'progress' ? progTrack(id) : null;
  const name = t(`${kind === 'dev' ? 'dev' : 'prog'}.${id}`),
    desc = t(`${kind === 'dev' ? 'devd' : 'progd'}.${id}`);
  const [bg, edge] = CARD_BG[track ?? 'dev'];
  const pic =
    kind === 'dev' ? { knight: piecePic('knight', color), roadBuilding: piecePic('road', color), vp: piecePic('city', color) }[id] : undefined;
  const tip = [why ? `${t('ui.cantPlay')}: ${why}` : '', name, desc, track ? t(`track.${track}`) : t('ui.devCard'), fresh ? t('ui.newCard') : '']
    .filter(Boolean)
    .join('\n');
  // The slot may get narrower than the card: a full hand fans out, and the card under the pointer comes to the front.
  return (
    <span className="hslot">
      <button
        type="button"
        className={`hcard${fresh ? ' fresh' : ''}${why ? ' blocked' : ''}`}
        style={{ ['--cb' as string]: bg, ['--ce' as string]: edge }}
        disabled={disabled}
        onClick={onClick}
        data-tut={tut}
        data-tip={tip}
        aria-label={`${name}. ${why ? `${t('ui.cantPlay')}: ${why}` : desc}`}
      >
        {pic ? (
          <img src={pic} alt="" />
        ) : (
          <span className="hcard-art">
            <CardArt id={id} size={40} />
          </span>
        )}
        <b>{name}</b>
        {fresh ? <em>{t('ui.newCard')}</em> : count > 1 && <em>×{count}</em>}
      </button>
    </span>
  );
}

export const DEV_PIC = SPRITES.devcard;

export function Icon({ d, size = 24, w = 2 }: { d: string; size?: number; w?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
export const ICONS = {
  chat: 'M4 5 H20 V16 H11 L6 20 V16 H4 Z',
  book: 'M12 6 Q8 3.5 3.5 5 V18.5 Q8 17 12 19.5 Q16 17 20.5 18.5 V5 Q16 3.5 12 6 V19.5',
  close: 'M6 6 L18 18 M18 6 L6 18',
  hat: 'M2.5 9 L12 4.5 L21.5 9 L12 13.5 Z M6.5 11 V16 Q12 20 17.5 16 V11 M21.5 9 V14.5',
  link: 'M10 14 L14 10 M8.5 11.5 L6 14 A3.5 3.5 0 0 0 11 19 L13.5 16.5 M15.5 12.5 L18 10 A3.5 3.5 0 0 0 13 5 L10.5 7.5',
  next: 'M9 6 L15 12 L9 18',
  plus: 'M12 5 V19 M5 12 H19',
};
