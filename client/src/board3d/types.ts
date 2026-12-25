import type { RollHot } from '../features/game/RollFx';
import type { GameJ } from '../shared/types';

export type PickKind = 'vertex' | 'edge' | 'hex';

/** What a click on a target would put on the board; shown under the pointer before the click. */
export type GhostKind = 'settlement' | 'city' | 'wall' | 'metro' | 'knight' | 'knightUp' | 'road' | 'ship' | 'bridge'
  | 'robber' | 'merchant' | 'camel' | 'pathKnight' | 'barbarian' | 'danger';
export interface Ghost { kind: GhostKind; track?: string; level?: number; active?: boolean }

export interface Targets {
  vertices?: number[];
  edges?: number[];
  hexes?: number[];
  /** Own pieces that open a menu when clicked. */
  knights?: number[];
  ships?: number[];
  pathKnights?: number[];
  selected?: { kind: PickKind; id: number }[];
  ghost?: Ghost;
}

/** What the board shows and what it reports back. */
export interface BoardProps {
  g: GameJ;
  /** Tutorial highlights: shown as glowing rings, never clickable. */
  focus?: { vertices: number[]; edges: number[]; hexes: number[] };
  /** Touch screen: bigger tap targets, pinch to zoom. */
  coarse?: boolean;
  /** Small screen: fit the land, not the whole sea. */
  tight?: boolean;
  /** Tiles to flash after a roll (see RollFx). */
  rollHot?: RollHot | null;
  colors: string[];
  /** Colour of the player at this screen: targets and previews are drawn in it. */
  mine: string;
  names: string[];
  targets: Targets;
  onPick: (kind: PickKind, id: number) => void;
  onPiece: (kind: 'knight' | 'ship' | 'pathKnight', id: number) => void;
}
