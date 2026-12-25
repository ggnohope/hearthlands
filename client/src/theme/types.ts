import type { ReactNode } from 'react';

/** Text in both interface languages. */
export interface Txt {
  vi: string;
  en: string;
}

export interface PieceColor {
  /** The player's colour (a hex string from palette.player). */
  c: string;
}

export interface BoardPoint {
  x: number;
  y: number;
}

/**
 * A visual style for the whole game. Everything the board and the panels draw comes from here,
 * so a new style is one folder under src/theme/ plus one line in the registry (theme/index.tsx).
 *
 * Board units: a hex has radius R (100) and is pointy-topped, centred on 0,0. Pieces are drawn
 * centred on their spot (corner, edge midpoint or hex centre) at roughly 40 units across.
 */
export interface Theme {
  id: string;
  name: Txt;
  /** One line shown under the name where the host picks the table's look. */
  blurb: Txt;
  /** Value written to <html data-theme>; the theme's CSS keys off it. */
  cssId: string;
  /** '3d': the table is shown by src/board3d instead of being drawn from this theme. */
  dim?: '3d';

  palette: {
    /** Player colours by name (red, blue, orange, green, purple, brown). */
    player: Record<string, string>;
    /** Improvement track colours: trade, politics, science. */
    track: string[];
    /** Card colours by resource or commodity name (plus "any"). */
    res: Record<string, string>;
    ink: string;
    paper: string;
    shadow: string;
  };

  /** Flat colour that stands for a terrain (lobby map preview). */
  terrainColor(terrain: string): string;
  /** SVG <defs> holding one symbol per terrain (and per variant); see tileHref. */
  TileDefs(): ReactNode;
  /** Which symbol in TileDefs to draw for this hex, e.g. "#tile-forest-2". */
  tileHref(terrain: string, hexId: number): string;
  /** Optional art drawn under all tiles, given the board's bounding box. */
  Backdrop?(props: { x: number; y: number; w: number; h: number }): ReactNode;

  NumberToken(props: { n: number; x: number; y: number; hot?: boolean }): ReactNode;
  Settlement(props: PieceColor): ReactNode;
  City(props: PieceColor & { wall?: boolean; metro?: string | null }): ReactNode;
  Road(props: PieceColor & { x1: number; y1: number; x2: number; y2: number }): ReactNode;
  /** A bridge, drawn along the x axis (the board rotates it onto the edge). */
  Bridge(props: PieceColor): ReactNode;
  Ship(props: PieceColor): ReactNode;
  Knight(props: PieceColor & { level: number; active: boolean }): ReactNode;
  Robber(): ReactNode;
  Pirate(): ReactNode;
  Camel(): ReactNode;
  Barbarian(): ReactNode;
  PathKnight(props: PieceColor & { moved?: boolean }): ReactNode;
  MerchantTent(props: PieceColor): ReactNode;
  /** A river through the hex centres, given as an SVG path. */
  River(props: { d: string }): ReactNode;
  /** A harbor sign at (cx, cy) with piers to the two corners a and b. */
  Harbor(props: { cx: number; cy: number; a: BoardPoint; b: BoardPoint; type: string }): ReactNode;
  FishingGround(props: { cx: number; cy: number; n: number }): ReactNode;
  /** Covers a conquered hex (Barbarian attack). */
  Conquered(): ReactNode;
  /** The label on the lake (Fishermen). */
  LakeTag(): ReactNode;

  /** Resource and commodity glyphs, each centred in a 24-unit box. Keys as in palette.res, plus gold and fish. */
  icons: Record<string, ReactNode>;

  /** The tutorial guide's portrait (square, centred in a 100-unit box) and name. */
  Narrator(props: { mood?: 'idle' | 'happy' | 'oops' }): ReactNode;
  narratorName: Txt;
}
