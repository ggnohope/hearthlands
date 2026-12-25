import { clamp, fbm, M, mixc, norm, PI, rng, shadeC, smooth, TAU, col, type Rng } from '../math';
import { CLOTH, Geo, GLOW, LEAF, MATTE, METAL, PAINT, STONE, WOOD, mat } from '../geo';
import { GOLD, INKC, Piece } from './pieces';
import { Prop } from './props';

/**
 * Terrain tiles: a painted slab plus scenery. Scenery keeps clear of the middle (the number token), the corners
 * and the edges (the players' pieces) and of any river, so nothing on a tile ever hides what matters in play.
 * Each terrain has a few variants; the board turns them in steps of 60 degrees so repeats are hard to spot.
 */

export const VARIANTS = 3;
/** Height of the ground, and how much of the hexagon the slab fills: the gap shows the sand the roads lie on. */
export const TOP = 0.055;
const FILL = 0.918;

/** Light, base and dark ground colours. */
const GROUND: Record<string, [string, string, string]> = {
  forest: ['#74ad57', '#4f8b42', '#386b35'],
  pasture: ['#b9d873', '#8dbd50', '#6a9f40'],
  fields: ['#ecc45c', '#cf9a36', '#a8752a'],
  hills: ['#d99a72', '#b8714c', '#8f5236'],
  mountains: ['#b8b1d0', '#938bb2', '#6f678f'],
  desert: ['#f6e2b0', '#e9c98a', '#cfa767'],
  gold: ['#f8de90', '#e8bb52', '#c4932c'],
  castle: ['#cfe0a4', '#acc681', '#86a35f'],
  swamp: ['#93ad72', '#6f8f58', '#4f6f45'],
  lake: ['#b5d98a', '#8fc06a', '#6b9c52'],
  oasis: ['#f6e2b0', '#e6cc8c', '#cfa767'],
  fog: ['#5e8f9c', '#4b7d8c', '#3a6878'],
};

/** 1 on the border of a hexagon of radius 1, 0 at its centre. */
export function hexR(x: number, z: number) {
  let m = 0;
  for (let k = 0; k < 3; k++) {
    const a = (k * PI) / 3;
    m = Math.max(m, Math.abs(x * Math.cos(a) + z * Math.sin(a)));
  }
  return m / (Math.sqrt(3) / 2);
}
function cornerD(x: number, z: number) {
  let m = 9;
  for (let k = 0; k < 6; k++) {
    const a = ((60 * k - 30) * PI) / 180;
    m = Math.min(m, Math.hypot(x - Math.cos(a), z - Math.sin(a)));
  }
  return m;
}

/** A line of points (in the tile's own coordinates) that scenery and bumps stay away from. */
export type River = number[][];
function riverD(river: River | undefined, x: number, z: number) {
  let m = 9;
  for (let i = 0; river && i + 1 < river.length; i++) {
    const [a, b] = [river[i], river[i + 1]];
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1));
    m = Math.min(m, Math.hypot(x - a[0] - k * dx, z - a[1] - k * dz));
  }
  return m;
}

/** Height of the ground above the slab. */
function relief(t: string, sx: number, sz: number, river?: River) {
  const amp: Record<string, [number, number]> = {
    pasture: [0.11, 0.28],
    hills: [0.13, 0.3],
    mountains: [0.16, 0.35],
    forest: [0.07, 0.3],
    fields: [0.035, 0.3],
  };
  const [k, lift] = amp[t] ?? [0.05, 0.3];
  return (x: number, z: number) => {
    const n = fbm(x * 2.2 + sx, z * 2.2 + sz, 3) - 0.5;
    const h =
      t === 'desert' || t === 'oasis' ? 0.1 * Math.pow(Math.abs(Math.sin((x * 1.1 + z * 2.4 + n * 2.2) * 1.7 + sx)), 1.4) : k * Math.max(0, n + lift);
    const flat = t === 'lake' || t === 'fog' || t === 'castle' ? 0 : 1;
    return (
      h * flat * smooth(0.28, 0.5, Math.hypot(x, z)) * smooth(1, 0.72, hexR(x, z) / FILL) * (river ? smooth(0.12, 0.34, riverD(river, x, z)) : 1)
    );
  };
}

