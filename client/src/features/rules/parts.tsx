import { t, useLang } from '../../shared/i18n';
import { CardArt, Pic, ResIcon, TrackGlyph } from '../../art';
import { PIECE_SPRITES, SPRITES } from '../../art/sprites';
import GameCard from '../game/GameCard';
import { DEV_COUNT, progTrack, PROGRESS_COUNT, type DevId, type ProgressId } from '../game/cards';
import type { ArtRef, ModeRules, Txt } from './content';

export const useTx = () => {
  const lang = useLang();
  return (s: Txt) => s[lang];
};

/** Pictures of the board's pieces: the part of the drawing shown, the picture and its size. */
const PIECES: Record<string, [viewBox: string, href: string, size: number]> = {
  settlement: ['-20 -28 40 40', PIECE_SPRITES.settlement.orange, 40],
  city: ['-26 -34 52 50', PIECE_SPRITES.city.orange, 50],
  cityWall: ['-26 -34 52 50', PIECE_SPRITES.wall.orange, 50],
  metro: ['-28 -44 56 60', PIECE_SPRITES.city.orange, 50],
  road: ['-30 -30 60 60', PIECE_SPRITES.road.orange, 56],
  ship: ['-24 -24 48 48', PIECE_SPRITES.ship.orange, 42],
  bridge: ['-26 -26 52 52', PIECE_SPRITES.bridge.orange, 100],
  knight: ['-22 -24 44 44', PIECE_SPRITES.knight.orange, 44],
  pathKnight: ['-22 -24 44 44', PIECE_SPRITES.knight.orange, 40],
  robber: ['-32 -40 64 68', SPRITES.robber, 56],
  pirate: ['-32 -40 64 68', SPRITES.pirate, 60],
  camel: ['-26 -28 52 52', SPRITES.camel, 46],
  barbarian: ['-26 -30 52 52', SPRITES.barbarian, 40],
};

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
  const [vb, href, s] = PIECES[art.id] ?? PIECES.settlement;
  return <svg viewBox={vb} width={size} height={size} aria-hidden="true" className="rule-piece"><Pic href={href} size={s} /></svg>;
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
            return <GameCard key={id} id={id} kind={g.kind} note={note} />;
          })}
        </div>
        </section>
      ))}
    </>
  );
}
