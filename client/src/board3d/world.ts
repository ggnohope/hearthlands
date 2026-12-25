import type { BoardJ, GameJ, HexJ } from '../shared/types';
import { Coast, WATER_Y } from './coast';
import * as F from './faces';
import { Geo, PAINT, STONE, WOOD, CLOTH } from './geo';
import { clamp, h2, lerp, M, PI, rng, smooth, TAU, type Mat, type Vec } from './math';
import { CREAM, INKC, Piece, PLAYER, TIMBER } from './models/pieces';
import { Prop } from './models/props';
import { buildRiver, buildTile, TOP, VARIANTS, type River } from './models/tiles';
import { DAY_SEA } from './camera';
import type { Decal, DecalItem, Item, Mesh, Renderer, Water } from './renderer';

/**
 * Turns the server's board into things to draw. Board coordinates are world coordinates (x stays x, y becomes z);
 * a hex has radius 1. The World owns every mesh, remembers where each piece stood and moves it to where it stands now.
 */

/** Side of a square piece of beach: only the squares round a tile that changed are made again. */
const CHUNK = 2.5;

export interface Spec {
  /** Stays the same for as long as it is the same piece. */
  key: string;
  /** Pieces that may trade places: one gone and one new of the same kin in one step is a move. */
  kin: string;
  mesh: string;
  make: () => Geo;
  x: number;
  y: number;
  z: number;
  ry: number;
  /** How much of the camera's turn the piece follows, so fronts face the players. */
  face: number;
  s: number | [number, number, number];
  /** Offset to the camera's right (robber and merchant stand beside the number). */
  side?: number;
  how: 'drop' | 'sail' | 'hop';
}
interface Motion {
  from: { x: number; y: number; z: number };
  kind: 'drop' | 'sail' | 'hop' | 'pop';
  t0: number;
  ms: number;
}
interface Placed {
  spec: Spec;
  motion: Motion | null;
}
export interface Puff {
  x: number;
  z: number;
  y: number;
  t0: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);

export class World {
  readonly board: BoardJ;
  readonly water: Water;
  /** Middle of the land and how far it reaches from there. */
  readonly mid: { x: number; z: number };
  readonly reach: number;
  /** What the camera has to keep in view. */
  readonly outline: Vec[] = [];
  /** Changes when anything solid does. */
  version = 0;

  private meshes = new Map<string, Mesh>();
  private faces = new Map<string, Decal>();
  private land: HexJ[];
  private terrain = new Map<number, string>();
  private rivers = new Map<number, River>();
  private coast!: Coast;
  private chunks = new Map<string, Mesh | null>();
  private box: number[];
  private mapN: number;
  private mapM: number;
  private fixed: Item[] = [];
  private placed = new Map<string, Placed>();
  puffs: Puff[] = [];
  /** Fog that is lifting: tile and start time. */
  private lifting: { x: number; z: number; t0: number }[] = [];
  private fresh = true;

  constructor(
    private R: Renderer,
    board: BoardJ,
    private lite: boolean,
    { grid = 0 } = {},
  ) {
    this.board = { ...board, hexes: board.hexes.map((h) => ({ ...h })) };
    const xs = board.hexes.map((h) => h.x),
      ys = board.hexes.map((h) => h.y);
    const [x0, x1, y0, y1] = [Math.min(...xs) - 4, Math.max(...xs) + 4, Math.min(...ys) - 4, Math.max(...ys) + 4];
    this.box = [x0, y0, x1 - x0, y1 - y0];
    const fine = lite ? 22 : 34;
    this.mapN = Math.min(1024, Math.round((x1 - x0) * fine));
    this.mapM = Math.min(1024, Math.round((y1 - y0) * fine));
    this.land = board.hexes.filter((h) => h.t !== 'sea');
    if (!this.land.length) this.land = board.hexes;
    const lx = this.land.map((h) => h.x),
      ly = this.land.map((h) => h.y);
    this.mid = { x: (Math.min(...lx) + Math.max(...lx)) / 2, z: (Math.min(...ly) + Math.max(...ly)) / 2 };
    this.reach = Math.max(...this.land.map((h) => Math.hypot(h.x - this.mid.x, h.y - this.mid.z))) + 1;
    for (const h of this.land)
      for (let k = 0; k < 6; k++) {
        const a = ((60 * k - 30) * PI) / 180;
        this.outline.push([h.x + Math.cos(a) * 1.12, 0, h.y + Math.sin(a) * 1.12]);
      }
    for (const hb of board.harbors) {
      const [x, z] = this.pierAt(hb.edge, hb.hex, 0.8);
      this.outline.push([x, 0, z + 0.34], [x, 0.62, z]);
    }
    for (const chain of board.rivers ?? []) this.course(chain);
    this.rebuildCoast();
    this.water = { ...DAY_SEA, sdf: this.seaMap(), box: this.box, grid };
    for (const h of board.hexes) this.terrain.set(h.id, h.t);
    this.fixed = this.fixtures();
  }

