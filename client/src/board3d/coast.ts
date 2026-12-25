import { Geo, mat } from './geo';
import { clamp, fbm, mixc, norm, smooth } from './math';

/** The shoreline: where land ends, the beach under and around the tiles, and the distance map the water is shaded with. */

export const WATER_Y = -0.105;
export interface Spot {
  x: number;
  y: number;
}

/** Signed distance from a point to a pointy-top hexagon of radius 1. */
function sdHex(px: number, py: number) {
  const r = Math.sqrt(3) / 2;
  let x = Math.abs(py),
    y = Math.abs(px);
  const d = Math.min(-0.8660254 * x + 0.5 * y, 0) * 2;
  x -= -0.8660254 * d;
  y -= 0.5 * d;
  x -= clamp(x, -0.57735 * r, 0.57735 * r);
  y -= r;
  return Math.hypot(x, y) * Math.sign(y);
}

/** Distance to the nearest of many tiles, looking only at those close by. */
class Field {
  private cells = new Map<string, Spot[]>();
  constructor(tiles: Spot[]) {
    for (const h of tiles) {
      const cx = Math.floor(h.x / 2),
        cy = Math.floor(h.y / 2);
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          const k = `${cx + i},${cy + j}`;
          const list = this.cells.get(k);
          if (list) list.push(h);
          else this.cells.set(k, [h]);
        }
    }
  }
  at(x: number, y: number) {
    let d = 4;
    for (const h of this.cells.get(`${Math.floor(x / 2)},${Math.floor(y / 2)}`) ?? []) {
      if ((x - h.x) ** 2 + (y - h.y) ** 2 < (d + 1.2) ** 2 || d >= 4) d = Math.min(d, sdHex(x - h.x, y - h.y));
    }
    return d;
  }
}

export class Coast {
  private land: Field;
  private board: Field;
  constructor(land: Spot[], all: Spot[]) {
    this.land = new Field(land);
    this.board = new Field(all);
  }
  /** Below 0 on dry land, above it in the water; a sandy margin with small bays goes round the tiles. */
  shore(x: number, z: number) {
    const d = this.land.at(x, z);
    if (d >= 4) return 4;
    return d - 0.2 - (fbm(x * 1.3 + 3, z * 1.3 - 5, 3) - 0.5) * 0.26 - (fbm(x * 5 + 1, z * 5, 2) - 0.5) * 0.05;
  }
  /** r: shore distance, g: distance to the edge of the board. Fills only the texels inside the given world rectangle. */
  map(box: number[], n: number, m: number, part?: number[]) {
    const [i0, i1, j0, j1] = part ?? [0, n, 0, m],
      a = new Float32Array((i1 - i0) * (j1 - j0) * 2);
    let k = 0;
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const x = box[0] + ((i + 0.5) / n) * box[2],
          z = box[1] + ((j + 0.5) / m) * box[3];
        a[k++] = this.shore(x, z);
        a[k++] = this.board.at(x, z);
      }
    return a;
  }

  /** The sand inside one square of the board; empty where there is none. */
  beach(x0: number, z0: number, size: number, step: number): Geo | null {
    const n = Math.round(size / step),
      W = n + 3,
      S = new Float32Array(W * W),
      H = new Float32Array(W * W);
    let any = false;
    for (let j = 0; j < W; j++)
      for (let i = 0; i < W; i++) {
        const x = x0 + (i - 1) * step,
          z = z0 + (j - 1) * step,
          s = this.shore(x, z),
          k = j * W + i;
        S[k] = s;
        if (s < 0.42) any = true;
        H[k] = s > 0.5 ? -0.4 : Math.min(0, WATER_Y - s * 0.62) + (s < -0.18 ? (fbm(x * 9, z * 9, 2) - 0.5) * 0.012 : 0);
      }
    if (!any) return null;
    const g = new Geo(),
      m = mat(0.95, 0, 0.12),
      id = new Int32Array(W * W).fill(-1);
    for (let j = 1; j < W - 1; j++)
      for (let i = 1; i < W - 1; i++) {
        const k = j * W + i,
          s = S[k];
        if (s > 0.42) continue;
        const x = x0 + (i - 1) * step,
          z = z0 + (j - 1) * step;
        let c = mixc('#efd9a4', '#e2c284', fbm(x * 4, z * 4, 3));
        if (s > -0.055) c = mixc(c, '#b99a66', smooth(-0.055, 0, s) * 0.75);
        if (s < -0.2) c = mixc(c, '#f0dfb6', 0.5);
        id[k] = g.vert([x, H[k], z], norm([(H[k - 1] - H[k + 1]) / (2 * step), 1, (H[k - W] - H[k + W]) / (2 * step)]), c, m);
      }
    for (let j = 1; j < W - 2; j++)
      for (let i = 1; i < W - 2; i++) {
        const a = id[j * W + i],
          b = id[j * W + i + 1],
          c = id[(j + 1) * W + i],
          d = id[(j + 1) * W + i + 1];
        if (a >= 0 && b >= 0 && c >= 0 && d >= 0) g.i.push(a, c, b, b, c, d);
      }
    return g;
  }
}
