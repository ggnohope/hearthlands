import type { GameJ } from '../shared/types';
import type { Targets } from './types';
import { DAY, clampPitch, fit, ground, orbitCam, turned, YAW_HOME, PITCH, type Frame, type Orbit } from './camera';
import { WATER_Y } from './coast';
import { Dice, TRAY_ROOM } from './dice';
import * as F from './faces';
import { clamp, M, PI } from './math';
import { Piece } from './models/pieces';
import { TOP } from './models/tiles';
import { rememberTier, TIERS, type Tier } from './quality';
import { Renderer, type Cam, type DecalItem, type Item, type Scene } from './renderer';
import { loadResIcons } from './resicons';
import { World, type Spec } from './world';

/** Runs the 3D board: owns the camera and the frame loop, and draws whatever state it was last given. */

export type Kind = 'vertex' | 'edge' | 'hex';
export interface Feature {
  kind: Kind;
  id: number;
}
/** What a click would do: pick a target, or open one of your own pieces. */
export type Hit = Feature & { piece?: 'knight' | 'ship' | 'pathKnight' };

export interface View {
  g: GameJ;
  colors: string[];
  /** Your colour, by name and as a hex string. */
  me: string;
  mine: string;
  targets: Targets;
  focus?: { vertices: number[]; edges: number[]; hexes: number[] };
  /** Tiles paid out by the last roll, while they flash. */
  flash: { hexes: number[]; blocked: number[] } | null;
  /** The number just rolled; its tokens stand up. */
  sum: number;
  /** Two tiles trading numbers (the Inventor). */
  swap: { a: number; b: number; key: number } | null;
  hover: Feature | null;
  dice: { key: string; values: number[] | null; event: string | null } | null;
}

/** Pixels drawn per screen pixel on ordinary (not retina) screens: a little extra smooths fine edges. */
const SHARP = { high: 1.5, mid: 1.15, low: 1 };
/** A full-screen window on a dense display has far more pixels than the eye can tell apart here: past this the picture is enlarged. */
const MOST_PIXELS = 5e6;
const DANGER = '#c0392b';
const same = (a: Orbit, b: Orbit) =>
  Math.abs(a.yaw - b.yaw) + Math.abs(a.pitch - b.pitch) < 0.02 && Math.abs(a.dist - b.dist) + Math.abs(a.x - b.x) + Math.abs(a.z - b.z) < 0.003;

