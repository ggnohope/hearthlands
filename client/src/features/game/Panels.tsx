import { useEffect, useRef, useState } from 'react';
import type { ChatJ, GameJ, RoomJ } from '../../shared/types';
import { t } from '../../shared/i18n';
import { send } from '../../shared/net';
import { BuildingGlyph, PLAYER_COLORS, ResIcon, TrackGlyph, TRACK_COLORS } from '../../theme/art';
import { logText, TRACK_COMMODITY, TRACKS } from './rules';

/** Every player's card; the host also gets a button to take a player off the table (onKick). */
export function PlayersPanel({ g, room, you, onKick }: { g: GameJ; room: RoomJ; you: number; onKick?: (seat: number) => void }) {
  const ck = !!g.ck;
  const busy = new Set(g.pending.filter((p) => p.active).map((p) => p.player));
  const turnSeat = g.turn.phase === 'specialBuild' ? g.turn.sbCurrent : g.turn.current;
  return (
    <section className="panel players" data-tut="players">
      {g.players.map((p) => {
        const seat = room.seats[p.seat];
        const color = PLAYER_COLORS[seat.color];
        return (
          <article key={p.seat} data-seat={p.seat} className={`player${p.seat === turnSeat ? ' turn' : ''}${seat.out ? ' out' : ''}`} style={{ ['--pc' as string]: color }}>
            <div className="player-head">
              <span className="chip" />
              <span className="pname">{seat.name}</span>
              {p.seat === you && <em className="pyou">({t('lobby.you')})</em>}
              {seat.out ? <span className="offline out">{t('ui.out')}</span> : !seat.online && <span className="offline">{t('ui.offline')}</span>}
              {busy.has(p.seat) && <span className="thinking" aria-hidden="true">…</span>}
              {onKick && p.seat !== you && !seat.out && (
                <button className="icon-btn kick-btn" onClick={() => onKick(p.seat)} aria-label={t('ui.kickOf', { p: seat.name })} data-tip={t('ui.kickOf', { p: seat.name })}>
                  <svg viewBox="0 0 20 20" width={15} height={15} aria-hidden="true">
                    <g fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                      <circle cx={8} cy={6.5} r={3} />
                      <path d="M2.5 17 Q3 11.5 8 11.5 Q13 11.5 13.5 17 M14.5 8.5 H19" />
                    </g>
                  </svg>
                </button>
              )}
              <span className="vp" data-tip={`${t('ui.vp')}: ${p.seat === you && g.me ? g.me.vp : p.vp}/${p.target}`}>
                <b>{p.seat === you && g.me ? g.me.vp : p.vp}</b>
                <small>/{p.target}</small>
              </span>
            </div>
            <div className="stats">
              <HandStat p={p} ck={ck} />
              {!ck && <Stat tip={`${t('build.dev')}: ${p.dev}`} icon={<CardGlyph dev />} n={p.dev} />}
              {!ck && <Stat tip={`${t('ui.knightsPlayed')}: ${p.knights}`} icon={<Shield />} n={p.knights} />}
              <Stat tip={`${t('ui.road')}: ${p.roadLen}`} icon={<RoadGlyph />} n={p.roadLen} />
              {ck && <Stat tip={`${t('ui.strength')}: ${p.strength}`} icon={<Shield />} n={p.strength ?? 0} />}
              {ck && <Stat tip={`${t('ui.progress')}: ${p.progress}`} icon={<CardGlyph dev />} n={p.progress ?? 0} />}
              {p.fish > 0 && <Stat tip={p.seat === you && g.me ? t('ui.fishMine', { n: p.fish, total: g.me.fish.reduce((a, b) => a + b, 0) }) : t('ui.fishTokens', { n: p.fish })}
                icon={<ResIcon r="fish" size={15} />} n={p.fish} />}
              {p.gold !== undefined && <Stat tip={`${t('ui.gold')}: ${p.gold}`} icon={<ResIcon r="gold" size={15} />} n={p.gold} />}
              {p.prisoners !== undefined && <Stat tip={t('ui.prisoners')} icon={<Shield />} n={p.prisoners} />}
            </div>
            {ck && p.impr && (
              <div className="tracks">
                {p.impr.map((lvl, i) => {
                  const metro = g.ck?.metro[i] === p.seat;
                  const tip = [t('tip.level', { track: t(`track.${TRACKS[i]}`), n: lvl }), lvl ? t(`bld.${TRACKS[i]}.${lvl}`) : t('ui.notBuilt'),
                    metro ? t('insp.metro', { track: t(`track.${TRACKS[i]}`) }) : ''].filter(Boolean).join('\n');
                  return (
                    <span key={i} className={`tbadge${lvl ? '' : ' zero'}`} style={{ ['--tc' as string]: TRACK_COLORS[i] }} data-tip={tip}>
                      <TrackGlyph track={TRACKS[i]} size={15} fill={lvl ? 'var(--paper-hi)' : TRACK_COLORS[i]} />
                      <b>{lvl}</b>
                      {metro && <Crown />}
                    </span>
                  );
                })}
              </div>
            )}
            <div className="badges">
              {p.longest && <span className="badge">{t('ui.longest')}</span>}
              {p.largest && <span className="badge">{t('ui.largest')}</span>}
              {p.harbormaster && <span className="badge">{t('ui.harbormaster')}</span>}
              {!!p.defender && <span className="badge">{t('ui.defender')} ×{p.defender}</span>}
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

/** One-line summary of every player for small screens; tapping it opens the full panel. */
export function PlayerStrip({ g, room, you, onOpen }: { g: GameJ; room: RoomJ; you: number; onOpen: () => void }) {
  const busy = new Set(g.pending.filter((p) => p.active).map((p) => p.player));
  const turnSeat = g.turn.phase === 'specialBuild' ? g.turn.sbCurrent : g.turn.current;
  return (
    <div className="strip" data-tut="players" role="list" aria-label={t('ui.players')}>
      {g.players.map((p) => {
        const seat = room.seats[p.seat];
        const titles = [p.longest, p.largest, p.harbormaster, p.wealthiest].filter(Boolean).length;
        return (
          <button key={p.seat} data-seat={p.seat} role="listitem" className={`pchip${p.seat === turnSeat ? ' turn' : ''}${seat.out ? ' out' : seat.online ? '' : ' away'}`}
            style={{ ['--pc' as string]: PLAYER_COLORS[seat.color] }} onClick={onOpen}>
            <span className="chip" />
            <span className={`pchip-name${p.seat === you ? ' me' : ''}`}>{seat.name}</span>
            {busy.has(p.seat) && <span className="thinking" aria-hidden="true">…</span>}
            <span className="pchip-vp"><b>{p.seat === you && g.me ? g.me.vp : p.vp}</b><small>/{p.target}</small></span>
            <span className={`pchip-cards${p.handLimit !== undefined && p.cards > p.handLimit ? ' over' : ''}`} data-tip={handTip(p, !!g.ck)}>
              <CardGlyph /> <span>{p.cards}{p.handLimit !== undefined && <small>/{p.handLimit}</small>}</span>
            </span>
            {titles > 0 && <span className="pchip-star" aria-label={t('ui.titles')}>★{titles > 1 ? titles : ''}</span>}
          </button>
        );
      })}
    </div>
  );
}

function Stat({ icon, n, tip }: { icon: JSX.Element; n: number; tip: string }) {
  return <span className="stat" data-tip={tip}>{icon}<b>{n}</b></span>;
}

export function handTip(p: GameJ['players'][number], ck: boolean) {
  if (p.handLimit === undefined) return `${t('ui.cards')}: ${p.cards}`;
  return [t('ui.handLimit', { n: p.cards, max: p.handLimit }), ck ? t('ui.handLimitCk') : ''].filter(Boolean).join('\n');
}

/** Cards in hand against the most they may hold on a 7; over the limit it turns to a warning. */
function HandStat({ p, ck }: { p: GameJ['players'][number]; ck: boolean }) {
  const over = p.handLimit !== undefined && p.cards > p.handLimit;
  return (
    <span className={`stat hand-stat${over ? ' over' : ''}`} data-tip={handTip(p, ck)} aria-label={over ? `${handTip(p, ck)} (${t('ui.overLimit')})` : handTip(p, ck)}>
      <CardGlyph />
      <b>{p.cards}{p.handLimit !== undefined && <small>/{p.handLimit}</small>}</b>
    </span>
  );
}

export function Crown({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 12" width={size} height={size * 0.75} aria-hidden="true" className="crown">
      <path d="M1 11 V3 L5 6.5 L8 1 L11 6.5 L15 3 V11 Z" fill="#f2c443" stroke="#3e3326" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
}

function CardGlyph({ dev }: { dev?: boolean }) {
  return (
    <svg viewBox="0 0 14 16" width={11} height={13} aria-hidden="true">
      <rect x={1} y={1} width={12} height={14} rx={2.5} fill={dev ? '#8f6bb3' : '#fbf3e4'} stroke="#3e3326" strokeWidth={1.6} />
    </svg>
  );
}

function Shield() {
  return (
    <svg viewBox="0 0 14 16" width={12} height={13} aria-hidden="true">
      <path d="M7 1 L13 3 V8 Q13 13 7 15 Q1 13 1 8 V3 Z" fill="#f0b041" stroke="#3e3326" strokeWidth={1.5} />
    </svg>
  );
}

function RoadGlyph() {
  return (
    <svg viewBox="0 0 16 10" width={15} height={10} aria-hidden="true">
      <rect x={1} y={2.5} width={14} height={5} rx={2.5} fill="#b0844f" stroke="#3e3326" strokeWidth={1.4} />
    </svg>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

export function Die({ n, fill = '#fffaf0', pip = '#3e3326' }: { n: number; fill?: string; pip?: string }) {
  return (
    <svg viewBox="-12 -12 24 24" width={40} height={40} className="die" aria-label={String(n)}>
      <rect x={-10} y={-10} width={20} height={20} rx={5} fill={fill} stroke="#3e3326" strokeWidth={1.6} />
      {PIPS[n].map(([x, y], i) => <circle key={i} cx={x * 5} cy={y * 5} r={1.9} fill={pip} />)}
    </svg>
  );
}

function EventDie({ face }: { face: string }) {
  const colors: Record<string, string> = { trade: TRACK_COLORS[0], politics: TRACK_COLORS[1], science: TRACK_COLORS[2] };
  return (
    <svg viewBox="-12 -12 24 24" width={40} height={40} className="die" aria-label={t(`die.${face}`)}>
      <title>{t(`die.${face}`)}</title>
      <rect x={-10} y={-10} width={20} height={20} rx={5} fill="#fffaf0" stroke="#3e3326" strokeWidth={1.6} />
      {face === 'ship' ? (
        <g>
          <path d="M-7 1 H7 L4 6 H-4 Z" fill="#3e3326" />
          <path d="M0 0 V-7 L6 -1 Z" fill="#3e3326" />
        </g>
      ) : (
        <path d="M-6 6 V-1 Q-6 -7 0 -7 Q6 -7 6 -1 V6 Z" fill={colors[face]} stroke="#3e3326" strokeWidth={1.4} />
      )}
    </svg>
  );
}

export function DicePanel({ g }: { g: GameJ }) {
  const d = g.turn.dice;
  if (!d) return null;
  const ck = !!g.ck;
  // Keyed by the roll so the dice tumble again on every new throw.
  const roll = [...g.log].reverse().find((e) => e.k === 'rolled')?.id ?? 0;
  return (
    <section className="panel dice-panel" data-tut="dice">
      <div className="dice" key={roll}>
        <Die n={d[0]} fill={ck ? '#d9654b' : undefined} pip={ck ? '#fbf3e4' : undefined} />
        <Die n={d[1]} fill={ck ? '#f3d98a' : undefined} />
        {g.turn.eventDie && <EventDie face={g.turn.eventDie} />}
        <b className="dice-sum">{d[0] + d[1]}</b>
      </div>
      {g.turn.event && <p className="event-note">{t(`event.${g.turn.event}`)}</p>}
    </section>
  );
}

export function BarbarianPanel({ g }: { g: GameJ }) {
  const ck = g.ck!;
  const knights = g.players.reduce((s, p) => s + (p.strength ?? 0), 0);
  return (
    <section className="panel barb" data-tut="barbarian">
      <h3>{t('ui.barbarians')}</h3>
      <div className="barb-track">
        {Array.from({ length: ck.steps }, (_, i) => (
          <span key={i} className={i < ck.barbarian ? 'passed' : i === ck.barbarian ? 'here' : ''}>
            {i === ck.barbarian && (
              <svg viewBox="-12 -12 24 24" width={22} height={22} aria-hidden="true">
                <path d="M-9 2 H9 L5 8 H-5 Z" fill="#4a4255" />
                <path d="M0 1 V-9 L8 0 Z" fill="#4a4255" />
              </svg>
            )}
          </span>
        ))}
        <span className="island" aria-hidden="true" />
      </div>
      <div className="forces">
        <span>{t('ui.barbForce')} <b>{ck.cityStrength}</b></span>
        <span className={knights >= ck.cityStrength ? 'ok' : 'warn'}>{t('ui.knightForce')} <b>{knights}</b></span>
      </div>
      {ck.attacks === 0 && <p className="hint">{t('ui.robberAsleep')}</p>}
    </section>
  );
}

export function ImprovementsPanel({ g, colors, names, canBuild, onImprove }: { g: GameJ; colors: string[]; names: string[]; canBuild: boolean; onImprove: (track: number) => void }) {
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
        const stepTip = (n: number) => [
          `${t(`bld.${tr}.${n}`)} · ${t('impr.level', { n })}`,
          n === 3 ? t(`track.${tr}.ab`) : n >= 4 ? t('impr.metroTip') : '',
          n <= lvl ? t('impr.built') : '',
        ].filter(Boolean).join('\n');
        return (
          <div key={tr} className="impr-track" style={{ ['--tc' as string]: TRACK_COLORS[i] }}>
            <div className="impr-head">
              <TrackGlyph track={tr} size={20} />
              <b>{t(`track.${tr}`)}</b>
              {metro >= 0 && (
                <span className="metro-dot" data-tip={`${t('insp.metro', { track: t(`track.${tr}`) })}\n${t('insp.owner', { p: names[metro] ?? '?' })}`}
                  style={{ background: PLAYER_COLORS[colors[metro]] }} />
              )}
              {lvl < 5 ? (
                <button className="mini impr-up" data-tut={`improve-${tr}`} disabled={!ok} onClick={() => onImprove(i)}
                  data-tip={`${t('impr.raise', { name: t(`bld.${tr}.${next}`) })}\n${t('tip.cost', { list: `${cost} ${t(`res.${com}`)}` })}`}>
                  +{cost} <ResIcon r={com} size={16} />
                </button>
              ) : <span className="impr-max">{t('impr.max')}</span>}
            </div>
            <ol className="impr-steps" aria-label={t('tip.level', { track: t(`track.${tr}`), n: lvl })}>
              {[1, 2, 3, 4, 5].map((n) => (
                <li key={n} className={`${n <= lvl ? 'built' : ''}${n === 3 ? ' ability' : ''}${n >= 4 ? ' metro' : ''}`} data-tip={stepTip(n)}>
                  <BuildingGlyph track={tr} level={n} size={24} fill={n <= lvl ? TRACK_COLORS[i] : 'var(--paper-sunk)'} />
                  {n >= 4 && <Crown size={10} />}
                </li>
              ))}
            </ol>
            <p className="impr-status">
              <span>
                <b>{lvl ? t(`bld.${tr}.${lvl}`) : t('ui.notBuilt')}</b>
                {next > 0 && <span> → {next === 3 ? t(`track.${tr}.ab`) : t(`bld.${tr}.${next}`)}</span>}
              </span>
              {lvl > 0 && (
                <span className="impr-draw" data-tip={t('impr.drawTip', { track: t(`track.${tr}`), n: lvl + 1 })}>
                  {t('impr.draw', { n: lvl + 1 })}
                </span>
              )}
            </p>
          </div>
        );
      })}
    </section>
  );
}

export function LogChat({ g, room, chat, you }: { g: GameJ; room: RoomJ; chat: ChatJ[]; you: number }) {
  const [tab, setTab] = useState<'log' | 'chat'>('log');
  const [text, setText] = useState('');
  const [seenChat, setSeenChat] = useState(chat.length ? chat[chat.length - 1].id : 0);
  const listRef = useRef<HTMLDivElement>(null);
  const lastChat = chat.length ? chat[chat.length - 1].id : 0;
  const unread = tab === 'log' ? chat.filter((c) => c.id > seenChat && c.seat !== you).length : 0;

  useEffect(() => {
    if (tab === 'chat') setSeenChat(lastChat);
  }, [tab, lastChat]);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [g.log.length, chat.length, tab]);

  return (
    <section className="panel logchat" data-tut="log">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'log'} onClick={() => setTab('log')}>{t('ui.log')}</button>
        <button role="tab" aria-selected={tab === 'chat'} onClick={() => setTab('chat')}>
          {t('ui.chat')} {unread > 0 && <span className="unread">{unread}</span>}
        </button>
      </div>
      <div className="feed" ref={listRef}>
        {tab === 'log'
          ? g.log.map((e) => {
              const seat = typeof e.player === 'number' ? room.seats[e.player] : undefined;
              return (
                <p key={e.id} className="entry" style={{ ['--pc' as string]: seat ? PLAYER_COLORS[seat.color] : 'transparent' }}>
                  {logText(e, room, !!g.ck)}
                </p>
              );
            })
          : chat.map((c) => (
              <p key={c.id} className="entry chat" style={{ ['--pc' as string]: PLAYER_COLORS[room.seats[c.seat]?.color] }}>
                <b>{room.seats[c.seat]?.name}</b> {c.text}
              </p>
            ))}
      </div>
      {tab === 'chat' && (
        <form
          className="say"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) send({ t: 'chat', text });
            setText('');
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('ui.say')} maxLength={240} name="chat" autoComplete="off" />
        </form>
      )}
    </section>
  );
}

/** Phone chips pinned over the board; tapping one opens the drawer at that panel. */
export function BarbarianChip({ g, onOpen }: { g: GameJ; onOpen: () => void }) {
  const ck = g.ck;
  if (!ck) return null;
  const knights = g.players.reduce((s, p) => s + (p.strength ?? 0), 0);
  return (
    <button className="pin-chip" onClick={onOpen} data-tip={`${t('ui.barbarians')}\n${t('ui.barbForce')} ${ck.cityStrength} · ${t('ui.knightForce')} ${knights}`}>
      <svg viewBox="-12 -12 24 24" width={18} height={18} aria-hidden="true">
        <path d="M-9 2 H9 L5 8 H-5 Z" fill="#4a4255" />
        <path d="M0 1 V-9 L8 0 Z" fill="#4a4255" />
      </svg>
      <b>{ck.barbarian}/{ck.steps}</b>
      <span className={knights >= ck.cityStrength ? 'ok' : 'warn'}>{knights}/{ck.cityStrength}</span>
    </button>
  );
}

export function LeaderChip({ g, room, you, onOpen }: { g: GameJ; room: RoomJ; you: number; onOpen: () => void }) {
  const vp = (p: GameJ['players'][number]) => (p.seat === you && g.me ? g.me.vp : p.vp);
  const top = [...g.players].sort((a, b) => vp(b) - vp(a))[0];
  if (!top) return null;
  const seat = room.seats[top.seat];
  return (
    <button className="pin-chip" onClick={onOpen} style={{ ['--pc' as string]: PLAYER_COLORS[seat.color] }} data-tip={t('panel.leader')}>
      <span className="chip" />
      <span className="pin-name">{seat.name}</span>
      <b>{vp(top)}</b><small>/{top.target}</small>
    </button>
  );
}

/** Phones held sideways: the latest log lines, newest at the bottom, as many as the room holds; a tap opens the whole log. */
export function RecentLog({ g, room, onOpen }: { g: GameJ; room: RoomJ; onOpen: () => void }) {
  const recent = g.log.slice(-12).reverse();
  return (
    <div className="recent-log-room">
      <button className="panel recent-log" onClick={onOpen} aria-label={t('ui.log')}>
        {recent.map((e) => {
          const seat = typeof e.player === 'number' ? room.seats[e.player] : undefined;
          return (
            <span key={e.id} className="entry" style={{ ['--pc' as string]: seat ? PLAYER_COLORS[seat.color] : 'transparent' }}>
              {logText(e, room, !!g.ck)}
            </span>
          );
        })}
      </button>
    </div>
  );
}

export function LogChip({ g, room, onOpen }: { g: GameJ; room: RoomJ; onOpen: () => void }) {
  const e = g.log[g.log.length - 1];
  if (!e) return null;
  const seat = typeof e.player === 'number' ? room.seats[e.player] : undefined;
  return (
    <button className="pin-chip log-chip" onClick={onOpen} style={{ ['--pc' as string]: seat ? PLAYER_COLORS[seat.color] : 'transparent' }} data-tip={t('ui.log')}>
      <span className="pin-log">{logText(e, room, !!g.ck)}</span>
    </button>
  );
}