  /** Frees what this table put on the graphics card, when another one takes its place. */
  dispose() {
    for (const m of [...this.meshes.values(), ...this.faces.values(), ...this.chunks.values()]) if (m) this.R.free(m);
    this.R.g.deleteTexture(this.water.sdf);
  }

  // ------------------------------------------------------------------ meshes and pictures

  mesh(key: string, make: () => Geo): Mesh {
    let m = this.meshes.get(key);
    if (!m) this.meshes.set(key, (m = this.R.mesh(make())));
    return m;
  }
  face(key: string, draw: () => HTMLCanvasElement, w: number, h: number, flat = false): Decal {
    let d = this.faces.get(key);
    if (!d) this.faces.set(key, (d = this.R.decal(draw(), w, h, flat)));
    return d;
  }

  // ------------------------------------------------------------------ geography

  vertex(id: number) {
    return this.board.vertices[id];
  }
  edgeMid(id: number): [number, number] {
    const e = this.board.edges[id],
      a = this.vertex(e.a),
      b = this.vertex(e.b);
    return [(a.x + b.x) / 2, (a.y + b.y) / 2];
  }
  edgeAngle(id: number) {
    const e = this.board.edges[id],
      a = this.vertex(e.a),
      b = this.vertex(e.b);
    return Math.atan2(b.y - a.y, b.x - a.x);
  }
  /** The tiles on both sides of an edge. */
  private sides(id: number) {
    const [x, z] = this.edgeMid(id);
    return this.board.hexes.filter((h) => Math.hypot(h.x - x, h.y - z) < 0.95);
  }
  private wet(t: string) {
    return t === 'sea';
  }
  /** Where a ship on this edge floats: in the middle of the lane, or just off the beach. */
  berth(id: number): [number, number] {
    const [x, z] = this.edgeMid(id),
      s = this.sides(id),
      sea = s.find((h) => this.wet(h.t)),
      dry = s.find((h) => !this.wet(h.t));
    if (!sea || !dry) return [x, z];
    return [x + (sea.x - x) * 0.42, z + (sea.y - z) * 0.42];
  }
  onSea(edge: number) {
    return this.sides(edge).every((h) => this.wet(h.t));
  }
  private pierAt(edge: number, hex: number, k: number): [number, number] {
    const [x, z] = this.edgeMid(edge),
      h = this.board.hexes[hex];
    return [x + (h.x - x) * k, z + (h.y - z) * k];
  }

  /** The river's line through each of its tiles, in the tile's own (unturned) coordinates. */
  private course(chain: number[]) {
    const pts = this.riverLine(chain);
    chain.forEach((id, i) => {
      const h = this.board.hexes[id];
      if (!h) return;
      const near = pts.slice(i, i + 3).map((p) => [p[0] - h.x, p[1] - h.y]);
      this.rivers.set(id, near);
    });
  }
  /** Points of a river: a source a little before its first tile, the middle of every tile, and its mouth. */
  private riverLine(chain: number[]) {
    const p = chain.map((id) => [this.board.hexes[id].x, this.board.hexes[id].y]);
    if (p.length < 2) return p;
    const a = [p[0][0] + (p[0][0] - p[1][0]) * 0.36, p[0][1] + (p[0][1] - p[1][1]) * 0.36];
    const z = p[p.length - 1],
      y = p[p.length - 2],
      last = this.board.hexes[chain[chain.length - 1]];
    const end = last.t === 'sea' ? [] : [[z[0] + (z[0] - y[0]) * 0.62, z[1] + (z[1] - y[1]) * 0.62]];
    if (last.t === 'sea') p[p.length - 1] = [y[0] + (z[0] - y[0]) * 0.66, y[1] + (z[1] - y[1]) * 0.66];
    return [a, ...p, ...end];
  }

