import { useEffect, useRef, useState } from 'react';
import type { ChatJ, GameJ, RoomJ } from '../../shared/types';
import { t } from '../../shared/i18n';
import { send } from '../../shared/net';
import { PLAYER_COLORS, ResIcon, TRACK_COLORS } from '../../theme/art';
import { logText, TRACK_COMMODITY, TRACKS } from './rules';

export function PlayersPanel({ g, room, you }: { g: GameJ; room: RoomJ; you: number }) {
  const ck = !!g.ck;
  const busy = new Set(g.pending.filter((p) => p.active).map((p) => p.player));
  const turnSeat = g.turn.phase === 'specialBuild' ? g.turn.sbCurrent : g.turn.current;
  return (
    <section className="panel players" data-tut="players">
      {g.players.map((p) => {
        const seat = room.seats[p.seat];
        const color = PLAYER_COLORS[seat.color];
        return (
          <article key={p.seat} data-seat={p.seat} className={`player${p.seat === turnSeat ? ' turn' : ''}`} style={{ ['--pc' as string]: color }}>
            <div className="player-head">
              <span className="chip" />
              <span className="pname">{seat.name}</span>
              {p.seat === you && <em className="pyou">({t('lobby.you')})</em>}
              {!seat.online && <span className="offline">{t('ui.offline')}</span>}
              {busy.has(p.seat) && <span className="thinking" aria-hidden="true">…</span>}
              <span className="vp" data-tip={`${t('ui.vp')}: ${p.seat === you && g.me ? g.me.vp : p.vp}/${p.target}`}>
                <b>{p.seat === you && g.me ? g.me.vp : p.vp}</b>
                <small>/{p.target}</small>
              </span>
            </div>
            <div className="stats">
              <span data-tip={`${t('ui.cards')}: ${p.cards}`}><CardGlyph /> {p.cards}</span>
              {!ck && <span data-tip={`${t('build.dev')}: ${p.dev}`}><CardGlyph dev /> {p.dev}</span>}
              {!ck && <span data-tip={`${t('ui.knightsPlayed')}: ${p.knights}`}><Shield /> {p.knights}</span>}
              <span data-tip={`${t('ui.road')}: ${p.roadLen}`}><RoadGlyph /> {p.roadLen}</span>
              {ck && <span data-tip={`${t('ui.strength')}: ${p.strength}`}><Shield /> {p.strength}</span>}
              {ck && <span data-tip={`${t('ui.progress')}: ${p.progress}`}><CardGlyph dev /> {p.progress}</span>}
              {p.fish > 0 && <span><ResIcon r="fish" size={15} /> {p.fish}</span>}
              {p.gold !== undefined && <span data-tip={`${t('ui.gold')}: ${p.gold}`}><ResIcon r="gold" size={15} /> {p.gold}</span>}
              {p.prisoners !== undefined && <span data-tip={t('ui.prisoners')}><Shield /> {p.prisoners} {t('ui.prisoners')}</span>}
            </div>
            {ck && p.impr && (
              <div className="tracks">
                {p.impr.map((lvl, i) => (
                  <span key={i} className="track" data-tip={t('tip.level', { track: t(`track.${TRACKS[i]}`), n: lvl })}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i key={n} style={{ background: n <= lvl ? TRACK_COLORS[i] : undefined }} />
                    ))}
                  </span>
                ))}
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
          <button key={p.seat} data-seat={p.seat} role="listitem" className={`pchip${p.seat === turnSeat ? ' turn' : ''}${seat.online ? '' : ' away'}`}
            style={{ ['--pc' as string]: PLAYER_COLORS[seat.color] }} onClick={onOpen}>
            <span className="chip" />
            <span className={`pchip-name${p.seat === you ? ' me' : ''}`}>{seat.name}</span>
            {busy.has(p.seat) && <span className="thinking" aria-hidden="true">…</span>}
            <span className="pchip-vp"><b>{p.seat === you && g.me ? g.me.vp : p.vp}</b><small>/{p.target}</small></span>
            <span className="pchip-cards"><CardGlyph /> {p.cards}</span>
            {titles > 0 && <span className="pchip-star" aria-label={t('ui.titles')}>★{titles > 1 ? titles : ''}</span>}
          </button>
        );
      })}
    </div>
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

export function ImprovementsPanel({ g, colors, canBuild, onImprove }: { g: GameJ; colors: string[]; canBuild: boolean; onImprove: (track: number) => void }) {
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
        const metro = g.ck?.metro[i];
        return (
          <div key={tr} className="impr-row" data-tip={`${t(`track.${tr}`)}\n${t(`track.${tr}.ab`)}`}>
            <span className="impr-name"><i style={{ background: TRACK_COLORS[i] }} />{t(`track.${tr}`)}</span>
            <span className="track big">
              {[1, 2, 3, 4, 5].map((n) => <i key={n} style={{ background: n <= lvl ? TRACK_COLORS[i] : undefined }} className={n === 3 ? 'ability' : undefined} />)}
            </span>
            {metro !== undefined && metro >= 0 && <span className="metro-dot" data-tip={t('insp.metro', { track: t(`track.${tr}`) })} style={{ background: PLAYER_COLORS[colors[metro]] }} />}
            {lvl < 5 && (
              <button className="mini" data-tut={`improve-${tr}`} disabled={!ok} onClick={() => onImprove(i)}>
                +{cost} <ResIcon r={com} size={16} />
              </button>
            )}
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
