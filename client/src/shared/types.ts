export const RES = ['brick', 'lumber', 'wool', 'grain', 'ore', 'paper', 'cloth', 'coin'] as const;
export type Res = (typeof RES)[number];
export type Bag = Partial<Record<Res, number>>;

export interface Settings {
  seafarers: boolean;
  scenario: string;
  tbScenario: string;
  citiesKnights: boolean;
  fishermen: boolean;
  harbormaster: boolean;
  friendlyRobber: boolean;
  eventCards: boolean;
  specialBuild: boolean;
  vpTarget: number;
  taskTimeout: number;
  /** Seconds a trade offer stays open; 0 = no limit. */
  offerTimeout?: number;
  target?: number;
  defaultTarget?: number;
}

export interface HexJ { id: number; x: number; y: number; t: string; n: number; home: boolean; island: number }
export interface BoardJ {
  hexes: HexJ[];
  vertices: { id: number; x: number; y: number }[];
  edges: { id: number; a: number; b: number }[];
  harbors: { edge: number; type: Res | 'any'; hex: number }[];
  fishing: { edge: number; n: number; hex: number }[];
  rivers: number[][];
  bridgeSites: number[];
  center: number;
}

export interface BuildingJ { v: number; o: number; t: 'settlement' | 'city'; wall: boolean; metro?: string | null }
export interface EdgePieceJ { e: number; o: number; t: 'road' | 'ship' | 'bridge' }
export interface KnightJ { v: number; o: number; level: number; active: boolean; ready: boolean }

export interface PlayerJ {
  seat: number;
  vp: number;
  cards: number;
  /** Cards this player may hold on a 7 without discarding half (7, plus 2 per city wall). */
  handLimit?: number;
  dev: number;
  knights: number;
  roadLen: number;
  longest: boolean;
  largest: boolean;
  harbormaster: boolean;
  boot: boolean;
  fish: number;
  target: number;
  roads: number;
  ships: number;
  settlements: number;
  cities: number;
  impr?: number[];
  progress?: number;
  defender?: number;
  strength?: number;
  walls?: number;
  totalVP?: number;
  gold?: number;
  wealthiest?: boolean;
  poor?: boolean;
  bridges?: number;
  prisoners?: number;
}

export interface TaskJ {
  type: 'discard' | 'pick' | 'robber' | 'progressPick' | 'progressDiscard' | 'give' | 'take' | 'takeProgress'
    | 'removeKnight' | 'placeKnight' | 'retreat' | 'pillage' | 'metropolis'
    | 'caravanBid' | 'caravanPlace' | 'placePathKnight' | 'moveBarbarian' | 'captureBarbarian' | 'steal';
  player: number;
  active: boolean;
  count?: number;
  reason?: string;
  source?: string;
  robber?: boolean;
  pirate?: boolean;
  to?: number;
  from?: number;
  by?: number;
  level?: number;
  track?: number;
  commodities?: boolean;
  hand?: Bag;
  cards?: string[];
}

export interface TurnJ {
  phase: 'setup' | 'roll' | 'main' | 'specialBuild' | 'caravan' | 'over';
  current: number;
  turnNo: number;
  dice: number[] | null;
  eventDie: string | null;
  event: string | null;
  devPlayed: boolean;
  freeRoads: number;
  shipMoved: boolean;
  crane: boolean;
  fleet: Res | null;
  goldBuys: number;
  bids?: Record<string, number>;
  setupStep?: 'settlement' | 'road';
  setupKind?: 'settlement' | 'city';
  setupRound?: number;
  sbCurrent?: number;
}

/** expired: its time ran out with someone accepting; answers are closed, the offerer may still confirm. */
export interface OfferJ { id: number; from: number; to: number; give: Bag; get: Bag; responses: Record<string, boolean>; replyTo: number; ok: boolean; expired?: boolean }

export interface MeJ {
  seat: number;
  hand: Bag;
  dev: string[];
  devNew: string[];
  progress: string[];
  fish: number[];
  vp: number;
  rates: number[];
  /** News for this seat alone, oldest first (see Game.notes on the server). */
  notes?: NoteJ[];
}