  private rebuildCoast() {
    this.coast = new Coast(
      this.board.hexes.filter((h) => h.t !== 'sea' && h.t !== 'fog'),
      this.board.hexes,
    );
    const x0 = Math.floor(this.box[0] / CHUNK),
      x1 = Math.ceil((this.box[0] + this.box[2]) / CHUNK),
      z0 = Math.floor(this.box[1] / CHUNK),
      z1 = Math.ceil((this.box[1] + this.box[3]) / CHUNK);
    for (let i = x0; i < x1; i++) for (let j = z0; j < z1; j++) this.chunk(i, j);
  }
  private chunk(i: number, j: number) {
    const k = `${i},${j}`,
      old = this.chunks.get(k);
    if (old) this.R.free(old);
    const g = this.coast.beach(i * CHUNK, j * CHUNK, CHUNK, this.lite ? 0.083333 : 0.05);
    this.chunks.set(k, g ? this.R.mesh(g) : null);
  }
  private seaMap() {
    const g = this.R.g;
    return this.R.tex(this.mapN, this.mapM, g.RG16F, g.RG, g.FLOAT, g.LINEAR, this.coast.map(this.box, this.mapN, this.mapM));
  }
  /** Redoes the shore round one tile whose terrain changed (fog that lifted). */
  private patch(h: HexJ) {
    this.coast = new Coast(
      this.board.hexes.map((x) => ({ ...x, t: this.terrain.get(x.id) ?? x.t })).filter((x) => x.t !== 'sea' && x.t !== 'fog'),
      this.board.hexes,
    );
    for (let i = Math.floor((h.x - 1.8) / CHUNK); i <= Math.floor((h.x + 1.8) / CHUNK); i++)
      for (let j = Math.floor((h.y - 1.8) / CHUNK); j <= Math.floor((h.y + 1.8) / CHUNK); j++) this.chunk(i, j);
    const g = this.R.g,
      px = this.mapN / this.box[2],
      pz = this.mapM / this.box[3];
    const part = [
      clamp(Math.floor((h.x - 3 - this.box[0]) * px), 0, this.mapN),
      clamp(Math.ceil((h.x + 3 - this.box[0]) * px), 0, this.mapN),
      clamp(Math.floor((h.y - 3 - this.box[1]) * pz), 0, this.mapM),
      clamp(Math.ceil((h.y + 3 - this.box[1]) * pz), 0, this.mapM),
    ];
    g.bindTexture(g.TEXTURE_2D, this.water.sdf);
    g.texSubImage2D(
      g.TEXTURE_2D,
      0,
      part[0],
      part[2],
      part[1] - part[0],
      part[3] - part[2],
      g.RG,
      g.FLOAT,
      this.coast.map(this.box, this.mapN, this.mapM, part),
    );
  }

