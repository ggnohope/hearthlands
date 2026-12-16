import type { ReactNode } from 'react';
import { t, useLang } from '../../shared/i18n';
import { Bridge, CardArt, Camel, Barbarian, City, Knight, PathKnight, Pirate, PLAYER_COLORS, ResIcon, Road, Robber, Settlement, Ship, TrackGlyph } from '../../theme/art';
import GameCard from '../game/GameCard';
import { DEV_COUNT, progTrack, PROGRESS_COUNT, type DevId, type ProgressId } from '../game/cards';
import type { ArtRef, ModeRules, Txt } from './content';

export const useTx = () => {
  const lang = useLang();
  return (s: Txt) => s[lang];
};

const C = PLAYER_COLORS.orange;

/** The board piece, resource or glyph a rules entry is about, in a square box. */
export function RuleArt({ art, size = 40 }: { art: ArtRef; size?: number }) {
  if (art.k === 'res') return <ResIcon r={art.id} size={size} />;
  if (art.k === 'card') return <span className="rule-medal" style={{ width: size, height: size }}><CardArt id={art.id} size={Math.round(size * 0.72)} /></span>;
  if (art.k === 'track') return <TrackGlyph track={art.id} size={size} />;
  if (art.k === 'dice') {
    return (
      <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true">
        <rect x={-9} y={-9} width={18} height={18} rx={4} fill="var(--paper-hi)" stroke="var(--ink)" strokeWidth={1.4} />
        {[[-4, -4], [4, 4], [0, 0], [4, -4], [-4, 4]].map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={1.6} fill="var(--ink)" />)}
      </svg>
    );
  }
  const piece: Record<string, [string, ReactNode]> = {
    settlement: ['-20 -28 40 40', <Settlement c={C} />],
    city: ['-26 -34 52 50', <City c={C} />],
    cityWall: ['-26 -34 52 50', <City c={C} wall />],
    metro: ['-28 -44 56 60', <City c={C} metro="trade" />],
    road: ['-30 -30 60 60', <Road c={C} x1={-18} y1={18} x2={18} y2={-18} />],
    ship: ['-24 -24 48 48', <Ship c={C} />],
    bridge: ['-26 -26 52 52', <Bridge c={C} />],
    knight: ['-22 -24 44 44', <Knight c={C} level={2} active />],
    pathKnight: ['-22 -24 44 44', <PathKnight c={C} />],
    robber: ['-32 -40 64 68', <Robber />],
    pirate: ['-32 -40 64 68', <Pirate />],
    camel: ['-26 -28 52 52', <Camel />],
    barbarian: ['-26 -30 52 52', <Barbarian />],
  };
  const [vb, node] = piece[art.id] ?? piece.settlement;
  return <svg viewBox={vb} width={size} height={size} aria-hidden="true" className="rule-piece">{node}</svg>;
}

/** The components a mode adds, as a list of art + name + count + what it does. */
export function Components({ m }: { m: ModeRules }) {
  const tx = useTx();
  if (!m.components.length) return null;
  return (
    <ul className="rule-parts">
      {m.components.map((c) => (
        <li key={tx(c.name)}>
          <span className="rule-art"><RuleArt art={c.art} /></span>
          <span>
            <b>{tx(c.name)}</b> <span className="rule-count">{tx(c.count)}</span>
            <small>{tx(c.what)}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Every card of a mode, with how many copies are in the deck. */
export function Cards({ m, players }: { m: ModeRules; players?: number }) {
  if (!m.cards) return null;
  const big = (players ?? 0) >= 5;
  return (
    <>
      {m.cards.map((g, i) => (
        <section key={i} className="rule-deck">
        {g.kind === 'progress' && (
          <h4 className="rule-track"><TrackGlyph track={progTrack(g.ids[0])} size={20} /> {t(`track.${progTrack(g.ids[0])}`)}</h4>
        )}
        <div className="gcard-grid rule-cards">
          {g.ids.map((id) => {
            let note: string;
            if (g.kind === 'dev') {
              const [a, b] = DEV_COUNT[id as DevId];
              note = players === undefined ? (a === b ? t('rules.copies', { n: a }) : t('rules.copies56', { a, b })) : t('rules.copies', { n: big ? b : a });
            } else {
              note = t('rules.copies', { n: PROGRESS_COUNT[id as ProgressId] });
            }
            return <GameCard key={id} id={id} kind={g.kind} full note={note} />;
          })}
        </div>
        </section>
      ))}
    </>
  );
}
