import { DAY, turned } from './camera';
import type { Geo } from './geo';
import { PI, type Vec } from './math';
import { Goods } from './models/goods';
import { Piece, PLAYER } from './models/pieces';
import { Renderer, type Item } from './renderer';

/**
 * Renders the small pictures the interface uses for cards, buttons and icons, from the same models as the
 * board. Not part of the game: open /?studio, or run scripts/render-sprites.mjs, which saves every picture
 * to src/theme/diorama/img.
 */

interface Shot {
  make: () => Geo;
  yaw: number;
  pitch: number;
  zoom: number;
  at: Vec;
}
const shot = (make: () => Geo, yaw: number, pitch: number, zoom: number, at: Vec): Shot => ({ make, yaw, pitch, zoom, at });

const SHOTS: Record<string, Shot> = {
  brick: shot(Goods.brick, -28, 30, 1.0, [0, 0.12, 0.03]),
  lumber: shot(Goods.lumber, -32, 28, 1.0, [0, 0.11, 0]),
  wool: shot(Goods.wool, 12, 18, 1.05, [0.05, 0.2, 0]),
  grain: shot(Goods.grain, 0, 16, 1.02, [0, 0.2, 0]),
  ore: shot(Goods.ore, 8, 22, 0.95, [0, 0.14, 0]),
  paper: shot(Goods.paper, -28, 34, 0.98, [0, 0.08, 0]),
  cloth: shot(Goods.cloth, -24, 34, 1.0, [0, 0.08, 0.06]),
  coin: shot(Goods.coin, -14, 38, 0.84, [0, 0.05, 0.03]),
  gold: shot(Goods.gold, -14, 26, 0.92, [0, 0.1, 0.02]),
  fish: shot(Goods.fish, 10, 14, 1.0, [0.04, 0.17, 0]),
  devcard: shot(Goods.devcard, 0, 48, 0.98, [0, 0.02, 0]),
  robber: shot(Piece.robber, 6, 14, 1.32, [0.02, 0.19, 0]),
  pirate: shot(Piece.pirate, -30, 16, 2.1, [0, 0.26, 0]),
  camel: shot(Piece.camel, -8, 14, 1.0, [0.02, 0.15, 0]),
  barbarian: shot(Piece.barbarian, -10, 14, 1.0, [0.02, 0.13, 0]),
  barbship: shot(Piece.barbShip, 40, 16, 2.35, [0, 0.3, 0]),
};
for (const c of Object.keys(PLAYER)) {
  const p = PLAYER[c];
  SHOTS[`road-${c}`] = shot(() => Piece.road(c), 32, 34, 1.3, [0, 0.03, 0]);
  SHOTS[`settlement-${c}`] = shot(() => Piece.settlement(p), -24, 24, 0.94, [0, 0.14, 0]);
  SHOTS[`city-${c}`] = shot(() => Piece.city(p), -20, 20, 1.64, [0, 0.25, 0]);
  SHOTS[`wall-${c}`] = shot(() => Piece.city(p, { wall: true }), -20, 28, 1.7, [0, 0.22, 0]);
  SHOTS[`knight-${c}`] = shot(() => Piece.knight(p, 1, true), -12, 16, 1.0, [0, 0.17, 0]);
  SHOTS[`ship-${c}`] = shot(() => Piece.ship(p), -30, 18, 1.5, [0, 0.17, 0]);
  SHOTS[`bridge-${c}`] = shot(() => Piece.bridge(p), 24, 26, 1.3, [0, 0.08, 0]);
}

export const SPRITE_NAMES = Object.keys(SHOTS);

let r: Renderer | null = null;

/** One picture, cut to its outline and at most size pixels across, as a WebP data URL. */
export function renderSprite(name: string, size = 200): string {
  const s = SHOTS[name],
    big = 880;
  r ??= new Renderer(document.createElement('canvas'), { shadow: 2048, taps: 16, ao: 20, dof: 0, bloom: false }, { keep: true });
  const dist = 4.2 * s.zoom * 0.55 + 0.4,
    p = (s.pitch * PI) / 180,
    y = (s.yaw * PI) / 180;
  const items: Item[] = [{ mesh: r.mesh(s.make()) }];
  r.size(big, big);
  r.render(
    'studio',
    big,
    big,
    {
      key: name,
      solids: items,
      light: { ...turned(DAY, s.yaw + 10, 1000), soft: 0.02 },
      bg: [0, 0, 0, 0],
      center: s.at,
      ext: 1.4,
      time: 0,
      exp: 0.6,
      aoR: 0.24,
    },
    {
      at: s.at,
      eye: [s.at[0] + Math.sin(y) * Math.cos(p) * dist, s.at[1] + Math.sin(p) * dist, s.at[2] + Math.cos(y) * Math.cos(p) * dist],
      fov: (14.5 * PI) / 180,
    },
  );
  r.g.bindFramebuffer(r.g.FRAMEBUFFER, null);
  r.g.clearColor(0, 0, 0, 0);
  r.g.clear(r.g.COLOR_BUFFER_BIT);
  r.show('studio', [0, 0, big, big]);
  r.free(items[0].mesh);
  // Cut to the outline.
  const flat = document.createElement('canvas');
  flat.width = flat.height = big;
  const x = flat.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(r.canvas, 0, 0);
  const d = x.getImageData(0, 0, big, big).data;
  let [x0, y0, x1, y1] = [big, big, 0, 0];
  for (let j = 0; j < big; j++)
    for (let i = 0; i < big; i++)
      if (d[(j * big + i) * 4 + 3] > 10) {
        x0 = Math.min(x0, i);
        x1 = Math.max(x1, i);
        y0 = Math.min(y0, j);
        y1 = Math.max(y1, j);
      }
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1,
    k = size / Math.max(w, h),
    out = document.createElement('canvas');
  out.width = Math.round(w * k);
  out.height = Math.round(h * k);
  const o = out.getContext('2d')!;
  o.imageSmoothingQuality = 'high';
  o.drawImage(flat, x0, y0, w, h, 0, 0, out.width, out.height);
  return out.toDataURL('image/webp', 0.9);
}

Object.assign(window, { studio: { names: SPRITE_NAMES, render: renderSprite } });