function slab(g: Geo, t: string, h: (x: number, z: number) => number, lite: boolean) {
  const N = lite ? 14 : 24,
    [li, ba, da] = GROUND[t].map(col);
  const corner = (k: number) => {
    const a = ((60 * k - 30) * PI) / 180;
    return [Math.cos(a), Math.sin(a)];
  };
  const Y = (x: number, z: number) => TOP + h(x, z) - 0.035 * Math.pow(clamp((hexR(x, z) / FILL - 0.93) / 0.07), 2);
  const paint = (x: number, z: number) => {
    const r = hexR(x, z) / FILL,
      n = fbm(x * 3 + 9, z * 3 - 4, 3);
    return r < 0.5 ? mixc(li, ba, smooth(0.1, 0.5, r + (n - 0.5) * 0.3)) : mixc(ba, da, smooth(0.5, 1.02, r + (n - 0.5) * 0.35));
  };
  g.set(ba, t === 'desert' || t === 'oasis' ? MATTE : LEAF);
  for (let k = 0; k < 6; k++) {
    const A = corner(k),
      B = corner(k + 1),
      id: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const row: number[] = [];
      for (let j = 0; j <= i; j++) {
        const u = ((i - j) / N) * FILL,
          v = (j / N) * FILL,
          x = A[0] * u + B[0] * v,
          z = A[1] * u + B[1] * v,
          e = 0.012;
        const n = norm([(Y(x - e, z) - Y(x + e, z)) / (2 * e), 1, (Y(x, z - e) - Y(x, z + e)) / (2 * e)]);
        row.push(g.vert([x, Y(x, z), z], n, paint(x, z)));
      }
      id.push(row);
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j <= i; j++) {
        g.i.push(id[i][j], id[i + 1][j + 1], id[i + 1][j]);
        if (j < i) g.i.push(id[i][j], id[i][j + 1], id[i + 1][j + 1]);
      }
    // The side of the slab.
    const nn = norm([A[0] + B[0], 0.15, A[1] + B[1]]),
      y1 = TOP - 0.035,
      top = shadeC(da, -0.22),
      low = shadeC(da, -0.42);
    const q = [
      [A, y1],
      [B, y1],
      [A, -0.03],
      [B, -0.03],
    ].map((e) => {
      const [p, y] = e as [number[], number];
      return g.vert([p[0] * FILL, y, p[1] * FILL], nn, y < 0 ? low : top);
    });
    g.i.push(q[0], q[1], q[2], q[1], q[3], q[2]);
  }
}

interface Spread {
  r0?: number;
  r1?: number;
  cor?: number;
}
interface Ctx {
  g: Geo;
  r: Rng;
  variant: number;
  lite: boolean;
  /** Places something on the ground at x, z, turned (at random unless ry is given) and scaled. */
  put: (x: number, z: number, f: () => void, ry?: number, s?: number) => void;
  /** Random free spots at least min apart: outside the token's ring, inside the rim, away from corners and rivers. */
  spots: (n: number, min: number, o?: Spread) => number[][];
  free: (x: number, z: number, d?: number) => boolean;
}

const MOUND = (c: string, R: number, H: number, k: number) => (g: Geo) =>
  g.set(c, MATTE).lathe(
    [
      [R, -0.02],
      [R * 0.97, H * 0.3],
      [R * 0.8, H * 0.34, 1],
      [R * 0.76, H * 0.64],
      [R * 0.56, H * 0.68, 1],
      [R * 0.5, H * 0.96],
      [R * 0.3, H],
      [0, H * 1.02],
    ],
    16,
    { wob: (q) => 1 + 0.09 * Math.sin(q * 3 + k) + 0.05 * Math.sin(q * 7), colf: (y) => shadeC(c, Math.floor((y / H) * 3) * 0.1 - 0.08) },
  );

