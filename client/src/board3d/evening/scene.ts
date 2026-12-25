import { M, PI, type Vec } from '../math';
import { WATER_Y } from '../coast';
import { turned } from '../camera';
import * as F from '../faces';
import { Piece, PLAYER } from '../models/pieces';
import { campfire } from '../models/tiles';
import { TIERS, type Tier } from '../quality';
import { Renderer, type Cam, type DecalItem, type Dome, type Item, type Light } from '../renderer';
import { World } from '../world';
import { COLORS, ISLAND } from './island';

/**
 * The title screen: the island at dusk, windows lit, smoke over the roofs, the thief at his fire, ships in the
 * streak of the last sun. Rests on its own; moves slowly while the device draws it with ease.
 */

const EVENING: Light = {
  sun: [2.3, 0.95, 0.42],
  sky: [0.34, 0.42, 0.8],
  gnd: [0.3, 0.24, 0.34],
  fog: [0.8, 0.36, 0.33],
  soft: 0.03,
  dir: [-0.45, 0.26, -0.85],
  fogD: 26,
};
const DOME: Dome = { h: [1.3, 0.56, 0.34], m: [0.36, 0.17, 0.36], z: [0.03, 0.055, 0.135], g: [1.7, 0.72, 0.22] };
const SEA = { y: WATER_Y, deep: [0.016, 0.07, 0.125], mid: [0.024, 0.19, 0.25], shal: [0.11, 0.42, 0.42] };

interface Shot {
  yaw: number;
  pitch: number;
  dist: number;
  fov: number;
  shift: number[];
  z: number;
  sun: number;
  /** Which ship, where, turn, size. */
  ships: [kind: 'red' | 'blue' | 'pirate', x: number, z: number, ry: number, s: number][];
}
const WIDE: Shot = {
  yaw: 14,
  pitch: 16,
  dist: 10.1,
  fov: 42,
  shift: [0.03, 0.135],
  z: 0.2,
  sun: -54,
  ships: [
    ['red', 4.45, 2.15, 2.7, 1.9],
    ['blue', -5, -1.9, 0.5, 1.8],
    ['pirate', -1.9, -6.2, 0.2, 2.1],
  ],
};
const TALL: Shot = {
  yaw: 20,
  pitch: 21,
  dist: 13.6,
  fov: 58,
  shift: [0, -0.07],
  z: 0.3,
  sun: -34,
  ships: [
    ['red', 3, 4, 2.7, 1.8],
    ['blue', -2.4, -5.4, 0.5, 1.8],
  ],
};
/** Seconds between two pictures, and how far the camera swings either way (degrees). */
const STEP = 1 / 30,
  SWAY = 2.6;

export class Evening {
  private R: Renderer;
  private world: World;
  private raf = 0;
  private last = 0;
  private t = 0;
  private size = '';
  private swaying = true;
  private slow = 0;
  private drawn = 0;
  private dead = false;

  constructor(
    private canvas: HTMLCanvasElement,
    tier: Tier,
    private onFirst: () => void,
  ) {
    const q = TIERS[tier];
    this.R = new Renderer(canvas, { ...q, shadow: Math.min(q.shadow, 2048), dof: 0 }, { sea: 420 });
    this.world = new World(this.R, ISLAND.board, q.lite);
    this.world.update(ISLAND, COLORS, 0, true);
    this.scale = tier === 'high' ? 1.5 : 1;
  }
  private scale: number;

  async start() {
    await document.fonts.load('800 14px "Fraunces Variable"').catch(() => null);
    if (!this.dead) this.raf = requestAnimationFrame(this.tick);
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.R.dispose();
  }

