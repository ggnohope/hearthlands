/** Hex radius in SVG units; board coordinates from the server are multiplied by this. */
export const R = 100;

/** Points of a pointy-topped hexagon of radius r centred on (cx, cy). */
export function hexPoints(r: number, cx = 0, cy = 0): string {
  return [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (Math.PI / 180) * (60 * i - 30);
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');
}

/** Mixes a colour toward another (by default a warm ink) by amount. */
export function shade(hex: string, amount = 0.38, toward = '#3e3326'): string {
  const n = parseInt(hex.slice(1), 16), m = parseInt(toward.slice(1), 16);
  const mix = (c: number, t: number) => Math.round(c + (t - c) * amount);
  const r = mix((n >> 16) & 255, (m >> 16) & 255), g = mix((n >> 8) & 255, (m >> 8) & 255), b = mix(n & 255, m & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Lightens a colour toward white by amount. */
export function tint(hex: string, amount = 0.4): string {
  return shade(hex, amount, '#ffffff');
}

/** A small deterministic pseudo-random number in [0, 1) from an integer seed. */
export function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
