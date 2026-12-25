import { col, M, mixc, PI, shadeC, TAU, type Col, type Mat } from '../math';
import { CLOTH, Geo, GLOW, mat, MATTE, METAL, PAINT, STONE, WOOD } from '../geo';

/** Player colours on the board: the palette's hues, a little deeper so they stay themselves in sunlight. */
export const PLAYER: Record<string, string> = {
  red: '#c42a3c',
  blue: '#2557c8',
  orange: '#e06c00',
  green: '#13804f',
  purple: '#7a3ec6',
  brown: '#6b4226',
};
export const CREAM = '#fbeed2';
export const PLASTER = '#f7e6c4';
export const TIMBER = '#8a5a3a';
export const INKC = '#3a2618';
export const LAMP = '#ffcf6a';
export const GOLD = '#e9b23c';
const STEEL = '#c9cfd8';
const WOODC = '#b98a5a';
/** The pattern inlaid in each colour's roads and crest, so a colour never has to be told by its hue alone. */
export const MARK: Record<string, string> = { red: 'dots', blue: 'chevrons', orange: 'bars', green: 'diamonds', purple: 'crosses', brown: 'line' };

/** Every playing piece. Bases sit on y = 0 and fronts face +z. */
export const Piece = {
  /** Cream foot under every piece: the 3D version of today's light halo. */
  foot(g: Geo, r: number, c: Col): void {
    g.set(CREAM, PAINT).cyl(r, 0.028, 28, 0.009);
    g.set(c, PAINT).at(M.t(0, 0.022, 0), () =>
      g.lathe(
        [
          [r * 0.8, 0],
          [r * 0.8, 0.014, 1],
          [r * 0.7, 0.014, 1],
          [r * 0.7, 0],
        ],
        28,
      ),
    );
  },
  roof(g: Geo, w: number, h: number, d: number, c: Col, rows = 4, over = 0.03): void {
    // two slopes of overlapping painted slats
    const L = Math.hypot(w / 2 + over, h * (1 + over / (w / 2))),
      a = Math.atan2(h, w / 2);
    for (const s of [1, -1])
      for (let k = 0; k < rows; k++) {
        const t = (k + 0.5) / rows;
        const cx = s * (w / 2 + over) * (1 - t),
          cy = h * (1 + over / (w / 2)) * t - (h * over) / (w / 2);
        g.set(shadeC(c, k % 2 ? 0.07 : -0.03), PAINT).at([M.t(cx, cy, 0), M.rz(-s * a + s * 0.07)], () =>
          g.at(M.t(0, -0.012, 0), () => g.box((L / rows) * 1.28, 0.026, d + over * 2, 0.009)),
        );
      }
    g.set(shadeC(c, 0.22), PAINT).at(M.t(0, h - 0.004, 0), () => g.box(0.04, 0.026, d + over * 2.3, 0.011));
  },
  gableWall(g: Geo, w: number, wh: number, rh: number, d: number, c: Col): void {
    g.set(c, STONE).at(M.t(0, 0, 0), () =>
      g.prism(
        [
          [-w / 2, 0],
          [w / 2, 0],
          [w / 2, wh],
          [0, wh + rh * 0.96],
          [-w / 2, wh],
        ],
        d,
        (p) => shadeC(c, p[1] < 0.02 ? -0.18 : 0),
      ),
    );
  },
  window(g: Geo, x: number, y: number, z: number, w = 0.034, h = 0.044, ry = 0): void {
    g.at([M.t(x, y, z), M.ry(ry)], () => {
      g.set(TIMBER, WOOD).at(M.t(0, -0.006, 0), () => g.box(w + 0.018, h + 0.018, 0.012, 0.004));
      g.set(LAMP, GLOW).at(M.t(0, 0.002, 0.004), () => g.box(w, h, 0.012, 0.004));
      g.set(TIMBER, WOOD).at(M.t(0, 0.002, 0.011), () => g.box(0.006, h, 0.004, 0.001));
    });
  },
  door(g: Geo, x: number, y: number, z: number, c: Col, w = 0.05, h = 0.078): void {
    g.set(shadeC(c, -0.45), WOOD).at(M.t(x, y, z), () => {
      g.box(w, h * 0.75, 0.016, 0.004);
      g.at([M.t(0, h * 0.72, 0), M.rx(PI / 2)], () => g.at(M.t(0, -0.008, 0), () => g.cyl(w / 2, 0.016, 14, 0.002)));
      g.set(GOLD, METAL).at(M.t(w * 0.25, h * 0.4, 0.011), () => g.ball(0.006));
    });
  },
  settlement(c: Col): Geo {
    const g = new Geo();
    Piece.foot(g, 0.185, c);
    g.at([M.t(0, 0.026, 0), M.s(1.12)], () => {
      g.set('#cbb793', STONE).box(0.215, 0.022, 0.175, 0.006);
      Piece.gableWall(g, 0.2, 0.105, 0.095, 0.16, PLASTER);
      g.set(TIMBER, WOOD);
      for (const x of [-0.097, 0.097]) g.at(M.t(x, 0, 0.081), () => g.box(0.014, 0.108, 0.012, 0.003));
      g.at(M.t(0, 0.102, 0.082), () => g.box(0.2, 0.013, 0.012, 0.003));
      Piece.door(g, -0.032, 0.008, 0.082, c);
      Piece.window(g, 0.05, 0.038, 0.081);
      Piece.window(g, 0.1, 0.04, 0, 0.034, 0.042, PI / 2);
      Piece.window(g, -0.1, 0.04, 0, 0.034, 0.042, -PI / 2);
      g.at(M.t(0, 0.105, 0), () => Piece.roof(g, 0.2, 0.1, 0.16, c));
      g.set('#b7795a', STONE).at(M.t(0.055, 0.13, -0.035), () => {
        g.box(0.036, 0.1, 0.036, 0.006);
        g.set('#8d5a43').at(M.t(0, 0.092, 0), () => g.box(0.046, 0.016, 0.046, 0.005));
      });
    });
    return g;
  },
  city(c: Col, { wall, metro }: { wall?: boolean; metro?: string | null } = {}): Geo {
    const g = new Geo();
    Piece.foot(g, wall ? 0.3 : 0.235, c);
    if (wall) Piece.wall(g);
    g.at(M.t(0, 0.026, 0), () => {
      if (metro)
        return (
          ({ trade: Piece.metroTrade, politics: Piece.metroPolitics, science: Piece.metroScience } as Record<string, (g: Geo, c: Col) => void>)[
            metro
          ] ?? Piece.metroTrade
        )(g, c);
      g.at(M.t(-0.058, 0, 0.02), () => {
        g.set('#cbb793', STONE).box(0.2, 0.024, 0.19, 0.006);
        Piece.gableWall(g, 0.185, 0.13, 0.1, 0.175, PLASTER);
        g.set(TIMBER, WOOD);
        for (const x of [-0.09, 0.09]) g.at(M.t(x, 0, 0.089), () => g.box(0.014, 0.13, 0.012, 0.003));
        g.at(M.t(0, 0.122, 0.09), () => g.box(0.185, 0.013, 0.012, 0.003));
        Piece.door(g, -0.03, 0.008, 0.09, c);
        Piece.window(g, 0.045, 0.05, 0.089);
        Piece.window(g, 0, 0.15, 0.089, 0.028, 0.034);
        Piece.window(g, -0.093, 0.05, 0.0, 0.034, 0.044, -PI / 2);
        g.at(M.t(0, 0.13, 0), () => Piece.roof(g, 0.185, 0.105, 0.175, c));
      });
      g.at(M.t(0.098, 0, -0.03), () => {
        g.set('#efe0bd', STONE).lathe(
          [
            [0, 0],
            [0.083, 0, 1],
            [0.074, 0.03],
            [0.07, 0.26],
            [0.082, 0.275, 1],
            [0.082, 0.3, 1],
            [0, 0.3],
          ],
          20,
        );
        g.set('#cdb890');
        for (let k = 0; k < 9; k++) {
          const a = k * 2.4;
          g.at([M.ry(a), M.t(0, 0.05 + ((k * 0.037) % 0.2), 0.069)], () => g.box(0.026, 0.014, 0.008, 0.003));
        }
        Piece.window(g, 0.012, 0.1, 0.071, 0.026, 0.04);
        Piece.window(g, 0.012, 0.2, 0.07, 0.026, 0.04);
        Piece.window(g, 0.07, 0.19, 0.0, 0.026, 0.04, PI / 2);
        g.at(M.t(0, 0.297, 0), () => {
          g.set(c, PAINT).lathe(
            [
              [0, -0.004],
              [0.108, -0.004, 1],
              [0.104, 0.006],
              [0.062, 0.085],
              [0.028, 0.165],
              [0.004, 0.215],
              [0, 0.216],
            ],
            22,
            { colf: (y) => shadeC(c, y > 0.11 ? 0.1 : y > 0.05 ? 0 : -0.06) },
          );
          g.set(TIMBER, WOOD).at(M.t(0, 0.2, 0), () => g.cyl(0.005, 0.1, 8));
          Piece.flag(g, c, 0.3 - 0.0, 0.095, 0.055);
        });
      });
    });
    return g;
  },
  flag(g: Geo, c: Col, y: number, w: number, h: number): void {
    g.set(c, CLOTH).at(M.t(0, y - h, 0), () =>
      g.surf((u, v) => [u * w, v * h * (1 - u * 0.35) + u * h * 0.17, Math.sin(u * 5) * 0.014 * u * 2], 8, 3, { two: true }),
    );
  },
  wall(g: Geo): void {
    const n = 12,
      R = 0.262;
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * TAU;
      if (k === 2 || k === 3) {
        if (k === 3) continue;
        g.at([M.ry((-(k + 1) / n) * TAU + PI / 2)], () => 0);
      }
      g.at([M.ry(a), M.t(0, 0.02, R)], () => {
        const gate = k === 0 || k === 11;
        g.set(k % 2 ? '#d6cbb2' : '#cbbfa4', STONE).box((TAU * R) / n + 0.004, gate ? 0.062 : 0.085, 0.036, 0.006);
        if (!gate) for (const x of [-0.045, 0.045]) g.at(M.t(x, 0.08, 0), () => g.box(0.036, 0.03, 0.038, 0.005));
      });
    }
    for (const a of [(-PI / 6) * 1.0, (PI / 6) * 1.0])
      g.at([M.ry(a), M.t(0, 0.02, R)], () => {
        g.set('#e2d8c0', STONE).cyl(0.036, 0.13, 14, 0.006);
        g.at(M.t(0, 0.125, 0), () => g.cyl(0.042, 0.022, 14, 0.006));
      });
  },
  metroTrade(g: Geo, c: Col): void {
    g.set('#cbb793', STONE).box(0.34, 0.024, 0.26, 0.008);
    g.set('#f3e3c2', STONE).at(M.t(0, 0.02, 0), () => g.box(0.3, 0.15, 0.22, 0.01));
    for (const x of [-0.1, 0, 0.1]) Piece.window(g, x, 0.1, 0.111, 0.036, 0.044);
    Piece.door(g, 0, 0.014, 0.114, c, 0.06, 0.08);
    for (let k = 0; k < 6; k++)
      g.set(k % 2 ? CREAM : c, CLOTH).at([M.t(-0.125 + k * 0.05, 0.088, 0.135), M.rx(0.55)], () => g.box(0.05, 0.012, 0.07, 0.004));
    g.set(c, PAINT).at(M.t(0, 0.168, 0), () =>
      g.lathe(
        [
          [0.0, 0],
          [0.2, 0, 1],
          [0.2, 0.02, 1],
          [0.12, 0.07],
          [0.1, 0.07, 1],
          [0, 0.07],
        ],
        4 * 6,
      ),
    );
    g.set('#f3e3c2', STONE).at(M.t(0, 0.235, 0), () => g.cyl(0.088, 0.05, 24));
    g.set(GOLD, METAL).at(M.t(0, 0.282, 0), () => {
      g.lathe(
        [
          [0.0, 0],
          [0.1, 0, 1],
          [0.104, 0.03],
          [0.09, 0.08],
          [0.05, 0.122],
          [0.012, 0.14],
          [0, 0.142],
        ],
        28,
        { colf: (_y, a) => shadeC(GOLD, Math.cos(a * 10) * 0.12) },
      );
      g.at(M.t(0, 0.138, 0), () => {
        g.cyl(0.006, 0.05, 8);
        g.at(M.t(0, 0.06, 0), () => g.ball(0.022));
      });
    });
    for (const [x, z, r] of [
      [0.15, 0.16, 0.3],
      [0.19, 0.13, -0.2],
    ])
      g.set('#c99560', WOOD).at([M.t(x, 0, z), M.ry(r)], () => g.box(0.05, 0.05, 0.05, 0.005));
    g.set('#ead39c', CLOTH).at(M.t(-0.17, 0.02, 0.14), () => g.blob(0.034, 0.16, 4));
  },
  metroPolitics(g: Geo, c: Col): void {
    const b = '#3f6fae';
    g.set('#cbb793', STONE).box(0.33, 0.024, 0.26, 0.008);
    g.set('#f3e6c9', STONE).at(M.t(0, 0.02, 0), () => {
      g.box(0.17, 0.27, 0.16, 0.01);
      g.at(M.t(0, 0.262, 0), () => {
        g.box(0.2, 0.024, 0.19, 0.006);
        for (let k = 0; k < 8; k++) {
          const q = [
            [-1, 1],
            [0, 1],
            [1, 1],
            [1, 0],
            [1, -1],
            [0, -1],
            [-1, -1],
            [-1, 0],
          ][k];
          g.at(M.t(q[0] * 0.08, 0.02, q[1] * 0.075), () => g.box(0.038, 0.032, 0.038, 0.005));
        }
      });
    });
    for (const s of [-1, 1])
      g.at(M.t(s * 0.125, 0.02, 0.04), () => {
        g.set('#e9dcbf', STONE).cyl(0.05, 0.19, 18, 0.006);
        Piece.window(g, 0, 0.1, 0.05, 0.022, 0.04);
        g.set(c, PAINT).at(M.t(0, 0.186, 0), () =>
          g.lathe(
            [
              [0, 0],
              [0.066, 0, 1],
              [0.04, 0.06],
              [0.004, 0.13],
              [0, 0.131],
            ],
            18,
          ),
        );
      });
    Piece.door(g, 0, 0.02, 0.083, c, 0.06, 0.1);
    g.set(b, CLOTH).at(M.t(0, 0.16, 0.083), () =>
      g.prism(
        [
          [-0.036, 0.09],
          [-0.036, 0.0],
          [0, 0.02],
          [0.036, 0],
          [0.036, 0.09],
        ],
        0.008,
      ),
    );
    g.set(GOLD, METAL).at(M.t(0, 0.216, 0.089), () => g.ball(0.014, 0.014, 0.005));
    g.set(TIMBER, WOOD).at(M.t(0, 0.3, 0), () => {
      g.cyl(0.006, 0.15, 8);
      Piece.flag(g, b, 0.148, 0.1, 0.058);
    });
  },
  metroScience(g: Geo, c: Col): void {
    g.set('#cbb793', STONE).box(0.34, 0.024, 0.25, 0.008);
    g.at(M.t(-0.09, 0.02, 0.01), () => {
      Piece.gableWall(g, 0.16, 0.1, 0.08, 0.2, '#f1e2c3');
      Piece.window(g, -0.034, 0.046, 0.101, 0.03, 0.05);
      Piece.window(g, 0.034, 0.046, 0.101, 0.03, 0.05);
      g.at(M.t(0, 0.1, 0), () => Piece.roof(g, 0.16, 0.08, 0.2, c, 3));
    });
    g.at(M.t(0.075, 0.02, 0), () => {
      g.set('#efe1c2', STONE).cyl(0.098, 0.17, 26, 0.006);
      Piece.window(g, 0, 0.1, 0.098, 0.034, 0.044);
      Piece.door(g, 0, 0, 0.1, c, 0.05, 0.07);
      g.set('#d8c69c').at(M.t(0, 0.164, 0), () => g.cyl(0.106, 0.02, 26, 0.006));
      g.set(c, PAINT).at(M.t(0, 0.18, 0), () =>
        g.lathe(
          [
            [0, 0],
            [0.1, 0, 1],
            [0.1, 0.03],
            [0.084, 0.075],
            [0.045, 0.106],
            [0, 0.115],
          ],
          26,
        ),
      );
      g.set('#c9a06a', METAL).at([M.t(0.0, 0.26, 0.03), M.rz(-0.5), M.rx(0.8)], () => {
        g.cyl(0.022, 0.16, 14, 0.004);
        g.at(M.t(0, 0.15, 0), () => g.cyl(0.03, 0.034, 14, 0.004));
      });
    });
    g.set('#4f9a52', CLOTH).at(M.t(-0.09, 0.2, -0.02), () => {
      g.set(TIMBER, WOOD).cyl(0.005, 0.1, 8);
      Piece.flag(g, '#4f9a52', 0.1, 0.07, 0.04);
    });
  },
  /** Road along x, centred. Cream bed, painted deck, the colour's own inlay on top. */
  road(cn: string, len = 0.66): Geo {
    const g = new Geo(),
      c = PLAYER[cn] || cn,
      k = MARK[cn] || 'dots';
    g.set(CREAM, PAINT).box(len + 0.035, 0.036, 0.132, 0.014);
    g.set(c, PAINT).at(M.t(0, 0.018, 0), () => g.box(len, 0.05, 0.094, 0.016));
    const top = 0.0665;
    g.set('#fff3da', PAINT);
    const n = 5,
      st = (len * 0.8) / n;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * st;
      g.at(M.t(x, top - 0.004, 0), () => {
        if (k === 'dots') g.cyl(0.0165, 0.008, 14, 0.002);
        else if (k === 'bars') g.box(0.016, 0.008, 0.06, 0.003);
        else if (k === 'diamonds') g.at(M.ry(PI / 4), () => g.box(0.033, 0.008, 0.033, 0.003));
        else if (k === 'chevrons') for (const s of [1, -1]) g.at([M.t(0, 0, s * 0.013), M.ry(s * 0.75)], () => g.box(0.042, 0.008, 0.013, 0.003));
        else if (k === 'crosses') {
          g.box(0.046, 0.008, 0.013, 0.003);
          g.box(0.013, 0.0082, 0.046, 0.003);
        } else g.box(st * 0.72, 0.008, 0.014, 0.003);
      });
    }
    return g;
  },
  hull(g: Geo, L: number, W: number, H: number, c: Col, deck: Col = WOODC): void {
    const sec = (v: number) => {
      const t = v * 2 - 1;
      const w = (W / 2) * Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.62),
        sheer = H * (0.9 + 0.42 * t * t);
      return [w, sheer];
    };
    const f = (u: number, v: number) => {
      const [w, sh] = sec(v);
      const a = (u - 0.5) * PI;
      const x = Math.sin(a),
        y = Math.cos(a);
      return [((v * 2 - 1) * L) / 2, sh - (sh + 0.02) * Math.pow(Math.max(y, 0), 0.7), x * w];
    };
    g.set(c, PAINT).surf(f, 14, 22, {
      two: true,
      colf: (u) => {
        const e = Math.abs(u - 0.5) * 2;
        return e > 0.86 ? col(CREAM) : e > 0.72 ? shadeC(c, 0.12) : shadeC(c, -0.02);
      },
    });
    g.set(deck, WOOD).surf(
      (u, v) => {
        const [w, sh] = sec(v);
        return [(((v * 2 - 1) * L) / 2) * 0.97, sh - 0.02, (u * 2 - 1) * w * 0.96];
      },
      4,
      22,
      { two: true },
    );
  },
  sail(g: Geo, c: Col, w: number, h: number, bulge: number, stripe?: string): void {
    g.set(c, CLOTH).surf(
      (u, v) => {
        const b = Math.sin(u * PI) * Math.sin((v * 0.85 + 0.1) * PI) * bulge;
        return [b, v * h, (u - 0.5) * w * (1 - v * 0.12)];
      },
      12,
      12,
      { two: true, colf: (u) => (stripe && Math.floor(u * 5) % 2 ? col(stripe) : col(c)) },
    );
  },
  ship(c: Col): Geo {
    const g = new Geo();
    g.at(M.t(0, -0.02, 0), () => {
      Piece.hull(g, 0.44, 0.17, 0.09, c);
      g.set(TIMBER, WOOD).at(M.t(0.0, 0.05, 0), () => g.cyl(0.009, 0.36, 10));
      g.at(M.t(0.012, 0.14, 0), () => Piece.sail(g, '#fff6e2', 0.22, 0.21, 0.07));
      g.set(c, PAINT).at([M.t(0.076, 0.225, 0), M.rz(-PI / 2 + 0.12)], () => g.cyl(0.042, 0.008, 20, 0.003));
      g.set(TIMBER, WOOD);
      for (const y of [0.135, 0.355]) g.at([M.t(0, y, 0.125), M.rx(-PI / 2)], () => g.cyl(0.006, 0.25, 8));
      g.at(M.t(0, 0.41, 0), () => Piece.flag(g, c, 0.004, -0.09, 0.045));
      g.set(LAMP, GLOW).at(M.t(-0.19, 0.13, 0), () => g.ball(0.016));
    });
    return g;
  },
  pirate(): Geo {
    const g = new Geo(),
      dk = '#5a4a5e';
    g.at(M.t(0, -0.02, 0), () => {
      Piece.hull(g, 0.62, 0.24, 0.125, dk, '#8a6a58');
      g.set(INKC, WOOD).at(M.t(0.02, 0.06, 0), () => g.cyl(0.012, 0.5, 10));
      g.at(M.t(0.036, 0.2, 0), () => Piece.sail(g, '#38313f', 0.32, 0.29, 0.1));
      g.set('#f3ead8', PAINT).at([M.t(0.138, 0.335, 0), M.rz(-PI / 2 + 0.05)], () => {
        g.at([M.s(1, 1, 1)], () => g.cyl(0.036, 0.012, 18, 0.004));
        g.at(M.t(0.04, 0, 0), () => g.cyl(0.02, 0.012, 12, 0.004));
      });
      g.set(INKC, MATTE);
      for (const s of [-1, 1]) g.at(M.t(0.146, 0.342, s * 0.014), () => g.ball(0.009));
      for (const y of [0.19, 0.5]) g.set(INKC, WOOD).at([M.t(0.02, y, 0.18), M.rx(-PI / 2)], () => g.cyl(0.008, 0.36, 8));
      g.at(M.t(0.02, 0.565, 0), () => Piece.flag(g, '#38313f', 0.0, -0.12, 0.06));
      g.at([M.t(-0.17, 0.1, 0), M.ry((PI / 2) * 0.75), M.s(1.15)], () => {
        const f = '#e8a24a';
        g.set('#7a3040', CLOTH).lathe(
          [
            [0, 0],
            [0.045, 0],
            [0.05, 0.03],
            [0.03, 0.08],
            [0, 0.09],
          ],
          16,
        );
        g.set(f, CLOTH).at(M.t(0, 0.105, 0), () => {
          g.ball(0.046, 0.04, 0.042);
          for (const s of [-1, 1]) g.at([M.t(s * 0.028, 0.024, 0), M.rz(-s * 0.3)], () => g.cone(0.014, 0.034, 8));
          g.set('#fff0d8').at(M.t(0, -0.012, 0.034), () => g.ball(0.02, 0.014, 0.014));
          g.set(INKC, PAINT);
          g.at(M.t(-0.016, 0.006, 0.039), () => g.ball(0.0065));
          g.at(M.t(0.017, 0.006, 0.038), () => g.ball(0.013, 0.011, 0.006));
          g.at([M.t(0, 0.024, 0)], () => {
            g.set('#2f2a33', CLOTH).lathe(
              [
                [0, 0],
                [0.062, 0, 1],
                [0.058, 0.012],
                [0.034, 0.014],
                [0.028, 0.04],
                [0, 0.046],
              ],
              16,
            );
          });
        });
      });
    });
    return g;
  },
  star(g: Geo, r: number, d: number): void {
    const o = [];
    for (let k = 0; k < 10; k++) {
      const a = PI / 2 + (k * PI) / 5,
        q = k % 2 ? r * 0.46 : r;
      o.push([Math.cos(a) * q, Math.sin(a) * q]);
    }
    g.prism(o, d);
  },
  knight(c: Col, level = 1, active = true): Geo {
    const g = new Geo();
    g.set(active ? GOLD : '#a79c8b', active ? METAL : STONE).cyl(0.15, 0.03, 28, 0.01);
    g.set(CREAM, PAINT).at(M.t(0, 0.022, 0), () => g.cyl(0.128, 0.016, 28, 0.006));
    const b = active ? c : mixc(c, '#8f8a86', 0.42);
    g.at([M.t(0, 0.034, 0), M.s(1.12), M.rx(active ? 0 : 0.1)], () => {
      g.set(b, CLOTH).lathe(
        [
          [0, 0],
          [0.1, 0],
          [0.106, 0.015],
          [0.092, 0.08],
          [0.066, 0.14],
          [0.04, 0.17],
          [0, 0.178],
        ],
        24,
        { colf: (y, a) => shadeC(b, Math.cos(a * 7) * 0.06 - (y < 0.02 ? 0.12 : 0)) },
      );
      g.set(active ? STEEL : '#a9abb3', METAL).at([M.t(0, 0.205, 0), M.rx(active ? 0 : 0.28), M.rz(active ? 0 : 0.12)], () => {
        g.ball(0.072, 0.07, 0.07, 24);
        g.set('#efc9a0', CLOTH).at(M.t(0, -0.012, 0.036), () => g.ball(0.046, 0.03, 0.04));
        g.set(INKC, PAINT);
        for (const s of [-1, 1])
          g.at(M.t(s * 0.019, -0.004, 0.0725), () => (active ? g.ball(0.0072, 0.009, 0.005) : g.box(0.017, 0.004, 0.004, 0.001)));
        g.set(active ? STEEL : '#a9abb3', METAL).at([M.t(0, 0.02, 0.012), M.rx(-0.15)], () =>
          g.lathe(
            [
              [0.066, 0],
              [0.078, 0.004],
              [0.077, 0.014],
              [0.064, 0.016],
            ],
            24,
          ),
        );
        g.set(b, CLOTH).at([M.t(0, 0.062, -0.012), M.rx(-0.35)], () => g.blob(0.026, 0.25, 3, { sy: 2 }));
      });
      g.at([M.t(-0.082, 0.092, 0.054), M.ry(-0.55)], () => {
        g.set(CREAM, PAINT).prism(
          [
            [-0.042, 0.05],
            [-0.044, -0.005],
            [-0.024, -0.045],
            [0, -0.06],
            [0.024, -0.045],
            [0.044, -0.005],
            [0.042, 0.05],
          ],
          0.014,
        );
        g.set(b, PAINT).at(M.t(0, 0, 0.004), () =>
          g.prism(
            [
              [-0.034, 0.042],
              [-0.036, -0.003],
              [-0.019, -0.038],
              [0, -0.05],
              [0.019, -0.038],
              [0.036, -0.003],
              [0.034, 0.042],
            ],
            0.014,
          ),
        );
        g.set(GOLD, METAL);
        for (let k = 0; k < level; k++) g.at(M.t(0, 0.026 - k * 0.026 + (level === 1 ? -0.02 : 0), 0.014), () => Piece.star(g, 0.0125, 0.006));
      });
      if (active)
        g.at([M.t(0.098, 0.05, 0.045), M.rz(-0.13), M.rx(0.08)], () => {
          g.set('#eef2f7', METAL).at(M.t(0, 0.06, 0), () => g.box(0.016, 0.19, 0.007, 0.003));
          g.set(GOLD, METAL).at(M.t(0, 0.05, 0), () => g.box(0.052, 0.012, 0.015, 0.004));
          g.set(TIMBER, WOOD).cyl(0.008, 0.052, 8);
        });
    });
    return g;
  },
  robber(): Geo {
    const g = new Geo(),
      f = '#8d8798',
      lt = '#d9d4de',
      dk = '#2f2a33';
    g.set('#3f3947', PAINT).cyl(0.17, 0.028, 28, 0.01);
    g.at([M.t(0, 0.026, 0), M.s(1.25)], () => {
      g.set(f, CLOTH).lathe(
        [
          [0, 0],
          [0.09, 0.004],
          [0.106, 0.05],
          [0.092, 0.12],
          [0.058, 0.17],
          [0, 0.185],
        ],
        24,
      );
      g.set(lt).at(M.t(0, 0.078, 0.052), () => g.ball(0.058, 0.066, 0.054));
      g.set('#4a5d52', CLOTH).at(M.t(0, 0.148, 0), () =>
        g.lathe(
          [
            [0.05, 0.02],
            [0.082, 0.012],
            [0.088, -0.008],
            [0.074, -0.02],
            [0.05, -0.014],
          ],
          24,
        ),
      );
      g.at([M.t(0, 0.218, 0.014), M.rx(0.06)], () => {
        g.set(f, CLOTH).ball(0.088, 0.074, 0.076, 26);
        for (const s of [-1, 1]) {
          g.set(f).at([M.t(s * 0.055, 0.05, -0.005), M.rz(-s * 0.35)], () =>
            g.lathe(
              [
                [0, 0],
                [0.028, 0],
                [0.022, 0.03],
                [0.008, 0.046],
                [0, 0.047],
              ],
              12,
            ),
          );
          g.set(dk).at([M.t(s * 0.054, 0.054, 0.012), M.rz(-s * 0.35)], () => g.ball(0.014, 0.02, 0.01));
          g.set(dk, CLOTH).at([M.t(s * 0.034, 0.004, 0.054), M.rz(s * 0.35)], () => g.ball(0.036, 0.022, 0.025));
          g.set('#fffaf0', PAINT).at(M.t(s * 0.032, 0.008, 0.0765), () => g.ball(0.0135));
          g.set('#17131c', PAINT).at(M.t(s * 0.029, 0.008, 0.0885), () => g.ball(0.0068));
        }
        g.set(lt, CLOTH).at(M.t(0, -0.024, 0.066), () => g.ball(0.034, 0.024, 0.028));
        g.set('#17131c', PAINT).at(M.t(0, -0.012, 0.092), () => g.ball(0.012, 0.009, 0.009));
      });
      const T = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16,
          a = t * 2.5;
        T.push([0.07 + Math.sin(a) * 0.1 + t * 0.02, 0.03 + t * 0.2, -0.07 - Math.sin(t * PI) * 0.05]);
      }
      g.set(f, CLOTH).tube(
        T,
        (v) => 0.034 * Math.sin(Math.min(1, 0.25 + v * 1.2) * PI * 0.5) * (v > 0.93 ? 0.55 : 1),
        12,
        (_u, v) => (Math.floor(v * 7) % 2 ? col(dk) : col(f)),
      );
      g.set('#c9a26a', CLOTH).at([M.t(-0.112, 0.06, 0.02), M.rz(0.2)], () => {
        g.blob(0.066, 0.1, 8, { sy: 1.05 });
        g.at(M.t(0, 0.062, 0), () => {
          g.lathe(
            [
              [0.018, 0],
              [0.016, 0.012],
              [0.034, 0.036],
            ],
            12,
          );
          g.set('#8a5a3a').lathe(
            [
              [0.021, 0.008],
              [0.024, 0.013],
              [0.021, 0.018],
            ],
            12,
          );
        });
      });
    });
    return g;
  },
  camel(): Geo {
    const g = new Geo(),
      f = '#d9ad6e';
    g.set(CREAM, PAINT).cyl(0.14, 0.022, 24, 0.008);
    g.at([M.t(0, 0.02, 0), M.s(1.1)], () => {
      g.set(shadeC(f, -0.18), CLOTH);
      for (const [x, z] of [
        [-0.07, 0.03],
        [-0.07, -0.03],
        [0.06, 0.03],
        [0.06, -0.03],
      ])
        g.at(M.t(x, 0, z), () => g.cyl(0.013, 0.11, 10));
      g.set(f, CLOTH).at(M.t(0, 0.14, 0), () => {
        g.ball(0.1, 0.054, 0.05);
        g.at(M.t(-0.03, 0.045, 0), () => g.ball(0.034, 0.042, 0.032));
        g.at(M.t(0.042, 0.04, 0), () => g.ball(0.03, 0.038, 0.03));
      });
      g.set(f, CLOTH).tube(
        [
          [0.08, 0.14, 0],
          [0.12, 0.15, 0],
          [0.14, 0.19, 0],
          [0.145, 0.235, 0],
        ],
        0.022,
        10,
      );
      g.at(M.t(0.165, 0.24, 0), () => g.ball(0.04, 0.024, 0.022));
      g.set('#d2513f', CLOTH).at(M.t(0.004, 0.185, 0), () => g.box(0.05, 0.02, 0.112, 0.008));
      g.set(GOLD, METAL).at(M.t(0.004, 0.2, 0), () => g.box(0.05, 0.008, 0.06, 0.003));
    });
    return g;
  },
  barbarian(): Geo {
    const g = new Geo();
    g.set('#5a4038', PAINT).cyl(0.1, 0.022, 20, 0.008);
    g.at([M.t(0, 0.02, 0), M.s(1.15)], () => {
      g.set('#7a5a3a', CLOTH).lathe(
        [
          [0, 0],
          [0.066, 0],
          [0.06, 0.05],
          [0.034, 0.1],
          [0, 0.11],
        ],
        18,
      );
      g.set('#e6b48c', CLOTH).at(M.t(0, 0.13, 0), () => g.ball(0.044, 0.042, 0.042));
      g.set('#b5653a').at(M.t(0, 0.108, 0.026), () => g.blob(0.032, 0.2, 2, { sy: 1.1 }));
      g.set('#a9a5b5', METAL).at(M.t(0, 0.14, 0), () =>
        g.lathe(
          [
            [0.049, 0],
            [0.05, 0.01],
            [0.034, 0.036],
            [0, 0.05],
          ],
          18,
        ),
      );
      for (const s of [-1, 1])
        g.set('#f3ead8', PAINT).tube(
          [
            [s * 0.042, 0.16, 0],
            [s * 0.07, 0.168, 0],
            [s * 0.08, 0.2, 0],
          ],
          (v) => 0.012 * (1.1 - v),
          8,
        );
      g.set(INKC, PAINT);
      for (const s of [-1, 1]) g.at(M.t(s * 0.015, 0.134, 0.042), () => g.ball(0.0055));
      g.set('#8a5a36', WOOD).at([M.t(0.07, 0.04, 0.03), M.rz(-0.3)], () =>
        g.lathe(
          [
            [0, 0],
            [0.009, 0],
            [0.022, 0.1],
            [0.014, 0.125],
            [0, 0.13],
          ],
          10,
        ),
      );
    });
    return g;
  },
  tent(c: Col): Geo {
    const g = new Geo();
    g.set(CREAM, PAINT).cyl(0.17, 0.024, 26, 0.009);
    g.at(M.t(0, 0.022, 0), () => {
      g.set('#c99c66', WOOD).box(0.2, 0.06, 0.09, 0.006);
      g.set(TIMBER, WOOD);
      for (const x of [-0.1, 0.1]) for (const z of [-0.055, 0.055]) g.at(M.t(x, 0, z), () => g.cyl(0.007, 0.17, 8));
      for (let k = 0; k < 7; k++)
        g.set(k % 2 ? CREAM : c, CLOTH).at(M.t(-0.108 + k * 0.036, 0.165, 0), () =>
          g.surf(
            (u, v) => [(u - 0.5) * 0.036, 0.05 * Math.cos((v - 0.5) * PI * 0.95) - (Math.abs(v - 0.5) > 0.42 ? 0.02 : 0), (v - 0.5) * 0.2],
            2,
            14,
            { two: true },
          ),
        );
      g.set('#d2513f', PAINT);
      for (const x of [-0.06, -0.035, -0.047]) g.at(M.t(x, 0.068, 0.01 + x * 0.1), () => g.ball(0.013));
      g.set(GOLD, METAL);
      for (const k of [0, 1, 2]) g.at(M.t(0.05, 0.058 + k * 0.01, 0.01), () => g.cyl(0.018, 0.009, 14, 0.002));
    });
    return g;
  },
  bridge(c: Col): Geo {
    const g = new Geo();
    const y = (t: number) => 0.02 + 0.1 * Math.sin(t * PI);
    for (let k = 0; k < 13; k++) {
      const t = (k + 0.5) / 13;
      g.set(k % 2 ? '#c99c66' : '#b98a5a', WOOD).at([M.t((t - 0.5) * 0.74, y(t), 0), M.rz(Math.cos(t * PI) * 0.38)], () =>
        g.box(0.052, 0.022, 0.17, 0.005),
      );
    }
    for (const s of [-1, 1]) {
      const pts = [];
      for (let k = 0; k <= 14; k++) pts.push([(k / 14 - 0.5) * 0.74, y(k / 14) + 0.075, s * 0.08]);
      g.set(c, PAINT).tube(pts, 0.014, 10);
      g.set(CREAM, PAINT);
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.3) / 5.6;
        g.at(M.t((t - 0.5) * 0.74, y(t) + 0.01, s * 0.08), () => g.cyl(0.008, 0.066, 8));
      }
    }
    return g;
  },
  die(n: number, c: Col = '#fffaf0', pip: Col = INKC, s = 0.2): Geo {
    const g = new Geo();
    g.set(c, mat(0.3, 0, 0.1, 0.7)).at(M.t(0, -s / 2, 0), () => g.box(s, s, s, s * 0.2, 5));
    const F: Record<number, number[][]> = {
      1: [[0, 0]],
      2: [
        [-1, -1],
        [1, 1],
      ],
      3: [
        [-1, -1],
        [0, 0],
        [1, 1],
      ],
      4: [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ],
      5: [
        [-1, -1],
        [1, -1],
        [0, 0],
        [-1, 1],
        [1, 1],
      ],
      6: [
        [-1, -1],
        [1, -1],
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ],
    };
    const opp = 7 - n;
    const o = [1, 2, 3, 4, 5, 6].filter((x) => x !== n && x !== opp);
    const a = o[0],
      b = o.find((x) => x !== a && x !== 7 - a)!;
    const put = (v: number, R: Mat[]) =>
      g.at(R, () => {
        g.set(v === 1 ? '#c23a30' : pip, mat(0.5, 0, 0, 0.3));
        for (const [x, y] of F[v])
          g.at(M.t(x * s * 0.25, s / 2 - 0.004, y * s * 0.25), () =>
            g.at(M.s(1, 0.28, 1), () => g.ball(v === 1 ? s * 0.155 : s * 0.108, s * 0.1, v === 1 ? s * 0.155 : s * 0.108, 16)),
          );
      });
    put(n, [M.id()]);
    put(opp, [M.rx(PI)]);
    put(a, [M.rx(PI / 2)]);
    put(7 - a, [M.rx(-PI / 2)]);
    put(b, [M.rz(-PI / 2)]);
    put(7 - b, [M.rz(PI / 2)]);
    return g;
  },
  barbShip(): Geo {
    const g = new Geo(),
      H = '#6b3a34';
    g.at(M.t(0, -0.03, 0), () => {
      Piece.hull(g, 0.8, 0.27, 0.13, H, '#8a6248');
      for (let k = -3; k <= 3; k++)
        for (const s of [-1, 1])
          g.set(k % 2 ? '#c9573f' : '#e3b04a', PAINT).at([M.t(k * 0.085, 0.115, s * (0.137 - Math.abs(k) * 0.0075)), M.rx((s * PI) / 2)], () => {
            g.at(M.t(0, -0.008, 0), () => g.cyl(0.038, 0.016, 16, 0.004));
            g.set('#4a3a40', METAL).at(M.t(0, 0.004, 0), () => g.ball(0.012, 0.012, 0.012));
          });
      g.set(INKC, WOOD).at(M.t(0.02, 0.06, 0), () => g.cyl(0.013, 0.58, 10));
      g.at(M.t(0.036, 0.22, 0), () => Piece.sail(g, '#8c3f4e', 0.42, 0.34, 0.12, '#ecd9b8'));
      g.set('#fff6e2', PAINT).at([M.t(0.158, 0.39, 0), M.rz(-PI / 2 + 0.04)], () => g.cyl(0.066, 0.012, 24, 0.004));
      g.set('#4a2a30', PAINT);
      for (const s of [-1, 1])
        g.tube(
          [
            [0.176, 0.375, s * 0.012],
            [0.178, 0.39, s * 0.038],
            [0.176, 0.428, s * 0.044],
          ],
          (v) => 0.013 * (1.15 - v),
          8,
        );
      g.at(M.t(0.174, 0.37, 0), () => g.ball(0.007, 0.02, 0.02));
      for (const y of [0.215, 0.575]) g.set(INKC, WOOD).at([M.t(0.02, y, 0.23), M.rx(-PI / 2)], () => g.cyl(0.009, 0.46, 8));
      g.set(H, PAINT).tube(
        [
          [0.36, 0.1, 0],
          [0.44, 0.2, 0],
          [0.43, 0.31, 0],
          [0.47, 0.36, 0],
        ],
        (v) => 0.032 * (1.1 - v * 0.5),
        12,
      );
      g.set('#e3b04a', PAINT).at(M.t(0.49, 0.365, 0), () => g.ball(0.045, 0.03, 0.028));
      for (const s of [-1, 1]) {
        g.set('#fff6e2', PAINT).tube(
          [
            [0.47, 0.385, s * 0.02],
            [0.455, 0.43, s * 0.04],
            [0.48, 0.47, s * 0.044],
          ],
          (v) => 0.011 * (1.1 - v),
          8,
        );
        g.set(INKC, PAINT).at(M.t(0.505, 0.378, s * 0.02), () => g.ball(0.007));
      }
      g.at(M.t(0.02, 0.64, 0), () => Piece.flag(g, '#8c3f4e', 0.0, -0.15, 0.07));
      for (const [x, z] of [
        [-0.22, 0.03],
        [-0.13, -0.04],
        [0.16, 0.04],
      ])
        g.at([M.t(x, 0.1, z), M.ry(PI / 2), M.s(0.92)], () => {
          const b = Piece.barbarian();
          g.add(b);
        });
      for (const s of [-1, 1])
        for (let k = 0; k < 4; k++) g.set('#c79a68', WOOD).at([M.t(-0.2 + k * 0.12, 0.1, s * 0.12), M.rx(s * 2.05)], () => g.cyl(0.006, 0.24, 6));
    });
    return g;
  },
  buoy(done: boolean): Geo {
    const g = new Geo();
    const c = done ? '#8d9aa0' : '#c4472f';
    g.set('#fff3da', PAINT).lathe(
      [
        [0, -0.06],
        [0.07, -0.05],
        [0.085, 0],
        [0.07, 0.04],
        [0, 0.05],
      ],
      20,
    );
    g.set(c, PAINT).lathe(
      [
        [0.074, 0.02],
        [0.09, 0.01],
        [0.09, -0.01],
        [0.074, -0.02],
      ],
      20,
    );
    g.set(c, PAINT).at(M.t(0, 0.045, 0), () => g.cone(0.045, 0.13, 16));
    g.set(done ? '#aab3b5' : LAMP, done ? MATTE : GLOW).at(M.t(0, 0.18, 0), () => g.ball(0.02));
    return g;
  },
  eventDie(s = 0.2): Geo {
    const g = new Geo();
    g.set('#fffaf0', mat(0.3, 0, 0.1, 0.7)).at(M.t(0, -s / 2, 0), () => g.box(s, s, s, s * 0.2, 5));
    const ship = () => {
      g.set('#4a4255', mat(0.5, 0, 0, 0.3));
      g.prism(
        [
          [-0.042, -0.055],
          [0.042, -0.055],
          [0.066, -0.012],
          [-0.066, -0.012],
        ],
        0.01,
      );
      g.prism(
        [
          [0.052, 0.0],
          [0.004, 0.068],
          [0.004, 0.0],
        ],
        0.01,
      );
      g.prism(
        [
          [-0.008, 0.05],
          [-0.036, 0.0],
          [-0.008, 0.0],
        ],
        0.01,
      );
    };
    const gate = (c: string) => {
      g.set(c, mat(0.5, 0, 0, 0.3)).prism(
        [
          [-0.045, -0.055],
          [0.045, -0.055],
          [0.045, 0.01],
          [0.03, 0.045],
          [0, 0.06],
          [-0.03, 0.045],
          [-0.045, 0.01],
        ],
        0.008,
      );
    };
    const F: [Mat, () => void][] = [
      [M.rx(-PI / 2), ship],
      [M.id(), () => gate('#3f6fae')],
      [M.ry(PI / 2), () => gate('#e4ae2c')],
      [M.ry(-PI / 2), () => gate('#4f9a52')],
      [M.ry(PI), ship],
    ];
    for (const [r, f] of F) g.at([r, M.t(0, 0, s / 2)], f);
    return g;
  },
  tray(r = 0.46): Geo {
    const g = new Geo();
    g.set('#9a6a45', WOOD).lathe(
      [
        [0, 0],
        [r * 0.96, 0, 1],
        [r * 1.04, 0.03],
        [r * 1.05, 0.1],
        [r * 1.0, 0.125],
        [r * 0.94, 0.11],
        [r * 0.9, 0.045, 1],
        [0, 0.042],
      ],
      56,
      { colf: (y, a) => shadeC('#a87448', Math.sin(a * 24) * 0.05 + (y > 0.1 ? 0.12 : 0)) },
    );
    g.set('#1f5b62', CLOTH).at(M.t(0, 0.043, 0), () => g.cyl(r * 0.895, 0.006, 48, 0.002));
    g.set(GOLD, METAL).at(M.t(0, 0.049, 0), () =>
      g.lathe(
        [
          [r * 0.72, 0],
          [r * 0.725, 0.0025],
          [r * 0.735, 0.0025],
          [r * 0.74, 0],
        ],
        48,
      ),
    );
    return g;
  },
  boat(c: Col = '#4f8f9a'): Geo {
    const g = new Geo();
    g.at(M.t(0, -0.015, 0), () => {
      Piece.hull(g, 0.26, 0.11, 0.055, c);
      g.set('#c79a68', WOOD);
      for (const x of [-0.05, 0.04]) g.at(M.t(x, 0.034, 0), () => g.box(0.022, 0.008, 0.092, 0.003));
      g.at([M.t(0, 0.045, 0.03), M.ry(0.5), M.rz(PI / 2 - 0.12)], () => g.cyl(0.004, 0.17, 6));
    });
    return g;
  },
  whale(): Geo {
    const g = new Geo();
    const c = '#3d6f86';
    g.set(c, PAINT).tube(
      [
        [0, -0.12, 0],
        [0, 0.04, 0],
        [0.0, 0.13, 0.0],
        [0.0, 0.19, 0.01],
      ],
      (v) => 0.055 * (1 - v * 0.72),
      14,
    );
    for (const s of [-1, 1])
      g.set(c, PAINT).at([M.t(0, 0.185, 0.01), M.rz(-s * 0.28), M.ry(-s * 0.2)], () =>
        g.at(M.t(s * 0.075, 0.012, 0), () => g.ball(0.088, 0.015, 0.042)),
      );
    return g;
  },
  gull(): Geo {
    const g = new Geo();
    g.set('#fffdf6', CLOTH).ball(0.034, 0.017, 0.016);
    g.at(M.t(0.034, 0.009, 0), () => g.ball(0.013));
    for (const s of [-1, 1]) {
      g.set('#fffdf6', CLOTH).surf(
        (u, v) => [(v - 0.5) * 0.042 * (1 - u * 0.6) - u * 0.018, 0.008 + Math.sin(u * 2.2) * 0.034, s * u * 0.115],
        8,
        3,
        { two: true, colf: (u) => (u > 0.82 ? col('#4a4550') : col('#fffdf6')) },
      );
    }
    g.set('#f0a03a', PAINT).at([M.t(0.047, 0.008, 0), M.rz(-PI / 2)], () => g.cone(0.005, 0.015, 6));
    return g;
  },
};
