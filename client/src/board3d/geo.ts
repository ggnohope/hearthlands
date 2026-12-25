import { clamp, col, cross, lerp, M, norm, PI, sub, TAU, vnoise, type Col, type Mat, type Vec } from './math';

/** Roughness, emission, wrap (how softly light goes round it: foliage, cloth) and clear coat (the gloss of a painted toy). */
export type Material = [number, number, number, number];
export const mat = (r = 0.75, e = 0, w = 0, k = 0): Material => [r, e, w, k];
export const MATTE = mat(0.9);
export const PAINT = mat(0.42, 0, 0.05, 0.55);
export const LEAF = mat(0.85, 0, 0.45);
export const WOOD = mat(0.7, 0, 0.05, 0.15);
export const STONE = mat(0.85);
export const METAL = mat(0.28, 0, 0, 0.9);
export const GLOW = mat(0.5, 1);
export const CLOTH = mat(0.95, 0, 0.3);

/** Numbers per vertex: position 3, normal 3, colour 3, material 4. */
export const STRIDE = 13;

interface SurfOpts {
  closeU?: boolean;
  flip?: boolean;
  two?: boolean;
  colf?: (u: number, v: number, p: Vec) => Col;
}
interface LatheOpts {
  colf?: (y: number, angle: number) => Col;
  wob?: (angle: number, y: number) => number;
}
interface BlobOpts {
  flat?: boolean;
  sy?: number;
  det?: number;
  freq?: number;
  colf?: (p: Vec, n: Vec) => Col;
}

/** Collects triangles in the current transform, colour and material. Shapes sit on y = 0 unless they say otherwise. */

export class Geo {
  v: number[] = [];
  i: number[] = [];
  private st: Mat[] = [M.id()];
  private c: number[] = [1, 1, 1];
  private m: Material = MATTE;

