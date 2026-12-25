import { DAY } from './camera';
import type { Geo } from './geo';
import { clamp, M, PI, type Mat } from './math';
import { INKC, Piece } from './models/pieces';
import type { Cam, Item, Mesh, Renderer, Scene } from './renderer';

/** The dice tray: a scene of its own, drawn over a corner of the board. Dice fall in, bounce and settle on the rolled faces. */

const MS = 1150;
const EVENT_TURN: Record<string, Mat> = {
  // Turns the event die so its face ends up on top.
  ship: M.id(),
  politics: M.rx(-PI / 2),
  trade: M.rz(PI / 2),
  science: M.rz(-PI / 2),
};

interface Throw {
  mesh: Mesh;
  turn: Mat;
  x: number;
  z: number;
  ry: number;
  spin: number[];
  from: number[];
  delay: number;
}

/** Extra picture on every side of the tray's box, as a share of its size. */
export const TRAY_ROOM = 0.4;

export class Dice {
  private throws: Throw[] = [];
  private t0 = -1e9;
  private key = '';
  private drawn = false;
  private size = '';
  private meshes = new Map<string, Mesh>();

  constructor(private R: Renderer) {}

  private mesh(key: string, make: () => Geo): Mesh {
    let m = this.meshes.get(key);
    if (!m) this.meshes.set(key, (m = this.R.mesh(make())));
    return m;
  }

  /** key names the roll: a new one is thrown, the same one stays where it lies. */
  set(key: string, dice: number[] | null, event: string | null, ck: boolean, still: boolean, now: number) {
    if (key === this.key) return;
    const first = this.key === '';
    this.key = key;
    this.drawn = false;
    this.throws = [];
    if (!dice) return;
    const colors: [string, string][] = ck
      ? [
          ['#d9654b', '#fbf3e4'],
          ['#f3d98a', INKC],
        ]
      : [
          ['#fffaf0', INKC],
          ['#fffaf0', INKC],
        ];
    const rest = event
      ? [
          [-0.2, -0.07, 0.5],
          [0.13, -0.13, -0.35],
          [0.02, 0.17, -0.3],
        ]
      : [
          [-0.15, 0.02, 0.5],
          [0.16, 0.06, -0.35],
        ];
    dice.slice(0, 2).forEach((n, i) => {
      const [x, z, ry] = rest[i];
      this.throws.push({
        mesh: this.mesh(`d${n}-${colors[i][0]}`, () => Piece.die(n, colors[i][0], colors[i][1])),
        turn: M.id(),
        x,
        z,
        ry,
        spin: [2 + i, 1.5, 1 + i * 2],
        from: [0.55 + i * 0.12, 0.9 - i * 0.15],
        delay: i * 70,
      });
    });
    if (event) {
      const [x, z, ry] = rest[2];
      this.throws.push({
        mesh: this.mesh('event', () => Piece.eventDie()),
        turn: EVENT_TURN[event] ?? M.id(),
        x,
        z,
        ry,
        spin: [3, 1, 2],
        from: [0.4, 1],
        delay: 140,
      });
    }
    this.t0 = first || still ? -1e9 : now;
  }

  get moving() {
    return performance.now() - this.t0 < MS + 260;
  }

  /** Redraws the tray when needed; w, h in device pixels. */
  render(w: number, h: number, now: number) {
    if (this.drawn && !this.moving && this.size === `${w}x${h}`) return;
    this.size = `${w}x${h}`;
    this.drawn = !this.moving;
    const items: Item[] = [{ mesh: this.mesh('tray', () => Piece.tray()) }];
    for (const d of this.throws) {
      const t = clamp((now - this.t0 - d.delay) / MS);
      if (t <= 0 && this.moving) continue;
      const k = 1 - Math.pow(1 - t, 2.4),
        // Three bounces, each lower than the last.
        up = Math.abs(Math.cos(Math.min(t * 1.18, 1) * PI * 2.5)) * Math.pow(1 - Math.min(t * 1.18, 1), 1.7) * 0.75,
        a = (1 - k) * PI * 2,
        x = d.x + d.from[0] * (1 - k),
        z = d.z + d.from[1] * (1 - k);
      items.push({ mesh: d.mesh, model: M.chain(M.t(x, 0.152 + up, z), M.ry(d.ry + a * 0.7), M.rx(a * d.spin[0]), M.rz(a * d.spin[2]), d.turn) });
    }
    const p = (52 * PI) / 180,
      y = (-8 * PI) / 180,
      dist = 5.4;
    const cam: Cam = {
      at: [0, 0.05, 0],
      eye: [Math.sin(y) * Math.cos(p) * dist, 0.05 + Math.sin(p) * dist, Math.cos(y) * Math.cos(p) * dist],
      fov: 2 * Math.atan(Math.tan((8.7 * PI) / 360) * (1 + 2 * TRAY_ROOM)),
    };
    const sc: Scene = {
      key: String(now),
      solids: items,
      light: { ...DAY, soft: 0.02, fogD: 1000 },
      bg: [0, 0, 0, 0],
      center: [0, 0.1, 0],
      ext: 1.4,
      time: 0,
      exp: 0.6,
      aoR: 0.12,
    };
    this.R.render('dice', w, h, sc, cam);
  }
}
