/**
 * Every development and progress card the server deals, with its track and how many are in the deck.
 * Counts mirror server/src/main/java/com/hearthlands/game/Game.java (PROGRESS_COUNT and the dev deck);
 * keep them in step when the server changes.
 */
import type { TRACKS } from './rules';

export type Track = (typeof TRACKS)[number];

export const DEV_CARDS = ['knight', 'vp', 'roadBuilding', 'yearOfPlenty', 'monopoly'] as const;
export type DevId = (typeof DEV_CARDS)[number];

export const PROGRESS_BY_TRACK = {
  science: ['alchemist', 'inventor', 'crane', 'engineer', 'irrigation', 'medicine', 'mining', 'printer', 'roadBuilding', 'smith'],
  trade: ['commercialHarbor', 'masterMerchant', 'merchant', 'merchantFleet', 'resourceMonopoly', 'tradeMonopoly'],
  politics: ['bishop', 'constitution', 'deserter', 'diplomat', 'intrigue', 'saboteur', 'spy', 'warlord', 'wedding'],
} as const;
export type ProgressId = (typeof PROGRESS_BY_TRACK)[Track][number];

/** Every card id; roadBuilding is both a development card and a science card. */
export type CardId = DevId | ProgressId;

/** Copies of each progress card in its deck (18 per track). */
export const PROGRESS_COUNT: Record<ProgressId, number> = {
  alchemist: 2, inventor: 2, crane: 2, engineer: 1, irrigation: 2, medicine: 2, mining: 2, printer: 1, roadBuilding: 2, smith: 2,
  commercialHarbor: 2, masterMerchant: 2, merchant: 6, merchantFleet: 2, resourceMonopoly: 4, tradeMonopoly: 2,
  bishop: 2, constitution: 1, deserter: 2, diplomat: 2, intrigue: 2, saboteur: 2, spy: 3, warlord: 2, wedding: 2,
};

/** Copies of each development card: [up to 4 players, 5–6 players]. */
export const DEV_COUNT: Record<DevId, [number, number]> = {
  knight: [14, 20], vp: [5, 5], roadBuilding: [2, 3], yearOfPlenty: [2, 3], monopoly: [2, 3],
};

const TRACK_OF = new Map<string, Track>();
for (const [track, ids] of Object.entries(PROGRESS_BY_TRACK) as [Track, readonly string[]][]) ids.forEach((id) => TRACK_OF.set(id, track));

export function progTrack(card: string): Track {
  return TRACK_OF.get(card) ?? 'politics';
}

/** Progress cards that score a point the moment they are drawn (they never sit in a hand). */
export const VP_PROGRESS: ProgressId[] = ['printer', 'constitution'];