const SCENERY: Record<string, (c: Ctx) => void> = {
  forest({ g, r, variant, lite, put, spots }) {
    const C = ['#3f8a4a', '#2f7a49', '#55994a', '#3a7d58', '#6fa84a'];
    for (const [x, z] of spots(lite ? 18 : 28, lite ? 0.17 : 0.135, { r0: 0.47, r1: 0.84, cor: 0.3 })) {
      const c = C[Math.floor(r() * 5)],
        q = (0.3 + r() * 0.16) * smooth(0.36, 0.62, Math.hypot(x, z));
      put(x, z, r() < 0.74 ? () => Prop.pine(g, q, c, r) : () => Prop.tree(g, q * 0.86, shadeC(c, 0.16), r() * 40));
    }
    for (const [x, z] of spots(lite ? 6 : 16, 0.06, { r0: 0.3, r1: 0.9, cor: 0.2 }))
      put(x, z, () => (r() < 0.5 ? Prop.tuft(g, '#6fae50', 0.8, r) : Prop.bush(g, 0.022 + r() * 0.018, '#5da04a', r() * 30)));
    if (variant === 1)
      for (const [x, z] of spots(1, 0.1, { r0: 0.34, r1: 0.46, cor: 0.3 }))
        put(x, z, () => {
          g.set('#d2513f', PAINT).at(M.t(0, 0.02, 0), () =>
            g.lathe(
              [
                [0, 0.012],
                [0.024, 0.008],
                [0.02, 0.02],
                [0, 0.03],
              ],
              12,
            ),
          );
          g.set('#fff3da').cyl(0.008, 0.024, 8);
        });
  },
  pasture({ g, r, lite, put, spots, free }) {
    spots(5, 0.24, { r0: 0.46, r1: 0.74, cor: 0.34 }).forEach(([x, z], k) =>
      put(x, z, k < 4 ? () => Prop.sheep(g, 0.95 + r() * 0.2, r() - 0.5) : () => Prop.tree(g, 0.33, '#7dbb4e', 12)),
    );
    const a = (Math.floor(r() * 6) * PI) / 3;
    if (free(Math.cos(a) * 0.69, Math.sin(a) * 0.69, 0.3)) put(Math.cos(a) * 0.69, Math.sin(a) * 0.69, () => Prop.fence(g, 6), PI / 2 - a);
    for (const [x, z] of spots(lite ? 14 : 44, 0.05, { r0: 0.3, r1: 0.9, cor: 0.16 }))
      put(x, z, () =>
        r() < 0.55
          ? Prop.tuft(g, '#8cc04e', 0.8 + r() * 0.4, r)
          : Prop.flower(g, ['#fff6ee', '#f7a8a0', '#f6d25a', '#c9a6e8'][Math.floor(r() * 4)], 1.1),
      );
  },
  fields({ g, r, variant, lite, put, free }) {
    const a = (variant * PI) / 3 + PI / 6,
      mill = variant === 0 && free(-0.5, -0.3, 0.3) ? [-0.5, -0.3] : null;
    const du = lite ? 0.13 : 0.092,
      dv = lite ? 0.062 : 0.036;
    for (let k = -10; k <= 10; k++)
      for (let j = -30; j <= 30; j++) {
        const u = k * du,
          v = j * dv + (r() - 0.5) * 0.02;
        const x = Math.cos(a) * u - Math.sin(a) * v,
          z = Math.sin(a) * u + Math.cos(a) * v;
        if (Math.hypot(x, z) < 0.385 || hexR(x, z) > 0.855 || cornerD(x, z) < 0.24 || !free(x, z, 0.17)) continue;
        if (mill && Math.hypot(x - mill[0], z - mill[1]) < 0.15) continue;
        put(x + (r() - 0.5) * 0.022, z + (r() - 0.5) * 0.022, () => Prop.wheat(g, 0.13 + r() * 0.045, r), undefined, lite ? 1.35 : 1);
      }
    if (mill) put(mill[0], mill[1], () => Prop.windmill(g), 0.35, 1.25);
    for (const [x, z, q] of [
      [0.31, 0.13, 0.4],
      [-0.2, 0.31, 1.2],
    ])
      if (free(x, z)) put(x, z, () => Prop.bale(g), q, 0.95);
  },
  hills({ g, r, lite, put, spots }) {
    spots(9, 0.23, { r0: 0.5, r1: 0.74, cor: 0.33 }).forEach(([x, z], k) => {
      if (k === 0) put(x, z, () => Prop.kiln(g), (r() - 0.5) * 0.8, 1.15);
      else if (k < 5) {
        const H = 0.11 + r() * 0.07,
          R = 0.125 + r() * 0.03;
        put(x, z, () => MOUND(['#c97850', '#b56240', '#d48a62'][k % 3], R, H, k)(g));
      } else if (k < 7)
        put(x, z, () => {
          for (const [bx, by, bz, q] of [
            [-0.036, 0, 0, 0],
            [0.036, 0, 0, 0],
            [0, 0, 0.044, 0.1],
            [-0.018, 0.03, 0.01, 0],
            [0.03, 0.03, 0.012, 0.06],
            [0.006, 0.06, 0.012, 0.4],
          ])
            g.set(shadeC('#cf6646', r() * 0.2 - 0.08), STONE).at([M.t(bx, by, bz), M.ry(q)], () => g.box(0.064, 0.029, 0.034, 0.005));
        });
      else put(x, z, () => Prop.bush(g, 0.045, '#7d9a45', r() * 20));
    });
    for (const [x, z] of spots(lite ? 6 : 16, 0.07, { r0: 0.32, r1: 0.88, cor: 0.2 }))
      put(x, z, () => (r() < 0.45 ? Prop.rock(g, 0.016 + r() * 0.02, r() * 50, '#c67a55') : Prop.tuft(g, '#a9a04e', 0.8, r)));
  },
  mountains({ g, r, variant, lite, put, spots, free }) {
    const at = (a: number, R: number, f: () => void, ry?: number) =>
      free(Math.cos(a) * R, Math.sin(a) * R, 0.3) && put(Math.cos(a) * R, Math.sin(a) * R, f, ry);
    for (let k = 0; k < 6; k++) {
      const a = (k * PI) / 3 + (r() - 0.5) * 0.1,
        big = (k + variant * 2) % 6;
      if (big === 5) {
        at(
          a,
          0.6,
          () => {
            g.set('#6a5a50', WOOD);
            for (const s of [-1, 1]) g.at(M.t(s * 0.045, 0, 0), () => g.box(0.016, 0.09, 0.016, 0.003));
            g.at(M.t(0, 0.085, 0), () => g.box(0.12, 0.018, 0.02, 0.004));
            g.set('#2c2434', MATTE).at(M.t(0, 0, -0.01), () => g.box(0.076, 0.085, 0.012, 0.004));
          },
          -a + PI / 2,
        );
        at(a, 0.7, () => Prop.peak(g, 0.19, 0.24, variant + k * 3));
        continue;
      }
      const H = [0.4, 0.29, 0.44, 0.31, 0.36][big],
        R = [0.225, 0.2, 0.235, 0.2, 0.215][big];
      at(a, 0.625, () => Prop.peak(g, R, H, variant + k * 3));
      at(a + 0.42, 0.605, () => Prop.peak(g, 0.115, H * 0.46, variant + k * 5 + 1));
    }
    for (const [x, z] of spots(5, 0.12, { r0: 0.37, r1: 0.5, cor: 0.2 }))
      put(x, z, () => (r() < 0.6 ? Prop.crystal(g, 0.02, 0.07 + r() * 0.04, '#b7a8ef', 0.25, r() * 6) : Prop.rock(g, 0.032, r() * 40)));
    for (const [x, z] of spots(lite ? 4 : 12, 0.06, { r0: 0.34, r1: 0.88, cor: 0.2 })) put(x, z, () => Prop.rock(g, 0.014 + r() * 0.016, r() * 40));
  },
  desert({ g, r, lite, put, spots }) {
    spots(8, 0.24, { r0: 0.46, r1: 0.76, cor: 0.33 }).forEach(([x, z], k) => {
      if (k < 3) put(x, z, () => Prop.cactus(g, 0.2 + r() * 0.08));
      else if (k === 3)
        put(x, z, () => {
          for (let q = 0; q < 3; q++)
            g.set('#eadcc0', STONE).at(M.t((q - 1) * 0.085, 0, 0), () => {
              g.cyl(0.03, 0.03, 12, 0.004);
              g.at(M.t(0, 0.025, 0), () => g.cyl(0.021, [0.16, 0.1, 0.2][q], 14, 0.002));
              if (q !== 1) g.at(M.t(0, [0.18, 0.1, 0.22][q], 0), () => g.box(0.06, 0.02, 0.06, 0.004));
            });
        });
      else put(x, z, () => Prop.rock(g, 0.04 + r() * 0.03, r() * 30, '#dbb27a'));
    });
    for (const [x, z] of spots(lite ? 5 : 12, 0.08, { r0: 0.3, r1: 0.88, cor: 0.2 }))
      put(x, z, () => (r() < 0.5 ? Prop.rock(g, 0.012 + r() * 0.014, r() * 40, '#d1a86f') : Prop.tuft(g, '#b9a552', 0.7, r)));
  },
  gold({ g, r, lite, put, spots }) {
    spots(8, 0.24, { r0: 0.46, r1: 0.74, cor: 0.33 }).forEach(([x, z], k) => {
      if (k === 0)
        // A treasure chest left open.
        put(
          x,
          z,
          () => {
            g.set('#8a5a3a', WOOD).box(0.16, 0.075, 0.1, 0.008);
            g.set('#f3c94c', METAL).at(M.t(0, 0.06, 0), () => g.blob(0.062, 0.2, 3, { sy: 0.5, flat: true, det: 1 }));
            g.set('#a06a42', WOOD).at([M.t(0, 0.075, -0.05), M.rx(-0.95)], () => g.box(0.16, 0.05, 0.1, 0.012));
            g.set(GOLD, METAL);
            for (const s of [-0.055, 0.055]) g.at(M.t(s, 0, 0.05), () => g.box(0.014, 0.076, 0.006, 0.002));
            g.at(M.t(0, 0.04, 0.052), () => g.box(0.026, 0.03, 0.008, 0.003));
          },
          (r() - 0.5) * 0.7,
          1.15,
        );
      else if (k < 5)
        // Heaps of coins.
        put(x, z, () => {
          for (let q = 0; q < 9; q++) {
            const a = r() * TAU,
              d = r() * 0.055;
            g.set(shadeC('#edbb3c', r() * 0.3 - 0.1), METAL).at(
              [M.t(Math.cos(a) * d, (0.055 - d) * r() * 1.1, Math.sin(a) * d), M.rx((r() - 0.5) * 0.7)],
              () => g.cyl(0.032, 0.012, 14, 0.003),
            );
          }
        });
      else put(x, z, () => Prop.rock(g, 0.06 + r() * 0.03, r() * 30, '#c79a4c'));
    });
    for (const [x, z] of spots(lite ? 5 : 14, 0.07, { r0: 0.32, r1: 0.88, cor: 0.2 }))
      put(x, z, () => {
        if (r() < 0.6) g.set('#ffd95e', METAL).at(M.rx(r()), () => g.blob(0.014 + r() * 0.012, 0.3, r() * 30, { flat: true, det: 0 }));
        else Prop.tuft(g, '#c9a83c', 0.8, r);
      });
  },
  lake({ g, r, lite, put, spots }) {
    // Water inside a bank of grass.
    g.set('#e6d3a0', MATTE).at(M.t(0, TOP - 0.004, 0), () =>
      g.lathe(
        [
          [0.69, 0],
          [0.66, 0.012],
          [0.6, 0.008],
          [0.0, 0.006],
        ],
        40,
        { wob: (a) => 1 + 0.05 * Math.sin(a * 3) + 0.03 * Math.sin(a * 5 + 1) },
      ),
    );
    g.set('#3fa3b5', mat(0.16, 0.02, 0, 0.9)).at(M.t(0, TOP + 0.006, 0), () =>
      g.lathe(
        [
          [0.6, 0],
          [0.4, 0.001],
          [0, 0.0015],
        ],
        40,
        {
          wob: (a) => 1 + 0.05 * Math.sin(a * 3) + 0.03 * Math.sin(a * 5 + 1),
          colf: (y) => (y > 0.0012 ? '#2f8aa3' : y > 0.0005 ? '#3b9bb0' : '#8fd6cf'),
        },
      ),
    );
    for (const [x, z] of spots(lite ? 7 : 16, 0.09, { r0: 0.63, r1: 0.86, cor: 0.2 }))
      put(x, z, () => {
        if (r() < 0.6)
          for (let k = 0; k < 4; k++)
            g.at([M.ry(k * 1.7), M.t(0.014, 0, 0), M.rz((r() - 0.5) * 0.24)], () => {
              g.set('#6fa04a', LEAF).cyl(0.0035, 0.13, 5);
              g.set('#8a5a36', WOOD).at(M.t(0, 0.1, 0), () => g.cyl(0.009, 0.04, 8, 0.004));
            });
        else Prop.bush(g, 0.035, '#6fae50', r() * 30);
      });
    for (const [x, z, s] of [
      [0.42, 0.16, 1],
      [-0.4, -0.22, 0.8],
      [-0.3, 0.38, 0.9],
    ])
      g.at([M.t(x, TOP + 0.009, z), M.s(s)], () => {
        g.set('#5fae5a', LEAF).cyl(0.05, 0.004, 14, 0.001);
        if (s === 1) g.set('#f7a8c0', LEAF).at(M.t(0, 0.004, 0), () => g.blob(0.018, 0.25, 4, { sy: 0.7, det: 1 }));
      });
    // A duck.
    g.at([M.t(0.1, TOP + 0.01, -0.44), M.ry(0.6)], () => {
      g.set('#fff7e6', CLOTH).at(M.t(0, 0.022, 0), () => g.ball(0.045, 0.026, 0.03));
      g.at(M.t(0.04, 0.056, 0), () => g.ball(0.02));
      g.set('#f0a03a', PAINT).at(M.t(0.062, 0.053, 0), () => g.ball(0.012, 0.005, 0.009));
    });
  },
  swamp({ g, r, lite, put, spots }) {
    for (const [x, z] of spots(5, 0.3, { r0: 0.4, r1: 0.72, cor: 0.3 }))
      put(
        x,
        z,
        () =>
          g.set('#4a7a68', mat(0.2, 0, 0, 0.8)).lathe(
            [
              [0.13, 0.002],
              [0.12, 0.009],
              [0, 0.009],
            ],
            18,
            { wob: (a) => 1 + 0.14 * Math.sin(a * 3 + x * 9) },
          ),
        0,
      );
    spots(8, 0.2, { r0: 0.42, r1: 0.78, cor: 0.32 }).forEach(([x, z], k) => {
      if (k < 3)
        // A bare, leaning tree.
        put(x, z, () => {
          g.set('#6a5648', WOOD).tube(
            [
              [0, 0, 0],
              [0.01, 0.12, 0],
              [0.05, 0.22, 0.01],
              [0.04, 0.31, 0],
            ],
            (v) => 0.022 * (1.15 - v),
            8,
          );
          g.tube(
            [
              [0.02, 0.15, 0],
              [-0.05, 0.21, 0.02],
              [-0.07, 0.27, 0.01],
            ],
            (v) => 0.011 * (1.2 - v),
            6,
          );
          g.set('#7f9a58', LEAF).at(M.t(-0.05, 0.24, 0.01), () => g.blob(0.04, 0.3, k, { sy: 0.6, det: 1 }));
          g.at(M.t(0.04, 0.29, 0), () => g.blob(0.05, 0.3, k + 5, { sy: 0.6, det: 1 }));
        });
      else
        put(x, z, () => {
          for (let q = 0; q < 5; q++)
            g.at([M.ry(q * 1.4), M.t(0.016, 0, 0), M.rz((r() - 0.5) * 0.3)], () => {
              g.set('#8fa552', LEAF).cyl(0.0035, 0.11 + r() * 0.04, 5);
              g.set('#7a5236', WOOD).at(M.t(0, 0.1, 0), () => g.cyl(0.008, 0.035, 8, 0.003));
            });
        });
    });
    for (const [x, z] of spots(lite ? 5 : 14, 0.07, { r0: 0.32, r1: 0.88, cor: 0.2 })) put(x, z, () => Prop.tuft(g, '#7f9a4c', 1, r));
  },
  oasis({ g, r, lite, put, spots }) {
    g.set('#3fa9b0', mat(0.16, 0.02, 0, 0.9)).at(M.t(0, TOP + 0.004, 0), () =>
      g.lathe(
        [
          [0.34, 0],
          [0.32, 0.01],
          [0, 0.01],
        ],
        32,
        { wob: (a) => 1 + 0.08 * Math.sin(a * 2 + 1) + 0.05 * Math.sin(a * 5), colf: (y) => (y < 0.005 ? '#bfe3c0' : '#3fa9b0') },
      ),
    );
    spots(8, 0.2, { r0: 0.44, r1: 0.7, cor: 0.34 }).forEach(([x, z], k) => {
      if (k < 5) {
        const h = 0.3 + r() * 0.12,
          lean = 0.06 + r() * 0.05;
        put(x, z, () => {
          g.set('#a5764a', WOOD).tube(
            [
              [0, 0, 0],
              [lean * 0.4, h * 0.5, 0],
              [lean, h, 0],
            ],
            (v) => 0.018 * (1.25 - v * 0.6),
            8,
            (_u, v) => shadeC('#a5764a', Math.sin(v * 40) * 0.12),
          );
          g.at(M.t(lean, h, 0), () => {
            for (let q = 0; q < 7; q++)
              g.at(M.ry((q * TAU) / 7 + k), () =>
                g
                  .set(q % 2 ? '#4f9a4a' : '#5fae52', LEAF)
                  .surf(
                    (u, v) => [
                      u * 0.17,
                      0.03 * Math.sin(u * 2.6) - u * u * 0.075 - Math.abs(v - 0.5) * 0.02,
                      (v - 0.5) * 0.055 * Math.sin((u * 0.92 + 0.08) * PI),
                    ],
                    7,
                    2,
                    { two: true },
                  ),
              );
            g.set('#8a5a36', WOOD);
            for (const s of [-1, 1]) g.at(M.t(s * 0.016, -0.014, 0.012), () => g.ball(0.015));
          });
        });
      } else put(x, z, () => Prop.bush(g, 0.045, '#6fae50', r() * 30));
    });
    for (const [x, z] of spots(lite ? 6 : 16, 0.07, { r0: 0.37, r1: 0.88, cor: 0.2 }))
      put(x, z, () => (r() < 0.6 ? Prop.tuft(g, '#86b04e', 1, r) : Prop.rock(g, 0.016 + r() * 0.014, r() * 40, '#d1a86f')));
  },
  castle({ g, r, lite, put, spots }) {
    const stone = '#e4dac2',
      roof = '#8c5aa0';
    const tower = (R: number, H: number) => {
      g.set(stone, STONE).lathe(
        [
          [R * 1.12, 0, 1],
          [R, 0.03],
          [R * 0.96, H],
          [R * 1.16, H + 0.02, 1],
          [R * 1.16, H + 0.05, 1],
          [0, H + 0.05],
        ],
        18,
      );
      Piece.window(g, 0, H * 0.62, R, 0.022, 0.04);
      g.set(roof, PAINT).at(M.t(0, H + 0.045, 0), () =>
        g.lathe(
          [
            [0, 0],
            [R * 1.3, 0, 1],
            [R * 0.7, H * 0.3],
            [0, H * 0.62],
          ],
          18,
          { colf: (y) => shadeC(roof, y * 0.8 - 0.04) },
        ),
      );
    };
    g.at(M.t(0, TOP, 0), () => {
      g.set('#cbbd9f', STONE).cyl(0.52, 0.03, 40, 0.01);
      g.at(M.t(0, 0.026, 0), () => {
        for (let k = 0; k < 4; k++)
          g.at([M.ry((k * PI) / 2), M.t(0, 0, 0.32)], () => {
            g.set(stone, STONE).box(0.6, 0.13, 0.05, 0.006);
            for (let q = -3; q <= 3; q++) g.at(M.t(q * 0.082, 0.126, 0), () => g.box(0.045, 0.035, 0.052, 0.005));
            if (k === 0) {
              g.set('#5a3d2a', WOOD).at(M.t(0, 0, 0.018), () => g.box(0.1, 0.105, 0.022, 0.02));
              g.set(GOLD, METAL).at(M.t(0.026, 0.05, 0.031), () => g.ball(0.007));
            }
          });
        for (const [x, z] of [
          [-0.31, 0.31],
          [0.31, 0.31],
          [-0.31, -0.31],
          [0.31, -0.31],
        ])
          g.at(M.t(x, 0, z), () => tower(0.075, 0.24));
        g.at(M.t(0, 0, -0.04), () => {
          g.set('#efe5cd', STONE).box(0.26, 0.24, 0.22, 0.008);
          Piece.window(g, -0.06, 0.12, 0.11, 0.03, 0.05);
          Piece.window(g, 0.06, 0.12, 0.11, 0.03, 0.05);
          g.at(M.t(0, 0.235, 0), () => Piece.roof(g, 0.26, 0.12, 0.22, roof));
          g.at(M.t(0.09, 0.02, -0.09), () => tower(0.07, 0.4));
          g.set(INKC, WOOD).at(M.t(0.09, 0.66, -0.09), () => {
            g.cyl(0.005, 0.12, 8);
            Piece.flag(g, '#c9473a', 0.12, 0.1, 0.055);
          });
        });
      });
    });
    for (const [x, z] of spots(lite ? 6 : 14, 0.09, { r0: 0.6, r1: 0.88, cor: 0.24 }))
      put(x, z, () => (r() < 0.5 ? Prop.bush(g, 0.035, '#7fae58', r() * 30) : Prop.tuft(g, '#8cb85a', 1, r)));
  },
  fog({ g, r, variant, lite }) {
    // Nobody knows what lies here yet: a bank of cloud over dark water.
    for (const [x, z, s] of [
      [-0.3, -0.34, 1],
      [0.36, -0.22, 0.95],
      [-0.1, 0.1, 1.15],
      [0.34, 0.36, 0.9],
      [-0.44, 0.34, 0.85],
    ])
      g.at([M.t(x, 0.06 + r() * 0.05, z), M.ry((r() - 0.5) * 0.6)], () => Prop.cloud(g, s * (lite ? 0.92 : 0.9), variant * 7 + x * 10));
  },
};