  /** Everything that never changes: stones at the corners, piers, rocks, rivers. */
  private fixtures(): Item[] {
    const g = new Geo(),
      B = this.board,
      dry = B.hexes.filter((h) => h.t !== 'sea' && h.t !== 'fog');
    g.set('#f4e4bd', STONE);
    for (const v of B.vertices)
      if (dry.some((h) => Math.hypot(h.x - v.x, h.y - v.y) < 1.1)) g.at(M.t(v.x, -0.004, v.y), () => g.cyl(0.088, 0.02, 12, 0.006));
    for (const hb of B.harbors) {
      const c = this.pierAt(hb.edge, hb.hex, 0.8),
        e = B.edges[hb.edge];
      for (const v of [this.vertex(e.a), this.vertex(e.b)]) this.pier(g, v.x, v.y, c[0], c[1]);
      this.jetty(g, c[0], c[1], 0.215);
    }
    for (const f of B.fishing ?? []) {
      const c = this.pierAt(f.edge, f.hex, 0.62);
      this.jetty(g, c[0], c[1], 0.17);
      const r = rng(f.edge + 5);
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 5 + r(),
          d = 0.36 + r() * 0.1;
        g.set(k % 2 ? '#c9573f' : '#fff3da', PAINT).at(M.t(c[0] + Math.cos(a) * d, WATER_Y, c[1] + Math.sin(a) * d), () =>
          g.ball(0.028, 0.024, 0.028, 10),
        );
      }
    }
    const r = rng(77);
    for (let k = 0; k < 14 + dry.length; k++) {
      const h = dry[Math.floor(r() * dry.length)] ?? B.hexes[0],
        a = r() * TAU,
        q = 0.95 + r() * 0.35,
        x = h.x + Math.cos(a) * q,
        z = h.y + Math.sin(a) * q,
        s = this.coast.shore(x, z);
      if (s > -0.02 && s < 0.3) g.at(M.t(x, WATER_Y - 0.02, z), () => Prop.rock(g, 0.04 + r() * 0.06, r() * 90, '#a79f9a'));
      else if (s < -0.06 && s > -0.17)
        g.at(M.t(x, Math.min(0, WATER_Y - s * 0.62), z), () =>
          r() < 0.4 ? Prop.tuft(g, '#8fae5a', 1.2, r) : Prop.rock(g, 0.02 + r() * 0.02, r() * 60, '#c9b48c'),
        );
    }
    const out: Item[] = [{ mesh: this.R.mesh(g) }];
    for (const chain of B.rivers ?? []) if (chain.length > 1) out.push({ mesh: this.R.mesh(buildRiver(this.riverLine(chain))) });
    return out;
  }
  private pier(g: Geo, vx: number, vz: number, cx: number, cz: number) {
    const L = Math.hypot(cx - vx, cz - vz) * 0.72,
      n = Math.floor(L / 0.058);
    g.at([M.t(vx, WATER_Y + 0.055, vz), M.ry(-Math.atan2(cz - vz, cx - vx))], () => {
      for (let k = 1; k < n; k++)
        g.set(k % 2 ? '#c79a68' : '#b4855a', WOOD).at([M.t(k * 0.058 + 0.05, 0.004 * ((k * 7) % 3), 0), M.ry((((k * 13) % 5) - 2) * 0.02)], () =>
          g.box(0.05, 0.02, 0.15, 0.005, 1),
        );
      for (let k = 0; k < 3; k++)
        for (const s of [-1, 1]) g.set('#8a5f40', WOOD).at(M.t(0.14 + (k * (L - 0.16)) / 2, -0.12, s * 0.072), () => g.cyl(0.013, 0.16, 8));
    });
  }
  private jetty(g: Geo, x: number, z: number, r: number) {
    g.at([M.t(x, WATER_Y - 0.02, z), M.s(r / 0.215, 1, r / 0.215)], () => {
      g.set('#a87a50', WOOD).cyl(0.215, 0.055, 24, 0.008);
      g.set('#c79a68', WOOD);
      for (let k = -3; k <= 3; k++) {
        const w = Math.sqrt(Math.max(0, 0.195 * 0.195 - (k * 0.055) ** 2)) * 2;
        g.at(M.t(0, 0.05, k * 0.055), () => g.box(w, 0.016, 0.049, 0.004, 1));
      }
      g.set('#e2d2b0', CLOTH).at(M.t(0, 0.012, 0), () =>
        g.lathe(
          [
            [0.215, 0],
            [0.231, 0.01],
            [0.231, 0.026],
            [0.215, 0.036],
          ],
          24,
        ),
      );
    });
  }

  private tileItem(h: HexJ, t: string): Item | null {
    if (t === 'sea') return null;
    const river = this.rivers.get(h.id),
      variant = Math.floor(h2(h.id, 7) * VARIANTS);
    // Tiles with a river are built to fit it; all others share a few meshes, each turned its own way.
    const mesh = river
      ? this.mesh(`tile-${t}-r${h.id}`, () => buildTile(t, variant, this.lite, river))
      : this.mesh(`tile-${t}-${variant}`, () => buildTile(t, variant, this.lite));
    const turn = river ? 0 : Math.floor(h2(h.id, 31) * 6);
    return { mesh, model: M.mul(M.t(h.x, 0, h.y), M.ry((turn * PI) / 3)) };
  }

  /** The ground: beach, tiles, rivers, piers. */
  terrainItems(conquered: Set<number>): Item[] {
    const out = [...this.fixed];
    for (const m of this.chunks.values()) if (m) out.push({ mesh: m });
    for (const h of this.board.hexes) {
      const it = this.tileItem(h, this.terrain.get(h.id) ?? h.t);
      if (!it) continue;
      if (conquered.has(h.id)) Object.assign(it, { tint: 0.62, tintC: [0.36, 0.2, 0.22] });
      out.push(it);
    }
    return out;
  }

  // ------------------------------------------------------------------ numbers and signs

  /** Number tokens and signs turn with the camera; on low views they rise and lean towards the viewer. */
  furniture(
    yaw: number,
    pitch: number,
    o: {
      hexes: HexJ[];
      hot: number;
      hidden: Set<number>;
      size: number;
      flat?: boolean;
      fly?: Map<number, { x: number; z: number; up: number; s: number }>;
    },
  ): { items: Item[]; decals: DecalItem[] } {
    const items: Item[] = [],
      decals: DecalItem[] = [],
      lean = o.flat ? 0 : clamp((1.02 - pitch) * 0.62, 0, 0.62),
      lift = o.flat ? 0 : clamp((0.86 - pitch) * 0.34, 0, 0.2);
    for (const h of o.hexes) {
      if (h.n <= 0 || o.hidden.has(h.id)) continue;
      const fly = o.fly?.get(h.id),
        hot = h.n === o.hot,
        red = h.n === 6 || h.n === 8,
        y = TOP + 0.012 + lift + (hot ? 0.1 : 0) + (fly?.up ?? 0),
        md = M.chain(
          M.t(fly?.x ?? h.x, y, fly?.z ?? h.y),
          M.ry(yaw),
          M.rx(lean + (hot ? 0.1 : 0)),
          M.s((hot ? 1.24 : 1.12) * o.size * (fly?.s ?? 1)),
        );
      items.push({ mesh: this.mesh(red ? 'token-red' : 'token', () => token(red)), model: md, glow: hot ? 0.12 : 0, tintC: [1, 0.75, 0.25] });
      decals.push({ d: this.face(`n${h.n}`, () => F.tokenFace(h.n), 0.47, 0.47, true), model: M.mul(md, M.t(0, 0.0535, 0)) });
    }
    if (o.flat) return { items, decals };
    const tilt = -lerp(clamp(pitch * 0.42, 0, 0.5), 1.42, smooth(1.1, 1.5, pitch));
    const sign = (x: number, z: number, key: string, draw: () => HTMLCanvasElement, s: number) => {
      const md = M.chain(M.t(x, WATER_Y + 0.04, z), M.ry(yaw), M.rx(tilt), M.s(s));
      items.push({ mesh: this.mesh('sign', signpost), model: md });
      decals.push({ d: this.face(key, draw, 0.225, 0.264), model: M.mul(md, M.t(0, 0.354, 0.0215)) });
    };
    for (const hb of this.board.harbors) sign(...this.pierAt(hb.edge, hb.hex, 0.8), `h-${hb.type}`, () => F.harborFace(hb.type), 1.5);
    for (const f of this.board.fishing ?? []) sign(...this.pierAt(f.edge, f.hex, 0.62), `f-${f.n}`, () => F.fishFace(f.n), 1.25);
    for (const h of o.hexes) {
      if (h.t !== 'lake') continue;
      const md = M.chain(M.t(h.x, TOP + 0.03 + lift, h.y), M.ry(yaw), M.rx(lean));
      items.push({ mesh: this.mesh('lake-tag', plank), model: md });
      decals.push({ d: this.face('lake', F.lakeFace, 0.6, 0.3, true), model: M.mul(md, M.t(0, 0.045, 0)) });
    }
    return { items, decals };
  }

  // ------------------------------------------------------------------ pieces

  /** Height a piece on this corner or edge stands at. */
  private jitter(v: number) {
    return (((v * 37) % 7) - 3) * 0.05;
  }
  settlement = (v: number, c: string): Spec => ({
    ...this.at(v),
    mesh: `set-${c}`,
    make: () => Piece.settlement(PLAYER[c]),
    key: `b${v}`,
    kin: '',
    how: 'drop',
  });
  city = (v: number, c: string, wall = false, metro: string | null = null): Spec => ({
    ...this.at(v),
    mesh: `city-${c}-${wall ? 'w' : ''}-${metro ?? ''}`,
    make: () => Piece.city(PLAYER[c], { wall, metro }),
    key: `b${v}`,
    kin: '',
    how: 'drop',
  });
  private at(v: number) {
    const q = this.vertex(v);
    return { x: q.x, y: 0.012, z: q.y, ry: this.jitter(v), face: 0.75, s: 1.34 as number };
  }
  knight = (v: number, c: string, level: number, active: boolean): Spec => ({
    ...this.at(v),
    face: 0.9,
    ry: 0,
    s: 1.42,
    mesh: `knight-${c}-${level}-${active}`,
    make: () => Piece.knight(PLAYER[c], level, active),
    key: `k${v}`,
    kin: `knight-${c}`,
    how: 'hop',
  });
  private along(e: number, sea = false) {
    const [x, z] = sea ? this.berth(e) : this.edgeMid(e);
    return { x, z, y: sea ? WATER_Y : 0.002, ry: -this.edgeAngle(e), face: 0 };
  }
  road = (e: number, c: string): Spec => ({
    ...this.along(e),
    s: [0.93, 1.25, 1.25],
    mesh: `road-${c}`,
    make: () => Piece.road(c),
    key: `e${e}`,
    kin: `road-${c}`,
    how: 'drop',
  });
  ship = (e: number, c: string): Spec => ({
    ...this.along(e, true),
    s: 1.62,
    mesh: `ship-${c}`,
    make: () => Piece.ship(PLAYER[c]),
    key: `e${e}`,
    kin: `ship-${c}`,
    how: 'sail',
  });
  bridge = (e: number, c: string): Spec => ({
    ...this.along(e),
    y: 0.03,
    s: 1.12,
    mesh: `bridge-${c}`,
    make: () => Piece.bridge(PLAYER[c]),
    key: `e${e}`,
    kin: `bridge-${c}`,
    how: 'drop',
  });
  camel = (e: number): Spec => ({ ...this.along(e), s: 1.5, mesh: 'camel', make: Piece.camel, key: `c${e}`, kin: 'camel', how: 'hop' });
  pathKnight = (e: number, c: string, moved: boolean): Spec => ({
    ...this.along(e),
    ry: 0,
    face: 0.9,
    s: 1.18,
    mesh: `knight-${c}-1-${!moved}`,
    make: () => Piece.knight(PLAYER[c], 1, !moved),
    key: `pk${e}`,
    kin: `pk-${c}`,
    how: 'hop',
  });
  private onTile(h: HexJ, side: number) {
    return { x: h.x, y: TOP, z: h.y, ry: 0, face: 0.85, side: h.n > 0 || h.t === 'lake' ? side : 0 };
  }
  robber = (hex: number): Spec => ({
    ...this.onTile(this.board.hexes[hex], 0.48),
    s: 1.32,
    mesh: 'robber',
    make: Piece.robber,
    key: 'robber',
    kin: '',
    how: 'hop',
  });
  pirate = (hex: number): Spec => ({
    ...this.onTile(this.board.hexes[hex], 0),
    y: WATER_Y,
    ry: -0.6,
    face: 1,
    s: 2,
    mesh: 'pirate',
    make: Piece.pirate,
    key: 'pirate',
    kin: '',
    how: 'sail',
  });
  merchant = (hex: number, c: string): Spec => ({
    ...this.onTile(this.board.hexes[hex], -0.48),
    s: 1.35,
    mesh: `tent-${c}`,
    make: () => Piece.tent(PLAYER[c]),
    key: 'merchant',
    kin: '',
    how: 'hop',
  });
  barbarian = (hex: number, i: number, n: number): Spec => {
    const h = this.board.hexes[hex];
    return {
      x: h.x + (i - (n - 1) / 2) * 0.27,
      y: TOP,
      z: h.y - 0.5,
      ry: 0,
      face: 0.5,
      s: 1.35,
      mesh: 'barbarian',
      make: Piece.barbarian,
      key: `bb${hex}-${i}`,
      kin: 'barbarian',
      how: 'hop',
    };
  };

  /** Where the barbarians' ship is after a number of steps (Cities & Knights): it comes in from the open sea to the coast. */
  raid(t: number): [number, number] {
    const xs = this.land.map((h) => h.x),
      x1 = Math.max(...xs) + 0.87,
      wide = this.board.hexes.some((h) => h.t === 'sea' && h.x > x1 + 1.5),
      far = wide ? Math.max(...this.board.hexes.map((h) => h.x)) + 1.2 - x1 : 0.67;
    const a = [x1 + far + 2.3, this.mid.z - 1.3],
      b = [x1 + far + 1.5, this.mid.z + 0.5],
      d = [x1 + far + 0.4, this.mid.z + 2.1],
      u = 1 - t;
    return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]];
  }

  /** Every piece on the table. */
  specs(g: GameJ, colors: string[]): Spec[] {
    const p = g.pieces,
      out: Spec[] = [];
    for (const e of p.edges) {
      const c = colors[e.o];
      out.push(e.t === 'ship' ? this.ship(e.e, c) : e.t === 'bridge' ? this.bridge(e.e, c) : this.road(e.e, c));
    }
    for (const b of p.buildings) out.push(b.t === 'city' ? this.city(b.v, colors[b.o], b.wall, b.metro ?? null) : this.settlement(b.v, colors[b.o]));
    for (const k of p.knights) out.push(this.knight(k.v, colors[k.o], k.level, k.active));
    for (const e of p.camels ?? []) out.push(this.camel(e));
    for (const k of p.pathKnights ?? []) out.push(this.pathKnight(k.e, colors[k.o], k.moved));
    for (const [h, n] of Object.entries(p.barbarians ?? {})) for (let i = 0; i < n; i++) out.push(this.barbarian(Number(h), i, n));
    for (const h of p.conquered ?? []) {
      const q = this.board.hexes[h];
      out.push({ x: q.x, y: TOP, z: q.y, ry: 0, face: 1, s: 1.5, mesh: 'banner', make: banner, key: `cq${h}`, kin: '', how: 'drop' });
    }
    if (g.merchant) out.push(this.merchant(g.merchant.hex, colors[g.merchant.owner]));
    if (g.robber >= 0) out.push(this.robber(g.robber));
    if (g.pirate >= 0) out.push(this.pirate(g.pirate));
    if (g.ck) {
      const { barbarian: at, steps } = g.ck,
        pos = this.raid((at + 0.5) / steps),
        next = this.raid((at + 1.2) / steps);
      out.push({
        x: pos[0],
        y: WATER_Y,
        z: pos[1],
        ry: -Math.atan2(next[1] - pos[1], next[0] - pos[0]) + 0.35,
        face: 0,
        s: 1.75,
        mesh: 'raiders',
        make: Piece.barbShip,
        key: 'raiders',
        kin: '',
        how: 'sail',
      });
      for (let k = 0; k < steps; k++) {
        if (k === at) continue;
        const [x, z] = this.raid((k + 0.5) / steps),
          done = k < at;
        out.push({
          x,
          y: WATER_Y,
          z,
          ry: 0,
          face: 0,
          s: 1.25,
          mesh: `buoy-${done}`,
          make: () => Piece.buoy(done),
          key: `buoy${k}-${done}`,
          kin: 'still',
          how: 'drop',
        });
      }
    }
    return out;
  }

  /** Takes in a new state of the game and sets in motion whatever changed. */
  update(g: GameJ, colors: string[], now: number, still: boolean) {
    for (const h of g.board.hexes) {
      const was = this.terrain.get(h.id);
      if (was === h.t) continue;
      this.terrain.set(h.id, h.t);
      if (was === 'fog' || h.t === 'fog') {
        Object.assign(this.board.hexes[h.id], { t: h.t });
        this.patch(h);
        if (was === 'fog' && !still) this.lifting.push({ x: h.x, z: h.y, t0: now });
      }
      this.version++;
    }
    const next = new Map(this.specs(g, colors).map((s) => [s.key, s]));
    const gone = [...this.placed.values()].filter((p) => !next.has(p.spec.key));
    const quiet = this.fresh || still;
    for (const [key, spec] of next) {
      const old = this.placed.get(key);
      if (old) {
        const o = old.spec,
          moved = Math.hypot(o.x - spec.x, o.z - spec.z) > 0.01;
        if (o.mesh !== spec.mesh || moved) this.version++;
        if (!quiet && moved) old.motion = { from: { x: o.x, y: o.y, z: o.z }, kind: spec.how, t0: now, ms: spec.how === 'sail' ? 1100 : 720 };
        else if (!quiet && o.mesh !== spec.mesh) old.motion = { from: spec, kind: 'pop', t0: now, ms: 420 };
        old.spec = spec;
        continue;
      }
      this.version++;
      // One of these left another spot in the same step: it moved here.
      const i = spec.kin && spec.kin !== 'still' ? gone.findIndex((p) => p.spec.kin === spec.kin) : -1,
        from = i >= 0 ? gone.splice(i, 1)[0].spec : null;
      const motion: Motion | null =
        quiet || spec.kin === 'still'
          ? null
          : { from: from ?? spec, kind: from ? spec.how : 'drop', t0: now, ms: from ? (spec.how === 'sail' ? 1100 : 720) : 620 };
      this.placed.set(key, { spec, motion });
    }
    for (const key of [...this.placed.keys()])
      if (!next.has(key)) {
        this.placed.delete(key);
        this.version++;
      }
    this.fresh = false;
  }

  /** True while something is moving; also ends what has finished. */
  settle(now: number): boolean {
    let busy = false;
    for (const p of this.placed.values()) {
      if (!p.motion) continue;
      busy = true;
      if (now - p.motion.t0 < p.motion.ms) continue;
      if (p.motion.kind === 'drop' && p.spec.how !== 'sail') this.puffs.push({ x: p.spec.x, z: p.spec.z, y: p.spec.y, t0: now });
      p.motion = null;
    }
    this.puffs = this.puffs.filter((q) => now - q.t0 < 650);
    this.lifting = this.lifting.filter((q) => now - q.t0 < 1600);
    if (busy) this.version++;
    return busy || this.puffs.length > 0 || this.lifting.length > 0;
  }

  model(s: Spec, yaw: number): Mat {
    const side = s.side ?? 0,
      sc = typeof s.s === 'number' ? M.s(s.s) : M.s(...s.s);
    return M.chain(M.t(s.x + Math.cos(yaw) * side, s.y, s.z - Math.sin(yaw) * side), M.ry(s.ry + yaw * s.face), sc);
  }

  pieceItems(yaw: number, now: number): Item[] {
    const out: Item[] = [];
    for (const { spec, motion } of this.placed.values()) {
      const it: Item = { mesh: this.mesh(spec.mesh, spec.make), model: this.model(spec, yaw) };
      if (motion) {
        const t = clamp((now - motion.t0) / motion.ms),
          f = motion.from,
          k = ease(t);
        if (motion.kind === 'pop') {
          const s = 1 + Math.sin(t * PI) * 0.22;
          it.model = M.mul(it.model!, M.s(s, 1 + Math.sin(t * PI) * 0.34, s));
        } else if (motion.kind === 'drop') {
          // Falls, lands at 60 % and gives a little.
          const up = t < 0.6 ? 1.5 * (1 - (t / 0.6) ** 2) : 0.1 * Math.sin(((t - 0.6) / 0.4) * PI),
            q = t < 0.6 ? 0 : Math.sin(((t - 0.6) / 0.4) * PI) * 0.12;
          it.model = M.chain(M.t(0, up, 0), it.model!, M.s(1 + q, 1 - q, 1 + q));
        } else {
          const dx = f.x - spec.x,
            dz = f.z - spec.z,
            arc = motion.kind === 'hop' ? Math.sin(t * PI) * (0.5 + Math.min(0.9, Math.hypot(dx, dz) * 0.16)) : Math.sin(t * PI * 3) * 0.02;
          it.model = M.chain(M.t(dx * (1 - k), (f.y - spec.y) * (1 - k) + arc, dz * (1 - k)), it.model!);
        }
      }
      out.push(it);
    }
    return out;
  }

  /** Clouds lifting off a tile that was just discovered. */
  fogGhosts(now: number): Item[] {
    return this.lifting.map((q) => {
      const t = clamp((now - q.t0) / 1600);
      return {
        mesh: this.mesh('tile-fog-0', () => buildTile('fog', 0, this.lite)),
        model: M.mul(M.t(q.x, ease(t) * 0.9, q.z), M.s(1 + t * 0.25)),
        alpha: (1 - t) * 0.95,
      };
    });
  }
}

