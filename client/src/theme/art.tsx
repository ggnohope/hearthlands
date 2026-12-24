/**
 * The game's drawing vocabulary. Every piece is drawn by the current theme (see src/theme), so
 * components import from here and never care which style is active.
 */
import type { ReactNode } from 'react';
import { getTheme, livePalette } from '.';
import type { PieceColor } from './types';
import { buildingGlyph, CARD_ART, trackGlyph } from './cards';

export { R, hexPoints, shade } from './shared';

/** Player colours by name, for the current theme. */
export const PLAYER_COLORS = livePalette.player;
/** Card colours by resource name, for the current theme. */
export const RES_COLORS = livePalette.res;
/** Improvement track colours (trade, politics, science), for the current theme. */
export const TRACK_COLORS = livePalette.track;

export const terrainColor = (t: string) => getTheme().terrainColor(t);
export const tileHref = (terrain: string, hexId: number) => getTheme().tileHref(terrain, hexId);

export function TileDefs() { const T = getTheme(); return <>{T.TileDefs()}</>; }
export function NumberToken(p: { n: number; x: number; y: number; hot?: boolean }) { return <>{getTheme().NumberToken(p)}</>; }
export function Settlement(p: PieceColor) { return <>{getTheme().Settlement(p)}</>; }
export function City(p: PieceColor & { wall?: boolean; metro?: string | null }) { return <>{getTheme().City(p)}</>; }
export function Road(p: PieceColor & { x1: number; y1: number; x2: number; y2: number }) { return <>{getTheme().Road(p)}</>; }
export function Bridge(p: PieceColor) { return <>{getTheme().Bridge(p)}</>; }
export function Ship(p: PieceColor) { return <>{getTheme().Ship(p)}</>; }
export function Knight(p: PieceColor & { level: number; active: boolean }) { return <>{getTheme().Knight(p)}</>; }
export function Robber() { return <>{getTheme().Robber()}</>; }
export function Pirate() { return <>{getTheme().Pirate()}</>; }
export function Camel() { return <>{getTheme().Camel()}</>; }
export function Barbarian() { return <>{getTheme().Barbarian()}</>; }
export function PathKnight(p: PieceColor & { moved?: boolean }) { return <>{getTheme().PathKnight(p)}</>; }
export function MerchantTent(p: PieceColor) { return <>{getTheme().MerchantTent(p)}</>; }
export function River(p: { d: string }) { return <>{getTheme().River(p)}</>; }
export function Harbor(p: { cx: number; cy: number; a: { x: number; y: number }; b: { x: number; y: number }; type: string }) { return <>{getTheme().Harbor(p)}</>; }
export function FishingGround(p: { cx: number; cy: number; n: number }) { return <>{getTheme().FishingGround(p)}</>; }
export function Conquered() { return <>{getTheme().Conquered()}</>; }
export function LakeTag() { return <>{getTheme().LakeTag()}</>; }
export function Backdrop(p: { x: number; y: number; w: number; h: number }) {
  const T = getTheme();
  return <>{T.Backdrop ? T.Backdrop(p) : null}</>;
}

/**
 * A piece drawn twice: first as a light silhouette a few units wider (styled by .piece-halo, which
 * overrides the drawing's own colours), then as itself. The outline keeps a piece readable on a tile of
 * a similar colour, whatever the theme draws.
 */
export function Haloed({ children }: { children: ReactNode }) {
  return (
    <>
      <g className="piece-halo" aria-hidden="true">{children}</g>
      {children}
    </>
  );
}

/** Bare icon group in a 24-unit box centred on 0,0, for use inside other SVGs. */
export function ResGlyph({ r }: { r: string }) {
  const icons = getTheme().icons;
  return <>{icons[r] ?? icons.any}</>;
}

export function ResIcon({ r, size = 22 }: { r: string; size?: number }) {
  const icons = getTheme().icons;
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true" className="res-icon">
      {icons[r] ?? icons.any}
    </svg>
  );
}

/** The tutorial guide's portrait in a square SVG. */
export function NarratorPortrait({ size = 72, mood }: { size?: number; mood?: 'idle' | 'happy' | 'oops' }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="narrator">
      {getTheme().Narrator({ mood })}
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
      {trackGlyph(track, fill ?? livePalette.track[i] ?? '#999')}
    </svg>
  );
}

/** One of the five city buildings of a track (level 1–5). */
export function BuildingGlyph({ track, level, size = 26, fill }: { track: string; level: number; size?: number; fill?: string }) {
  const i = ['trade', 'politics', 'science'].indexOf(track);
  return (
    <svg viewBox="-13 -15 26 26" width={size} height={size} aria-hidden="true" className="building-glyph">
      {buildingGlyph(track, level, fill ?? livePalette.track[i] ?? '#999')}
    </svg>
  );
}