/** One tile, centred on the origin with its ground at TOP. */
export function buildTile(t: string, variant: number, lite: boolean, river?: River): Geo {
  const g = new Geo(),
    r = rng(variant * 7919 + t.length * 131 + t.charCodeAt(0) * 17 + 13),
    h = relief(t, variant * 3.1 + 5, variant * 2.7 + 3, river);
  if (t !== 'fog') slab(g, t, h, lite);
  const free = (x: number, z: number, d = 0.2) => !river || riverD(river, x, z) > d;
  SCENERY[t]?.({
    g,
    r,
    variant,
    lite,
    free,
    put: (x, z, f, ry = r() * TAU, s = 1) => {
      g.at([M.t(x, TOP + h(x, z) - 0.004, z), M.ry(ry), M.s(s)], f);
    },
    spots: (n, min, { r0 = 0.42, r1 = 0.8, cor = 0.3 } = {}) => {
      const o: number[][] = [];
      for (let k = 0; k < n * 60 && o.length < n; k++) {
        const x = (r() * 2 - 1) * 0.95,
          z = (r() * 2 - 1) * 0.95;
        if (Math.hypot(x, z) < r0 || hexR(x, z) > r1 || cornerD(x, z) < cor || !free(x, z)) continue;
        if (o.some((p) => Math.hypot(p[0] - x, p[1] - z) < min)) continue;
        o.push([x, z]);
      }
      return o;
    },
  });
  return g;
}

