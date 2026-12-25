/** Colours, pictures and glyphs of the interface. The board itself is drawn by src/board3d. */
import { CARD_ART, trackGlyph } from './cards';
import { SPRITES } from './sprites';

export { NarratorPortrait, NARRATOR_NAME } from './narrator';

/** Player colours by name; deep enough that white lettering stands on them. */
export const PLAYER_COLORS: Record<string, string> = {
  red: '#b32538',
  blue: '#2557c8',
  orange: '#cf5a08',
  green: '#13804f',
  purple: '#7a3ec6',
  brown: '#6b4226',
};

/** Card colours by resource or commodity name. */
export const RES_COLORS: Record<string, string> = {
  brick: '#eeb193',
  lumber: '#b3d596',
  wool: '#dfeebb',
  grain: '#f7dd8e',
  ore: '#cbc5e2',
  paper: '#f5e9cb',
  cloth: '#dcbde2',
  coin: '#f2d47e',
};

/** Improvement track colours: trade, politics, science. */
export const TRACK_COLORS = ['#e4ae2c', '#3f6fae', '#4f9a52'];

/** A picture centred on 0,0, for use inside an SVG. */
export function Pic({ href, size }: { href: string; size: number }) {
  return <image href={href} x={-size / 2} y={-size / 2} width={size} height={size} preserveAspectRatio="xMidYMid meet" />;
}

/** What a resource, commodity or token looks like in a 24-unit box; anything else (a 3:1 harbor) is a question mark. */
export function ResIcon({ r, size = 22 }: { r: string; size?: number }) {
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true" className="res-icon">
      {SPRITES[r] ? <Pic href={SPRITES[r]} size={24} /> : <text y={4.5} textAnchor="middle" fontSize={13} fontWeight={800} fill="#3a2618" fontFamily="Fraunces Variable, serif">?</text>}
    </svg>
  );
}

/** A card's medallion art (development or progress card id) as a square SVG. */
export function CardArt({ id, size = 36 }: { id: string; size?: number }) {
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true" className="card-art">
      {CARD_ART[id] ?? CARD_ART.vp}
    </svg>
  );
}

/** An improvement track's glyph (trade, politics, science), filled with the track colour unless told otherwise. */
export function TrackGlyph({ track, size = 18, fill }: { track: string; size?: number; fill?: string }) {
  const i = ['trade', 'politics', 'science'].indexOf(track);
  return (
    <svg viewBox="-13 -13 26 26" width={size} height={size} aria-hidden="true" className="track-glyph">
      {trackGlyph(track, fill ?? TRACK_COLORS[i] ?? '#999')}
    </svg>
  );
}
