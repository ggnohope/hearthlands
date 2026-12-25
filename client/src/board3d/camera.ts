import { clamp, M, PI, type Vec } from './math';
import type { Cam, Light, Water } from './renderer';
import { WATER_Y } from './coast';

/** Orbit camera in degrees, looking at a point on the table. */
export interface Orbit {
  yaw: number;
  pitch: number;
  dist: number;
  x: number;
  z: number;
}

export const PITCH = { min: 27, max: 89, home: 46 };
export const YAW_HOME = -10;
const FOV = 27;

/** Late-morning sun over the player's left shoulder: it turns with the camera, so faces are never in the dark. */
export const DAY: Light = {
  dir: [-0.62, 0.92, 0.3],
  sun: [3.0, 2.46, 1.74],
  sky: [0.66, 0.82, 1.12],
  gnd: [0.56, 0.45, 0.32],
  fog: [0.42, 0.66, 0.7],
  fogD: 15,
  soft: 0.024,
};
export const DAY_SEA: Omit<Water, 'sdf' | 'box'> = { y: WATER_Y, deep: [0.022, 0.15, 0.195], mid: [0.035, 0.335, 0.375], shal: [0.2, 0.64, 0.56] };

/** A light turned round the board by a number of degrees. */
export function turned(l: Light, degrees: number, fogD: number): Light {
  const q = (degrees * PI) / 180,
    [x, y, z] = l.dir;
  return { ...l, dir: [x * Math.cos(q) + z * Math.sin(q), y, -x * Math.sin(q) + z * Math.cos(q)], fogD };
}

export function orbitCam(o: Orbit, shift: number[] = [0, 0], fov = FOV): Cam {
  const p = (o.pitch * PI) / 180,
    y = (o.yaw * PI) / 180,
    at = [o.x, 0, o.z];
  return {
    at,
    eye: [at[0] + Math.sin(y) * Math.cos(p) * o.dist, Math.sin(p) * o.dist, at[2] + Math.cos(y) * Math.cos(p) * o.dist],
    fov: (fov * PI) / 180,
    shift,
  };
}

const view = (cam: Cam, asp: number) => {
  const pj = M.persp(cam.fov, asp, cam.near ?? 0.5, cam.far ?? 140);
  pj[8] += cam.shift?.[0] ?? 0;
  pj[9] += cam.shift?.[1] ?? 0;
  return M.mul(pj, M.look(cam.eye, cam.at, [0, 1, 0]));
};

/** The part of the picture the board may use: centre and half size in clip units (-1..1, y up). */
export interface Frame {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
}

/** Distance and shift at which all points fit the frame, whatever the angle. */
export function fit(points: Vec[], o: Orbit, asp: number, f: Frame): { dist: number; shift: number[] } {
  let lo = 4,
    hi = 80,
    shift = [-f.cx, -f.cy];
  for (let k = 0; k < 26; k++) {
    const dist = (lo + hi) / 2,
      vp = view(orbitCam({ ...o, dist }), asp);
    let x0 = 9,
      x1 = -9,
      y0 = 9,
      y1 = -9;
    for (const p of points) {
      const q = M.pt(vp, p),
        x = q[0] / q[3],
        y = q[1] / q[3];
      if (q[3] <= 0.5) {
        x0 = y0 = -99;
        continue;
      }
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    if (x1 - x0 <= 2 * f.hw && y1 - y0 <= 2 * f.hh) {
      hi = dist;
      shift = [(x0 + x1) / 2 - f.cx, (y0 + y1) / 2 - f.cy];
    } else lo = dist;
  }
  return { dist: hi, shift };
}

/** The point at height y under a place in the picture (fractions, y down), or null above the horizon. */
export function ground(cam: Cam, asp: number, u: number, v: number, y = 0): Vec | null {
  const f = [cam.at[0] - cam.eye[0], cam.at[1] - cam.eye[1], cam.at[2] - cam.eye[2]],
    l = Math.hypot(...f),
    F = f.map((x) => x / l),
    r = Math.hypot(F[2], F[0]) || 1,
    R = [-F[2] / r, 0, F[0] / r],
    U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  const t = Math.tan(cam.fov / 2),
    nx = (u * 2 - 1 + (cam.shift?.[0] ?? 0)) * t * asp,
    ny = (1 - v * 2 + (cam.shift?.[1] ?? 0)) * t;
  const d = [0, 1, 2].map((k) => F[k] + R[k] * nx + U[k] * ny);
  if (d[1] > -1e-3) return null;
  const k = (y - cam.eye[1]) / d[1];
  return [cam.eye[0] + d[0] * k, y, cam.eye[2] + d[2] * k];
}

export const clampPitch = (p: number) => clamp(p, PITCH.min, PITCH.max);