/** A river along the middle of its tiles, in board coordinates: banks of sand, then water. */
export function buildRiver(pts: number[][]): Geo {
  const g = new Geo(),
    fine: number[][] = [];
  const at = (i: number) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i + 1 < pts.length; i++)
    for (let k = 0; k < 14; k++) {
      const t = k / 14,
        [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const q = (n: number) =>
        0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      fine.push([q(0), q(1)]);
    }
  fine.push(pts[pts.length - 1]);
  // It winds a little inside every tile, and crosses the sides (where the bridges stand) and the middles straight.
  const line = fine.map((p, i) => {
    const [a, c] = [fine[Math.max(0, i - 1)], fine[Math.min(fine.length - 1, i + 1)]],
      n = norm([c[1] - a[1], 0, a[0] - c[0]]),
      off = 0.075 * Math.sin((i / 7) * PI) * (i < 14 ? 0.5 : 1);
    return [p[0] + n[0] * off, p[1] + n[2] * off];
  });
  fine.splice(0, fine.length, ...line);
  const strip = (w: number, y: number, colf: (s: number, k: number) => number[], m: [number, number, number, number], skirt: boolean) => {
    const cols = skirt ? [-1.5, -1, 0, 1, 1.5] : [-1, -0.45, 0, 0.45, 1];
    const rows = fine.map((p, i) => {
      const a = fine[Math.max(0, i - 1)],
        b = fine[Math.min(fine.length - 1, i + 1)],
        n = norm([b[1] - a[1], 0, -(b[0] - a[0])]),
        // Narrow at the spring.
        wide = w * (1 + 0.12 * Math.sin(i * 0.7)) * Math.min(1, 0.12 + i / 9);
      return cols.map((s) =>
        g.vert(
          [p[0] + n[0] * wide * s, Math.abs(s) > 1.2 ? -0.02 : y, p[1] + n[2] * wide * s],
          Math.abs(s) > 1.2 ? norm([n[0] * s, 0.6, n[2] * s]) : [0, 1, 0],
          colf(s, i),
          m,
        ),
      );
    });
    for (let i = 0; i + 1 < rows.length; i++)
      for (let k = 0; k + 1 < cols.length; k++)
        g.i.push(rows[i][k], rows[i + 1][k], rows[i][k + 1], rows[i][k + 1], rows[i + 1][k], rows[i + 1][k + 1]);
  };
  strip(0.155, TOP + 0.008, () => col('#e9d6a4'), MATTE, true);
  strip(
    0.115,
    TOP + 0.016,
    (s, k) => (Math.abs(s) > 0.9 ? col('#8ccfc8') : mixc('#2a8199', '#44a0b0', 0.5 + 0.5 * Math.sin(k * 0.9 + s * 2))),
    mat(0.18, 0.02, 0, 0.9),
    false,
  );
  return g;
}

/** The camp fire on the title screen. */
export function campfire(): Geo {
  const g = new Geo();
  for (let k = 0; k < 7; k++) g.at(M.t(Math.cos(k * 0.9) * 0.075, 0.006, Math.sin(k * 0.9) * 0.075), () => Prop.rock(g, 0.022, k * 7, '#a79f9a'));
  g.set('#7a4f33', WOOD);
  for (const a of [0.3, 1.4, 2.5]) g.at([M.t(0, 0.022, 0), M.ry(a), M.rz(PI / 2), M.t(0, -0.06, 0)], () => g.cyl(0.012, 0.12, 8));
  const flame = (c: string, m: [number, number, number, number], r: number, h: number) =>
    g.set(c, m).lathe(
      [
        [0, 0],
        [r * 0.9, h * 0.1],
        [r, h * 0.27],
        [r * 0.45, h * 0.65],
        [0, h],
      ],
      12,
    );
  g.at(M.t(0, 0.02, 0), () => flame('#ff8a30', mat(0.5, 0.8), 0.04, 0.13));
  g.at(M.t(0.006, 0.022, 0.012), () => flame('#ffd070', GLOW, 0.024, 0.08));
  return g;
}
