import { col, M, mixc, norm, PI, rng, shadeC, sub, TAU, type Col } from '../math';
import { CLOTH, Geo, LEAF, METAL, PAINT, STONE, WOOD } from '../geo';
import { Prop } from './props';
import { GOLD, Piece } from './pieces';

/** Resources and commodities as objects: only used to render the card pictures (see studio.ts). */
export const Goods = {
  brick(): Geo {
    const g = new Geo();
    const B = (x: number, y: number, z: number, r: number, c: Col) =>
      g.set(c, STONE).at([M.t(x, y, z), M.ry(r)], () => {
        g.box(0.2, 0.085, 0.1, 0.012);
        g.set(shadeC(c, -0.3)).at(M.t(0, 0.078, 0), () => g.box(0.12, 0.01, 0.045, 0.004));
      });
    B(-0.11, 0, 0, 0.05, '#cf6f4b');
    B(0.11, 0, 0.01, -0.06, '#c05f40');
    B(0, 0, 0.13, 0.12, '#d97c58');
    B(0, 0.088, 0.04, 0.3, '#dd835e');
    B(0.02, 0.176, 0.05, -0.25, '#cb6a47');
    return g;
  },
  lumber(): Geo {
    const g = new Geo();
    const Lg = (x: number, y: number, z: number, r: number, L = 0.42) =>
      g.at([M.t(x, y, z), M.ry(r), M.rz(PI / 2)], () => {
        g.set('#8b5a38', WOOD).at(M.t(0, -L / 2, 0), () =>
          g.lathe(
            [
              [0.058, 0.0],
              [0.062, 0.02],
              [0.06, L - 0.02],
              [0.058, L],
            ],
            18,
            { colf: (_y, a) => shadeC('#8b5a38', Math.sin(a * 9) * 0.14) },
          ),
        );
        for (const s of [0, 1])
          g.set('#f0d2a4', WOOD).at(M.t(0, s ? L / 2 - 0.004 : -L / 2 - 0.008, 0), () => {
            g.cyl(0.054, 0.012, 18, 0.003);
            g.set('#c08d58').at(M.t(0, s ? 0.0105 : -0.001, 0), () =>
              g.lathe(
                [
                  [0.03, 0],
                  [0.034, 0.003],
                  [0.038, 0],
                ],
                18,
              ),
            );
            g.at(M.t(0, s ? 0.0105 : -0.001, 0), () =>
              g.lathe(
                [
                  [0.01, 0],
                  [0.014, 0.003],
                  [0.018, 0],
                ],
                14,
              ),
            );
          });
      });
    Lg(0, 0.06, -0.07, 0.12);
    Lg(0, 0.06, 0.06, 0.05);
    Lg(0.01, 0.165, -0.004, 0.1);
    g.set('#5fae4d', LEAF).at([M.t(-0.1, 0.22, 0.02), M.rz(0.5)], () => g.ball(0.05, 0.014, 0.028));
    g.at([M.t(-0.06, 0.235, 0), M.rz(-0.4)], () => g.ball(0.045, 0.012, 0.024));
    return g;
  },
  wool(): Geo {
    const g = new Geo();
    g.at([M.ry(-0.5), M.s(2.3)], () => Prop.sheep(g, 1, -0.35));
    return g;
  },
  grain(): Geo {
    const g = new Geo();
    const r = rng(4);
    for (let k = 0; k < 46; k++) {
      const a = r() * TAU,
        q = Math.sqrt(r()) * 0.055,
        sp = 2.9;
      const b = [Math.cos(a) * q, 0.13, Math.sin(a) * q],
        t = [Math.cos(a) * q * sp, 0.33 + r() * 0.06 - q * 0.6, Math.sin(a) * q * sp],
        f = [Math.cos(a) * q * 1.9, 0, Math.sin(a) * q * 1.9];
      g.set('#d9a53c', LEAF).tube([f, b, t], 0.0055, 5);
      const d = norm(sub(t, b));
      g.at([M.t(t[0], t[1], t[2]), M.ry(-a), M.rz(-(PI / 2 - Math.asin(d[1])))], () => {
        for (let i = 0; i < 4; i++)
          for (const s of [-1, 1])
            g.set(shadeC('#f0bd4a', r() * 0.25 - 0.05), LEAF).at([M.t(s * 0.008, i * 0.021 - 0.03, s * 0.004), M.rz(-s * 0.4)], () =>
              g.ball(0.0095, 0.018, 0.0095, 8),
            );
      });
    }
    g.set('#c9473a', CLOTH).at(M.t(0, 0.115, 0), () =>
      g.lathe(
        [
          [0.062, 0],
          [0.07, 0.008],
          [0.07, 0.024],
          [0.062, 0.032],
        ],
        20,
      ),
    );
    g.at([M.t(0.02, 0.13, 0.075), M.rz(0.5)], () => g.ball(0.035, 0.014, 0.01));
    g.at([M.t(-0.025, 0.13, 0.075), M.rz(-0.5)], () => g.ball(0.035, 0.014, 0.01));
    return g;
  },
  ore(): Geo {
    const g = new Geo();
    g.set('#6f6894', STONE);
    for (const [x, z, r, s] of [
      [-0.1, 0.02, 0.1, 1],
      [0.1, 0.03, 0.095, 2],
      [0, 0.07, 0.085, 3],
      [0, -0.06, 0.1, 4],
    ])
      g.at(M.t(x, 0.05, z), () => g.blob(r, 0.22, s, { flat: true, det: 1, sy: 0.8, colf: (_p, n) => shadeC('#7f789f', n[1] * 0.16 - 0.08) }));
    Prop.crystal(g, 0.05, 0.3, '#b7a8ef', 0.12, 0.3);
    g.at(M.t(-0.08, 0.05, 0.02), () => Prop.crystal(g, 0.036, 0.2, '#9d8ee0', 0.5, 0.2));
    g.at(M.t(0.085, 0.05, 0.03), () => Prop.crystal(g, 0.034, 0.19, '#c6bbf6', 0.45, PI + 0.5));
    g.at(M.t(0.02, 0.04, 0.09), () => Prop.crystal(g, 0.026, 0.13, '#d8cffc', 0.3, -1.3));
    return g;
  },
  paper(): Geo {
    const g = new Geo();
    for (const [y, r] of [
      [0, 0.1],
      [0.03, -0.08],
      [0.06, 0.05],
    ])
      g.set('#fff3da', CLOTH).at([M.t(0, y, 0), M.ry(r)], () => g.box(0.34, 0.026, 0.24, 0.006));
    g.set('#fff8e8', CLOTH).at([M.t(0, 0.125, 0.02), M.ry(0.35), M.rz(PI / 2)], () => {
      g.at(M.t(0, -0.18, 0), () => g.cyl(0.046, 0.36, 20, 0.006));
      g.set('#c9473a').at(M.t(0, -0.03, 0), () =>
        g.lathe(
          [
            [0.046, 0],
            [0.05, 0.006],
            [0.05, 0.054],
            [0.046, 0.06],
          ],
          20,
        ),
      );
    });
    return g;
  },
  cloth(): Geo {
    const g = new Geo();
    g.set('#a46fb0', CLOTH).at(M.t(0, 0.075, 0), () =>
      g.at([M.rz(PI / 2), M.t(0, -0.19, 0)], () =>
        g.lathe(
          [
            [0, 0],
            [0.03, 0],
            [0.03, 0.004, 1],
            [0.075, 0.004, 1],
            [0.078, 0.02],
            [0.078, 0.36],
            [0.075, 0.376, 1],
            [0, 0.376],
          ],
          24,
          { colf: (y) => (Math.abs(y - 0.19) < 0.035 ? col('#f2c94c') : shadeC('#a46fb0', 0.05)) },
        ),
      ),
    );
    g.surf((u, v) => [(u - 0.5) * 0.33, 0.012 + Math.sin(v * PI * 1.4) * 0.02 + (1 - v) * 0.03, 0.04 + v * 0.19 + Math.sin(u * 7) * 0.008], 14, 10, {
      two: true,
      colf: (u) => (Math.abs(u - 0.5) < 0.095 ? col('#f2c94c') : col('#b17fbd')),
    });
    return g;
  },
  coin(): Geo {
    const g = new Geo();
    const C = (x: number, y: number, z: number, r: number) =>
      g.at([M.t(x, y, z), M.ry(r)], () => {
        g.set('#e3ad2f', METAL).cyl(0.09, 0.03, 28, 0.008);
        g.set('#f8d670', METAL).at(M.t(0, 0.024, 0), () => g.cyl(0.066, 0.009, 28, 0.003));
        g.set('#c7921f', METAL).at([M.t(0, 0.036, 0), M.rx(-PI / 2)], () => Piece.star(g, 0.04, 0.006));
      });
    C(-0.09, 0, 0, 0);
    C(-0.085, 0.031, 0.005, 0.5);
    C(-0.09, 0.062, 0, 1);
    C(0.1, 0, 0.03, 0.3);
    C(0.095, 0.031, 0.025, 1.2);
    C(0.0, 0, 0.12, 0.7);
    g.at([M.t(0.02, 0.1, -0.02), M.rx(1.1), M.rz(0.2)], () => C(0, 0, 0, 0));
    return g;
  },
  devcard(): Geo {
    const g = new Geo();
    for (const [r, y, c] of [
      [0.18, 0, '#6d4d92'],
      [-0.02, 0.014, '#7d5aa3'],
      [-0.2, 0.028, '#8f6bb3'],
    ] as [number, number, string][])
      g.set(c, PAINT).at([M.t(0, y, 0), M.ry(r)], () => {
        g.box(0.26, 0.013, 0.36, 0.006);
        g.set('#f6e9cc', PAINT).at(M.t(0, 0.0115, 0), () =>
          g.lathe(
            [
              [0.066, 0],
              [0.07, 0.004, 1],
              [0.078, 0.004, 1],
              [0.082, 0],
            ],
            28,
          ),
        );
      });
    g.set(GOLD, METAL).at([M.t(0, 0.046, 0), M.ry(-0.2), M.rx(-PI / 2)], () => Piece.star(g, 0.052, 0.014));
    return g;
  },
  fish(): Geo {
    const g = new Geo();
    g.at([M.t(0, 0.16, 0), M.rz(0.22)], () => {
      const body = '#5fa9c0';
      g.set(body, PAINT).surf(
        (u, v) => {
          const a = u * TAU,
            t = v * 2 - 1,
            r = 0.105 * Math.pow(1 - t * t, 0.55) * (1 - t * 0.22);
          return [t * 0.21, Math.cos(a) * r, Math.sin(a) * r * 0.55];
        },
        20,
        18,
        { closeU: true, flip: true, colf: (u, v) => mixc(shadeC(body, 0.05 - v * 0.12), '#f4ecd2', Math.cos(u * TAU) < -0.25 ? 0.85 : 0) },
      );
      g.set('#3f86a0', PAINT).at(M.t(0.2, 0, 0), () =>
        g.prism(
          [
            [0, -0.018],
            [0.12, -0.1],
            [0.09, 0],
            [0.12, 0.1],
            [0, 0.018],
          ],
          0.022,
        ),
      );
      g.at(M.t(0, 0.08, 0), () =>
        g.prism(
          [
            [-0.08, 0],
            [0.1, 0],
            [0.07, 0.06],
            [-0.02, 0.07],
          ],
          0.018,
        ),
      );
      for (const s of [-1, 1]) {
        g.set('#fffaf0', PAINT).at(M.t(-0.13, 0.03, s * 0.043), () => g.ball(0.022));
        g.set('#1d1720', PAINT).at(M.t(-0.136, 0.031, s * 0.058), () => g.ball(0.011));
      }
    });
    return g;
  },
  gold(): Geo {
    const g = new Geo();
    for (const [x, y, z, r, s] of [
      [-0.09, 0.05, 0.02, 0.1, 1],
      [0.09, 0.05, 0.03, 0.095, 2],
      [0, 0.05, -0.07, 0.1, 5],
      [0.0, 0.15, 0.01, 0.1, 4],
      [0.02, 0.045, 0.12, 0.06, 7],
    ])
      g.set('#f0bf3e', METAL).at(M.t(x, y, z), () =>
        g.blob(r, 0.26, s, { flat: true, det: 1, sy: 0.85, colf: (_p, n) => shadeC('#f0bf3e', n[1] * 0.26 - 0.06) }),
      );
    return g;
  },
};