/** A card you drew, a card taken from you, or cards that went between you and one other player. */
export type NoteJ =
  | { id: number; k: 'card'; kind: 'dev' | 'progress'; card: string; vp?: boolean; from?: number }
  | { id: number; k: 'cardLost'; kind: 'dev' | 'progress'; card: string; to: number }
  | { id: number; k: 'moved'; from: number; to: number; cards: Record<string, number>; how: 'steal' | 'take' | 'give' };

export interface LegalJ {
  setupVertices?: number[];
  roads?: number[];
  ships?: number[];
  settlements?: number[];
  cities?: number[];
  walls?: number[];
  knights?: number[];
  activate?: number[];
  promote?: number[];
  robberHexes?: number[];
  victims?: Record<string, number[]>;
  shipMoves?: Record<string, number[]>;
  knightMoves?: Record<string, { move: number[]; displace: number[] }>;
  chase?: number[];
  inventorHexes?: number[];
  merchantHexes?: number[];
  openRoads?: number[];
  intrigue?: number[];
  deserter?: number[];
  taskSpots?: number[];
  taskSkip?: boolean;
  taskEdges?: number[];
  taskHexes?: number[];
  barbFrom?: number[];
  barbTo?: number[];
  stealTargets?: number[];
  bridges?: number[];
  pathKnightMoves?: Record<string, Record<string, number>>;
  /** Progress cards in hand that would do nothing now, with the reason (an error code). */
  progressBlocked?: Record<string, string>;
}

export interface CkJ {
  barbarian: number;
  steps: number;
  attacks: number;
  defenderLeft: number;
  metro: number[];
  decks: number[];
  cityStrength: number;
}

export interface LogJ { id: number; k: string; [key: string]: unknown }

export interface GameJ {
  board: BoardJ;
  pieces: {
    buildings: BuildingJ[];
    edges: EdgePieceJ[];
    knights: KnightJ[];
    camels?: number[];
    caravans?: { head: number; ended: boolean }[];
    camelsLeft?: number;
    barbarians?: Record<string, number>;
    conquered?: number[];
    pathKnights?: { e: number; o: number; moved: boolean }[];
    barbSupply?: number;
  };
  robber: number;
  pirate: number;
  merchant: { hex: number; owner: number } | null;
  players: PlayerJ[];
  turn: TurnJ;
  pending: TaskJ[];
  offers: OfferJ[];
  bank: Bag;
  devDeck: number;
  ck?: CkJ;
  winner: number;
  log: LogJ[];
  me?: MeJ;
  legal?: LegalJ;
}

export type BotLevel = 'easy' | 'normal';
export interface SeatJ {
  name: string;
  color: string;
  online: boolean;
  /** Taken out of the game by the host; the server plays the seat. */
  out?: boolean;
  /** A computer player, and how well it plays; absent for a person. */
  bot?: BotLevel;
}
export interface RoomJ {
  code: string;
  host: number;
  seats: SeatJ[];
  settings: Settings;
  started: boolean;
  timers?: Record<string, number>;
  /** Milliseconds left on each open trade offer, by offer id (absent when offers have no limit). */
  offerTimers?: Record<string, number>;
  /** Before the start: a sample board for the chosen options. */
  preview?: BoardJ;
}
export interface ChatJ { id: number; seat: number; text: string }
export interface Txt { vi: string; en: string }
export interface TutorialJ {
  lesson: string;
  mode: string;
  title: Txt;
  step: number;
  steps: number;
  done: boolean;
  next: string | null;
  kind?: 'info' | 'quiz' | 'do';
  text?: Txt;
  hint?: Txt;
  options?: Txt[];
  wrong?: number[];
  answered?: number | null;
  explain?: Txt;
  focus?: { vertices: number[]; edges: number[]; hexes: number[]; ui: string[] };
}
export interface LessonJ { id: string; mode: string; title: Txt; summary: Txt; steps: number }
export interface ModeJ { id: string; title: Txt; summary: Txt; lessons: LessonJ[] }
export interface StateMsg { t: 'state'; you: number; room: RoomJ; chat: ChatJ[]; game: GameJ | null; tutorial?: TutorialJ }