  private tick = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = (now - this.last) / 1000;
    if (document.hidden || dt < STEP * 0.92) return;
    this.last = now;
    this.t += Math.min(dt, 0.1);
    this.draw();
    if (++this.drawn === 2) this.onFirst();
    // Drawing falls behind: first hold the camera still, then draw fewer pixels.
    if (this.drawn > 20 && dt < 0.5) {
      this.slow = dt > STEP * 1.7 ? this.slow + 1 : Math.max(0, this.slow - 0.34);
      if (this.slow > 12) {
        this.slow = 0;
        if (this.swaying) this.swaying = false;
        else this.scale = Math.max(0.6, this.scale * 0.85);
      }
    }
  };

  private turn = 0;
  private draw() {
    const box = this.canvas.getBoundingClientRect(),
      k = Math.min(window.devicePixelRatio || 1, 2) >= 1.4 ? Math.min(window.devicePixelRatio, this.scale * 1.1) : this.scale,
      w = Math.max(2, Math.round(box.width * k)),
      h = Math.max(2, Math.round(box.height * k));
    if (this.size !== `${w}x${h}`) {
      this.R.size(w, h);
      this.size = `${w}x${h}`;
    }
    const shot = w / h > 0.9 ? WIDE : TALL,
      W = this.world,
      t = this.t;
    if (this.swaying) this.turn = Math.sin(t * 0.11) * SWAY;
    const yaw = ((shot.yaw + this.turn) * PI) / 180,
      p = (shot.pitch * PI) / 180,
      at: Vec = [0, 0.2, shot.z];
    // A window narrower or wider than the picture was composed for steps back or closer.
    const dist = shot === WIDE ? shot.dist * Math.max(1, (1.5 / (w / h)) ** 0.8) : shot.dist;
    const cam: Cam = {
      at,
      eye: [at[0] + Math.sin(yaw) * Math.cos(p) * dist, at[1] + Math.sin(p) * dist, at[2] + Math.cos(yaw) * Math.cos(p) * dist],
      fov: (shot.fov * PI) / 180,
      // A phone held sideways keeps the form on the right: the island moves over.
      shift: w / h > 1.9 && box.height <= 540 ? [0.42, 0.02] : shot.shift,
      far: 900,
    };
    const f = W.furniture(yaw, 1.1, { hexes: ISLAND.board.hexes, hot: 0, hidden: new Set(), size: 1, flat: true });
    const desert = ISLAND.board.hexes.find((x) => x.t === 'desert')!,
      sx = Math.sin(yaw),
      sz = Math.cos(yaw),
      fire: [number, number] = [desert.x + 0.25, desert.y + 0.42];
    const solids: Item[] = [
      ...W.terrainItems(new Set()),
      ...f.items,
      ...W.pieceItems(yaw, 0),
      { mesh: W.mesh('robber', Piece.robber), model: M.chain(M.t(desert.x, 0.06, desert.y), M.ry(yaw * 0.85), M.s(1.32)) },
      { mesh: W.mesh('fire', campfire), model: M.chain(M.t(fire[0], 0.062, fire[1]), M.s(1.25)) },
    ];
    const movers: Item[] = shot.ships.map(([kind, x, z, ry, s], i) => ({
      mesh: W.mesh(`eve-${kind}`, kind === 'pirate' ? Piece.pirate : () => Piece.ship(PLAYER[kind])),
      model: M.chain(
        M.t(x, WATER_Y + Math.sin(t * 0.9 + i * 2) * 0.012, z),
        M.ry(ry + Math.sin(t * 0.4 + i) * 0.03),
        M.rx(Math.sin(t * 0.8 + i) * 0.03),
        M.s(s),
      ),
    }));
    const smoke: DecalItem[] = [],
      hot: number[][] = [];
    ISLAND.pieces.buildings.forEach((b, i) => {
      const v = ISLAND.board.vertices[b.v];
      hot.push([v.x + sx * 0.16, v.y + sz * 0.16, b.t === 'city' ? 1.15 : 0.95, -1.5]);
      if (b.t !== 'settlement' && i % 2) return;
      const n = 7;
      for (let k = 0; k < n; k++) {
        const u = (k / n + t * 0.07 + i * 0.37) % 1;
        smoke.push({
          d: W.face('eve-puff', () => F.puffFace('255,241,224'), 1, 1),
          model: M.chain(
            M.t(v.x + 0.06 + u * u * 0.34 + Math.sin(k * 1.7 + i) * 0.02, 0.42 + u * 0.62, v.y - 0.03 - u * 0.06),
            M.ry(yaw),
            M.s(0.13 + u * 0.34),
          ),
          lit: 0.95,
          op: 0.75 * (1 - u) * (1 - u * 0.6) * Math.min(1, u * 9),
        });
      }
    });
    hot.push([...fire, 1.3, -2.4 * (1 + Math.sin(t * 9) * 0.07 + Math.sin(t * 23) * 0.05)]);
    this.R.render(
      'main',
      w,
      h,
      {
        key: `eve|${this.turn.toFixed(4)}|${shot === WIDE}`,
        solids,
        movers,
        decals: [...f.decals, ...smoke],
        water: { ...W.water, ...SEA },
        light: turned(EVENING, shot.yaw + shot.sun, 26),
        dome: DOME,
        bg: [...EVENING.fog, 1],
        hot,
        em: 9,
        center: [W.mid.x, 0, W.mid.z],
        ext: 6.6,
        time: 3 + t,
        exp: 0.61,
        sat: 1.1,
        bloom: 0.5,
        bloomTh: 1.15,
        vig: 0.45,
      },
      cam,
    );
    this.R.show('main');
  }
}
