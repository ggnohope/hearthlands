import { clamp, cross, h2, M, mixc, norm, PI, shadeC, sub, TAU, type Col, type Rng } from '../math';
import { CLOTH, Geo, GLOW, LEAF, mat, PAINT, STONE, WOOD } from '../geo';
import { Piece, TIMBER } from './pieces';

/** Scenery that stands on the tiles. */
export const Prop = {
  pine(g: Geo, h: number, c: Col, r: Rng): void {
    g.set('#7a4f33', WOOD).cyl(0.018, h * 0.3, 8);
    const n = 3,
      tw = r() * 6;
    for (let k = 0; k < n; k++) {
      const y = h * (0.18 + k * 0.24),
        R = h * (0.34 - k * 0.075),
        H = h * (0.42 - k * 0.03),
        cc = shadeC(c, k * 0.09 - 0.06);
      g.set(cc, LEAF).at([M.t(0, y, 0), M.ry(tw + k)], () =>
        g.lathe(
          [
            [0, 0.01],
            [R * 0.7, -0.004],
            [R, 0.0],
            [R * 0.9, H * 0.12],
            [R * 0.5, H * 0.52],
            [R * 0.14, H * 0.9],
            [0, H],
          ],
          14,
          { wob: (a, yy) => 1 + 0.1 * Math.sin(a * 5) * (yy < H * 0.2 ? 1 : 0.4), colf: (yy) => shadeC(cc, yy < H * 0.1 ? -0.18 : (yy / H) * 0.16) },
        ),
      );
    }
  },
  tree(g: Geo, h: number, c: Col, s: number): void {
    g.set('#80553a', WOOD).at(M.id(), () =>
      g.lathe(
        [
          [0.026, 0],
          [0.016, h * 0.25],
          [0.02, h * 0.5],
        ],
        8,
      ),
    );
    g.set(c, LEAF).at(M.t(0, h * 0.68, 0), () => {
      g.blob(h * 0.3, 0.16, s, { colf: (p) => shadeC(c, (p[1] / (h * 0.3)) * 0.16 - 0.04) });
      g.at(M.t(h * 0.17, -h * 0.08, h * 0.06), () => g.blob(h * 0.19, 0.14, s + 4, { colf: (p) => shadeC(c, (p[1] / (h * 0.2)) * 0.13 - 0.06) }));
      g.at(M.t(-h * 0.16, -h * 0.05, -h * 0.05), () => g.blob(h * 0.2, 0.14, s + 9, { colf: (p) => shadeC(c, (p[1] / (h * 0.2)) * 0.13 - 0.03) }));
    });
  },
  tuft(g: Geo, c: Col, s: number, r: Rng): void {
    for (let k = 0; k < 4; k++)
      g.set(shadeC(c, r() * 0.2 - 0.06), LEAF).at([M.ry(r() * 6), M.rz(0.25 + r() * 0.3), M.s(s)], () =>
        g.lathe(
          [
            [0, 0],
            [0.007, 0],
            [0.005, 0.03],
            [0, 0.055],
          ],
          5,
        ),
      );
  },
  flower(g: Geo, c: Col, s = 1): void {
    g.at(M.s(s), () => {
      g.set('#6fa24a', LEAF).cyl(0.003, 0.028, 5);
      g.set(c, LEAF).at(M.t(0, 0.03, 0), () => {
        for (let k = 0; k < 5; k++) g.at([M.ry((k * TAU) / 5), M.t(0.0095, 0, 0)], () => g.ball(0.0078, 0.0036, 0.0058, 6));
      });
      g.set('#f6c94c', LEAF).at(M.t(0, 0.032, 0), () => g.ball(0.0058, 0.005, 0.0058, 6));
    });
  },
  rock(g: Geo, r: number, s: number, c: Col = '#a29bb5'): void {
    g.at(M.t(0, r * 0.4, 0), () => g.blob(r, 0.22, s, { flat: true, det: 1, sy: 0.75, colf: (_p, n) => shadeC(c, n[1] * 0.18 - 0.06) }));
  },
  peak(g: Geo, R: number, H: number, s: number): void {
    const c = '#8a82aa';
    const f = (u: number, v: number) => {
      const a = u * TAU,
        q = 1 - v;
      const rid = 1 + 0.2 * Math.cos(a * 3 + s) + 0.13 * Math.cos(a * 5 + s * 2.3);
      const rr = R * Math.pow(q, 0.92) * (1 + (rid - 1) * (0.35 + q * 0.65));
      return [Math.cos(a) * rr, H * Math.pow(v, 1.06), Math.sin(a) * rr];
    };
    const nu = 13,
      nv = 7;
    const P0 = [];
    for (let j = 0; j <= nv; j++) {
      const row = [];
      for (let i = 0; i < nu; i++) {
        const p = f(i / nu, j / nv),
          n = h2(i + s * 13, j * 7 + s) - 0.5;
        row.push(j === nv ? [0, H, 0] : [p[0] * (1 + n * 0.16), p[1] + n * H * 0.055 * (j > 0 ? 1 : 0), p[2] * (1 + n * 0.16)]);
      }
      P0.push(row);
    }
    const m = mat(0.8, 0, 0.08);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = P0[j][i],
          b = P0[j][(i + 1) % nu],
          d = P0[j + 1][i],
          e = P0[j + 1][(i + 1) % nu];
        for (const T of [
          [a, d, b],
          [b, d, e],
        ]) {
          const n = cross(sub(T[1], T[0]), sub(T[2], T[0]));
          if (Math.hypot(...n) < 1e-7) continue;
          const nn = norm(n),
            my = (T[0][1] + T[1][1] + T[2][1]) / 3 / H,
            sn = my + (h2(i * 3 + s, j * 5) - 0.5) * 0.16 > 0.6;
          const cc = sn
            ? mixc('#fffdf6', '#dfe6f7', clamp(0.5 - nn[1]))
            : shadeC(mixc(c, '#6d648f', clamp(1 - my * 1.5)), nn[1] * 0.2 + (h2(i, j + s) - 0.5) * 0.14);
          g.i.push(...T.map((p) => g.vert(p, nn, cc, m)));
        }
      }
  },
  wheat(g: Geo, h: number, r: Rng): void {
    const c = mixc('#f2bf49', '#d99a2e', r() * 0.7);
    g.at([M.ry(r() * 6), M.rz((r() - 0.5) * 0.24), M.rx((r() - 0.5) * 0.24)], () => {
      g.set(shadeC(c, -0.22), LEAF).lathe(
        [
          [0.006, 0],
          [0.004, h * 0.6],
        ],
        4,
      );
      g.set(c, LEAF).at(M.t(0, h * 0.5, 0), () =>
        g.lathe(
          [
            [0, 0],
            [0.0135, h * 0.1],
            [0.0145, h * 0.24],
            [0.007, h * 0.46],
            [0, h * 0.54],
          ],
          6,
          { colf: (y) => shadeC(c, (y / h) * 0.5 - 0.05) },
        ),
      );
    });
  },
  windmill(g: Geo): void {
    g.set('#f4e6c8', STONE).lathe(
      [
        [0, 0],
        [0.078, 0, 1],
        [0.052, 0.22],
        [0.056, 0.225, 1],
        [0, 0.225],
      ],
      18,
    );
    Piece.door(g, 0, 0, 0.076, '#8a5a3a', 0.04, 0.06);
    Piece.window(g, 0, 0.14, 0.06, 0.022, 0.03);
    g.set('#b5563c', PAINT).at(M.t(0, 0.222, 0), () =>
      g.lathe(
        [
          [0, 0],
          [0.07, 0, 1],
          [0.05, 0.045],
          [0, 0.09],
        ],
        18,
      ),
    );
    g.at([M.t(0, 0.235, 0.075), M.rx(-0.08)], () => {
      g.set(TIMBER, WOOD).ball(0.013);
      for (let k = 0; k < 4; k++)
        g.at(M.rz((k * PI) / 2 + 0.35), () => {
          g.set(TIMBER, WOOD).at(M.t(0, 0, 0), () => g.box(0.008, 0.185, 0.008, 0.002));
          g.set('#fff6e2', CLOTH).at(M.t(0.022, 0.04, 0.003), () => g.box(0.04, 0.14, 0.005, 0.002));
          g.set('#d9b98a', WOOD);
          for (const y of [0.07, 0.11, 0.15]) g.at(M.t(0.022, y, 0.006), () => g.box(0.04, 0.005, 0.005, 0.001));
        });
    });
  },
  bale(g: Geo): void {
    g.set('#eebf4f', LEAF).at([M.t(0, 0.036, 0), M.rz(PI / 2), M.t(0, -0.032, 0)], () => {
      g.lathe(
        [
          [0, 0],
          [0.03, 0],
          [0.036, 0.006],
          [0.036, 0.058],
          [0.03, 0.064],
          [0, 0.064],
        ],
        16,
        { colf: (_y, a) => shadeC('#e9b545', Math.sin(a * 11) * 0.12) },
      );
      g.set('#b98235');
      for (const y of [0.017, 0.046])
        g.at(M.t(0, y, 0), () =>
          g.lathe(
            [
              [0.036, 0],
              [0.0385, 0.002],
              [0.036, 0.004],
            ],
            16,
          ),
        );
    });
  },
  kiln(g: Geo): void {
    g.set('#c3603f', STONE).lathe(
      [
        [0, 0],
        [0.092, 0, 1],
        [0.09, 0.05],
        [0.07, 0.1],
        [0.034, 0.13],
        [0.03, 0.18],
        [0.036, 0.185, 1],
        [0.026, 0.19, 1],
        [0, 0.186],
      ],
      20,
      { colf: (y, a) => shadeC('#c3603f', ((Math.floor(y * 55) + Math.floor(a * 4)) % 2) * 0.12 - 0.06) },
    );
    g.set('#4a2a20', STONE).at(M.t(0, 0, 0.083), () => g.box(0.05, 0.054, 0.02, 0.012));
    g.set('#ffa53d', GLOW).at(M.t(0, 0.004, 0.09), () => g.box(0.032, 0.032, 0.012, 0.008));
  },
  cactus(g: Geo, h: number): void {
    const c = '#4f9a5a';
    g.set(c, LEAF);
    const rb = (_y: number, a: number) => shadeC(c, Math.cos(a * 8) * 0.14);
    g.lathe(
      [
        [0.022, 0],
        [0.028, h * 0.3],
        [0.027, h * 0.85],
        [0.016, h * 0.97],
        [0, h],
      ],
      16,
      { colf: rb },
    );
    for (const s of [-1, 1]) {
      const y0 = h * (s > 0 ? 0.42 : 0.3);
      g.tube(
        [
          [0, y0, 0],
          [s * 0.04, y0, 0],
          [s * 0.06, y0 + 0.02, 0],
          [s * 0.062, y0 + h * 0.3, 0],
        ],
        0.015,
        10,
      );
      g.at(M.t(s * 0.062, y0 + h * 0.3, 0), () => g.ball(0.015));
    }
    g.set('#f27a8a', LEAF).at(M.t(0, h, 0), () => g.ball(0.014, 0.01, 0.014));
  },
  fence(g: Geo, n: number): void {
    g.set('#c79a68', WOOD);
    for (let k = 0; k <= n; k++) g.at(M.t((k - n / 2) * 0.07, 0, 0), () => g.box(0.013, 0.062, 0.013, 0.004));
    for (const y of [0.02, 0.042]) g.at([M.t(0, y, 0.004)], () => g.box(n * 0.07 + 0.02, 0.009, 0.008, 0.003));
  },
  bush(g: Geo, r: number, c: Col, s: number): void {
    g.set(c, LEAF).at(M.t(0, r * 0.6, 0), () => g.blob(r, 0.16, s, { sy: 0.85, colf: (p) => shadeC(c, (p[1] / r) * 0.16 - 0.05) }));
  },
  cloud(g: Geo, s: number, seed: number): void {
    const m = mat(1, 0.1, 0.85);
    g.set('#ffffff', m);
    for (const [x, y, z, q] of [
      [0, 0.08, 0, 0.26],
      [0.26, 0.03, 0.05, 0.19],
      [-0.27, 0.02, 0.03, 0.2],
      [0.12, 0.17, -0.05, 0.18],
      [-0.13, 0.15, 0.04, 0.17],
      [0.44, -0.02, 0.02, 0.11],
      [-0.45, -0.02, 0, 0.12],
    ])
      g.at([M.s(s), M.t(x, y, z * 1.6)], () =>
        g.blob(q, 0.1, seed + x * 30, { det: 2, sy: 0.82, colf: (p) => mixc('#dfe9f2', '#ffffff', clamp((p[1] / q) * 0.6 + 0.55)) }),
      );
  },
  sheep(g: Geo, s = 1, look = 0): void {
    g.at(M.s(s), () => {
      g.set('#4a3f3a', CLOTH);
      for (const [x, z] of [
        [-0.045, 0.026],
        [-0.045, -0.026],
        [0.045, 0.026],
        [0.045, -0.026],
      ])
        g.at(M.t(x, 0, z), () => g.cyl(0.011, 0.05, 8));
      g.set('#fff7e8', LEAF);
      g.at(M.t(0, 0.09, 0), () => g.blob(0.078, 0.13, 7, { sy: 0.8, freq: 3.2 }));
      for (const [x, y, z, r] of [
        [-0.05, 0.1, 0.03, 0.04],
        [0.045, 0.105, 0.03, 0.038],
        [0, 0.125, 0, 0.05],
        [-0.05, 0.1, -0.03, 0.04],
        [0.045, 0.1, -0.03, 0.04],
        [-0.075, 0.09, 0, 0.035],
      ])
        g.at(M.t(x, y, z), () => g.blob(r, 0.1, x * 40, { det: 1 }));
      g.at([M.t(0.098, 0.1, 0), M.ry(look)], () => {
        g.set('#4a3f3a', CLOTH).ball(0.036, 0.032, 0.028);
        for (const s2 of [-1, 1]) g.at([M.t(-0.012, 0.008, s2 * 0.03), M.rx(s2 * 0.5)], () => g.ball(0.012, 0.008, 0.02));
        g.set('#fff7e8', LEAF).at(M.t(-0.018, 0.026, 0), () => g.blob(0.026, 0.1, 3, { det: 1 }));
        g.set('#fffaf0', PAINT);
        for (const s2 of [-1, 1]) g.at(M.t(0.024, 0.008, s2 * 0.016), () => g.ball(0.0075));
      });
    });
  },
  crystal(g: Geo, r: number, h: number, c: Col, lean: number, a: number): void {
    g.at([M.ry(a), M.rz(lean)], () => {
      const n = 6,
        pts = [];
      for (let k = 0; k < n; k++) pts.push([Math.cos((k / n) * TAU) * r, Math.sin((k / n) * TAU) * r]);
      const q = (p: number[], y: number, s = 1) => [p[0] * s, y, p[1] * s];
      for (let k = 0; k < n; k++) {
        const A = pts[k],
          B = pts[(k + 1) % n],
          n1 = norm([A[0] + B[0], 0, A[1] + B[1]]),
          n2 = norm([A[0] + B[0], r * 1.2, A[1] + B[1]]),
          cc = shadeC(c, ((k % 3) - 1) * 0.13 + 0.04),
          m = mat(0.18, 0.05, 0.1, 1);
        const i = [
          g.vert(q(A, 0, 0.85), n1, cc, m),
          g.vert(q(B, 0, 0.85), n1, cc, m),
          g.vert(q(A, h * 0.74), n1, cc, m),
          g.vert(q(B, h * 0.74), n1, cc, m),
        ];
        g.i.push(i[0], i[2], i[1], i[1], i[2], i[3]);
        const c2 = shadeC(c, 0.28 + (k % 2) * 0.14);
        const j = [g.vert(q(A, h * 0.74), n2, c2, m), g.vert(q(B, h * 0.74), n2, c2, m), g.vert([0, h, 0], n2, c2, m)];
        g.i.push(j[0], j[2], j[1]);
      }
    });
  },
};