// ---------------------------------------------------------------------- small fittings

function token(red: boolean) {
  const g = new Geo();
  if (red) {
    // 6 and 8 pay most often: their rim is red and scalloped, so they stand out without their colour too.
    g.set('#c4472f', PAINT).cyl(0.275, 0.036, 40, 0.01);
    for (let k = 0; k < 12; k++) g.at([M.ry((k * TAU) / 12), M.t(0.262, 0, 0)], () => g.cyl(0.03, 0.034, 12, 0.008));
  } else g.set('#d9b981', WOOD).cyl(0.268, 0.034, 40, 0.01);
  g.set('#fdf3da', PAINT).at(M.t(0, red ? 0.026 : 0.024, 0), () => g.cyl(0.248, 0.026, 40, 0.008));
  return g;
}
function signpost() {
  const g = new Geo();
  g.set('#8a5f40', WOOD).cyl(0.016, 0.22, 10);
  g.at(M.t(0, 0.2, -0.008), () => {
    g.set('#8a5f40', WOOD).box(0.262, 0.305, 0.02, 0.03, 3);
    g.set('#fdf3da', PAINT).at(M.t(0, 0.012, 0.008), () => g.box(0.238, 0.281, 0.02, 0.024, 3));
  });
  return g;
}
function plank() {
  const g = new Geo();
  g.set('#d9b981', WOOD).box(0.68, 0.026, 0.3, 0.012, 3);
  g.set('#fdf3da', PAINT).at(M.t(0, 0.014, 0), () => g.box(0.63, 0.024, 0.25, 0.011, 3));
  return g;
}
/** A raider's banner in the middle of a conquered tile. */
function banner() {
  const g = new Geo();
  g.set('#4a3a40', PAINT).cyl(0.13, 0.03, 20, 0.01);
  g.set(TIMBER, WOOD).cyl(0.012, 0.5, 10);
  g.set('#8c3f4e', CLOTH).at(M.t(0, 0.26, 0), () =>
    g.surf((u, v) => [u * 0.26, v * 0.2 * (1 - u * 0.3) + u * 0.02, Math.sin(u * 5) * 0.03 * u], 10, 4, { two: true }),
  );
  g.set(CREAM, PAINT).at(M.t(0.09, 0.355, 0.012), () => g.ball(0.036, 0.034, 0.012));
  g.set(INKC, PAINT);
  for (const s of [-1, 1]) g.at(M.t(0.09 + s * 0.013, 0.36, 0.022), () => g.ball(0.008));
  return g;
}
