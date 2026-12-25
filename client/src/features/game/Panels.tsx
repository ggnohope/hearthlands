import { useEffect, useRef, useState } from 'react';
import type { ChatJ, GameJ, RoomJ } from '../../shared/types';
import { t } from '../../shared/i18n';
import { send } from '../../shared/net';
import { PLAYER_COLORS } from '../../art';
import { LogLine } from './Hud';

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
                  <LogLine e={e} room={room} ck={!!g.ck} />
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
              <LogLine e={e} room={room} ck={!!g.ck} />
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
      <span className="pin-log"><LogLine e={e} room={room} ck={!!g.ck} /></span>
    </button>
  );
}
