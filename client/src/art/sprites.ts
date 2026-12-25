/** Pictures of the board's own pieces and goods, rendered by scripts/render-sprites.mjs. */
import brick from './img/brick.webp';
import lumber from './img/lumber.webp';
import wool from './img/wool.webp';
import grain from './img/grain.webp';
import ore from './img/ore.webp';
import paper from './img/paper.webp';
import cloth from './img/cloth.webp';
import coin from './img/coin.webp';
import gold from './img/gold.webp';
import fish from './img/fish.webp';
import devcard from './img/devcard.webp';
import robber from './img/robber.webp';
import pirate from './img/pirate.webp';
import camel from './img/camel.webp';
import barbarian from './img/barbarian.webp';
import barbship from './img/barbship.webp';
import roadRed from './img/road-red.webp';
import roadBlue from './img/road-blue.webp';
import roadOrange from './img/road-orange.webp';
import roadGreen from './img/road-green.webp';
import roadPurple from './img/road-purple.webp';
import roadBrown from './img/road-brown.webp';
import settlementRed from './img/settlement-red.webp';
import settlementBlue from './img/settlement-blue.webp';
import settlementOrange from './img/settlement-orange.webp';
import settlementGreen from './img/settlement-green.webp';
import settlementPurple from './img/settlement-purple.webp';
import settlementBrown from './img/settlement-brown.webp';
import cityRed from './img/city-red.webp';
import cityBlue from './img/city-blue.webp';
import cityOrange from './img/city-orange.webp';
import cityGreen from './img/city-green.webp';
import cityPurple from './img/city-purple.webp';
import cityBrown from './img/city-brown.webp';
import wallRed from './img/wall-red.webp';
import wallBlue from './img/wall-blue.webp';
import wallOrange from './img/wall-orange.webp';
import wallGreen from './img/wall-green.webp';
import wallPurple from './img/wall-purple.webp';
import wallBrown from './img/wall-brown.webp';
import knightRed from './img/knight-red.webp';
import knightBlue from './img/knight-blue.webp';
import knightOrange from './img/knight-orange.webp';
import knightGreen from './img/knight-green.webp';
import knightPurple from './img/knight-purple.webp';
import knightBrown from './img/knight-brown.webp';
import shipRed from './img/ship-red.webp';
import shipBlue from './img/ship-blue.webp';
import shipOrange from './img/ship-orange.webp';
import shipGreen from './img/ship-green.webp';
import shipPurple from './img/ship-purple.webp';
import shipBrown from './img/ship-brown.webp';
import bridgeRed from './img/bridge-red.webp';
import bridgeBlue from './img/bridge-blue.webp';
import bridgeOrange from './img/bridge-orange.webp';
import bridgeGreen from './img/bridge-green.webp';
import bridgePurple from './img/bridge-purple.webp';
import bridgeBrown from './img/bridge-brown.webp';

export const SPRITES: Record<string, string> = {
  brick, lumber, wool, grain, ore, paper, cloth, coin, gold, fish, devcard, robber, pirate, camel, barbarian, barbship,
};

export type PieceSprite = 'road' | 'settlement' | 'city' | 'wall' | 'knight' | 'ship' | 'bridge';
/** By piece, then by player colour. */
export const PIECE_SPRITES: Record<PieceSprite, Record<string, string>> = {
  road: { red: roadRed, blue: roadBlue, orange: roadOrange, green: roadGreen, purple: roadPurple, brown: roadBrown },
  settlement: { red: settlementRed, blue: settlementBlue, orange: settlementOrange, green: settlementGreen, purple: settlementPurple, brown: settlementBrown },
  city: { red: cityRed, blue: cityBlue, orange: cityOrange, green: cityGreen, purple: cityPurple, brown: cityBrown },
  wall: { red: wallRed, blue: wallBlue, orange: wallOrange, green: wallGreen, purple: wallPurple, brown: wallBrown },
  knight: { red: knightRed, blue: knightBlue, orange: knightOrange, green: knightGreen, purple: knightPurple, brown: knightBrown },
  ship: { red: shipRed, blue: shipBlue, orange: shipOrange, green: shipGreen, purple: shipPurple, brown: shipBrown },
  bridge: { red: bridgeRed, blue: bridgeBlue, orange: bridgeOrange, green: bridgeGreen, purple: bridgePurple, brown: bridgeBrown },
};