export class Engine {
  private R: Renderer;
  private world: World | null = null;
  private dice: Dice;
  private v: View | null = null;
  private boardKey = '';
  private tables = 0;
  private cur: Orbit = { yaw: YAW_HOME, pitch: PITCH.home, dist: 20, x: 0, z: 0 };
  private goal: Orbit = { ...this.cur };
  /** How far the player zoomed in from the distance at which everything fits. */
  private zoomed = 1;
  private shift = [0, 0];
  private cam: Cam = orbitCam(this.cur);
  private frame: Frame = { cx: 0, cy: 0, hw: 0.9, hh: 0.9 };
  private css = { w: 1, h: 1 };
  private scale = 1;
  private quality = 1;
  private raf = 0;
  private last = 0;
  private dirty = true;
  private slow = 0;
  private born = performance.now();
  private swapT0 = 0;
  private swapKey = 0;
  private flashT0 = 0;
  private flashOn: View['flash'] = null;
  private dead = false;
  private settled = false;
  ready = false;
  /** Draws nothing new for now. */
  paused = false;
  /** Called after every drawn frame, to move what the page lays over the board. */
  onDraw: () => void = () => {};
  /** Where the dice tray goes, in CSS pixels from the canvas's top left corner; null hides it. */
  trayRect: () => { x: number; y: number; w: number; h: number } | null = () => null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private tier: Tier,
    private still: boolean,
  ) {
    this.R = new Renderer(canvas, TIERS[tier]);
    this.dice = new Dice(this.R);
  }

  async start() {
    await Promise.all([loadResIcons(), document.fonts.load('800 14px "Fraunces Variable"').catch(() => null)]);
    if (this.dead) return;
    this.ready = true;
    this.raf = requestAnimationFrame(this.tick);
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.R.dispose();
  }

  setTier(t: Tier) {
    if (t === this.tier) return;
    this.tier = t;
    this.quality = 1;
    this.R.setQuality(TIERS[t]);
    this.size(this.css.w, this.css.h);
  }

  size(w: number, h: number) {
    this.css = { w, h };
    const dpr = window.devicePixelRatio || 1,
      cap = TIERS[this.tier].scale;
    // On ordinary screens the best tier draws a little larger than shown, which smooths thin edges.
    const most = Math.sqrt(MOST_PIXELS / Math.max(1, w * h));
    this.scale = Math.min(dpr < 1.4 ? SHARP[this.tier] : Math.min(dpr, cap), most) * this.quality;
    this.dirty = true;
  }
  /** The part of the canvas the panels leave free, in CSS pixels: the board is fitted into it. */
  setFrame(x: number, y: number, w: number, h: number) {
    const f = { cx: ((x + w / 2) / this.css.w) * 2 - 1, cy: 1 - ((y + h / 2) / this.css.h) * 2, hw: w / this.css.w, hh: h / this.css.h };
    if (Object.keys(f).some((k) => Math.abs(f[k as keyof Frame] - this.frame[k as keyof Frame]) > 0.002)) {
      this.frame = f;
      this.dirty = true;
      this.refit(!this.settled);
    }
  }

  // ------------------------------------------------------------------ state

  /** The next state is another table, even if its map has the same outline as this one. */
  clear() {
    this.boardKey = '';
  }

  set(v: View) {
    const now = performance.now(),
      b = v.g.board,
      // A new table (or a lesson that starts over on another map) gets a new world.
      key = `${b.hexes.length}/${b.vertices.length}/${b.harbors.map((h) => h.edge + h.type).join()}/${b.hexes[0]?.x}/${(b.rivers ?? []).join()}/${b.hexes.map((h) => (h.t === 'sea' ? '.' : h.t === 'fog' ? '' : h.t[0])).join('').length}`;
    if (!this.world || key !== this.boardKey) {
      this.boardKey = key;
      this.tables++;
      this.world?.dispose();
      const many = b.hexes.filter((h) => h.t === 'sea').length > 26;
      this.world = new World(this.R, b, TIERS[this.tier].lite, { grid: many ? 0.2 : 0 });
      this.goal = { yaw: YAW_HOME, pitch: PITCH.home, dist: 20, x: this.world.mid.x, z: this.world.mid.z };
      this.zoomed = 1;
      this.refit(true);
    }
    const old = this.v;
    this.v = v;
    this.world.update(v.g, v.colors, now, this.still);
    if (v.swap && v.swap.key !== this.swapKey) {
      this.swapKey = v.swap.key;
      this.swapT0 = now;
    }
    if (v.flash !== this.flashOn) {
      this.flashOn = v.flash;
      this.flashT0 = now;
    }
    if (v.dice) this.dice.set(v.dice.key, v.dice.values, v.dice.event, !!v.g.ck, this.still, now);
    if (old?.sum !== v.sum || old.g.board !== v.g.board || old.flash !== v.flash || old.swap !== v.swap) this.world.version++;
    this.dirty = true;
  }

  // ------------------------------------------------------------------ camera

  private refit(jump = false) {
    if (!this.world) return;
    const f = fit(this.world.outline, { ...this.goal, yaw: YAW_HOME, x: this.world.mid.x, z: this.world.mid.z }, this.css.w / this.css.h, this.frame);
    this.shift = f.shift;
    this.goal.dist = f.dist / this.zoomed;
    if (jump) this.cur = { ...this.goal };
    this.dirty = true;
  }
  rotate(dx: number, dy: number) {
    this.goal.yaw -= dx;
    this.goal.pitch = clampPitch(this.goal.pitch + dy);
    this.refit();
  }
  /** Zooms by a factor, keeping what is under the pointer where it is. */
  zoom(f: number, px?: number, py?: number) {
    const before = this.zoomed;
    this.zoomed = clamp(this.zoomed * f, 0.7, 4);
    const g = px === undefined || py === undefined ? null : ground(this.cam, this.css.w / this.css.h, px / this.css.w, py / this.css.h);
    if (g) {
      const k = 1 - before / this.zoomed;
      this.goal.x += (g[0] - this.goal.x) * k;
      this.goal.z += (g[2] - this.goal.z) * k;
      this.leash();
    }
    this.refit();
  }
  /** Drags the table by CSS pixels. */
  pan(dx: number, dy: number) {
    const asp = this.css.w / this.css.h,
      a = ground(this.cam, asp, 0.5, 0.6),
      b = ground(this.cam, asp, 0.5 - dx / this.css.w, 0.6 - dy / this.css.h);
    if (!a || !b) return;
    this.goal.x += b[0] - a[0];
    this.goal.z += b[2] - a[2];
    this.leash();
    this.dirty = true;
  }
  private leash() {
    const w = this.world;
    if (!w) return;
    const dx = this.goal.x - w.mid.x,
      dz = this.goal.z - w.mid.z,
      d = Math.hypot(dx, dz),
      max = w.reach * clamp(this.zoomed - 0.55, 0.25, 1);
    if (d > max) {
      this.goal.x = w.mid.x + (dx / d) * max;
      this.goal.z = w.mid.z + (dz / d) * max;
    }
  }
  private look(yaw: number, pitch: number) {
    if (!this.world) return;
    this.zoomed = 1;
    // The short way round.
    const turn = Math.round((this.goal.yaw - yaw) / 360) * 360;
    Object.assign(this.goal, { yaw: yaw + turn, pitch, x: this.world.mid.x, z: this.world.mid.z });
    this.refit();
  }
  home = () => this.look(YAW_HOME, PITCH.home);
  top = () => (this.goal.pitch > 85 ? this.home() : this.look(0, PITCH.max));
  /** Brings some corners close, for small screens. */
  focusOn(vertices: number[], zoom: number) {
    if (!this.world || !vertices.length) return;
    const p = vertices.map((id) => this.world!.vertex(id));
    this.zoomed = Math.max(this.zoomed, zoom);
    this.goal.x = p.reduce((a, q) => a + q.x, 0) / p.length;
    this.goal.z = p.reduce((a, q) => a + q.y, 0) / p.length;
    this.leash();
    this.refit();
  }

  // ------------------------------------------------------------------ where things are on the screen

  /** CSS pixels from the canvas's top left corner. */
  screen(x: number, y: number, z: number): [number, number] {
    const q = this.R.project([x, y, z]);
    return [q[0] * this.css.w, q[1] * this.css.h];
  }
  hexScreen(id: number) {
    const h = this.world?.board.hexes[id];
    return h ? this.screen(h.x, TOP + 0.1, h.y) : null;
  }
  place(f: Feature, y = 0.1): [number, number] | null {
    const w = this.world;
    if (!w) return null;
    if (f.kind === 'hex') return this.hexScreen(f.id);
    if (f.kind === 'vertex') {
      const v = w.vertex(f.id);
      return v ? this.screen(v.x, y, v.y) : null;
    }
    const [x, z] = this.lane(f.id);
    return this.screen(x, y, z);
  }
  /** Width of a tile on the screen near the middle of the board. */
  get tilePx() {
    const { x, z } = this.goal,
      a = this.screen(x - Math.cos(this.yaw) * 0.866, 0, z + Math.sin(this.yaw) * 0.866),
      b = this.screen(x + Math.cos(this.yaw) * 0.866, 0, z - Math.sin(this.yaw) * 0.866);
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  private get yaw() {
    return (this.cur.yaw * PI) / 180;
  }
  /** Ships are shown a little off the coast: so are the places for them. */
  private lane(edge: number): [number, number] {
    const w = this.world!,
      ship = this.v?.targets.ghost?.kind === 'ship' || this.v?.targets.ships?.includes(edge) || w.onSea(edge);
    return ship ? w.berth(edge) : w.edgeMid(edge);
  }

  private ends(edge: number): [number, number][] {
    const w = this.world!,
      e = w.board.edges[edge],
      a = w.vertex(e.a),
      b = w.vertex(e.b),
      m = w.edgeMid(edge),
      l = this.lane(edge),
      off = [l[0] - m[0], l[1] - m[1]];
    return [
      [a.x + (b.x - a.x) * 0.2 + off[0], a.y + (b.y - a.y) * 0.2 + off[1]],
      [a.x + (b.x - a.x) * 0.8 + off[0], a.y + (b.y - a.y) * 0.8 + off[1]],
    ];
  }

  /** The target (or usable piece of yours) under a point, if any. */
  hit(px: number, py: number, coarse: boolean): Hit | null {
    const v = this.v,
      w = this.world;
    if (!v || !w) return null;
    const t = v.targets,
      reach = Math.max(coarse ? 30 : 22, this.tilePx * (coarse ? 0.3 : 0.24));
    let best: Hit | null = null,
      bd = 1;
    const near = (d: number, hit: Hit) => {
      if (d < bd) {
        bd = d;
        best = hit;
      }
    };
    const dist = (p: [number, number] | null) => (p ? Math.hypot(p[0] - px, p[1] - py) : 1e9);
    const taken = (id: number) => v.g.pieces.buildings.some((b) => b.v === id) || v.g.pieces.knights.some((k) => k.v === id);
    for (const id of t.vertices ?? []) {
      const big = taken(id);
      near(
        Math.min(dist(this.place({ kind: 'vertex', id }, big ? 0.28 : 0.06)), dist(this.place({ kind: 'vertex', id }, 0.02))) /
          (reach * (big ? 1.35 : 1)),
        { kind: 'vertex', id },
      );
    }
    for (const id of t.edges ?? []) {
      const [a, b] = this.ends(id).map((p) => this.screen(p[0], 0.06, p[1])),
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        k = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1));
      near(Math.hypot(px - a[0] - k * dx, py - a[1] - k * dy) / (reach * 0.8), { kind: 'edge', id });
    }
    for (const [ids, kind, piece] of [
      [t.knights, 'vertex', 'knight'],
      [t.ships, 'edge', 'ship'],
      [t.pathKnights, 'edge', 'pathKnight'],
    ] as [number[] | undefined, Kind, 'knight' | 'ship' | 'pathKnight'][])
      for (const id of ids ?? []) near(dist(this.place({ kind, id }, 0.22)) / (reach * 1.3), { kind, id, piece });
    if (best) return best;
    if (t.hexes?.length) {
      const h = this.tileAt(px, py);
      if (h !== null && t.hexes.includes(h)) return { kind: 'hex', id: h };
    }
    return null;
  }

  private boardPoint(px: number, py: number) {
    return ground(this.cam, this.css.w / this.css.h, px / this.css.w, py / this.css.h, TOP);
  }
  private tileAt(px: number, py: number): number | null {
    const p = this.boardPoint(px, py);
    if (!p || !this.world) return null;
    let best: number | null = null,
      bd = 0.95;
    for (const h of this.world.board.hexes) {
      const d = Math.hypot(h.x - p[0], h.y - p[2]);
      if (d < bd) {
        bd = d;
        best = h.id;
      }
    }
    return best;
  }
  /** What is under a point, for the details card: a piece, then a corner, a side, a tile. */
  featureAt(px: number, py: number): Feature | null {
    const v = this.v,
      w = this.world,
      p = this.boardPoint(px, py);
    if (!v || !w || !p) return null;
    const r = this.tilePx * 0.17;
    for (const id of [...v.g.pieces.buildings.map((b) => b.v), ...v.g.pieces.knights.map((k) => k.v)]) {
      const q = this.place({ kind: 'vertex', id }, 0.24)!;
      if (Math.hypot(q[0] - px, q[1] - py) < r) return { kind: 'vertex', id };
    }
    for (const c of w.board.vertices) if (Math.hypot(c.x - p[0], c.y - p[2]) < 0.26) return { kind: 'vertex', id: c.id };
    for (const e of w.board.edges) {
      const a = w.vertex(e.a),
        b = w.vertex(e.b),
        dx = b.x - a.x,
        dy = b.y - a.y,
        k = clamp(((p[0] - a.x) * dx + (p[2] - a.y) * dy) / (dx * dx + dy * dy || 1));
      if (Math.hypot(p[0] - a.x - k * dx, p[2] - a.y - k * dy) < 0.15) return { kind: 'edge', id: e.id };
    }
    const id = this.tileAt(px, py);
    return id === null ? null : { kind: 'hex', id };
  }

  // ------------------------------------------------------------------ frame loop

  invalidate() {
    this.dirty = true;
  }

  private tick = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden || this.paused || !this.world || !this.v) return;
    const dt = now - this.last,
      moving = !same(this.cur, this.goal);
    if (moving) {
      // Same glide whatever the frame rate.
      const k = this.still ? 1 : 1 - Math.pow(0.0009, Math.min(dt, 100) / 1000);
      for (const a of ['yaw', 'pitch', 'dist', 'x', 'z'] as const) this.cur[a] += (this.goal[a] - this.cur[a]) * k;
      if (same(this.cur, this.goal)) this.cur = { ...this.goal };
    }
    const busy = this.world.settle(now) || !!this.v.flash || (!!this.v.swap && now - this.swapT0 < 1500) || this.dice.moving,
      full = moving || busy || this.dirty;
    if (!full && (this.still || dt < TIERS[this.tier].idle)) return;
    this.last = now;
    this.dirty = false;
    this.draw(now);
    this.pace(dt, (moving || busy) && now - this.born > 2500);
    this.onDraw();
  };

  /** Draws less when frames come too slowly: first fewer pixels, then a simpler picture. */
  private pace(dt: number, counts: boolean) {
    if (!counts || dt > 400) return;
    this.slow = dt > 36 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 14) return;
    this.slow = 0;
    if (this.quality > 0.7) this.quality *= 0.82;
    else if (this.tier !== 'low') {
      this.tier = this.tier === 'high' ? 'mid' : 'low';
      this.quality = 1;
      this.R.setQuality(TIERS[this.tier]);
      rememberTier(this.tier);
    }
    this.size(this.css.w, this.css.h);
  }

  private draw(now: number) {
    const W = Math.max(2, Math.round(this.css.w * this.scale)),
      H = Math.max(2, Math.round(this.css.h * this.scale));
    this.R.size(W, H);
    this.cam = orbitCam(this.cur, this.shift);
    this.R.render('main', W, H, this.scene(now, W, H), this.cam);
    this.R.show('main');
    this.settled = true;
    const r = this.trayRect();
    if (r && r.w > 4) {
      const k = this.scale,
        size = Math.max(this.scale, Math.min(2, window.devicePixelRatio || 1));
      // Drawn with room around the tray, for dice still in the air.
      const mx = r.w * TRAY_ROOM,
        my = r.h * TRAY_ROOM;
      this.dice.render(Math.round((r.w + 2 * mx) * size), Math.round((r.h + 2 * my) * size), now);
      this.R.show('dice', [
        Math.round((r.x - mx) * k),
        Math.round((this.css.h - r.y - r.h - my) * k),
        Math.round((r.w + 2 * mx) * k),
        Math.round((r.h + 2 * my) * k),
      ]);
    }
  }

  private scene(now: number, W: number, H: number): Scene {
    const w = this.world!,
      v = this.v!,
      yaw = this.yaw,
      pitch = (this.cur.pitch * PI) / 180,
      conquered = new Set(v.g.pieces.conquered ?? []);
    const px = this.tilePx,
      size = px < 62 ? 1.24 : px < 84 ? 1.12 : 1;
    const fur = w.furniture(yaw, pitch, { hexes: v.g.board.hexes, hot: v.sum, hidden: conquered, size, fly: this.flying(now) });
    const movers = this.life(now);
    const decals: DecalItem[] = [...this.marks(now), ...fur.decals];
    const flash = v.flash ? this.flash(now, decals) : [];
    this.dust(now, decals, yaw);
    return {
      key: `${this.tables}|${w.version}|${this.cur.pitch.toFixed(2)}|${this.cur.yaw.toFixed(2)}|${size}`,
      solids: [...w.terrainItems(conquered), ...fur.items, ...w.pieceItems(yaw, now)],
      movers,
      ghosts: [...w.fogGhosts(now), ...this.ghosts(yaw, now)],
      decals,
      water: w.water,
      light: turned(DAY, this.cur.yaw + 10, this.cur.dist * 1.12),
      bg: [...DAY.fog, 1],
      hot: flash,
      center: [w.mid.x, 0, w.mid.z],
      ext: w.reach + 1.4,
      time: this.still ? 3 : 3 + ((now / 1000) % 3600),
      exp: 0.56,
      bloom: 0.16,
      bloomTh: 1.7,
      dof: 5,
      vig: 0.5,
      aoR: 0.24,
      ...this.lesson(W, H),
    };
  }

  /** Number tokens in the air while two of them trade places. */
  private flying(now: number) {
    const s = this.v?.swap,
      t = (now - this.swapT0) / 1250;
    if (!s || t >= 1 || this.still) return undefined;
    this.world!.version++;
    const h = this.v!.g.board.hexes,
      k = clamp((t - 0.12) / 0.76),
      e = k * k * (3 - 2 * k),
      up = Math.sin(clamp(t) * PI);
    const path = (to: number, from: number, side: number) => {
      const a = h[from],
        b = h[to],
        dx = b.x - a.x,
        dz = b.y - a.y,
        bow = Math.sin(e * PI) * 0.3 * side;
      return { x: a.x + dx * e - dz * bow, z: a.y + dz * e + dx * bow, up: up * 0.9, s: 1 + up * 0.3 };
    };
    return new Map([
      [s.a, path(s.a, s.b, 1)],
      [s.b, path(s.b, s.a, -1)],
    ]);
  }

  /** Light on the tiles that just paid out; the robber's tile stays dark. */
  private flash(now: number, decals: DecalItem[]): number[][] {
    const f = this.v!.flash!,
      t = clamp((now - this.flashT0) / 1700),
      beat = this.still ? 1 : 0.55 + 0.45 * Math.cos(t * PI * 6),
      fade = clamp((1 - t) * 5) * clamp(t * 12),
      out: number[][] = [];
    for (const id of f.hexes) {
      const h = this.world!.board.hexes[id],
        off = f.blocked.includes(id);
      decals.push({
        d: this.world!.face(
          off ? 'rim-off' : 'rim-hot',
          () => F.hexFace(off ? '#b5432f' : '#ffb42e', off ? 'rgba(40,24,20,.45)' : ''),
          2.32,
          2.32,
          true,
        ),
        model: M.t(h.x, 0.075, h.y),
        lit: off ? 1 : 1.9,
        op: fade * (0.55 + 0.45 * beat),
        over: true,
      });
      if (!off) out.push([h.x, h.y, 1.02, 0.6 * beat * fade]);
    }
    return out;
  }

  /** Markers for everything that can be clicked, and the lit places of a lesson. */
  private marks(now: number): DecalItem[] {
    const w = this.world!,
      v = this.v!,
      t = v.targets,
      out: DecalItem[] = [],
      beat = this.still ? 0.8 : 0.5 + 0.5 * Math.sin(now / 380),
      danger = t.ghost?.kind === 'danger',
      c = danger ? DANGER : v.mine;
    const on = (kind: Kind, id: number) => (v.hover?.kind === kind && v.hover.id === id) || !!t.selected?.some((s) => s.kind === kind && s.id === id);
    const up = new Set([...v.g.pieces.buildings.map((b) => b.v), ...v.g.pieces.knights.map((k) => k.v)]);
    for (const id of t.hexes ?? []) {
      const h = w.board.hexes[id],
        sel = on('hex', id);
      out.push({
        d: w.face(`rim-${c}-${sel}`, () => F.hexFace(c, c + (sel ? '66' : '22')), 2.32, 2.32, true),
        model: M.t(h.x, h.t === 'sea' ? WATER_Y + 0.02 : 0.08, h.y),
        lit: 1.3,
        op: sel ? 1 : 0.62 + 0.3 * beat,
        over: true,
      });
    }
    for (const id of t.edges ?? []) {
      const [x, z] = this.lane(id),
        sel = on('edge', id),
        y = w.onSea(id) ? WATER_Y + 0.03 : 0.07;
      out.push({
        d: w.face(`lane-${c}-${sel}`, () => F.laneFace(c, sel), 0.96, 0.3, true),
        model: M.chain(M.t(x, y, z), M.ry(-w.edgeAngle(id)), M.s(1, 1, sel ? 1.25 : 1)),
        lit: 1.25,
        op: sel ? 1 : 0.74 + 0.26 * beat,
        over: true,
      });
    }
    for (const id of t.vertices ?? []) {
      const q = w.vertex(id),
        sel = on('vertex', id);
      if (up.has(id)) {
        out.push({
          d: w.face(`ring-${c}-${sel}`, () => F.ringFace(c, sel), 1.02, 1.02, true),
          model: M.t(q.x, 0.05, q.y),
          lit: 1.25,
          op: sel ? 1 : 0.7 + 0.3 * beat,
        });
        out.push(this.badge(q.x, q.y, 0.92 + 0.05 * beat, `badge-${c}-${danger}`, () => F.badgeFace(c, danger)));
      } else
        out.push({
          d: w.face(`spot-${c}-${sel}`, () => F.spotFace(c, sel), 0.62, 0.62, true),
          model: M.chain(M.t(q.x, 0.08, q.y), M.s(sel ? 1.3 : 1 + 0.08 * beat)),
          lit: 1.25,
          over: true,
        });
    }
    for (const [ids, kind] of [
      [t.knights, 'vertex'],
      [t.ships, 'edge'],
      [t.pathKnights, 'edge'],
    ] as [number[] | undefined, Kind][])
      for (const id of ids ?? []) {
        const sel = on(kind, id),
          [x, z] = kind === 'vertex' ? [w.vertex(id).x, w.vertex(id).y] : this.lane(id);
        out.push({
          d: w.face(`ring-${c}-${sel}`, () => F.ringFace(c, sel), 1.02, 1.02, true),
          model: M.chain(M.t(x, t.ships?.includes(id) && kind === 'edge' ? WATER_Y + 0.03 : 0.05, z), M.s(0.92)),
          lit: 1.25,
          op: sel ? 1 : 0.6 + 0.3 * beat,
        });
      }
    const f = v.focus;
    if (f) {
      const gold = '#ffb42e',
        op = 0.7 + 0.3 * beat;
      for (const id of f.hexes) {
        const h = w.board.hexes[id];
        if (h)
          out.push({
            d: w.face('rim-hot', () => F.hexFace(gold), 2.32, 2.32, true),
            model: M.t(h.x, h.t === 'sea' ? WATER_Y + 0.02 : 0.08, h.y),
            lit: 1.9,
            op,
            over: true,
          });
      }
      for (const id of f.edges) {
        if (!w.board.edges[id]) continue;
        const [x, z] = w.onSea(id) ? w.berth(id) : w.edgeMid(id);
        out.push({
          d: w.face('lane-gold', () => F.laneFace(gold, true), 0.96, 0.3, true),
          model: M.chain(M.t(x, 0.07, z), M.ry(-w.edgeAngle(id))),
          lit: 1.5,
          op,
          over: true,
        });
      }
      for (const id of f.vertices) {
        const q = w.vertex(id);
        if (q)
          out.push({ d: w.face('ring-gold', () => F.ringFace(gold, true), 1.02, 1.02, true), model: M.t(q.x, 0.06, q.y), lit: 1.6, op, over: true });
      }
    }
    return out;
  }
  private badge(x: number, z: number, y: number, key: string, draw: () => HTMLCanvasElement): DecalItem {
    const tilt = -clamp((this.cur.pitch * PI) / 180, 0, 1.45);
    return { d: this.world!.face(key, draw, 0.3, 0.3), model: M.chain(M.t(x, y, z), M.ry(this.yaw), M.rx(tilt)), lit: 1.15, over: true };
  }

  /** The piece a click would leave behind, see-through. */
  private ghosts(yaw: number, now: number): Item[] {
    const v = this.v!,
      w = this.world!,
      gh = v.targets.ghost,
      at = v.hover;
    if (!gh || !at || gh.kind === 'danger') return [];
    const c = v.me,
      b = at.kind === 'vertex' ? v.g.pieces.buildings.find((x) => x.v === at.id) : undefined,
      k = at.kind === 'vertex' ? v.g.pieces.knights.find((x) => x.v === at.id) : undefined;
    const spec = ((): Spec | null => {
      if (at.kind === 'vertex')
        switch (gh.kind) {
          case 'settlement':
            return w.settlement(at.id, c);
          case 'city':
            return w.city(at.id, c, b?.wall, b?.metro);
          case 'wall':
            return w.city(at.id, c, true, b?.metro);
          case 'metro':
            return w.city(at.id, c, b?.wall, gh.track);
          case 'knight':
            return w.knight(at.id, c, gh.level ?? 1, gh.active ?? false);
          case 'knightUp':
            return k ? w.knight(at.id, c, Math.min(3, k.level + 1), k.active) : null;
          default:
            return null;
        }
      if (at.kind === 'edge')
        switch (gh.kind) {
          case 'road':
            return w.onSea(at.id) ? w.ship(at.id, c) : w.road(at.id, c);
          case 'ship':
            return w.ship(at.id, c);
          case 'bridge':
            return w.bridge(at.id, c);
          case 'pathKnight':
            return w.pathKnight(at.id, c, false);
          case 'camel':
            return w.camel(at.id);
          default:
            return null;
        }
      switch (gh.kind) {
        case 'robber':
          return w.board.hexes[at.id].t === 'sea' ? w.pirate(at.id) : w.robber(at.id);
        case 'merchant':
          return w.merchant(at.id, c);
        case 'barbarian':
          return w.barbarian(at.id, 0, 1);
        default:
          return null;
      }
    })();
    if (!spec) return [];
    const up = this.still ? 0.14 : 0.14 + 0.03 * Math.sin(now / 260);
    // Over a piece that stands there already the preview replaces it, so it is drawn a touch larger.
    return [
      {
        mesh: w.mesh(spec.mesh, spec.make),
        model: M.chain(M.t(0, b || k ? 0.02 : up, 0), w.model(spec, yaw), M.s(b || k ? 1.04 : 1.06)),
        alpha: 0.86,
        glow: 0.16,
        tintC: [1, 0.85, 0.6],
      },
    ];
  }

  /** Gulls and boats: they only move, nothing depends on them. */
  private life(now: number): Item[] {
    const w = this.world!,
      t = this.still ? 0 : now / 1000,
      out: Item[] = [];
    if (this.tier === 'low') return out;
    const r = w.reach;
    for (const [a0, d, y, s] of [
      [2.2, 0.92, 1.5, 0.07],
      [2.35, 0.99, 1.7, 0.07],
      [5.4, 0.86, 1.35, -0.06],
      [0.6, 1.02, 1.6, 0.05],
    ]) {
      const a = a0 + t * s * 2;
      out.push({
        mesh: w.mesh('gull', gull),
        model: M.chain(
          M.t(w.mid.x + Math.cos(a) * r * d, y + Math.sin(t * 0.7 + a0) * 0.08, w.mid.z - Math.sin(a) * r * d * 0.9),
          M.ry(a + (s > 0 ? PI / 2 : -PI / 2)),
          M.rz(0.1),
          M.s(1.5),
        ),
      });
    }
    w.board.harbors.forEach((hb, i) => {
      if (hb.type !== 'any' || i % 2) return;
      const [x, z] = w.edgeMid(hb.edge),
        h = w.board.hexes[hb.hex],
        a = Math.atan2(h.y - z, h.x - x) + (i % 4 ? 0.75 : -0.75);
      out.push({
        mesh: w.mesh(`boat-${i % 3}`, () => boat(i % 3)),
        model: M.chain(
          M.t(x + (h.x - x) * 0.8 + Math.cos(a) * 0.46, WATER_Y + Math.sin(t * 1.3 + i) * 0.008, z + (h.y - z) * 0.8 + Math.sin(a) * 0.46),
          M.ry(i * 1.7),
          M.rx(Math.sin(t * 1.1 + i) * 0.06),
          M.s(1.45),
        ),
      });
    });
    return out;
  }

  /** A breath of dust where a piece lands. */
  private dust(now: number, decals: DecalItem[], yaw: number) {
    const w = this.world!;
    for (const p of w.puffs) {
      const t = clamp((now - p.t0) / 620);
      for (let k = 0; k < 6; k++) {
        const a = (k * PI) / 3 + 0.4,
          d = 0.16 + t * 0.24;
        decals.push({
          d: w.face('dust', () => F.puffFace('246,226,180'), 1, 1),
          model: M.chain(M.t(p.x + Math.cos(a) * d, p.y + 0.05 + t * 0.05, p.z + Math.sin(a) * d), M.ry(yaw), M.rx(-0.6), M.s(0.13 + t * 0.12)),
          lit: 0.95,
          op: 0.55 * (1 - t),
        });
      }
    }
  }

  /** A lesson dims the table except for what it talks about. */
  private lesson(W: number, H: number): { dim?: number; spots?: number[][] } {
    const f = this.v!.focus,
      w = this.world!;
    if (!f || !(f.hexes.length + f.edges.length + f.vertices.length)) return {};
    const px = this.tilePx * this.scale,
      spots: number[][] = [];
    const add = (x: number, z: number, r: number) => {
      const q = this.R.project([x, 0.05, z]);
      spots.push([q[0] * W, (1 - q[1]) * H, r * px]);
    };
    for (const id of f.hexes) if (w.board.hexes[id]) add(w.board.hexes[id].x, w.board.hexes[id].y, 0.6);
    for (const id of f.edges) if (w.board.edges[id]) add(...w.edgeMid(id), 0.42);
    for (const id of f.vertices) if (w.vertex(id)) add(w.vertex(id).x, w.vertex(id).y, 0.36);
    // Too many places to light one by one (every tile, say): no dimming at all.
    return spots.length > 16 ? {} : { dim: 0.52, spots };
  }
}

const gull = () => Piece.gull();
const boat = (i: number) => Piece.boat(['#4f8f9a', '#c9573f', '#e0a63a'][i]);
