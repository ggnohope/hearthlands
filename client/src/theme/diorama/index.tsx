import type { Theme } from '../types';
import fantasy from '../fantasy';
import { PIECE_SPRITES, SPRITES, type PieceSprite } from './sprites';

/**
 * Diorama: the table in 3D (see src/board3d), with an interface to match: sea-dark panels tell you things, paper is for
 * things you press, and one marigold button is the next step. The board is not drawn from here; this theme brings the
 * palette, the pictures on cards and buttons, and theme.css. What it does not redraw it takes from Fantasy.
 */

/** A little deeper than on the 2D boards, so white lettering stands on them. */
const PLAYER: Record<string, string> = {
  red: '#b32538',
  blue: '#2557c8',
  orange: '#cf5a08',
  green: '#13804f',
  purple: '#7a3ec6',
  brown: '#6b4226',
};
const colourName = (c: string) => Object.keys(PLAYER).find((k) => PLAYER[k] === c) ?? 'red';

const pic = (href: string, size: number) => (
  <image href={href} x={-size / 2} y={-size / 2} width={size} height={size} preserveAspectRatio="xMidYMid meet" />
);
const piece =
  (kind: PieceSprite, size: number) =>
  ({ c }: { c: string }) =>
    pic(PIECE_SPRITES[kind][colourName(c)], size);

const diorama: Theme = {
  ...fantasy,
  id: 'diorama',
  cssId: 'diorama',
  dim: '3d',
  name: { vi: 'Sa bàn', en: 'Diorama' },
  blurb: { vi: 'Đảo gỗ sơn tay, xoay và phóng to thoải mái.', en: 'A hand-painted wooden island you can turn and zoom.' },
  palette: {
    ...fantasy.palette,
    player: PLAYER,
    res: {
      ...fantasy.palette.res,
      brick: '#eeb193',
      lumber: '#b3d596',
      wool: '#dfeebb',
      grain: '#f7dd8e',
      ore: '#cbc5e2',
      paper: '#f5e9cb',
      cloth: '#dcbde2',
      coin: '#f2d47e',
    },
  },
  Settlement: piece('settlement', 40),
  City: ({ c, wall }) => pic(PIECE_SPRITES[wall ? 'wall' : 'city'][colourName(c)], 50),
  Road: ({ c, x1, y1, x2, y2 }) => <g transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2})`}>{pic(PIECE_SPRITES.road[colourName(c)], 56)}</g>,
  Bridge: piece('bridge', 100),
  Ship: piece('ship', 42),
  Knight: ({ c }) => pic(PIECE_SPRITES.knight[colourName(c)], 44),
  PathKnight: ({ c }) => pic(PIECE_SPRITES.knight[colourName(c)], 40),
  Robber: () => pic(SPRITES.robber, 56),
  Pirate: () => pic(SPRITES.pirate, 60),
  Camel: () => pic(SPRITES.camel, 46),
  Barbarian: () => pic(SPRITES.barbarian, 40),
  icons: {
    ...fantasy.icons,
    ...Object.fromEntries(['brick', 'lumber', 'wool', 'grain', 'ore', 'paper', 'cloth', 'coin', 'gold', 'fish'].map((r) => [r, pic(SPRITES[r], 24)])),
  },
};
export default diorama;