  get top() {
    return this.st[this.st.length - 1];
  }
  push(...ms: Mat[]) {
    this.st.push(M.chain(this.top, ...ms));
    return this;
  }
  pop() {
    this.st.pop();
    return this;
  }
  /** Runs f with one or more transforms applied (the last one first). */
  at(ms: Mat | Mat[], f: () => void) {
    this.push(...(Array.isArray(ms[0]) ? (ms as Mat[]) : [ms as Mat]));
    f();
    return this.pop();
  }
  /** Colour, and optionally material, of everything added next. */
  set(c: Col, m?: Material) {
    this.c = col(c);
    if (m) this.m = m;
    return this;
  }
  /** Adds one vertex and returns its index. */
  vert(p: Vec, n: Vec, c: number[] = this.c, m: Material = this.m) {
    const T = this.top,
      q = M.pt(T, p);
    // normal by cofactor matrix, so non-uniform scales stay right
    const a = T[0],
      b = T[4],
      cc = T[8],
      d = T[1],
      e = T[5],
      f = T[9],
      g = T[2],
      h = T[6],
      i = T[10];
    const nn = norm([
      n[0] * (e * i - f * h) + n[1] * (f * g - d * i) + n[2] * (d * h - e * g),
      n[0] * (cc * h - b * i) + n[1] * (a * i - cc * g) + n[2] * (b * g - a * h),
      n[0] * (b * f - cc * e) + n[1] * (cc * d - a * f) + n[2] * (a * e - b * d),
    ]);
    this.v.push(q[0], q[1], q[2], nn[0], nn[1], nn[2], c[0], c[1], c[2], m[0], m[1], m[2], m[3]);
    return this.v.length / STRIDE - 1;
  }
  /** Grid surface p(u,v) with smooth normals. colf(u,v,p) optional. */
  surf(p: (u: number, v: number) => Vec, nu: number, nv: number, { closeU = false, flip = false, colf, two = false }: SurfOpts = {}) {
    const P: Vec[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(p(i / nu, j / nv));
    const at = (i: number, j: number) => P[j * (nu + 1) + (closeU ? (i + nu) % nu : clamp(i, 0, nu))];
    const emit = (back: boolean) => {
      const base: number[] = [];
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const du = sub(at(i + 1, j), at(i - 1, j)),
            dv = sub(at(i, Math.min(j + 1, nv)), at(i, Math.max(j - 1, 0)));
          let n = cross(dv, du);
          if (Math.hypot(...n) < 1e-9) n = [0, 1, 0];
          n = norm(n);
          if (back) n = [-n[0], -n[1], -n[2]];
          const q = P[j * (nu + 1) + i];
          base.push(this.vert(q, n, colf ? col(colf(i / nu, j / nv, q)) : this.c));
        }
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const a = base[j * (nu + 1) + i],
            b = base[j * (nu + 1) + i + 1],
            c = base[(j + 1) * (nu + 1) + i],
            d = base[(j + 1) * (nu + 1) + i + 1];
          if (back) this.i.push(a, b, c, b, d, c);
          else this.i.push(a, c, b, b, c, d);
        }
    };
    emit(flip);
    if (two) emit(!flip);
    return this;
  }
  /** Turned shape: profile [[r,y,crease?]...] bottom to top. */
  lathe(prof: number[][], seg = 20, { colf, wob }: LatheOpts = {}) {
    const pts: number[][] = [];
    for (let k = 0; k < prof.length; k++) {
      pts.push(prof[k]);
      if (prof[k][2] && k > 0 && k < prof.length - 1) pts.push([prof[k][0], prof[k][1], 2]);
    }
    const rows: number[][] = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k][2] === 2 ? pts[k] : pts[Math.max(0, k - 1)],
        b = pts[k][2] && pts[k][2] !== 2 ? pts[k] : pts[Math.min(pts.length - 1, k + 1)];
      let dr = b[0] - a[0],
        dy = b[1] - a[1];
      if (Math.hypot(dr, dy) < 1e-9) {
        dr = 0;
        dy = 1;
      }
      const l = Math.hypot(dr, dy),
        nr = dy / l,
        ny = -dr / l,
        row: number[] = [];
      for (let s = 0; s <= seg; s++) {
        const an = (s / seg) * TAU,
          w = wob ? wob(an, pts[k][1]) : 1;
        row.push(
          this.vert(
            [Math.cos(an) * pts[k][0] * w, pts[k][1], Math.sin(an) * pts[k][0] * w],
            [Math.cos(an) * nr, ny, Math.sin(an) * nr],
            colf ? col(colf(pts[k][1], an)) : this.c,
          ),
        );
      }
      rows.push(row);
    }
    for (let k = 0; k + 1 < rows.length; k++)
      for (let s = 0; s < seg; s++) this.i.push(rows[k][s], rows[k + 1][s], rows[k][s + 1], rows[k][s + 1], rows[k + 1][s], rows[k + 1][s + 1]);
    return this;
  }
  cyl(r: number, h: number, seg = 16, bev = Math.min(r, h) * 0.18, r2 = r) {
    return this.lathe(
      [
        [0, 0],
        [r - bev, 0, 1],
        [r, bev],
        [r2, h - bev],
        [r2 - bev, h, 1],
        [0, h],
      ],
      seg,
    );
  }
  cone(r: number, h: number, seg = 16) {
    return this.lathe(
      [
        [0, 0],
        [r, 0, 1],
        [r * 0.5, h * 0.5],
        [r * 0.04, h * 0.97],
        [0, h],
      ],
      seg,
    );
  }
  ball(rx: number, ry = rx, rz = rx, seg = 18) {
    const p: number[][] = [];
    const n = Math.max(6, seg >> 1);
    for (let k = 0; k <= n; k++) {
      const a = -PI / 2 + (k / n) * PI;
      p.push([Math.cos(a), Math.sin(a)]);
    }
    this.push(M.s(rx, ry, rz));
    this.lathe(p, seg);
    return this.pop();
  }
  /** Rounded box centred in x and z. */
  box(w: number, h: number, d: number, r = 0.012, s = 2) {
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const H = [w / 2, h / 2, d / 2],
      line = (e: number) => {
        const o: number[] = [];
        for (let k = 0; k <= s; k++) o.push(-e + r - r * Math.cos(((k / s) * PI) / 2) * 1);
        for (let k = 0; k <= s; k++) o.push(e - r + r * Math.sin(((k / s) * PI) / 2));
        return o;
      };
    for (let ax = 0; ax < 3; ax++)
      for (const sg of [-1, 1]) {
        const u = (ax + 1) % 3,
          v = (ax + 2) % 3,
          U = line(H[u]),
          V = line(H[v]),
          id: number[] = [];
        for (const b of V)
          for (const a of U) {
            const p = [0, 0, 0];
            p[ax] = sg * H[ax];
            p[u] = a;
            p[v] = b;
            const c = p.map((x, k) => clamp(x, -H[k] + r, H[k] - r));
            let n = sub(p, c);
            n = norm(n);
            const q = [c[0] + n[0] * r, c[1] + n[1] * r + H[1], c[2] + n[2] * r];
            id.push(this.vert(q, n));
          }
        const L = U.length;
        for (let j = 0; j + 1 < V.length; j++)
          for (let i = 0; i + 1 < L; i++) {
            const a = id[j * L + i],
              b = id[j * L + i + 1],
              c = id[(j + 1) * L + i],
              e = id[(j + 1) * L + i + 1];
            if (sg > 0) this.i.push(a, b, c, b, e, c);
            else this.i.push(a, c, b, b, c, e);
          }
      }
    return this;
  }
  /** Convex/any prism from an outline in x,y extruded along z (depth centred), flat shaded with a small bevel look. */
  prism(out: number[][], d: number, colf?: (p: Vec) => Col) {
    const n = out.length,
      z = d / 2;
    const mid = out.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
    for (const s of [1, -1]) {
      const c = this.vert([mid[0], mid[1], s * z], [0, 0, s]);
      const ids = out.map((p) => this.vert([p[0], p[1], s * z], [0, 0, s], colf ? col(colf(p)) : this.c));
      for (let i = 0; i < n; i++) {
        if (s > 0) this.i.push(c, ids[i], ids[(i + 1) % n]);
        else this.i.push(c, ids[(i + 1) % n], ids[i]);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = out[i],
        b = out[(i + 1) % n],
        nn = norm([b[1] - a[1], a[0] - b[0], 0]);
      const q = (
        [
          [a, z],
          [b, z],
          [a, -z],
          [b, -z],
        ] as [Vec, number][]
      ).map(([p, zz]) => this.vert([p[0], p[1], zz], nn, colf ? col(colf(p)) : this.c));
      this.i.push(q[0], q[2], q[1], q[1], q[2], q[3]);
    }
    return this;
  }
  /** Tube along points, radius r(t). */
  tube(pts: Vec[], r: number | ((v: number) => number), seg = 10, colf?: SurfOpts['colf']) {
    const n = pts.length - 1,
      rad = typeof r === 'function' ? r : () => r;
    return this.surf(
      (u, v) => {
        const k = Math.min(n - 1, Math.floor(v * n)),
          f = v * n - k,
          a = pts[k],
          b = pts[k + 1],
          p = [0, 1, 2].map((x) => lerp(a[x], b[x], f));
        const t = norm(sub(pts[Math.min(n, k + 1)], pts[k]));
        const s = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const x = norm(cross(s, t)),
          y = cross(t, x);
        const an = u * TAU,
          R = rad(v);
        return [0, 1, 2].map((q) => p[q] + (x[q] * Math.cos(an) + y[q] * Math.sin(an)) * R);
      },
      seg,
      Math.max(n, 6),
      { closeU: true, colf, flip: true },
    );
  }
  /** Lumpy ball (canopies, clouds, rocks). flat = faceted. */
  blob(r: number, amp: number, seed: number, { flat = false, sy = 1, det = 2, colf, freq = 1.7 }: BlobOpts = {}) {
    const t = (1 + Math.sqrt(5)) / 2;
    const V = [
      [-1, t, 0],
      [1, t, 0],
      [-1, -t, 0],
      [1, -t, 0],
      [0, -1, t],
      [0, 1, t],
      [0, -1, -t],
      [0, 1, -t],
      [t, 0, -1],
      [t, 0, 1],
      [-t, 0, -1],
      [-t, 0, 1],
    ].map(norm);
    let F = [
      [0, 11, 5],
      [0, 5, 1],
      [0, 1, 7],
      [0, 7, 10],
      [0, 10, 11],
      [1, 5, 9],
      [5, 11, 4],
      [11, 10, 2],
      [10, 7, 6],
      [7, 1, 8],
      [3, 9, 4],
      [3, 4, 2],
      [3, 2, 6],
      [3, 6, 8],
      [3, 8, 9],
      [4, 9, 5],
      [2, 4, 11],
      [6, 2, 10],
      [8, 6, 7],
      [9, 8, 1],
    ];
    for (let d = 0; d < det; d++) {
      const mid = new Map<string, number>(),
        g: number[][] = [];
      const m = (a: number, b: number) => {
        const k = a < b ? a + '_' + b : b + '_' + a;
        if (!mid.has(k)) {
          V.push(norm([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2]));
          mid.set(k, V.length - 1);
        }
        return mid.get(k)!;
      };
      for (const [a, b, c] of F) {
        const x = m(a, b),
          y = m(b, c),
          z = m(c, a);
        g.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]);
      }
      F = g;
    }
    const P = V.map((p) => {
      const n =
        vnoise(p[0] * freq + seed * 3.1 + 5, p[1] * freq + p[2] * freq * 1.3 + seed) * 0.6 +
        vnoise(p[2] * freq * 2 + seed, p[0] * freq * 2 - p[1] * 2 + 9) * 0.4;
      const k = r * (1 + (n - 0.5) * 2 * amp);
      return [p[0] * k, p[1] * k * sy, p[2] * k];
    });
    if (flat) {
      for (const [a, b, c] of F) {
        const n = norm(cross(sub(P[b], P[a]), sub(P[c], P[a])));
        const mp = [0, 1, 2].map((q) => (P[a][q] + P[b][q] + P[c][q]) / 3),
          cc = colf ? col(colf(mp, n)) : this.c;
        this.i.push(this.vert(P[a], n, cc), this.vert(P[b], n, cc), this.vert(P[c], n, cc));
      }
      return this;
    }
    const N = P.map((): Vec => [0, 0, 0]);
    for (const [a, b, c] of F) {
      const n = cross(sub(P[b], P[a]), sub(P[c], P[a]));
      for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q][k] += n[k];
    }
    const id = P.map((p, k) => {
      const n = norm(N[k]);
      return this.vert(p, n, colf ? col(colf(p, n)) : this.c);
    });
    for (const [a, b, c] of F) this.i.push(id[a], id[b], id[c]);
    return this;
  }
  /** Copies another shape in, under the current transform. */
  add(o: Geo) {
    const base = this.v.length / STRIDE;
    for (let k = 0; k < o.v.length; k += STRIDE) {
      const v = o.v;
      this.vert(
        [v[k], v[k + 1], v[k + 2]],
        [v[k + 3], v[k + 4], v[k + 5]],
        [v[k + 6], v[k + 7], v[k + 8]],
        [v[k + 9], v[k + 10], v[k + 11], v[k + 12]],
      );
    }
    for (const x of o.i) this.i.push(x + base);
    return this;
  }
}
